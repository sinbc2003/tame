import { autoUpdater } from "electron-updater";
import type { BrowserWindow } from "electron";
import type { SettingsStore } from "./settings";

/**
 * P4 — 자동 업데이트 (electron-updater).
 *
 * 동작:
 *   - 부팅 시 1회 검사 (사용자 옵트아웃 가능)
 *   - 새 버전 발견 → 알림 (라이브러리 토스트로 통지 — IPC)
 *   - 사용자가 동의하면 다운로드 → 다음 부팅 시 적용
 *
 * 채널: GitHub Releases 사용 권장 (electron-builder publish 설정 시).
 *  현재 v0.1 — publish 채널 미설정. 인프라만 준비 완료.
 *  v1.0 정식 릴리스 시 GitHub Releases / S3 publish 채널 활성화.
 */

interface AutoUpdaterOptions {
  shellWindow: () => BrowserWindow | null;
  settings: SettingsStore;
}

export class AutoUpdater {
  private opts: AutoUpdaterOptions;
  private started = false;

  constructor(opts: AutoUpdaterOptions) {
    this.opts = opts;
  }

  async startupCheck(): Promise<void> {
    if (this.started) return;
    this.started = true;

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    // 이벤트 → 라이브러리 UI 토스트로 전달
    autoUpdater.on("update-available", (info) => {
      this.send("toast", {
        kind: "ok",
        text: `새 버전 v${info.version} 발견 — 다운로드하시겠습니까? (설정에서 자동 적용 토글 가능)`,
      });
      this.send("update:available", info);
    });
    autoUpdater.on("update-not-available", () => {
      this.send("update:current", null);
    });
    autoUpdater.on("error", (err) => {
      // 정식 publish 채널 미설정 시 항상 에러 — 조용히 무시
      this.send("update:error", err.message);
    });
    autoUpdater.on("download-progress", (p) => {
      this.send("update:progress", { percent: p.percent });
    });
    autoUpdater.on("update-downloaded", (info) => {
      this.send("toast", {
        kind: "ok",
        text: `v${info.version} 다운로드 완료 — 다음 시작 시 자동 적용됩니다`,
      });
      this.send("update:ready", info);
    });

    try {
      await autoUpdater.checkForUpdates();
    } catch (e) {
      // publish 채널 미설정 시 정상적으로 실패 — 무시
      void e;
    }
  }

  private send(channel: string, payload: unknown): void {
    const win = this.opts.shellWindow();
    if (!win || win.isDestroyed()) return;
    win.webContents.send(`auto-updater:${channel}`, payload);
  }

  async downloadAndInstall(): Promise<void> {
    try {
      await autoUpdater.downloadUpdate();
    } catch (e) {
      this.send("update:error", (e as Error).message);
    }
  }
}
