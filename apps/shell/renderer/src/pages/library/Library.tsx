import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./styles.css";
import type { RegistryEntry, FilterState } from "./types";
import { emptyFilter } from "./types";
import { useFilteredApps } from "./useFilteredApps";
import { CategoryTree } from "./CategoryTree";
import { AppTable } from "./AppTable";
import { SnapshotPanel } from "./SnapshotPanel";
import { StatusBar } from "./StatusBar";

interface Props {
  onToast: (kind: "ok" | "error", text: string) => void;
}

/**
 * MAME 스타일 3패널 라이브러리.
 *   좌(트리) · 중(테이블) · 우(스냅샷+브랜드) + 상단 검색 + 하단 상태바.
 */
export function Library({ onToast }: Props): React.ReactElement {
  const [entries, setEntries] = useState<RegistryEntry[]>([]);
  const [filter, setFilter] = useState<FilterState>(emptyFilter);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { filtered, buckets, total } = useFilteredApps(entries, filter, search);

  const selectedEntry = useMemo(() => {
    if (filtered.length === 0) return null;
    if (selectedId) {
      const found = filtered.find((e) => e.manifest.id === selectedId);
      if (found) return found;
    }
    return filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (selectedEntry && selectedEntry.manifest.id !== selectedId) {
      setSelectedId(selectedEntry.manifest.id);
    }
  }, [selectedEntry, selectedId]);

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

  const launch = useCallback(
    async (id: string) => {
      try {
        await window.tameShell.library.launch(id);
      } catch (e) {
        onToast("error", `실행 실패: ${(e as Error).message}`);
      }
    },
    [onToast]
  );

  const uninstall = useCallback(
    async (id: string) => {
      if (!confirm(`'${id}' 을(를) 제거할까요? (데이터는 보존됩니다)`)) return;
      await window.tameShell.library.uninstall(id);
      await refresh();
    },
    [refresh]
  );

  const openDataDir = useCallback(async (id: string) => {
    await window.tameShell.shell.openDataDir(id);
  }, []);

  const installFromBuffer = useCallback(
    async (file: File): Promise<void> => {
      const buf = await file.arrayBuffer();
      const r = await window.tameShell.library.installFromBuffer(buf, file.name);
      if (!r.ok) onToast("error", `설치 실패: ${r.error ?? "unknown"}`);
      else onToast("ok", `설치 완료: ${r.id}@${r.version}`);
    },
    [onToast]
  );

  // 드래그 앤 드롭
  useEffect(() => {
    function onDrop(e: DragEvent): void {
      e.preventDefault();
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      void (async () => {
        for (const f of Array.from(files)) await installFromBuffer(f);
        await refresh();
      })();
    }
    function onDragOver(e: DragEvent): void {
      e.preventDefault();
    }
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragover", onDragOver);
    return () => {
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragover", onDragOver);
    };
  }, [installFromBuffer, refresh]);

  // 키보드 — 화살표 / Enter / 슬래시
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      const target = e.target as HTMLElement;
      const inEditable = !!target.closest("input, textarea, select, [contenteditable]");

      if (e.key === "/" && !inEditable) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (inEditable) return;

      if (e.key === "Enter" && selectedEntry) {
        e.preventDefault();
        void launch(selectedEntry.manifest.id);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length === 0) return;
        const idx = filtered.findIndex((x) => x.manifest.id === selectedId);
        const dir = e.key === "ArrowDown" ? 1 : -1;
        const next = filtered[Math.min(filtered.length - 1, Math.max(0, idx + dir))];
        if (next) setSelectedId(next.manifest.id);
      }
      if (e.key === "Home") {
        e.preventDefault();
        if (filtered[0]) setSelectedId(filtered[0].manifest.id);
      }
      if (e.key === "End") {
        e.preventDefault();
        const last = filtered[filtered.length - 1];
        if (last) setSelectedId(last.manifest.id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, selectedEntry, selectedId, launch]);

  const pickAndInstall = useCallback(async () => {
    const filePath = await window.tameShell.library.pickEduapp();
    if (!filePath) return;
    const r = await window.tameShell.library.install(filePath);
    if (!r.ok) onToast("error", `설치 실패:\n${r.error ?? "unknown"}`);
    else {
      onToast("ok", `설치 완료: ${r.id}@${r.version}`);
      await refresh();
    }
  }, [onToast, refresh]);

  return (
    <div className="lib-root">
      <div className="lib-top">
        <span className="brand-mini">TAME</span>
        <input
          ref={searchRef}
          type="search"
          placeholder="검색 (이름·ID·단원·태그)  —  단축키: /"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" onClick={() => void refresh()}>새로고침</button>
        <button className="btn primary" onClick={() => void pickAndInstall()}>
          + .eduapp 설치
        </button>
      </div>

      <div className="lib-panes">
        <CategoryTree
          entries={entries}
          buckets={buckets}
          total={total}
          filter={filter}
          onChange={setFilter}
        />
        <div className="lib-list">
          <AppTable
            entries={filtered}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onLaunch={launch}
          />
        </div>
        <SnapshotPanel
          entry={selectedEntry}
          onLaunch={launch}
          onUninstall={uninstall}
          onOpenDataDir={openDataDir}
          onToast={onToast}
        />
      </div>

      <StatusBar
        selected={selectedEntry}
        shown={filtered.length}
        total={total}
      />
    </div>
  );
}
