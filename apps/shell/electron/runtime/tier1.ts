import { BrowserWindow, session } from "electron";
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { Registry, RegistryEntry } from "../packages/registry";

async function copyDir(src: string, dst: string): Promise<void> {
  if (!existsSync(src)) return;
  await mkdir(dst, { recursive: true });
  const entries = await readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) await copyDir(s, d);
    else await copyFile(s, d);
  }
}

function resolveKatexDist(): string | null {
  try {
    const pkg = require.resolve("katex/package.json");
    return path.join(path.dirname(pkg), "dist");
  } catch {
    return null;
  }
}

let katexStaged = false;
async function stageKatex(installDir: string): Promise<void> {
  const src = resolveKatexDist();
  if (!src) return;
  const dst = path.join(installDir, ".tame-vendor", "katex");
  if (existsSync(dst)) return;
  await copyDir(src, dst);
  katexStaged = true;
}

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

    // 모든 Tier 1 .eduapp이 KaTeX를 자유롭게 쓸 수 있도록, 설치 디렉토리에
    // KaTeX 자산을 stage한다 (.tame-vendor/katex/). HTML에서:
    //   <link rel="stylesheet" href=".tame-vendor/katex/katex.min.css" />
    //   <script defer src=".tame-vendor/katex/katex.min.js"></script>
    await stageKatex(entry.installDir);

    const isAuto = entry.manifest.ui?.mode === "auto";
    const params = new URLSearchParams({
      __tameAppId: entry.manifest.id,
      __tameVersion: entry.manifest.version,
      __tameTier: String(entry.manifest.tier),
      __tameDataDir: entry.dataDir,
      __tameLocale: entry.manifest.i18n?.default ?? "ko",
    });

    if (isAuto) {
      // ui.mode === "auto" → auto-form 템플릿을 .eduapp 디렉토리에 stage
      // (same-origin 보장, CSP script-src 'self'가 logic 스크립트를 허용)
      const stageDir = path.join(entry.installDir, ".tame-auto");
      await mkdir(stageDir, { recursive: true });
      const tmplSrc = path.join(__dirname, "../auto-form");
      await copyFile(path.join(tmplSrc, "auto-form.html"), path.join(stageDir, "auto-form.html"));
      await copyFile(path.join(tmplSrc, "auto-form.js"), path.join(stageDir, "auto-form.js"));

      const logicRel = entry.manifest.entry.logic ?? "main.js";
      params.set("__tameLogicSrc", `../${logicRel.replace(/\\/g, "/")}`);

      await win.loadFile(path.join(stageDir, "auto-form.html"), { search: params.toString() });
    } else {
      const main = entry.manifest.entry.main ?? "ui.html";
      const filePath = path.join(entry.installDir, main);
      await win.loadFile(filePath, { search: params.toString() });
    }

    this.windows.set(entry.manifest.id, win);
    win.on("closed", () => {
      this.windows.delete(entry.manifest.id);
    });
    return win;
  }
}
