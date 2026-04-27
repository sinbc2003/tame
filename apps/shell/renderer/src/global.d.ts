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
  };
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
