import { IpcMain, dialog, BrowserWindow } from "electron";
import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { showPrompt } from "./prompt-window";
import type { Registry } from "../packages/registry";
import type { SharedManager } from "./shared-state";

/**
 * Tier 1 .eduapp이 호출하는 tame:* IPC 채널 핸들러.
 * preload-tier1.ts와 짝을 이룬다.
 *
 * P1 범위:
 *   - dialog (alert/confirm/prompt)
 *   - storage (KV, app별 격리 — 단순 JSON 백엔드. P2에서 sqlite로 교체)
 *   - fs (pickOpenFile/pickSaveFile + 핸들 R/W. 사용자 다이얼로그 경로만 허용)
 *   - log (Shell 로그 파일에 append)
 *
 * Tier 2 전용 (network/shell/notify/print 등)은 P5에서 권한 게이트와 함께 구현.
 */

interface AppCtx {
  appId: string;
  version: string;
  tier: 1 | 2;
}

interface FileHandle {
  id: string;
  name: string;
  path: string;
  size: number;
  mimeType?: string;
}

const handles = new Map<string, { path: string; mode: "r" | "rw" }>();

function makeHandle(p: string, mode: "r" | "rw" = "rw"): FileHandle {
  const id = randomUUID();
  const stat = statSync(p);
  handles.set(id, { path: p, mode });
  return {
    id,
    name: path.basename(p),
    path: p,
    size: stat.size,
  };
}

function resolveHandle(handle: { id: string }): { path: string; mode: "r" | "rw" } {
  const h = handles.get(handle.id);
  if (!h) throw new Error("INVALID_INPUT: unknown file handle");
  return h;
}

export function dialogHandlers(ipc: IpcMain): void {
  function senderWindow(e: Electron.IpcMainInvokeEvent): BrowserWindow | null {
    return BrowserWindow.fromWebContents(e.sender);
  }

  ipc.handle(
    "tame:dialog.alert",
    async (e, _ctx: AppCtx, opts: { title?: string; message: string }) => {
      const win = senderWindow(e);
      const args = {
        type: "info" as const,
        title: opts.title ?? "알림",
        message: opts.message,
        buttons: ["확인"],
      };
      if (win) await dialog.showMessageBox(win, args);
      else await dialog.showMessageBox(args);
    }
  );

  ipc.handle("tame:dialog.confirm", async (e, _ctx: AppCtx, opts) => {
    const win = senderWindow(e);
    const o = typeof opts === "string" ? { message: opts } : opts;
    const args = {
      type: "question" as const,
      title: o.title ?? "확인",
      message: o.message,
      buttons: [o.okLabel ?? "확인", o.cancelLabel ?? "취소"],
      defaultId: 0,
      cancelId: 1,
    };
    const r = win ? await dialog.showMessageBox(win, args) : await dialog.showMessageBox(args);
    return r.response === 0;
  });

  ipc.handle("tame:dialog.prompt", async (e, _ctx: AppCtx, opts) => {
    const win = senderWindow(e);
    const o = typeof opts === "string" ? { message: opts } : opts;
    return await showPrompt(win, {
      title: o.title,
      message: o.message,
      placeholder: o.placeholder,
      defaultValue: o.defaultValue,
      multiline: o.multiline,
    });
  });
}

