import { useState, memo } from "react";
import type { RegistryEntry } from "./types";
import { CATEGORY_LABEL, formatGrade } from "./types";
import { BrandLogo } from "./BrandLogo";

interface Props {
  entry: RegistryEntry | null;
  onLaunch: (id: string) => void;
  onUninstall: (id: string) => void;
  onOpenDataDir: (id: string) => void;
}

type Tab = "snap" | "info" | "manifest";

export const SnapshotPanel = memo(function SnapshotPanel({
  entry,
  onLaunch,
  onUninstall,
  onOpenDataDir,
}: Props): React.ReactElement {
  const [tab, setTab] = useState<Tab>("snap");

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

      <BrandLogo />
    </aside>
  );
});
