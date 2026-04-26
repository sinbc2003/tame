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
}

declare global {
  interface Window {
    tameShell: TameShellAPI;
  }
}

export {};
