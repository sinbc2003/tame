import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * 셸 사용자 설정. {userData}/tame.config.json
 *
 * 새 키를 추가할 때는 DEFAULTS에 기본값을 함께 명시 — 기존 설정과 머지.
 */

export interface Settings {
  /** Library 기본 정렬. */
  librarySort: "recent" | "name" | "category";
  /** 앱 실행 후 자동 스크린샷 캡처. */
  autoScreenshot: boolean;
  /** 터널 자동 만료 (분). */
  tunnelTtlMinutes: number;
  /** 부팅 시 라이브러리 새로고침. */
  refreshOnLaunch: boolean;
  /** 부팅 시 라이브러리 첫 항목 자동 선택. */
  autoSelectFirst: boolean;
  /** 텔레메트리 옵트인 (P8 — 현재 미수집). */
  telemetryOptIn: boolean;
  /** 크래시 리포트 옵트인. */
  crashReportOptIn: boolean;
}

const DEFAULTS: Settings = {
  librarySort: "recent",
  autoScreenshot: true,
  tunnelTtlMinutes: 50,
  refreshOnLaunch: true,
  autoSelectFirst: true,
  telemetryOptIn: false,
  crashReportOptIn: false,
};

export class SettingsStore {
  private file: string;
  private cache: Settings = { ...DEFAULTS };
  private loaded = false;

  constructor(userDataDir: string) {
    this.file = path.join(userDataDir, "tame.config.json");
  }

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    if (!existsSync(this.file)) {
      this.cache = { ...DEFAULTS };
      return;
    }
    try {
      const text = await readFile(this.file, "utf8");
      const raw = JSON.parse(text) as Partial<Settings>;
      this.cache = { ...DEFAULTS, ...raw };
    } catch {
      this.cache = { ...DEFAULTS };
    }
  }

  private async save(): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(this.cache, null, 2), "utf8");
  }

  async get(): Promise<Settings> {
    await this.load();
    return { ...this.cache };
  }

  async update(patch: Partial<Settings>): Promise<Settings> {
    await this.load();
    this.cache = { ...this.cache, ...patch };
    await this.save();
    return { ...this.cache };
  }

  async reset(): Promise<Settings> {
    this.cache = { ...DEFAULTS };
    await this.save();
    return { ...this.cache };
  }
}
