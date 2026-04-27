import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { ManifestV1 } from "@tame/manifest";

/**
 * 설치된 .eduapp들의 인덱스. {userData}/registry.json에 저장.
 * 권위 출처: TAME 개발자 명세서 §2.5
 */
export interface RegistryEntry {
  manifest: ManifestV1;
  installDir: string;
  dataDir: string;
  installedAt: string;
  lastLaunchedAt?: string;
  /** 자동 캡처된 스크린샷 PNG 절대 경로 (있으면 우선 사용). */
  snapshotPath?: string;
  snapshotAt?: string;
}

interface RegistryState {
  version: 1;
  apps: Record<string, RegistryEntry>;
}

export class Registry {
  private state: RegistryState;
  private file: string;

  private constructor(file: string, state: RegistryState) {
    this.file = file;
    this.state = state;
  }

  static async load(userDataDir: string): Promise<Registry> {
    await mkdir(userDataDir, { recursive: true });
    await mkdir(path.join(userDataDir, "apps"), { recursive: true });
    await mkdir(path.join(userDataDir, "data"), { recursive: true });
    await mkdir(path.join(userDataDir, "logs"), { recursive: true });

    const file = path.join(userDataDir, "registry.json");
    if (!existsSync(file)) {
      return new Registry(file, { version: 1, apps: {} });
    }
    try {
      const txt = await readFile(file, "utf8");
      const state = JSON.parse(txt) as RegistryState;
      return new Registry(file, state);
    } catch {
      return new Registry(file, { version: 1, apps: {} });
    }
  }

  private async save(): Promise<void> {
    await writeFile(this.file, JSON.stringify(this.state, null, 2), "utf8");
  }

  list(): RegistryEntry[] {
    return Object.values(this.state.apps).sort((a, b) => {
      const at = a.lastLaunchedAt ?? a.installedAt;
      const bt = b.lastLaunchedAt ?? b.installedAt;
      return bt.localeCompare(at);
    });
  }

  get(id: string): RegistryEntry | null {
    return this.state.apps[id] ?? null;
  }

  async upsert(entry: RegistryEntry): Promise<void> {
    this.state.apps[entry.manifest.id] = entry;
    await this.save();
  }

  async touchLaunch(id: string): Promise<void> {
    const e = this.state.apps[id];
    if (!e) return;
    e.lastLaunchedAt = new Date().toISOString();
    await this.save();
  }

  async setSnapshot(id: string, snapshotPath: string): Promise<void> {
    const e = this.state.apps[id];
    if (!e) return;
    e.snapshotPath = snapshotPath;
    e.snapshotAt = new Date().toISOString();
    await this.save();
  }

  async remove(id: string): Promise<void> {
    delete this.state.apps[id];
    await this.save();
  }
}
