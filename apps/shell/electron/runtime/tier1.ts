import { BrowserWindow, session } from "electron";
import path from "node:path";
import type { Registry, RegistryEntry } from "../packages/registry";

/**
 * Tier 1 샌드박스 BrowserWindow 생성기.
 * 권위 출처: TAME 개발자 명세서 §5.3
 *
 * 보안 옵션은 한 줄도 양보 불가:
 *   - sandbox: true (OS 샌드박스)
 *   - nodeIntegration: false
 *   - contextIsolation: true
 *   - webSecurity: true
 *   - allowRunningInsecureContent: false
 */
export class Tier1Runner {
  private windows = new Map<string, BrowserWindow>();

  constructor(private userDataDir: string, private registry: Registry) {
    void this.userDataDir;
    void this.registry;
  }

  async launch(entry: RegistryEntry): Promise<BrowserWindow> {
    if (entry.manifest.tier !== 1) {
      throw new Error(`Tier1Runner cannot launch tier ${entry.manifest.tier} app`);
    }

    const existing = this.windows.get(entry.manifest.id);
    if (existing && !existing.isDestroyed()) {
      existing.focus();
      return existing;
    }

    // CSP 응답 헤더 강제. Tier 1은 외부 네트워크 connect 금지.
    const partition = `persist:tame-app:${entry.manifest.id}`;
    const sess = session.fromPartition(partition);
    sess.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          "Content-Security-Policy": [
            "default-src 'self'; " +
              "script-src 'self' 'wasm-unsafe-eval'; " +
              "style-src 'self' 'unsafe-inline'; " +
              "connect-src 'none'; " +
              "img-src 'self' data: blob:; " +
              "object-src 'none'; " +
              "frame-ancestors 'none';",
          ],
        },
      });
    });

    const ui = entry.manifest.ui ?? {};
    const win = new BrowserWindow({
      width: ui.minWidth ?? 900,
      height: ui.minHeight ?? 700,
      minWidth: ui.minWidth ?? 600,
      minHeight: ui.minHeight ?? 400,
      title: entry.manifest.name,
      webPreferences: {
        preload: path.join(__dirname, "../preload-tier1.js"),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        partition,
      },
    });

    const main = entry.manifest.entry.main ?? "ui.html";
    const filePath = path.join(entry.installDir, main);
    const params = new URLSearchParams({
      __tameAppId: entry.manifest.id,
      __tameVersion: entry.manifest.version,
      __tameTier: String(entry.manifest.tier),
      __tameDataDir: entry.dataDir,
      __tameLocale: entry.manifest.i18n?.default ?? "ko",
    });

    await win.loadFile(filePath, { search: params.toString() });

    this.windows.set(entry.manifest.id, win);
    win.on("closed", () => {
      this.windows.delete(entry.manifest.id);
    });
    return win;
  }
}
