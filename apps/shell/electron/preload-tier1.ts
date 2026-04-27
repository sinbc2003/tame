import { contextBridge, ipcRenderer } from "electron";
import type { TameAPI, SharedAnswerEntry } from "@tame/sdk";

/**
 * Tier 1 .eduapp BrowserWindow preload.
 * window.tame을 노출하되, 모든 호출은 IPC를 거쳐 Shell의 권한 게이트를 통과한다.
 *
 * Tier 1은 시스템 자원에 직접 접근 불가. network/shell 호출 시 PERMISSION_DENIED.
 *
 * appCtx는 메인 프로세스가 query string으로 주입한다.
 *   ui.html?__tameAppId=...&__tameVersion=...&__tameTier=1
 */

const params = new URLSearchParams(window.location?.search ?? "");
const appId = params.get("__tameAppId") ?? "";
const appVersion = params.get("__tameVersion") ?? "";
const appTier = (Number(params.get("__tameTier")) || 1) as 1 | 2;
const dataDir = params.get("__tameDataDir") ?? "";
const locale = params.get("__tameLocale") ?? "ko";

function call<T>(channel: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(channel, { appId, version: appVersion, tier: appTier }, ...args);
}

const api: TameAPI = {
  app: {
    id: appId,
    version: appVersion,
    tier: appTier,
    dataDir,
    locale,
    getConfig: (key) => call("tame:app.getConfig", key),
    setConfig: (key, value) => call("tame:app.setConfig", key, value),
    reload: () => call("tame:app.reload"),
    close: () => call("tame:app.close"),
    manifest: () => call("tame:app.manifest"),
  },
  storage: {
    get: (key) => call("tame:storage.get", key),
    set: (key, value) => call("tame:storage.set", key, value),
    delete: (key) => call("tame:storage.delete", key),
    list: (prefix) => call("tame:storage.list", prefix),
    clear: () => call("tame:storage.clear"),
  },
  fs: {
    pickOpenFile: (opts) => call("tame:fs.pickOpenFile", opts),
    pickOpenFiles: (opts) => call("tame:fs.pickOpenFiles", opts),
    pickSaveFile: (opts) => call("tame:fs.pickSaveFile", opts),
    pickFolder: () => call("tame:fs.pickFolder"),
    readText: (handle) => call("tame:fs.readText", handle),
    readBytes: (handle) => call("tame:fs.readBytes", handle),
    writeText: (handle, text) => call("tame:fs.writeText", handle, text),
    writeBytes: (handle, bytes) => call("tame:fs.writeBytes", handle, bytes),
    tempDir: () => call("tame:fs.tempDir"),
  },
  dialog: {
    alert: (opts) => call("tame:dialog.alert", opts),
    confirm: (opts) => call("tame:dialog.confirm", opts),
    prompt: (opts) => call("tame:dialog.prompt", opts),
  },
  clipboard: {
    readText: () => call("tame:clipboard.readText"),
    writeText: (text) => call("tame:clipboard.writeText", text),
  },
  print: {
    print: (opts) => call("tame:print.print", opts),
  },
  network: {
    fetch: async (url, init) => {
      const raw = await call<{
        status: number;
        ok: boolean;
        headers: Record<string, string>;
        body: Uint8Array;
      }>("tame:network.fetch", url, init);
      const buf = raw.body;
      return {
        status: raw.status,
        ok: raw.ok,
        headers: raw.headers,
        arrayBuffer: async (): Promise<ArrayBuffer> => {
          const out = new ArrayBuffer(buf.byteLength);
          new Uint8Array(out).set(buf);
          return out;
        },
        text: async () => new TextDecoder("utf-8").decode(buf),
        json: async <T = unknown>(): Promise<T> => JSON.parse(new TextDecoder("utf-8").decode(buf)) as T,
      };
    },
  },
  shell: {
    exec: (...a) => call("tame:shell.exec", ...a),
  },
  notify: {
    show: (opts) => call("tame:notify.show", opts),
  },
  log: {
    debug: (m, meta) => ipcRenderer.send("tame:log", { appId, level: "debug", m, meta }),
    info: (m, meta) => ipcRenderer.send("tame:log", { appId, level: "info", m, meta }),
    warn: (m, meta) => ipcRenderer.send("tame:log", { appId, level: "warn", m, meta }),
    error: (m, meta) => ipcRenderer.send("tame:log", { appId, level: "error", m, meta }),
  },
  i18n: {
    locale,
    t: (key) => key, // P2에서 manifest의 locales/*.json 로드
  },
  events: {
    on: (event, cb) => {
      const channel = `tame:event:${event}`;
      const listener = (): void => cb();
      ipcRenderer.on(channel, listener);
      return () => ipcRenderer.removeListener(channel, listener);
    },
  },
  shared: {
    set: (key, value) => call("tame:shared.set", key, value),
    get: <T = unknown>(key: string) => call<T | null>("tame:shared.get", key),
    list: (prefix) => call("tame:shared.list", prefix),
    subscribe: (key, cb) => {
      const channel = `tame:shared.event:${appId}`;
      const listener = (_e: unknown, msg: { type: string; key?: string; value?: unknown }): void => {
        if (msg.type === "update" && msg.key === key) (cb as (x: unknown) => void)(msg.value);
      };
      ipcRenderer.on(channel, listener);
      ipcRenderer.send("tame:shared.subscribe", { appId, version: appVersion, tier: appTier }, key);
      // 즉시 현재 값 푸시
      void call<unknown>("tame:shared.get", key).then((v) => {
        if (v !== null) (cb as (x: unknown) => void)(v);
      });
      return () => ipcRenderer.removeListener(channel, listener);
    },
    submitAnswer: (payload) => call("tame:shared.submitAnswer", payload),
    listAnswers: () => call<SharedAnswerEntry[]>("tame:shared.listAnswers"),
    onAnswer: (cb) => {
      const channel = `tame:shared.event:${appId}`;
      const listener = (_e: unknown, msg: { type: string; entry?: SharedAnswerEntry }): void => {
        if (msg.type === "answer" && msg.entry) cb(msg.entry);
      };
      ipcRenderer.on(channel, listener);
      ipcRenderer.send("tame:shared.subscribeAnswers", { appId, version: appVersion, tier: appTier });
      return () => ipcRenderer.removeListener(channel, listener);
    },
    clearAnswers: () => call("tame:shared.clearAnswers"),
  },
};

contextBridge.exposeInMainWorld("tame", api);

// Activate after DOMContentLoaded
window.addEventListener("DOMContentLoaded", () => {
  ipcRenderer.send("tame:event:activate", { appId });
});
