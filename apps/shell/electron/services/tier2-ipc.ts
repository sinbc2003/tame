import { IpcMain, BrowserWindow } from "electron";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import type { Registry } from "../packages/registry";
import type { ConsentStore } from "./consent";
import { checkPermission, PermissionDeniedError } from "../runtime/permissions";

/**
 * Tier 2 전용 IPC 핸들러 (network.fetch / shell.exec / fs.tempDir).
 * 모든 호출은 permissions.ts 게이트를 통과해야 한다.
 *
 * Tier 1 기본 fs/dialog/storage는 sdk-ipc.ts에서 처리 (사용자 다이얼로그 기반).
 */

interface AppCtx {
  appId: string;
  version: string;
  tier: 1 | 2;
}

const tempDirs = new Map<string, string>();

export function tier2Handlers(ipc: IpcMain, registry: Registry, consent: ConsentStore): void {

  function getManifest(appId: string) {
    const entry = registry.get(appId);
    if (!entry) throw new Error("NOT_FOUND: app not registered");
    return entry.manifest;
  }

  async function gate(ctx: AppCtx, perm: Parameters<typeof checkPermission>[1]): Promise<void> {
    const manifest = getManifest(ctx.appId);
    const consented = await consent.has(`perm:${ctx.appId}:${perm}`);
    checkPermission(manifest, perm, () => consented);
  }

  // tame.fs.tempDir — Tier 2만, 임시 디렉토리 발급. 앱 종료 시 정리.
  ipc.handle("tame:fs.tempDir", async (_e, ctx: AppCtx) => {
    await gate(ctx, "fs:write:user-pick");
    let dir = tempDirs.get(ctx.appId);
    if (!dir || !existsSync(dir)) {
      dir = await mkdtemp(path.join(os.tmpdir(), `tame-${ctx.appId.replace(/[^a-z0-9]/gi, "_")}-`));
      tempDirs.set(ctx.appId, dir);
    }
    return { id: `temp-${ctx.appId}`, name: path.basename(dir), path: dir };
  });

  // tame.network.fetch — Tier 2만, allowedHosts 화이트리스트 검사.
  ipc.handle("tame:network.fetch", async (_e, ctx: AppCtx, url: string, init?: RequestInit) => {
    await gate(ctx, "network:fetch");
    const manifest = getManifest(ctx.appId);
    const allowed = manifest.allowedHosts ?? [];
    if (allowed.length === 0) {
      throw new PermissionDeniedError("no_allowed_hosts");
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("INVALID_INPUT: invalid url");
    }
    if (parsed.protocol !== "https:") {
      throw new PermissionDeniedError("https_required");
    }
    const host = parsed.hostname.toLowerCase();
    const ok = allowed.some((h) => {
      const hh = h.toLowerCase();
      // 정확 일치 또는 *.subdomain
      if (hh.startsWith("*.")) {
        return host === hh.slice(2) || host.endsWith("." + hh.slice(2));
      }
      return host === hh;
    });
    if (!ok) {
      throw new PermissionDeniedError("host_not_allowed", { host, allowed });
    }
    // node-fetch 대신 global fetch (Node 22+)
    const r = await fetch(url, init);
    const body = await r.arrayBuffer();
    const headers: Record<string, string> = {};
    r.headers.forEach((v, k) => { headers[k] = v; });
    return {
      status: r.status,
      ok: r.ok,
      headers,
      body: new Uint8Array(body),
    };
  });

  // tame.shell.exec — Tier 2만, 번들 바이너리 실행.
  ipc.handle("tame:shell.exec", async (_e, ctx: AppCtx, binId: string, args: string[], opts?: { timeoutMs?: number; cwd?: string }) => {
    await gate(ctx, "shell:exec");
    const manifest = getManifest(ctx.appId);
    const bin = (manifest.binaries ?? []).find((b) => b.id === binId);
    if (!bin) {
      const e = new Error("BINARY_NOT_FOUND") as Error & { code: string };
      e.code = "BINARY_NOT_FOUND";
      throw e;
    }
    const platform = process.platform as "win32" | "darwin" | "linux";
    const platformInfo = bin.platforms[platform];
    if (!platformInfo) {
      const e = new Error("BINARY_NOT_FOUND: no binary for current platform") as Error & { code: string };
      e.code = "BINARY_NOT_FOUND";
      throw e;
    }
    const entry = registry.get(ctx.appId);
    if (!entry) throw new Error("NOT_FOUND");
    const binPath = path.join(entry.installDir, platformInfo.path);
    if (!existsSync(binPath)) {
      const e = new Error(`BINARY_NOT_FOUND: ${binPath}`) as Error & { code: string };
      e.code = "BINARY_NOT_FOUND";
      throw e;
    }
    return await new Promise((resolve, reject) => {
      const proc = spawn(binPath, args, {
        cwd: opts?.cwd ?? entry.installDir,
        windowsHide: true,
        timeout: opts?.timeoutMs ?? 60_000,
      });
      let stdout = "";
      let stderr = "";
      proc.stdout?.on("data", (d) => { stdout += d.toString(); });
      proc.stderr?.on("data", (d) => { stderr += d.toString(); });
      proc.on("error", reject);
      proc.on("close", (code) => {
        resolve({ exitCode: code ?? 0, stdout, stderr });
      });
    });
  });

  // 종료 시 임시 디렉토리 정리
  ipc.on("tame:event:close", (_e, ctx: AppCtx) => {
    const dir = tempDirs.get(ctx.appId);
    if (dir) {
      void rm(dir, { recursive: true, force: true });
      tempDirs.delete(ctx.appId);
    }
  });

  // unused import 회피
  void readFile;
  void writeFile;
  void BrowserWindow;
}
