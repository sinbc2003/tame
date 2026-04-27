import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * P9 단계 5 — 권한 동의 저장.
 *
 * 일회성 동의를 디스크에 기록 (사용자가 매번 동의하지 않아도 되도록).
 * 키 형식: "<consentType>:<appId>" → boolean (granted)
 *
 * 현재 사용 케이스:
 *   - "tunnel:<appId>"          — 학생 접속 터널 시작 시 사용자 동의
 *   - "external-tunnel"         — cloudflared 외부 노출 시작 시 사용자 동의
 *   - 향후 Tier 2 권한 (P5)도 같은 메커니즘
 */
export interface ConsentRecord {
  granted: boolean;
  at: string;
}

export class ConsentStore {
  private file: string;
  private cache: Record<string, ConsentRecord> = {};
  private loaded = false;

  constructor(userDataDir: string) {
    this.file = path.join(userDataDir, "consent.json");
  }

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    if (!existsSync(this.file)) return;
    try {
      const text = await readFile(this.file, "utf8");
      this.cache = JSON.parse(text);
    } catch {
      this.cache = {};
    }
  }

  private async save(): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(this.cache, null, 2), "utf8");
  }

  async has(key: string): Promise<boolean> {
    await this.load();
    return this.cache[key]?.granted === true;
  }

  async grant(key: string): Promise<void> {
    await this.load();
    this.cache[key] = { granted: true, at: new Date().toISOString() };
    await this.save();
  }

  async revoke(key: string): Promise<void> {
    await this.load();
    delete this.cache[key];
    await this.save();
  }

  async list(): Promise<{ key: string; record: ConsentRecord }[]> {
    await this.load();
    return Object.entries(this.cache).map(([key, record]) => ({ key, record }));
  }
}
