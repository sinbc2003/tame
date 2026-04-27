/// <reference types="react" />

interface TameShellAPI {
  library: {
    list(): Promise<unknown[]>;
    install(eduappPath: string): Promise<{ ok: boolean; id?: string; version?: string; error?: string }>;
    installFromBuffer(
      data: ArrayBuffer,
      suggestedName?: string
    ): Promise<{ ok: boolean; id?: string; version?: string; error?: string }>;
    uninstall(id: string): Promise<void>;
    launch(id: string): Promise<void>;
    pickEduapp(): Promise<string | null>;
  };
  shell: {
    version(): Promise<string>;
    openDataDir(id: string): Promise<void>;
  };
  tunnel: {
    start(id: string): Promise<TunnelInfo>;
    stop(): Promise<void>;
    status(): Promise<TunnelInfo | null>;
    detectExternal(): Promise<{ available: boolean; version?: string }>;
    startExternal(): Promise<{ url: string; startedAt: number }>;
    stopExternal(): Promise<void>;
    statusExternal(): Promise<{ url: string; startedAt: number } | null>;
  };
  consent: {
    has(key: string): Promise<boolean>;
    grant(key: string): Promise<void>;
    revoke(key: string): Promise<void>;
    list(): Promise<{ key: string; record: { granted: boolean; at: string } }[]>;
  };
  settings: {
    get(): Promise<Settings>;
    update(patch: Partial<Settings>): Promise<Settings>;
    reset(): Promise<Settings>;
  };
}

interface Settings {
  librarySort: "recent" | "name" | "category";
  autoScreenshot: boolean;
  tunnelTtlMinutes: number;
  refreshOnLaunch: boolean;
  autoSelectFirst: boolean;
  telemetryOptIn: boolean;
  crashReportOptIn: boolean;
}

declare global {
  interface Window {
    tameShell: TameShellAPI;
  }
  interface TunnelInfo {
    url: string;
    lanUrl: string;
    token: string;
    port: number;
    expiresAt: number;
    appId?: string;
  }
}

export {};
