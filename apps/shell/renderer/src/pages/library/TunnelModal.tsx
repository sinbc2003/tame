import { useEffect, useRef, useState, memo } from "react";
import QRCode from "qrcode";

interface Props {
  info: TunnelInfo | null;
  appName: string;
  onClose: () => void;
  onStop: () => void;
}

interface ExtState {
  detection: { available: boolean; version?: string } | null;
  externalUrl: string | null;
  starting: boolean;
  error: string | null;
}

export const TunnelModal = memo(function TunnelModal({
  info,
  appName,
  onClose,
  onStop,
}: Props): React.ReactElement | null {
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [remaining, setRemaining] = useState("");
  const [copied, setCopied] = useState<"local" | "lan" | "ext" | null>(null);
  const [ext, setExt] = useState<ExtState>({ detection: null, externalUrl: null, starting: false, error: null });
  const [qrTarget, setQrTarget] = useState<"lan" | "ext">("lan");

  useEffect(() => {
    if (!info || !qrRef.current) return;
    const target = qrTarget === "ext" && ext.externalUrl ? ext.externalUrl + `?t=${info.token}` : info.lanUrl;
    void QRCode.toCanvas(qrRef.current, target, {
      width: 240,
      margin: 1,
      color: { dark: "#3E2C1B", light: "#FFFCF5" },
      errorCorrectionLevel: "M",
    });
  }, [info, qrTarget, ext.externalUrl]);

  // 외부 터널 감지 + 현재 상태 조회
  useEffect(() => {
    if (!info) return;
    void (async () => {
      const [det, st] = await Promise.all([
        window.tameShell.tunnel.detectExternal(),
        window.tameShell.tunnel.statusExternal(),
      ]);
      setExt((s) => ({ ...s, detection: det, externalUrl: st?.url ?? null }));
    })();
  }, [info]);

  async function startExternal(): Promise<void> {
    const granted = await window.tameShell.consent.has("external-tunnel");
    if (!granted) {
      const ok = window.confirm(
        [
          "외부 터널을 시작합니다 (cloudflared).",
          "",
          "이 작업은:",
          "✓ 임시 trycloudflare.com 도메인을 발급받습니다 (계정 불필요)",
          "✓ 학생이 교내망 밖에서도 접속할 수 있습니다",
          "✓ 토큰 인증 + 50분 만료는 그대로 적용됩니다",
          "",
          "주의: HTTPS 외부 노출이므로 만료 전 무단 접속자가 토큰을 가지면 접속 가능. 수업 종료 후 반드시 종료하세요.",
        ].join("\n")
      );
      if (!ok) return;
      await window.tameShell.consent.grant("external-tunnel");
    }
    setExt((s) => ({ ...s, starting: true, error: null }));
    try {
      const r = await window.tameShell.tunnel.startExternal();
      setExt({ detection: ext.detection, externalUrl: r.url, starting: false, error: null });
      setQrTarget("ext");
    } catch (e) {
      setExt((s) => ({ ...s, starting: false, error: (e as Error).message }));
    }
  }

  async function stopExternal(): Promise<void> {
    await window.tameShell.tunnel.stopExternal();
    setExt({ ...ext, externalUrl: null });
    setQrTarget("lan");
  }

  useEffect(() => {
    if (!info) return;
    const update = (): void => {
      const ms = info.expiresAt - Date.now();
      if (ms <= 0) {
        setRemaining("만료됨");
        return;
      }
      const m = Math.floor(ms / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      setRemaining(`${m}분 ${String(s).padStart(2, "0")}초 남음`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [info]);

  if (!info) return null;

  async function copy(text: string, kind: "local" | "lan" | "ext"): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="tm-overlay" onClick={onClose}>
      <div className="tm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tm-head">
          <div>
            <div className="tm-title">학생 접속 터널</div>
            <div className="tm-subtitle">{appName}</div>
          </div>
          <button className="tm-x" onClick={onClose} aria-label="닫기">
            ×
          </button>
        </div>

        <div className="tm-body">
          <div className="tm-qr-wrap">
            <canvas ref={qrRef} className="tm-qr" />
            <div className="tm-qr-caption">QR (LAN URL)</div>
          </div>

          <div className="tm-urls">
            <div className="tm-url-row">
              <span className="tm-label">
                <input
                  type="radio"
                  checked={qrTarget === "lan"}
                  onChange={() => setQrTarget("lan")}
                  style={{ marginRight: 4 }}
                />
                교실 LAN
              </span>
              <code className="tm-url">{info.lanUrl}</code>
              <button className="tm-copy" onClick={() => void copy(info.lanUrl, "lan")}>
                {copied === "lan" ? "복사됨" : "복사"}
              </button>
            </div>
            <div className="tm-url-row">
              <span className="tm-label">로컬</span>
              <code className="tm-url">{info.url}</code>
              <button className="tm-copy" onClick={() => void copy(info.url, "local")}>
                {copied === "local" ? "복사됨" : "복사"}
              </button>
            </div>

            {ext.detection?.available && ext.externalUrl && (
              <div className="tm-url-row">
                <span className="tm-label">
                  <input
                    type="radio"
                    checked={qrTarget === "ext"}
                    onChange={() => setQrTarget("ext")}
                    style={{ marginRight: 4 }}
                  />
                  외부 (HTTPS)
                </span>
                <code className="tm-url">{ext.externalUrl}?t={info.token}</code>
                <button className="tm-copy" onClick={() => void copy(`${ext.externalUrl}?t=${info.token}`, "ext")}>
                  {copied === "ext" ? "복사됨" : "복사"}
                </button>
              </div>
            )}
          </div>

          <div className="tm-ext">
            {ext.detection === null && <span className="tm-ext-label">cloudflared 감지 중…</span>}
            {ext.detection && !ext.detection.available && (
              <span className="tm-ext-label tm-ext-missing">
                cloudflared 미설치 — 교내망 접속만 가능합니다.{" "}
                <a
                  href="https://developers.cloudflare.com/cloudflared/downloads/"
                  onClick={(e) => {
                    e.preventDefault();
                    /* electron shell.openExternal는 별도 API 필요 — 여기서는 텍스트만 */
                  }}
                >
                  설치 방법
                </a>
              </span>
            )}
            {ext.detection?.available && !ext.externalUrl && (
              <button
                className="tm-btn"
                disabled={ext.starting}
                onClick={() => void startExternal()}
              >
                {ext.starting ? "외부 터널 시작 중…" : `🌐 외부 노출 (cloudflared ${ext.detection.version ?? ""})`}
              </button>
            )}
            {ext.detection?.available && ext.externalUrl && (
              <button className="tm-btn dangerish" onClick={() => void stopExternal()}>
                외부 터널 종료
              </button>
            )}
            {ext.error && <span className="tm-ext-error">⚠ {ext.error}</span>}
          </div>

          <div className="tm-info">
            <div className="tm-row">
              <span className="tm-label">포트</span>
              <code>{info.port}</code>
            </div>
            <div className="tm-row">
              <span className="tm-label">남은 시간</span>
              <code className={remaining === "만료됨" ? "tm-expired" : ""}>{remaining}</code>
            </div>
            <div className="tm-row">
              <span className="tm-label">토큰</span>
              <code className="tm-mini">{info.token}</code>
            </div>
          </div>

          <p className="tm-note">
            학생들은 위 URL 또는 QR로 접속합니다. 터널은 50분 후 자동 종료되며, 같은 와이파이에서만
            접근 가능합니다. 외부 인터넷 노출이 필요하면 별도로 cloudflared 또는 ngrok을 실행하세요.
          </p>

          <div className="tm-actions">
            <button className="tm-btn" onClick={onClose}>
              백그라운드 실행
            </button>
            <button className="tm-btn primary" onClick={onStop}>
              터널 종료
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
