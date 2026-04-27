import { app, BrowserWindow, ipcMain, dialog, shell } from "electron";
import path from "node:path";
import { Registry } from "./packages/registry";
import { Installer } from "./packages/installer";
import { LibraryHandlers } from "./services/library-ipc";
import { Tier1Runner } from "./runtime/tier1";
import { fsHandlers, dialogHandlers, storageHandlers, manifestHandler, sharedHandlers } from "./services/sdk-ipc";
import { tier2Handlers } from "./services/tier2-ipc";
import { StudentServer } from "./services/student-server";
import { SharedManager } from "./services/shared-state";
import { ExternalTunnel } from "./services/external-tunnel";
import { ConsentStore } from "./services/consent";
import { SettingsStore } from "./services/settings";
import { AutoUpdater } from "./services/auto-updater";

const isDev = process.env.TAME_DEV === "1";
const RENDERER_URL = "http://localhost:5173";

let shellWindow: BrowserWindow | null = null;
let registry: Registry;
let installer: Installer;
let tier1Runner: Tier1Runner;
let studentServer: StudentServer;
let sharedManager: SharedManager;
let externalTunnel: ExternalTunnel;
let consent: ConsentStore;
let settings: SettingsStore;

async function createShellWindow(): Promise<BrowserWindow> {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "TAME",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  if (isDev) {
    await win.loadURL(RENDERER_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    await win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
  return win;
}

app.whenReady().then(async () => {
  const userDataDir = app.getPath("userData");
  registry = await Registry.load(userDataDir);
  installer = new Installer(userDataDir, registry);
  tier1Runner = new Tier1Runner(userDataDir, registry);

  sharedManager = new SharedManager();
  studentServer = new StudentServer({
    shimPath: path.join(__dirname, "../student-shim/tame-browser.js"),
    sharedManager,
  });
  externalTunnel = new ExternalTunnel();
  consent = new ConsentStore(userDataDir);
  settings = new SettingsStore(userDataDir);

  // IPC handlers (Shell-side)
  LibraryHandlers.register(ipcMain, registry, installer, tier1Runner, studentServer, externalTunnel, consent, settings);

  // SDK IPC handlers (called from Tier 1 BrowserWindows via preload)
  fsHandlers(ipcMain);
  dialogHandlers(ipcMain);
  storageHandlers(ipcMain, userDataDir);
  manifestHandler(ipcMain, registry);
  sharedHandlers(ipcMain, sharedManager);
  tier2Handlers(ipcMain, registry, consent);

  shellWindow = await createShellWindow();

  // 자동 업데이트 검사 (publish 채널 미설정 시 무해히 실패)
  if (!isDev) {
    const updater = new AutoUpdater({
      shellWindow: () => shellWindow,
      settings,
    });
    void updater.startupCheck();
  }

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      shellWindow = await createShellWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// Global navigation lockdown — Tier 1 windows must not navigate outside themselves.
app.on("web-contents-created", (_e, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    if (isDev && url.startsWith(RENDERER_URL)) return;
    event.preventDefault();
  });
});

export { dialog };
