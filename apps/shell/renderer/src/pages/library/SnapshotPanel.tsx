import { useState, useEffect, memo } from "react";
import type { RegistryEntry } from "./types";
import { CATEGORY_LABEL, formatGrade } from "./types";
import { BrandLogo } from "./BrandLogo";
import { TunnelModal } from "./TunnelModal";

interface Props {
  entry: RegistryEntry | null;
  onLaunch: (id: string) => void;
  onUninstall: (id: string) => void;
  onOpenDataDir: (id: string) => void;
  onToast: (kind: "ok" | "error", text: string) => void;
}

type Tab = "snap" | "info" | "manifest";

export const SnapshotPanel = memo(function SnapshotPanel({
  entry,
  onLaunch,
  onUninstall,
  onOpenDataDir,
  onToast,
}: Props): React.ReactElement {
  const [tab, setTab] = useState<Tab>("snap");
  const [tunnel, setTunnel] = useState<TunnelInfo | null>(null);
  const [showModal, setShowModal] = useState(false);

  // 다른 앱으로 전환되면 터널 상태 갱신 (현재 실행 중인지 확인)
  useEffect(() => {
    let alive = true;
    void (async () => {
      const s = await window.tameShell.tunnel.status();
      if (alive) setTunnel(s);
    })();
    return () => {
      alive = false;
    };
  }, [entry?.manifest.id]);

  async function startTunnel(): Promise<void> {
    if (!entry) return;
    try {
      const info = await window.tameShell.tunnel.start(entry.manifest.id);
      setTunnel(info);
      setShowModal(true);
      onToast("ok", `터널 시작: ${info.lanUrl}`);
    } catch (e) {
      onToast("error", `터널 시작 실패: ${(e as Error).message}`);
    }
  }

  async function stopTunnel(): Promise<void> {
    try {
      await window.tameShell.tunnel.stop();
      setTunnel(null);
      setShowModal(false);
      onToast("ok", "터널 종료됨");
    } catch (e) {
      onToast("error", `터널 종료 실패: ${(e as Error).message}`);
    }
  }

  if (!entry) {
    return (
      <aside className="snap">
        <div className="snap-empty">앱을 선택하세요</div>
        <BrandLogo />
      </aside>
    );
  }

  const m = entry.manifest;
  const c = m.curriculum;
  const audience = m.audience ?? "teacher";
  const tunnelable = audience !== "teacher" && m.tier === 1;
  const isTunnelForThisApp = tunnel !== null && tunnel.appId === m.id;

  return (
    <aside className="snap">
      <div className="snap-tabs">
        {(["snap", "info", "manifest"] as const).map((t) => (
          <button
            key={t}
            className={tab === t ? "tab-active" : ""}
            onClick={() => setTab(t)}
          >
            {t === "snap" ? "Snapshot" : t === "info" ? "Info" : "Manifest"}
          </button>
        ))}
      </div>

      {tab === "snap" && (
        <div className="snap-img">
          <img
            src={`file:///${entry.installDir.replace(/\\/g, "/")}/${m.icon}`}
            alt={m.name}
            onError={(ev) => ((ev.target as HTMLImageElement).style.display = "none")}
          />
          <div className="snap-caption">{m.name}</div>
        </div>
      )}

      {tab === "info" && (
        <div className="snap-info">
          <h3>{m.name}</h3>
          <div className="kv">
            <span>ID</span>
            <code>{m.id}</code>
          </div>
          <div className="kv">
            <span>버전</span>
            <code>v{m.version}</code>
          </div>
          <div className="kv">
            <span>작성자</span>
            <span>{m.author?.name ?? "—"}</span>
          </div>
          {c && (
            <>
              <div className="kv">
                <span>학년</span>
                <span>{formatGrade(c.level, c.grade)}</span>
              </div>
              {c.majorUnit && (
                <div className="kv">
                  <span>단원</span>
                  <span>
                    {c.majorUnit}
                    {c.minorUnit && ` · ${c.minorUnit}`}
                  </span>
                </div>
              )}
            </>
          )}
          <div className="kv">
            <span>카테고리</span>
            <span>{CATEGORY_LABEL[m.category] ?? m.category}</span>
          </div>
          <div className="kv">
            <span>Tier</span>
            <span>
              <span className={`tier tier-${m.tier}`}>{m.tier}</span>{" "}
              {m.tier === 1 ? "샌드박스" : "권한 필요"}
            </span>
          </div>
          {m.shortDescription && <p className="snap-short">{m.shortDescription}</p>}
          {m.description && <p className="snap-desc">{m.description}</p>}
          {m.tags && m.tags.length > 0 && (
            <div className="snap-tags">
              {m.tags.map((t) => (
                <span key={t} className="snap-tag">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "manifest" && (
        <pre className="snap-manifest">{JSON.stringify(m, null, 2)}</pre>
      )}

      <div className="snap-actions">
        <button className="btn primary" onClick={() => onLaunch(m.id)}>
          ▶ 실행 (Enter)
        </button>
        <button className="btn" onClick={() => onOpenDataDir(m.id)}>
          데이터 폴더
        </button>
        <button className="btn dangerish" onClick={() => onUninstall(m.id)}>
          제거
        </button>
      </div>

      {tunnelable && (
        <div className="snap-tunnel">
          {isTunnelForThisApp ? (
            <>
              <button className="btn primary tunnel-active" onClick={() => setShowModal(true)}>
                🟢 터널 실행 중 — URL 보기
              </button>
              <button className="btn dangerish" onClick={() => void stopTunnel()}>
                종료
              </button>
            </>
          ) : (
            <button className="btn tunnel-start" onClick={() => void startTunnel()}>
              📡 학생 접속 터널 시작
            </button>
          )}
          <div className="tunnel-hint">audience: {audience}</div>
        </div>
      )}

      <BrandLogo />

      {showModal && (
        <TunnelModal
          info={isTunnelForThisApp ? tunnel : null}
          appName={m.name}
          onClose={() => setShowModal(false)}
          onStop={() => void stopTunnel()}
        />
      )}
    </aside>
  );
});
