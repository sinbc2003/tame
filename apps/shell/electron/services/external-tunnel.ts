import { spawn, type ChildProcess } from "node:child_process";

/**
 * P9 단계 4 — 외부 터널 어댑터.
 *
 * 셸은 외부 터널을 직접 관리하지 않는다. 대신 사용자 PC에 cloudflared가
 * 설치돼 있으면 그것을 spawn해서 임시 https URL을 노출한다.
 * cloudflared는 Cloudflare에 가입 없이 사용 가능 (trycloudflare.com 임시 도메인).
 *
 * 미설치 시 detect()는 false 반환 → UI에서 안내.
 */

export interface ExternalTunnelInfo {
  url: string;
  startedAt: number;
}

export class ExternalTunnel {
  private proc: ChildProcess | null = null;
  private url: string | null = null;
  private startedAt = 0;

  isRunning(): boolean {
    return this.proc !== null;
  }

  status(): ExternalTunnelInfo | null {
    if (this.url && this.proc) {
      return { url: this.url, startedAt: this.startedAt };
    }
    return null;
  }

  /** cloudflared가 PATH에 있는지 검사. 30초 타임아웃. */
  async detect(): Promise<{ available: boolean; version?: string }> {
    return new Promise((resolve) => {
      let buf = "";
      let p: ChildProcess;
      try {
        p = spawn("cloudflared", ["--version"], { shell: true, windowsHide: true });
      } catch {
        resolve({ available: false });
        return;
      }
      const timer = setTimeout(() => {
        try { p.kill(); } catch { /* ignore */ }
        resolve({ available: false });
      }, 4000);
      p.stdout?.on("data", (d) => { buf += d.toString(); });
      p.stderr?.on("data", (d) => { buf += d.toString(); });
      p.on("error", () => {
        clearTimeout(timer);
        resolve({ available: false });
      });
      p.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0) {
          const m = buf.match(/cloudflared version (\S+)/);
          resolve({ available: true, version: m ? m[1] : undefined });
        } else {
          resolve({ available: false });
        }
      });
    });
  }

  /**
   * cloudflared로 https://<id>.trycloudflare.com 임시 터널 시작.
   * stdout/stderr에서 URL을 추출해 반환. 30초 안에 못 찾으면 실패.
   */
  async start(localPort: number): Promise<ExternalTunnelInfo> {
    if (this.proc) {
      throw new Error("EXTERNAL_TUNNEL_RUNNING: 이미 외부 터널이 실행 중입니다");
    }
    return new Promise((resolve, reject) => {
      let resolved = false;
      let buf = "";
      const proc = spawn(
        "cloudflared",
        ["tunnel", "--url", `http://localhost:${localPort}`, "--no-autoupdate"],
        { shell: true, windowsHide: true }
      );

      const timer = setTimeout(() => {
        if (resolved) return;
        resolved = true;
        try { proc.kill(); } catch { /* ignore */ }
        reject(new Error("CLOUDFLARED_TIMEOUT: 30초 안에 터널 URL 받지 못함"));
      }, 30_000);

      const onChunk = (chunk: Buffer | string): void => {
        const text = chunk.toString();
        buf += text;
        const m = buf.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
        if (m && !resolved) {
          resolved = true;
          clearTimeout(timer);
          this.proc = proc;
          this.url = m[0];
          this.startedAt = Date.now();
          resolve({ url: this.url, startedAt: this.startedAt });
        }
      };

      proc.stdout?.on("data", onChunk);
      proc.stderr?.on("data", onChunk);
      proc.on("error", (err) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timer);
        reject(new Error(`CLOUDFLARED_FAILED: ${err.message}`));
      });
      proc.on("close", () => {
        if (this.proc === proc) {
          this.proc = null;
          this.url = null;
          this.startedAt = 0;
        }
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.proc) return;
    const p = this.proc;
    this.proc = null;
    this.url = null;
    this.startedAt = 0;
    try { p.kill(); } catch { /* ignore */ }
  }
}
