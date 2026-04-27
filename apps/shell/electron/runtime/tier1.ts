import { BrowserWindow, session, app } from "electron";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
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

function resolveVendorRoot(pkg: string): string | null {
  try {
    const pkgJson = require.resolve(`${pkg}/package.json`);
    return path.dirname(pkgJson);
  } catch {
    return null;
  }
}

async function stageKatex(installDir: string): Promise<void> {
  const root = resolveVendorRoot("katex");
  if (!root) return;
  const dst = path.join(installDir, ".tame-vendor", "katex");
  if (existsSync(dst)) return;
  await copyDir(path.join(root, "dist"), dst);
}

/**
 * Three.js + OrbitControls만 선택 staging.
 * 전체 examples/jsm/은 ~5MB라 단일 파일들만 복사.
 */
async function stageThree(installDir: string): Promise<void> {
  const root = resolveVendorRoot("three");
  if (!root) return;
  const dst = path.join(installDir, ".tame-vendor", "three");
  if (existsSync(dst)) return;
  await mkdir(dst, { recursive: true });
  // 핵심 파일만
  const files = [
    ["build/three.module.min.js", "three.module.min.js"],
    ["examples/jsm/controls/OrbitControls.js", "OrbitControls.js"],
  ];
  for (const [src, name] of files) {
    const s = path.join(root, src);
    if (existsSync(s)) await copyFile(s, path.join(dst, name));
  }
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
    // Tier 1과 Tier 2 모두 같은 런타임 (BrowserWindow + sandbox + CSP).
    // 차이는 IPC 권한 게이트에서 결정. tier1.ts는 명칭만 유지 (호환).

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

    // KaTeX는 항상 stage. Three.js 등은 manifest.requires 선언 시에만.
    await stageKatex(entry.installDir);
    const requires = entry.manifest.requires ?? [];
    if (requires.includes("three")) {
      await stageThree(entry.installDir);
    }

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

    // 자동 스크린샷: 컨텐츠 렌더 안정화 후 .ea-stage 영역 캡처 → 디스크 저장 → registry 업데이트
    win.webContents.once("did-finish-load", () => {
      setTimeout(() => {
        void this.captureSnapshot(win, entry);
      }, 1200);
    });

    this.windows.set(entry.manifest.id, win);
    win.on("closed", () => {
      this.windows.delete(entry.manifest.id);
    });
    return win;
  }

  private async captureSnapshot(win: BrowserWindow, entry: RegistryEntry): Promise<void> {
    if (win.isDestroyed()) return;
    try {
      // .ea-stage 우선, 없으면 전체 윈도우
      const rect = await win.webContents.executeJavaScript(`
        (() => {
          const el = document.querySelector('.ea-stage') || document.querySelector('.ea-root') || document.body;
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            x: Math.max(0, Math.round(r.x)),
            y: Math.max(0, Math.round(r.y)),
            width: Math.max(1, Math.round(r.width)),
            height: Math.max(1, Math.round(r.height))
          };
        })()
      `).catch(() => null);

      const img = rect && rect.width > 80 && rect.height > 80
        ? await win.webContents.capturePage(rect)
        : await win.webContents.capturePage();

      // 너무 큰 이미지는 리사이즈 (최대 폭 800px 권장)
      const resized = img.getSize().width > 800
        ? img.resize({ width: 800, quality: "good" })
        : img;
      const png = resized.toPNG();
      if (png.length === 0) return;

      const dir = path.join(app.getPath("userData"), "cache", "snapshots");
      await mkdir(dir, { recursive: true });
      const slug = entry.manifest.id.replace(/[^a-z0-9.-]/gi, "_");
      const filePath = path.join(dir, `${slug}.png`);
      await writeFile(filePath, png);

      await this.registry.setSnapshot(entry.manifest.id, filePath);
    } catch {
      // 캡처 실패는 치명적이지 않음 — 다음 실행에서 재시도
    }
  }
}