export function storageHandlers(ipc: IpcMain, userDataDir: string): void {
  function appDataFile(appId: string): string {
    const dir = path.join(userDataDir, "data", appId);
    return path.join(dir, "_storage.json");
  }
  async function readStore(appId: string): Promise<Record<string, unknown>> {
    const f = appDataFile(appId);
    if (!existsSync(f)) return {};
    try {
      return JSON.parse(await readFile(f, "utf8")) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  async function writeStore(appId: string, store: Record<string, unknown>): Promise<void> {
    const f = appDataFile(appId);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, JSON.stringify(store, null, 2), "utf8");
  }

  ipc.handle("tame:storage.get", async (_e, ctx: AppCtx, key: string) => {
    const store = await readStore(ctx.appId);
    return key in store ? store[key] : null;
  });
  ipc.handle("tame:storage.set", async (_e, ctx: AppCtx, key: string, value: unknown) => {
    const store = await readStore(ctx.appId);
    store[key] = value;
    await writeStore(ctx.appId, store);
  });
  ipc.handle("tame:storage.delete", async (_e, ctx: AppCtx, key: string) => {
    const store = await readStore(ctx.appId);
    delete store[key];
    await writeStore(ctx.appId, store);
  });
  ipc.handle("tame:storage.list", async (_e, ctx: AppCtx, prefix?: string) => {
    const store = await readStore(ctx.appId);
    return Object.keys(store).filter((k) => !prefix || k.startsWith(prefix));
  });
  ipc.handle("tame:storage.clear", async (_e, ctx: AppCtx) => {
    await writeStore(ctx.appId, {});
  });

  ipc.handle("tame:app.getConfig", async (_e, ctx: AppCtx, key: string) => {
    const store = await readStore(ctx.appId);
    const cfg = (store.__config ?? {}) as Record<string, unknown>;
    return key in cfg ? cfg[key] : null;
  });
  ipc.handle("tame:app.setConfig", async (_e, ctx: AppCtx, key: string, value: unknown) => {
    const store = await readStore(ctx.appId);
    const cfg = (store.__config as Record<string, unknown> | undefined) ?? {};
    cfg[key] = value;
    store.__config = cfg;
    await writeStore(ctx.appId, store);
  });
  ipc.handle("tame:app.reload", (e) => {
    BrowserWindow.fromWebContents(e.sender)?.reload();
  });
  ipc.handle("tame:app.close", (e) => {
    BrowserWindow.fromWebContents(e.sender)?.close();
  });
}

/**
 * tame.shared.* — 교사 측 .eduapp이 공유 상태를 읽고/쓰고/구독.
 * SharedManager는 메인 프로세스 단일 인스턴스. WebSocket으로 학생 측과 동기화.
 */
export function sharedHandlers(ipc: IpcMain, manager: SharedManager): void {
  ipc.handle("tame:shared.set", (_e, ctx: AppCtx, key: string, value: unknown) => {
    manager.for(ctx.appId).set(key, value);
  });
  ipc.handle("tame:shared.get", (_e, ctx: AppCtx, key: string) => {
    return manager.for(ctx.appId).get(key);
  });
  ipc.handle("tame:shared.list", (_e, ctx: AppCtx, prefix?: string) => {
    return manager.for(ctx.appId).list(prefix);
  });
  ipc.handle("tame:shared.submitAnswer", (_e, ctx: AppCtx, payload: unknown) => {
    manager.for(ctx.appId).submitAnswer("(teacher)", payload);
  });
  ipc.handle("tame:shared.listAnswers", (_e, ctx: AppCtx) => {
    return manager.for(ctx.appId).listAnswers();
  });
  ipc.handle("tame:shared.clearAnswers", (_e, ctx: AppCtx) => {
    manager.for(ctx.appId).clearAnswers();
  });

  // 구독 — 채널 'tame:shared.event:{appId}'로 push
  ipc.on("tame:shared.subscribe", (e, ctx: AppCtx, key: string) => {
    const state = manager.for(ctx.appId);
    const channel = `tame:shared.event:${ctx.appId}`;
    const setListener = (k: string, v: unknown): void => {
      if (k === key && !e.sender.isDestroyed()) {
        e.sender.send(channel, { type: "update", key: k, value: v });
      }
    };
    state.on("set", setListener);
    e.sender.once("destroyed", () => state.off("set", setListener));
  });
  ipc.on("tame:shared.subscribeAnswers", (e, ctx: AppCtx) => {
    const state = manager.for(ctx.appId);
    const channel = `tame:shared.event:${ctx.appId}`;
    const ansListener = (entry: { studentId: string; payload: unknown; at: string }): void => {
      if (!e.sender.isDestroyed()) e.sender.send(channel, { type: "answer", entry });
    };
    state.on("answer", ansListener);
    e.sender.once("destroyed", () => state.off("answer", ansListener));
  });
}

export function manifestHandler(ipc: IpcMain, registry: Registry): void {
  ipc.handle("tame:app.manifest", (_e, ctx: AppCtx) => {
    const entry = registry.get(ctx.appId);
    if (!entry) throw new Error("NOT_FOUND: manifest not registered");
    const m = entry.manifest;
    return {
      id: m.id,
      name: m.name,
      version: m.version,
      shortDescription: m.shortDescription,
      description: m.description,
      tier: m.tier,
      category: m.category,
      inputs: m.inputs,
      outputs: m.outputs,
      ui: m.ui,
    };
  });
}

export function fsHandlers(ipc: IpcMain): void {
  function senderWindow(e: Electron.IpcMainInvokeEvent): BrowserWindow | null {
    return BrowserWindow.fromWebContents(e.sender);
  }
  function buildFilters(opts?: { filters?: { name: string; extensions: string[] }[] }) {
    return opts?.filters ?? [{ name: "All Files", extensions: ["*"] }];
  }

  ipc.handle("tame:fs.pickOpenFile", async (e, _ctx: AppCtx, opts) => {
    const win = senderWindow(e);
    const r = win
      ? await dialog.showOpenDialog(win, {
          title: opts?.title,
          filters: buildFilters(opts),
          defaultPath: opts?.defaultPath,
          properties: ["openFile"],
        })
      : await dialog.showOpenDialog({ filters: buildFilters(opts), properties: ["openFile"] });
    if (r.canceled || r.filePaths.length === 0) return null;
    return makeHandle(r.filePaths[0], "r");
  });

  ipc.handle("tame:fs.pickOpenFiles", async (e, _ctx: AppCtx, opts) => {
    const win = senderWindow(e);
    const r = win
      ? await dialog.showOpenDialog(win, {
          title: opts?.title,
          filters: buildFilters(opts),
          properties: ["openFile", "multiSelections"],
        })
      : await dialog.showOpenDialog({ filters: buildFilters(opts), properties: ["openFile", "multiSelections"] });
    if (r.canceled) return [];
    return r.filePaths.map((p) => makeHandle(p, "r"));
  });

  ipc.handle("tame:fs.pickSaveFile", async (e, _ctx: AppCtx, opts) => {
    const win = senderWindow(e);
    const r = win
      ? await dialog.showSaveDialog(win, {
          title: opts?.title,
          filters: buildFilters(opts),
          defaultPath: opts?.suggestedName ?? opts?.defaultPath,
        })
      : await dialog.showSaveDialog({ filters: buildFilters(opts) });
    if (r.canceled || !r.filePath) return null;
    // 새 파일 — 0바이트 빈 파일을 만들고 핸들 발급
    if (!existsSync(r.filePath)) {
      await writeFile(r.filePath, "");
    }
    return makeHandle(r.filePath, "rw");
  });

  ipc.handle("tame:fs.pickFolder", async (e) => {
    const win = senderWindow(e);
    const r = win
      ? await dialog.showOpenDialog(win, { properties: ["openDirectory"] })
      : await dialog.showOpenDialog({ properties: ["openDirectory"] });
    if (r.canceled || r.filePaths.length === 0) return null;
    const p = r.filePaths[0];
    return { id: randomUUID(), name: path.basename(p), path: p };
  });

  ipc.handle("tame:fs.readText", async (_e, _ctx: AppCtx, handle: { id: string }) => {
    const h = resolveHandle(handle);
    return await readFile(h.path, "utf8");
  });
  ipc.handle("tame:fs.readBytes", async (_e, _ctx: AppCtx, handle: { id: string }) => {
    const h = resolveHandle(handle);
    const buf = await readFile(h.path);
    return new Uint8Array(buf);
  });
  ipc.handle("tame:fs.writeText", async (_e, _ctx: AppCtx, handle: { id: string }, text: string) => {
    const h = resolveHandle(handle);
    if (h.mode !== "rw") throw new Error("PERMISSION_DENIED: handle is read-only");
    await writeFile(h.path, text, "utf8");
  });
  ipc.handle("tame:fs.writeBytes", async (_e, _ctx: AppCtx, handle: { id: string }, bytes: Uint8Array) => {
    const h = resolveHandle(handle);
    if (h.mode !== "rw") throw new Error("PERMISSION_DENIED: handle is read-only");
    await writeFile(h.path, Buffer.from(bytes));
  });

  // unused-import sweepers
  void readdir;
  void rm;
}
