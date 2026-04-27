import { useEffect, useRef, useState, memo } from "react";
import QRCode from "qrcode";

interface Props {
  info: TunnelInfo | null;
  appName: string;
  onClose: () => void;
  onStop: () => void;
}

export const TunnelModal = memo(function TunnelModal({
  info,
  appName,
  onClose,
  onStop,
}: Props): React.ReactElement | null {
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [remaining, setRemaining] = useState("");
  const [copied, setCopied] = useState<"local" | "lan" | null>(null);

  useEffect(() => {
    if (!info || !qrRef.current) return;
    void QRCode.toCanvas(qrRef.current, info.lanUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#3E2C1B", light: "#FFFCF5" },
      errorCorrectionLevel: "M",
    });
  }, [info]);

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

  async function copy(text: string, kind: "local" | "lan"): Promise<void> {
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
              <span className="tm-label">교실 LAN</span>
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
