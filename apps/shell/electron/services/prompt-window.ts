import { BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { randomUUID } from "node:crypto";

interface PromptOpts {
  title?: string;
  message?: string;
  placeholder?: string;
  defaultValue?: string;
  multiline?: boolean;
}

interface PromptResult {
  id: string;
  value: string | null;
}

let initialized = false;
const pending = new Map<string, (value: string | null) => void>();

function ensureListener(): void {
  if (initialized) return;
  initialized = true;
  ipcMain.on("tame:prompt:result", (_e, payload: PromptResult) => {
    const resolver = pending.get(payload.id);
    if (resolver) {
      pending.delete(payload.id);
      resolver(payload.value);
    }
  });
}

/**
 * 사용자에게 입력을 받는 모달 prompt 윈도우를 띄운다.
 * Electron 표준 dialog API에는 prompt가 없어 별도 BrowserWindow로 구현.
 */
export async function showPrompt(parent: BrowserWindow | null, opts: PromptOpts): Promise<string | null> {
  ensureListener();
  const id = randomUUID();

  const win = new BrowserWindow({
    parent: parent ?? undefined,
    modal: true,
    width: opts.multiline ? 520 : 460,
    height: opts.multiline ? 320 : 200,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    title: opts.title ?? "입력",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "../prompt/prompt-preload.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const search = new URLSearchParams({
    __id: id,
    __opts: JSON.stringify(opts),
  }).toString();

  await win.loadFile(path.join(__dirname, "../prompt/prompt.html"), { search });

  return await new Promise<string | null>((resolve) => {
    pending.set(id, resolve);
    win.on("closed", () => {
      if (pending.has(id)) {
        pending.delete(id);
        resolve(null);
      }
    });
    win.webContents.on("did-finish-load", () => win.show());

    // After result arrives, close the window (resolver fires first via ipcMain handler).
    const closer = (_e: unknown, payload: PromptResult): void => {
      if (payload.id === id) {
        if (!win.isDestroyed()) win.close();
        ipcMain.removeListener("tame:prompt:result", closer);
      }
    };
    ipcMain.on("tame:prompt:result", closer);
  });
}
