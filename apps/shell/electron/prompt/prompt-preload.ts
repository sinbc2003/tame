import { contextBridge, ipcRenderer } from "electron";

interface PromptOpts {
  title?: string;
  message?: string;
  placeholder?: string;
  defaultValue?: string;
  multiline?: boolean;
}

const params = new URLSearchParams(window.location?.search ?? "");
const promptId = params.get("__id") ?? "";
const optsRaw = params.get("__opts") ?? "{}";
let opts: PromptOpts = {};
try {
  opts = JSON.parse(optsRaw);
} catch {
  opts = {};
}

contextBridge.exposeInMainWorld("tamePrompt", {
  getOpts: (): PromptOpts => opts,
  submit: (value: string): void => {
    ipcRenderer.send("tame:prompt:result", { id: promptId, value });
  },
  cancel: (): void => {
    ipcRenderer.send("tame:prompt:result", { id: promptId, value: null });
  },
});

declare global {
  interface Window {
    tamePrompt: {
      getOpts(): PromptOpts;
      submit(value: string): void;
      cancel(): void;
    };
  }
}
