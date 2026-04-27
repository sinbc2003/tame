import { dialog, IpcMain, shell as electronShell, app } from "electron";
import type { Registry } from "../packages/registry";
import type { Installer } from "../packages/installer";
import type { Tier1Runner } from "../runtime/tier1";
import type { StudentServer } from "./student-server";
import type { ExternalTunnel } from "./external-tunnel";
import type { ConsentStore } from "./consent";
import type { SettingsStore } from "./settings";

/**
 * Shell 라이브러리 UI ↔ 메인 프로세스 IPC.
 * .eduapp 자체와는 무관 (그쪽은 preload-tier1을 거친 tame:* 채널 사용).
 */
export const LibraryHandlers = {
  register(
    ipc: IpcMain,
    registry: Registry,
    installer: Installer,
    tier1: Tier1Runner,
    tunnel: StudentServer,
    external: ExternalTunnel,
    consent: ConsentStore,
    settings: SettingsStore
  ): void {
    ipc.handle("library:list", () => registry.list());

    ipc.handle("library:install", async (_e, eduappPath: string) => {
      return await installer.installFromFile(eduappPath);
    });

    ipc.handle("library:installFromBuffer", async (_e, data: ArrayBuffer, name?: string) => {
      return await installer.installFromBuffer(Buffer.from(data), name);
    });

    ipc.handle("library:uninstall", async (_e, id: string) => {
      await installer.uninstall(id);
    });

    ipc.handle("library:launch", async (_e, id: string) => {
      const entry = registry.get(id);
      if (!entry) throw new Error(`app not found: ${id}`);
      // Tier 1·2 모두 같은 런타임. 권한 차이는 IPC 게이트에서 처리.
      await tier1.launch(entry);
      await registry.touchLaunch(id);
    });

    ipc.handle("library:pickEduapp", async () => {
      const r = await dialog.showOpenDialog({
        title: ".eduapp 선택",
        filters: [{ name: "TAME .eduapp", extensions: ["eduapp", "zip"] }],
        properties: ["openFile"],
      });
      return r.canceled ? null : r.filePaths[0];
    });

    ipc.handle("shell:version", () => app.getVersion());

    ipc.handle("shell:openDataDir", async (_e, id: string) => {
      const entry = registry.get(id);
      if (entry) await electronShell.openPath(entry.dataDir);
    });

    // P9 단계 2 — 학생 접속 터널
    ipc.handle("tunnel:start", async (_e, id: string) => {
      const entry = registry.get(id);
      if (!entry) throw new Error(`app not found: ${id}`);
      const r = await tunnel.start({ manifest: entry.manifest, installDir: entry.installDir });
      return r;
    });
    ipc.handle("tunnel:stop", async () => {
      await tunnel.stop();
    });
    ipc.handle("tunnel:status", () => {
      return tunnel.status();
    });

    // P9 단계 4 — 외부 터널 (cloudflared)
    ipc.handle("tunnel:detectExternal", async () => {
      return await external.detect();
    });
    ipc.handle("tunnel:startExternal", async () => {
      const local = tunnel.status();
      if (!local) throw new Error("LOCAL_TUNNEL_NOT_RUNNING");
      return await external.start(local.port);
    });
    ipc.handle("tunnel:stopExternal", async () => {
      await external.stop();
    });
    ipc.handle("tunnel:statusExternal", () => {
      return external.status();
    });

    // P9 단계 5 — 권한 동의 저장
    ipc.handle("consent:has", async (_e, key: string) => {
      return await consent.has(key);
    });
    ipc.handle("consent:grant", async (_e, key: string) => {
      await consent.grant(key);
    });
    ipc.handle("consent:revoke", async (_e, key: string) => {
      await consent.revoke(key);
    });
    ipc.handle("consent:list", async () => {
      return await consent.list();
    });

    // 사용자 설정
    ipc.handle("settings:get", async () => {
      return await settings.get();
    });
    ipc.handle("settings:update", async (_e, patch: unknown) => {
      return await settings.update(patch as Partial<import("./settings").Settings>);
    });
    ipc.handle("settings:reset", async () => {
      return await settings.reset();
    });
  },
};
