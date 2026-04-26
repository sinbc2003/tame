import { useCallback, useEffect, useState } from "react";

interface RegistryEntry {
  manifest: {
    id: string;
    name: string;
    version: string;
    shortDescription?: string;
    icon: string;
    tier: 1 | 2;
    category: string;
  };
  installDir: string;
  dataDir: string;
  installedAt: string;
}

interface Props {
  onToast: (kind: "ok" | "error", text: string) => void;
}

export function Library({ onToast }: Props) {
  const [entries, setEntries] = useState<RegistryEntry[]>([]);
  const [query, setQuery] = useState("");

  const refresh = useCallback(async () => {
    try {
      const list = (await window.tameShell.library.list()) as RegistryEntry[];
      setEntries(list);
    } catch (e) {
      onToast("error", `목록 로드 실패: ${(e as Error).message}`);
    }
  }, [onToast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // .eduapp 파일 드래그 앤 드롭
  useEffect(() => {
    function onDrop(e: DragEvent) {
      e.preventDefault();
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      void (async () => {
        for (const f of Array.from(files)) {
          try {
            const buf = await f.arrayBuffer();
            const r = await window.tameShell.library.installFromBuffer(buf, f.name);
            if (!r.ok) onToast("error", `설치 실패: ${r.error ?? "unknown"}`);
            else onToast("ok", `설치 완료: ${r.id}@${r.version}`);
          } catch (err) {
            onToast("error", `설치 실패: ${(err as Error).message}`);
          }
        }
        await refresh();
      })();
    }
    function onDragOver(e: DragEvent) {
      e.preventDefault();
    }
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragover", onDragOver);
    return () => {
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragover", onDragOver);
    };
  }, [onToast, refresh]);

  async function pickAndInstall(): Promise<void> {
    const filePath = await window.tameShell.library.pickEduapp();
    if (!filePath) return;
    const r = await window.tameShell.library.install(filePath);
    if (!r.ok) {
      onToast("error", `설치 실패:\n${r.error ?? "unknown"}`);
    } else {
      onToast("ok", `설치 완료: ${r.id}@${r.version}`);
      await refresh();
    }
  }

  async function launch(id: string): Promise<void> {
    try {
      await window.tameShell.library.launch(id);
    } catch (e) {
      onToast("error", `실행 실패: ${(e as Error).message}`);
    }
  }

  async function uninstall(id: string): Promise<void> {
    if (!confirm(`'${id}'을(를) 제거할까요? (데이터는 보존됩니다)`)) return;
    await window.tameShell.library.uninstall(id);
    await refresh();
  }

  const filtered = entries.filter((e) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return e.manifest.name.toLowerCase().includes(q) || e.manifest.id.toLowerCase().includes(q);
  });

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          placeholder="라이브러리에서 검색…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn" onClick={() => void refresh()}>새로고침</button>
        <button className="btn primary" onClick={() => void pickAndInstall()}>
          + .eduapp 설치
        </button>
      </div>
      <div className="content">
        {filtered.length === 0 ? (
          <div className="empty">
            <h2>라이브러리가 비어있습니다</h2>
            <p>
              .eduapp 파일을 창에 끌어다 놓거나, 우상단의 <b>+ .eduapp 설치</b> 버튼으로 추가하세요.
            </p>
          </div>
        ) : (
          <div className="grid">
            {filtered.map((e) => (
              <div
                key={e.manifest.id}
                className="card"
                onClick={() => void launch(e.manifest.id)}
                onContextMenu={(ev) => {
                  ev.preventDefault();
                  void uninstall(e.manifest.id);
                }}
                title="클릭: 실행 / 우클릭: 제거"
              >
                <div className="icon" style={{ background: "var(--tame-surface-2)" }}>
                  <img
                    src={`file://${e.installDir}/${e.manifest.icon}`}
                    alt=""
                    style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    onError={(ev) => {
                      (ev.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
                <div className="name">{e.manifest.name}</div>
                <div className="desc">{e.manifest.shortDescription ?? e.manifest.id}</div>
                <div className="meta">
                  <span className={`tier-badge tier-${e.manifest.tier}`}>Tier {e.manifest.tier}</span>
                  <span>v{e.manifest.version}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
