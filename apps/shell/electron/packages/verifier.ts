import { createHash, createPublicKey, verify as cryptoVerify, type KeyObject } from "node:crypto";
import { validateManifest } from "@tame/manifest";
import type { ManifestV1 } from "@tame/manifest";

/**
 * .eduapp 패키지 정적 검증 + Ed25519 서명 검증.
 * 권위 출처: TAME 개발자 명세서 §5.2
 *
 * 검사:
 *   1) ZIP 무결성·크기 (50MB / 200MB unzipped — installer가 사전 체크)
 *   2) manifest.json 스키마
 *   3) 아이콘·진입점 파일 존재
 *   4) 코드 정적 패턴 스캔 (eval/Function/child_process 등)
 *   5) SHA-256 해시 일치 (스토어가 노출한 X-Tame-Sha256 vs 로컬 계산)
 *   6) Ed25519 서명 검증 (스토어 마스터 공개키)
 *
 * 외부 라이브러리 없음 — Node 내장 crypto만 사용. raw 32B 공개키를
 * SPKI DER로 wrap하여 createPublicKey에 전달.
 */

const FORBIDDEN_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\beval\s*\(/, reason: "eval() 사용 금지" },
  { re: /\bnew\s+Function\s*\(/, reason: "Function 생성자 사용 금지" },
  { re: /require\s*\(\s*['"`]child_process['"`]\s*\)/, reason: "child_process 직접 import 금지" },
  { re: /require\s*\(\s*['"`]fs['"`]\s*\)/, reason: "fs 직접 import 금지" },
  { re: /from\s+['"`]child_process['"`]/, reason: "child_process 직접 import 금지" },
  { re: /from\s+['"`]fs['"`]/, reason: "fs 직접 import 금지" },
];

export interface VerificationIssue {
  code: string;
  message: string;
  path?: string;
}

export interface VerificationResult {
  ok: boolean;
  manifest?: ManifestV1;
  issues: VerificationIssue[];
}

export interface PackageEntry {
  /** 패키지 내 상대 경로 (POSIX). */
  name: string;
  /** 텍스트 콘텐츠 (코드 스캔용). 바이너리는 undefined. */
  text?: string;
  /** 바이트 크기. */
  size: number;
}

/**
 * 압축 해제된 패키지 엔트리들에 대해 정적 검증을 수행한다.
 * Installer가 ZIP을 풀고 이 함수를 호출한다.
 */
export function verifyPackage(entries: PackageEntry[]): VerificationResult {
  const issues: VerificationIssue[] = [];

  const manifestEntry = entries.find((e) => e.name === "manifest.json");
  if (!manifestEntry || !manifestEntry.text) {
    return {
      ok: false,
      issues: [{ code: "MANIFEST_MISSING", message: "manifest.json not found in package root" }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(manifestEntry.text);
  } catch (e) {
    return {
      ok: false,
      issues: [{ code: "MANIFEST_PARSE", message: (e as Error).message }],
    };
  }

  const result = validateManifest(parsed);
  if (!result.ok) {
    return {
      ok: false,
      issues: result.errors.map((e) => ({
        code: "MANIFEST_SCHEMA",
        message: e.message,
        path: e.path,
      })),
    };
  }
  const manifest = result.manifest!;

  const has = (name: string): boolean => entries.some((e) => e.name === name);

  if (!has(manifest.icon)) {
    issues.push({ code: "ICON_MISSING", message: `icon not found: ${manifest.icon}` });
  }
  if (manifest.entry.main && !has(manifest.entry.main)) {
    issues.push({ code: "ENTRY_MAIN_MISSING", message: `entry.main not found: ${manifest.entry.main}` });
  }
  if (manifest.entry.logic && !has(manifest.entry.logic)) {
    issues.push({ code: "ENTRY_LOGIC_MISSING", message: `entry.logic not found: ${manifest.entry.logic}` });
  }

  // 코드 정적 스캔 (.js/.mjs/.cjs/.html)
  for (const e of entries) {
    if (!e.text) continue;
    if (!/\.(js|mjs|cjs|html|tsx?)$/i.test(e.name)) continue;
    for (const { re, reason } of FORBIDDEN_PATTERNS) {
      if (re.test(e.text)) {
        issues.push({
          code: "FORBIDDEN_PATTERN",
          message: reason,
          path: e.name,
        });
      }
    }
  }

  return {
    ok: issues.length === 0,
    manifest,
    issues,
  };
}

// ─────────────── 서명·해시 검증 ───────────────

/** raw 32B Ed25519 공개키 → SPKI DER로 wrap. */
const ED25519_SPKI_PREFIX = Buffer.from([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70,
  0x03, 0x21, 0x00,
]);

function ed25519PublicFromRaw(raw32: Buffer): KeyObject {
  if (raw32.length !== 32) {
    throw new Error(`Ed25519 raw public key must be 32 bytes (got ${raw32.length})`);
  }
  return createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, raw32]),
    format: "der",
    type: "spki",
  });
}

/**
 * 스토어 응답 헤더(X-Tame-Sha256, X-Tame-Signature)와 패키지 바이트로 무결성·진위 검증.
 *
 * @param packageBytes 다운로드한 .eduapp 원본 바이트
 * @param expectedSha256Hex 스토어가 광고한 SHA-256 (소문자 hex)
 * @param signatureB64 base64 detached Ed25519 서명 (스토어 마스터 키로 SHA-256 바이트에 서명)
 * @param publicKeyB64 스토어 마스터 공개키 (base64 raw 32B)
 */
export function verifyPackageSignature(
  packageBytes: Buffer,
  expectedSha256Hex: string,
  signatureB64: string,
  publicKeyB64: string,
): VerificationResult {
  const issues: VerificationIssue[] = [];

  // 1) SHA-256 일치
  const actualSha = createHash("sha256").update(packageBytes).digest("hex");
  if (actualSha !== expectedSha256Hex.toLowerCase()) {
    issues.push({
      code: "SHA256_MISMATCH",
      message: `expected ${expectedSha256Hex}, got ${actualSha}`,
    });
    return { ok: false, issues };
  }

  // 2) Ed25519 서명 (서명 대상은 SHA-256 hex의 raw 바이트 — 스토어 sign.py와 동일)
  let pubKey: KeyObject;
  try {
    pubKey = ed25519PublicFromRaw(Buffer.from(publicKeyB64, "base64"));
  } catch (e) {
    issues.push({ code: "PUBKEY_INVALID", message: (e as Error).message });
    return { ok: false, issues };
  }

  let signature: Buffer;
  try {
    signature = Buffer.from(signatureB64, "base64");
  } catch (e) {
    issues.push({ code: "SIGNATURE_INVALID", message: (e as Error).message });
    return { ok: false, issues };
  }

  const messageToVerify = Buffer.from(actualSha, "hex");
  const valid = cryptoVerify(null, messageToVerify, pubKey, signature);
  if (!valid) {
    issues.push({ code: "SIGNATURE_INVALID", message: "Ed25519 서명 불일치" });
    return { ok: false, issues };
  }

  return { ok: true, issues: [] };
}

/** SHA-256 해시 헬퍼 (테스트·로깅용 노출). */
export function sha256Hex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}
