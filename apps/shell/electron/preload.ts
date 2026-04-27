import { contextBridge, ipcRenderer } from "electron";

/**
 * Shell preload — 라이브러리 UI(React 렌더러)에 노출되는 IPC 게이트.
 * .eduapp Tier 1 BrowserWindow는 별도 preload-tier1.cjs를 사용한다.
 */

contextBridge.exposeInMainWorld("tameShell", {
  library: {
    list: () => ipcRenderer.invoke("library:list"),
    install: (eduappPath: string) => ipcRenderer.invoke("library:install", eduappPath),
    installFromBuffer: (data: ArrayBuffer, suggestedName?: string) =>
      ipcRenderer.invoke("library:installFromBuffer", data, suggestedName),
    uninstall: (id: string) => ipcRenderer.invoke("library:uninstall", id),
    launch: (id: string) => ipcRenderer.invoke("library:launch", id),
    pickEduapp: () => ipcRenderer.invoke("library:pickEduapp"),
  },
  shell: {
    version: () => ipcRenderer.invoke("shell:version"),
    openDataDir: (id: string) => ipcRenderer.invoke("shell:openDataDir", id),
  },
  tunnel: {
    start: (id: string) => ipcRenderer.invoke("tunnel:start", id),
    stop: () => ipcRenderer.invoke("tunnel:stop"),
    status: () => ipcRenderer.invoke("tunnel:status"),
    detectExternal: () => ipcRenderer.invoke("tunnel:detectExternal"),
    startExternal: () => ipcRenderer.invoke("tunnel:startExternal"),
    stopExternal: () => ipcRenderer.invoke("tunnel:stopExternal"),
    statusExternal: () => ipcRenderer.invoke("tunnel:statusExternal"),
  },
  consent: {
    has: (key: string) => ipcRenderer.invoke("consent:has", key),
    grant: (key: string) => ipcRenderer.invoke("consent:grant", key),
    revoke: (key: string) => ipcRenderer.invoke("consent:revoke", key),
    list: () => ipcRenderer.invoke("consent:list"),
  },
  settings: {
    get: () => ipcRenderer.invoke("settings:get"),
    update: (patch: Record<string, unknown>) => ipcRenderer.invoke("settings:update", patch),
    reset: () => ipcRenderer.invoke("settings:reset"),
  },
});

declare global {
  interface Window {
    tameShell: {
      library: {
        list(): Promise<unknown[]>;
        install(eduappPath: string): Promise<{ ok: boolean; id?: string; error?: string }>;
        installFromBuffer(
          data: ArrayBuffer,
          suggestedName?: string
        ): Promise<{ ok: boolean; id?: string; error?: string }>;
        uninstall(id: string): Promise<void>;
        launch(id: string): Promise<void>;
        pickEduapp(): Promise<string | null>;
      };
      shell: {
        version(): Promise<string>;
        openDataDir(id: string): Promise<void>;
      };
    };
  }
}
