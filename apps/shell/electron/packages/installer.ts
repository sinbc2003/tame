import { mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { statSync } from "node:fs";
import path from "node:path";
import yauzl from "yauzl";
import { sha256Hex, verifyPackage, verifyPackageSignature, type PackageEntry } from "./verifier";
import type { Registry } from "./registry";

/** 스토어가 노출한 패키지 무결성 메타. */
export interface TrustedSource {
  /** 기대 SHA-256 (소문자 hex). 스토어 헤더 `X-Tame-Sha256`. */
  sha256: string;
  /** base64 detached Ed25519 서명. 스토어 헤더 `X-Tame-Signature`. */
  signature: string;
  /** 스토어 마스터 공개키 (base64 raw 32B). `/store/v1/apps/_meta/public-key`로 사전 캐시. */
  publicKey: string;
}

/**
 * .eduapp 설치 파이프라인.
 * 권위 출처: TAME 개발자 명세서 §6.1
 */
const MAX_PACKAGE_SIZE = 50 * 1024 * 1024;
const MAX_UNZIPPED_SIZE = 200 * 1024 * 1024;
const MAX_FILES = 5000;
const TEXT_EXT_RE = /\.(json|js|mjs|cjs|ts|tsx|html|css|md|txt|csv|svg)$/i;

export interface InstallResult {
  ok: boolean;
  id?: string;
  version?: string;
  error?: string;
}

export class Installer {
  constructor(private userDataDir: string, private registry: Registry) {}

  private appsDir(): string {
    return path.join(this.userDataDir, "apps");
  }
  private dataDir(id: string): string {
    return path.join(this.userDataDir, "data", id);
  }

  /** ZIP을 풀어 PackageEntry 배열로 변환. 정적 검증용. */
  private async readZipEntries(eduappPath: string): Promise<PackageEntry[]> {
    const fileSize = statSync(eduappPath).size;
    if (fileSize > MAX_PACKAGE_SIZE) {
      throw new Error(`package exceeds ${MAX_PACKAGE_SIZE} bytes (${fileSize})`);
    }

    return new Promise((resolve, reject) => {
      yauzl.open(eduappPath, { lazyEntries: true }, (err, zip) => {
        if (err || !zip) return reject(err ?? new Error("zip open failed"));
        const entries: PackageEntry[] = [];
        let totalUncompressed = 0;
        let count = 0;
        zip.readEntry();
        zip.on("error", reject);
        zip.on("end", () => resolve(entries));
        zip.on("entry", (entry) => {
          count++;
          if (count > MAX_FILES) {
            zip.close();
            return reject(new Error(`zip exceeds ${MAX_FILES} files (zip bomb defense)`));
          }
          totalUncompressed += entry.uncompressedSize;
          if (totalUncompressed > MAX_UNZIPPED_SIZE) {
            zip.close();
            return reject(new Error("uncompressed size exceeds limit (zip bomb defense)"));
          }
          // Skip directories
          if (/\/$/.test(entry.fileName)) {
            zip.readEntry();
            return;
          }
          // Path traversal defense
          if (entry.fileName.includes("..") || path.isAbsolute(entry.fileName)) {
            zip.close();
            return reject(new Error(`unsafe path in zip: ${entry.fileName}`));
          }
          zip.openReadStream(entry, (e2, stream) => {
            if (e2 || !stream) return reject(e2 ?? new Error("read stream failed"));
            const chunks: Buffer[] = [];
            stream.on("data", (c: Buffer) => chunks.push(c));
            stream.on("end", () => {
              const buf = Buffer.concat(chunks);
              const isText = TEXT_EXT_RE.test(entry.fileName);
              entries.push({
                name: entry.fileName,
                text: isText ? buf.toString("utf8") : undefined,
                size: entry.uncompressedSize,
              });
              zip.readEntry();
            });
            stream.on("error", reject);
          });
        });
      });
    });
  }

  /** ZIP을 디스크에 풀어낸다. 정적 검증 통과 후에만 호출. */
  private async extractZip(eduappPath: string, targetDir: string): Promise<void> {
    await mkdir(targetDir, { recursive: true });
    return new Promise((resolve, reject) => {
      yauzl.open(eduappPath, { lazyEntries: true }, (err, zip) => {
        if (err || !zip) return reject(err ?? new Error("zip open failed"));
        zip.readEntry();
        zip.on("error", reject);
        zip.on("end", () => resolve());
        zip.on("entry", (entry) => {
          if (entry.fileName.includes("..") || path.isAbsolute(entry.fileName)) {
            zip.close();
            return reject(new Error(`unsafe path in zip: ${entry.fileName}`));
          }
          if (/\/$/.test(entry.fileName)) {
            zip.readEntry();
            return;
          }
          const out = path.join(targetDir, entry.fileName);
          mkdir(path.dirname(out), { recursive: true }).then(() => {
            zip.openReadStream(entry, (e2, stream) => {
              if (e2 || !stream) return reject(e2 ?? new Error("read stream failed"));
              const chunks: Buffer[] = [];
              stream.on("data", (c: Buffer) => chunks.push(c));
              stream.on("end", () => {
                writeFile(out, Buffer.concat(chunks))
                  .then(() => zip.readEntry())
                  .catch(reject);
              });
              stream.on("error", reject);
            });
          });
        });
      });
    });
  }

  async installFromFile(eduappPath: string, trusted?: TrustedSource): Promise<InstallResult> {
    try {
      // 0) trusted 메타가 있으면 SHA-256 + Ed25519 검증 — 정적 검사 이전에 진위·무결성 확정
      if (trusted) {
        const bytes = await readFile(eduappPath);
        const sigCheck = verifyPackageSignature(
          bytes, trusted.sha256, trusted.signature, trusted.publicKey,
        );
        if (!sigCheck.ok) {
          return {
            ok: false,
            error: sigCheck.issues.map((i) => `[${i.code}] ${i.message}`).join("\n"),
          };
        }
      }

      const entries = await this.readZipEntries(eduappPath);
      const result = verifyPackage(entries);
      if (!result.ok || !result.manifest) {
        return {
          ok: false,
          error: result.issues.map((i) => `[${i.code}] ${i.path ?? ""} ${i.message}`).join("\n"),
        };
      }
      const m = result.manifest;
      const installDir = path.join(this.appsDir(), `${m.id}@${m.version}`);
      await rm(installDir, { recursive: true, force: true });
      await this.extractZip(eduappPath, installDir);

      const dataDir = this.dataDir(m.id);
      await mkdir(dataDir, { recursive: true });

      await this.registry.upsert({
        manifest: m,
        installDir,
        dataDir,
        installedAt: new Date().toISOString(),
      });

      return { ok: true, id: m.id, version: m.version };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }

  async installFromBuffer(
    data: Buffer,
    suggestedName = "package.eduapp",
    trusted?: TrustedSource,
  ): Promise<InstallResult> {
    const tmpDir = path.join(this.userDataDir, "cache");
    await mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `${Date.now()}-${suggestedName}`);
    await writeFile(tmpPath, data);
    try {
      return await this.installFromFile(tmpPath, trusted);
    } finally {
      await rm(tmpPath, { force: true });
    }
  }

  /** 다운로드한 버퍼의 SHA-256을 사전 계산 (선택적 사용 — 디스크 로드 없이 검증 가능). */
  static computeSha256(data: Buffer): string {
    return sha256Hex(data);
  }

  async uninstall(id: string, keepData = true): Promise<void> {
    const entry = await this.registry.get(id);
    if (entry) {
      await rm(entry.installDir, { recursive: true, force: true });
      if (!keepData) {
        await rm(entry.dataDir, { recursive: true, force: true });
      }
    }
    await this.registry.remove(id);
  }
}

