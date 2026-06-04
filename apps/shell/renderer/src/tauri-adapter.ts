/**
 * Tauri ↔ Renderer 어댑터.
 *
 * 기존 Renderer 코드는 Electron preload가 노출한 `window.tameShell.*`을 사용한다.
 * Tauri 빌드에선 preload가 없고, 대신 `@tauri-apps/api/core`의 invoke를 쓴다.
 * 이 모듈이 두 환경의 차이를 흡수한다.
 *
 * 적용: main.tsx에서 `import "./tauri-adapter"`로 한 번 import (side-effect).
 *      Tauri 환경(window.__TAURI__ 존재)이면 window.tameShell을 채움.
 *      Electron 환경이면 아무 일도 안 함 (기존 preload 그대로).
 */

interface TauriCore {
  invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

declare global {
  interface Window {
    __TAURI__?: { core: TauriCore };
  }
}

const tauri = (): TauriCore | null => window.__TAURI__?.core ?? null;
const inv = <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
  const t = tauri();
  if (!t) return Promise.reject(new Error("Tauri not ready"));
  return t.invoke<T>(cmd, args);
};

if (tauri() && !window.tameShell) {
  console.log("[tauri-adapter] window.tameShell 주입 중");

  // 첫 list 호출 시 seed 한 번 실행 (Renderer 초기 useEffect 시점에 examples 자동 설치)
  let seedPromise: Promise<unknown> | null = null;
  const ensureSeeded = () => {
    if (!seedPromise) {
      seedPromise = inv("seed_examples_if_empty").then((r) => {
        console.log("[tauri-adapter] seed 결과:", r);
        return r;
      }).catch((e) => {
        console.error("[tauri-adapter] seed 실패:", e);
      });
    }
    return seedPromise;
  };

  window.tameShell = {
    library: {
      list: async () => {
        await ensureSeeded();
        return inv("list_apps");
      },
      install: (eduappPath: string) =>
        inv("install_from_path", { path: eduappPath }),
      installFromBuffer: async () => ({
        ok: false,
        error: "Tauri: installFromBuffer는 dev 모드에서 미구현. Phase 4 예정 (UI에서 buffer를 임시 파일로 쓰고 install_from_path 호출하는 wrapper).",
      }),
      uninstall: (id: string) => inv("uninstall", { id, keepData: true }),
      launch: (id: string) => inv("launch", { id }),
      pickEduapp: () => inv("pick_eduapp"),
    },
    shell: {
      version: () =>
        inv<string>("ping").then((s) => s.replace(/^.*@/, "")),
      openDataDir: (id: string) => inv("open_data_dir", { id }),
    },
    tunnel: {
      start: () =>
        Promise.reject(new Error("Tier 2 학생 터널 — Phase 4 예정")),
      stop: () => Promise.resolve(),
      status: () => Promise.resolve(null),
      detectExternal: () => Promise.resolve({ available: false }),
      startExternal: () =>
        Promise.reject(new Error("외부 터널 — Phase 4 예정")),
      stopExternal: () => Promise.resolve(),
      statusExternal: () => Promise.resolve(null),
    },
    consent: {
      has: (key: string) => inv("consent_has", { key }),
      grant: (key: string) => inv("consent_grant", { key }),
      revoke: (key: string) => inv("consent_revoke", { key }),
      list: () => Promise.resolve([]),
    },
    settings: {
      get: async () => normalizeSettings(await inv("settings_get")),
      update: async (patch: Partial<Settings>) =>
        normalizeSettings(
          await inv("settings_update", { patch: snakeify(patch) })
        ),
      reset: async () =>
        normalizeSettings(await inv("settings_update", { patch: {} })),
    },
  } as TameShellAPI;

}

/** Rust snake_case → JS camelCase 매핑. */
function normalizeSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    librarySort: (r.library_sort ?? "recent") as Settings["librarySort"],
    autoScreenshot: Boolean(r.auto_screenshot ?? false),
    tunnelTtlMinutes: Number(r.tunnel_ttl_minutes ?? 50),
    refreshOnLaunch: Boolean(r.refresh_on_launch ?? false),
    autoSelectFirst: Boolean(r.auto_select_first ?? true),
    telemetryOptIn: Boolean(r.telemetry_opt_in ?? false),
    crashReportOptIn: Boolean(r.crash_report_opt_in ?? false),
  };
}

function snakeify(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)] = v;
  }
  return out;
}

export {};
