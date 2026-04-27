import { createServer, type IncomingMessage, type ServerResponse, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { networkInterfaces } from "node:os";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import type { ManifestV1 } from "@tame/manifest";
import type { SharedManager, SharedState } from "./shared-state";

/**
 * P9 단계 1 — 학생 접속용 로컬 HTTP 서버.
 *
 * 교사가 "터널 시작"을 누르면, 메인 프로세스가 작은 http 서버를 띄운다.
 * 같은 와이파이 안의 학생 기기 브라우저가 접속해 .eduapp 정적 자원과
 * tame-browser.js shim을 받아 실행한다.
 *
 * 외부 터널(cloudflared 등)은 별도 — 교사가 수동으로 시작.
 *
 * 단계 1에서는 정적 서빙 + 토큰 검증 + 단순 만료만. shared 모드 WebSocket과
 * 응답 수집은 단계 3에서 추가.
 */

interface SessionInfo {
  manifest: ManifestV1;
  installDir: string;
  audience: "students" | "shared";
  token: string;
  startedAt: number;
  expiresAt: number;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".mjs":  "application/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg":  "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf":  "font/ttf",
  ".otf":  "font/otf",
  ".txt":  "text/plain; charset=utf-8",
};

const DEFAULT_TTL_MS = 50 * 60 * 1000; // 50 분

export class StudentServer {
  private server: Server | null = null;
  private wss: WebSocketServer | null = null;
  private port = 0;
  private session: SessionInfo | null = null;
  private shared: SharedState | null = null;
  private shimPath: string;
  private sharedManager: SharedManager;

  constructor(opts: { shimPath: string; sharedManager: SharedManager }) {
    this.shimPath = opts.shimPath;
    this.sharedManager = opts.sharedManager;
  }

  isRunning(): boolean {
    return this.server !== null;
  }

  /**
   * 새 세션 시작.
   *  - audience: "teacher"인 .eduapp은 거부 (보안)
   *  - 토큰 발급, TTL 설정
   *  - 같은 PC에서 한 번에 하나의 세션만 (단순화)
   */
  async start(opts: {
    manifest: ManifestV1;
    installDir: string;
    ttlMs?: number;
  }): Promise<{ url: string; lanUrl: string; token: string; port: number; expiresAt: number }> {
    if (opts.manifest.audience === undefined || opts.manifest.audience === "teacher") {
      throw new Error("AUDIENCE_TEACHER_ONLY: 이 앱은 학생 접속이 허용되지 않습니다");
    }
    if (opts.manifest.tier !== 1) {
      throw new Error("TIER2_NOT_ALLOWED: 학생 접속은 Tier 1만 허용");
    }
    if (this.server) {
      await this.stop();
    }

    const token = randomBytes(8).toString("base64url");
    const ttl = opts.ttlMs ?? DEFAULT_TTL_MS;
    this.session = {
      manifest: opts.manifest,
      installDir: opts.installDir,
      audience: opts.manifest.audience,
      token,
      startedAt: Date.now(),
      expiresAt: Date.now() + ttl,
    };

    this.shared = this.sharedManager.for(opts.manifest.id);

    return await new Promise((resolve, reject) => {
      const srv = createServer((req, res) => {
        this.handleRequest(req, res).catch((e) => {
          res.statusCode = 500;
          res.end(`internal error: ${(e as Error).message}`);
        });
      });

      // WebSocket: /__tame/ws?t=<token>
      const wss = new WebSocketServer({ noServer: true });
      srv.on("upgrade", (req, sock, head) => {
        try {
          const url = new URL(req.url ?? "/", `http://localhost:${this.port}`);
          if (url.pathname !== "/__tame/ws") {
            sock.destroy();
            return;
          }
          if (url.searchParams.get("t") !== this.session?.token) {
            sock.write("HTTP/1.1 403 Forbidden\r\n\r\n");
            sock.destroy();
            return;
          }
          wss.handleUpgrade(req, sock, head, (ws) => {
            this.attachWs(ws);
          });
        } catch {
          sock.destroy();
        }
      });

      srv.on("error", reject);
      srv.listen(0, "0.0.0.0", () => {
        const addr = srv.address();
        if (typeof addr === "object" && addr) {
          this.server = srv;
          this.wss = wss;
          this.port = addr.port;
          const lanUrl = `http://${pickLanIp()}:${this.port}/?t=${token}`;
          const url = `http://localhost:${this.port}/?t=${token}`;
          resolve({ url, lanUrl, token, port: this.port, expiresAt: this.session!.expiresAt });
        } else reject(new Error("server bound but no address"));
      });
    });
  }

  private attachWs(ws: WebSocket): void {
    const studentId = randomBytes(4).toString("base64url");
    ws.on("message", (data) => {
      if (!this.shared) return;
      let msg: { type?: string; key?: string; value?: unknown; payload?: unknown };
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (msg.type === "subscribe" && typeof msg.key === "string") {
        this.shared.subscribe(ws, msg.key);
      } else if (msg.type === "set" && typeof msg.key === "string") {
        // 학생도 set 가능 (audience: shared 협업 캔버스 등)
        this.shared.set(msg.key, msg.value);
      } else if (msg.type === "submitAnswer") {
        const entry = this.shared.submitAnswer(studentId, msg.payload);
        try {
          ws.send(JSON.stringify({ type: "ack", at: entry.at }));
        } catch { /* ignore */ }
      } else if (msg.type === "ping") {
        try { ws.send(JSON.stringify({ type: "pong" })); } catch { /* ignore */ }
      }
    });
    ws.on("close", () => {
      this.shared?.unsubscribeAll(ws);
    });
    try {
      ws.send(JSON.stringify({ type: "hello", studentId }));
    } catch { /* ignore */ }
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    if (this.wss) {
      for (const ws of this.wss.clients) {
        try { ws.close(); } catch { /* ignore */ }
      }
      this.wss.close();
      this.wss = null;
    }
    await new Promise<void>((resolve) => {
      this.server!.close(() => resolve());
    });
    this.server = null;
    this.session = null;
    this.shared = null;
    this.port = 0;
  }

  status(): null | {
    port: number;
    url: string;
    lanUrl: string;
    expiresAt: number;
    appId: string;
  } {
    if (!this.server || !this.session) return null;
    return {
      port: this.port,
      url: `http://localhost:${this.port}/?t=${this.session.token}`,
      lanUrl: `http://${pickLanIp()}:${this.port}/?t=${this.session.token}`,
      expiresAt: this.session.expiresAt,
      appId: this.session.manifest.id,
    };
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!this.session) {
      res.statusCode = 503;
      return void res.end("no session");
    }
    if (Date.now() > this.session.expiresAt) {
      await this.stop();
      res.statusCode = 410;
      return void res.end("session expired");
    }

    const url = new URL(req.url ?? "/", `http://localhost:${this.port}`);
    const tok = url.searchParams.get("t");
    const isAsset = /\.[a-z0-9]+$/i.test(url.pathname);

    if (!tok && !isAsset) {
      res.statusCode = 401;
      return void res.end("token required");
    }
    if (tok && tok !== this.session.token) {
      res.statusCode = 403;
      return void res.end("invalid token");
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/" || pathname === "") pathname = "/index.html";

    // /__tame/shim.js → 브라우저 SDK shim
    if (pathname === "/__tame/shim.js") {
      return await this.serveFile(this.shimPath, res, "application/javascript; charset=utf-8");
    }
    // /__tame/manifest.json → 매니페스트
    if (pathname === "/__tame/manifest.json") {
      const body = JSON.stringify(this.session.manifest, null, 2);
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      return void res.end(body);
    }
    // index.html은 shim 자동 주입
    if (pathname === "/index.html" || pathname === "/ui.html") {
      const main = this.session.manifest.entry.main ?? "ui.html";
      const filePath = path.join(this.session.installDir, main);
      if (!existsSync(filePath)) {
        res.statusCode = 404;
        return void res.end("entry not found");
      }
      const html = await readFile(filePath, "utf8");
      const injected = injectShim(html, this.session.manifest, this.session.token);
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return void res.end(injected);
    }

    // 그 외 자원은 install dir에서 읽기
    const abs = path.join(this.session.installDir, pathname.replace(/^\//, ""));
    if (!this.isInside(abs, this.session.installDir)) {
      res.statusCode = 403;
      return void res.end("forbidden");
    }
    if (!existsSync(abs)) {
      res.statusCode = 404;
      return void res.end("not found");
    }
    return await this.serveFile(abs, res);
  }

  private async serveFile(abs: string, res: ServerResponse, forcedMime?: string): Promise<void> {
    const st = await stat(abs);
    if (st.isDirectory()) {
      res.statusCode = 404;
      return void res.end("is directory");
    }
    const ext = path.extname(abs).toLowerCase();
    const mime = forcedMime ?? MIME[ext] ?? "application/octet-stream";
    const buf = await readFile(abs);
    res.writeHead(200, { "content-type": mime, "cache-control": "no-store" });
    res.end(buf);
  }

  private isInside(child: string, parent: string): boolean {
    const rel = path.relative(parent, child);
    return !rel.startsWith("..") && !path.isAbsolute(rel);
  }
}

function pickLanIp(): string {
  const ifs = networkInterfaces();
  for (const name of Object.keys(ifs)) {
    for (const i of ifs[name] ?? []) {
      if (i.family === "IPv4" && !i.internal) return i.address;
    }
  }
  return "127.0.0.1";
}

function injectShim(html: string, manifest: ManifestV1, token: string): string {
  const cfg = JSON.stringify({
    appId: manifest.id,
    version: manifest.version,
    tier: manifest.tier,
    locale: manifest.i18n?.default ?? "ko",
    audience: manifest.audience,
    token,
    wsPath: `/__tame/ws?t=${token}`,
  });
  const tag = `<script>window.__tameCfg=${cfg};</script><script src="/__tame/shim.js"></script>`;
  if (html.includes("</head>")) {
    return html.replace("</head>", `${tag}\n</head>`);
  }
  return `${tag}\n${html}`;
}
