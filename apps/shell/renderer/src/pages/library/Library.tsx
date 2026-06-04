import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./styles.css";
import type { RegistryEntry, FilterState } from "./types";
import { emptyFilter } from "./types";
import { useFilteredApps, type SortState, type SortKey } from "./useFilteredApps";
import { CategoryTree } from "./CategoryTree";
import { AppTable } from "./AppTable";
import { SnapshotPanel } from "./SnapshotPanel";
import { StatusBar } from "./StatusBar";
import { ConsentModal, type ConsentRequest } from "./ConsentModal";
import { HelpModal } from "./HelpModal";

const PERM_LABEL: Record<string, string> = {
  "fs:read:user-pick": "사용자가 다이얼로그로 선택한 파일·폴더 읽기",
  "fs:write:user-pick": "사용자가 지정한 위치에 파일 쓰기",
  "fs:read:app-data": "앱 자기 데이터 폴더 읽기",
  "network:fetch": "지정된 외부 도메인에 HTTPS 요청",
  "shell:exec": "번들된 외부 바이너리 실행",
  "clipboard:write": "클립보드 쓰기",
  "clipboard:read": "클립보드 읽기",
  "notifications": "데스크톱 알림 표시",
  "printer": "인쇄 다이얼로그 호출",
};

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
  const [installConsent, setInstallConsent] = useState<{ req: ConsentRequest; perms: string[]; appId: string } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: "recent", dir: "asc" });
  const searchRef = useRef<HTMLInputElement>(null);

  // 3패널 동적 너비 (localStorage 영속)
  const [leftWidth, setLeftWidth] = useState<number>(() => {
    const v = Number(localStorage.getItem("tame.lib.leftWidth"));
    return Number.isFinite(v) && v >= 160 ? v : 230;
  });
  const [rightWidth, setRightWidth] = useState<number>(() => {
    const v = Number(localStorage.getItem("tame.lib.rightWidth"));
    return Number.isFinite(v) && v >= 200 ? v : 320;
  });
  useEffect(() => { localStorage.setItem("tame.lib.leftWidth", String(leftWidth)); }, [leftWidth]);
  useEffect(() => { localStorage.setItem("tame.lib.rightWidth", String(rightWidth)); }, [rightWidth]);

  const startResize = useCallback((side: "left" | "right") => (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initial = side === "left" ? leftWidth : rightWidth;
    function onMove(ev: MouseEvent) {
      const dx = ev.clientX - startX;
      if (side === "left") {
        setLeftWidth(Math.max(160, Math.min(500, initial + dx)));
      } else {
        setRightWidth(Math.max(200, Math.min(600, initial - dx)));
      }
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [leftWidth, rightWidth]);

  // 사용자 설정 → 초기 정렬 키
  useEffect(() => {
    void (async () => {
      try {
        const s = await window.tameShell.settings.get();
        setSort({ key: s.librarySort as SortKey, dir: "asc" });
      } catch { /* ignore */ }
    })();
  }, []);

  const handleSortChange = useCallback((next: SortState) => {
    setSort(next);
    if (next.key === "recent" || next.key === "name" || next.key === "category") {
      void window.tameShell.settings.update({ librarySort: next.key });
    }
  }, []);

  const { filtered, buckets, total } = useFilteredApps(entries, filter, search, sort);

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

  const promptTier2Consent = useCallback(
    async (appId: string, name: string, perms: string[]): Promise<void> => {
      // Tier 2 .eduapp 설치 후 — 권한 동의를 한 번에 받는 모달
      return new Promise((resolve) => {
        setInstallConsent({
          appId,
          perms,
          req: {
            key: `tier2-install:${appId}`,
            title: `'${name}' 권한 확인`,
            bullets: perms.map((p) => PERM_LABEL[p] ?? p),
            scope: [
              "Tier 2 — 시스템 자원 접근 권한 필요",
              "각 권한은 명시적으로 선언되어 있고, 사용 시점마다 게이트가 검증합니다",
              "동의 후에도 설정에서 언제든 취소 가능",
            ],
            detail: "동의하면 이 .eduapp이 위 권한을 사용할 수 있습니다. 미동의 시 권한 호출은 PERMISSION_DENIED.",
            okLabel: "동의하고 설치 완료",
          },
        });
        // 사용자가 동의/취소하면 일반적으로 모달이 닫히면서 다음 액션 호출
        // resolve는 onConsent/onCancel에서 처리하기 위해 일단 즉시 resolve (background)
        resolve();
      });
    },
    []
  );

  const installFromBuffer = useCallback(
    async (file: File): Promise<void> => {
      const buf = await file.arrayBuffer();
      const r = await window.tameShell.library.installFromBuffer(buf, file.name);
      if (!r.ok) {
        onToast("error", `설치 실패: ${r.error ?? "unknown"}`);
        return;
      }
      onToast("ok", `설치 완료: ${r.id}@${r.version}`);
      // 설치 후 다시 list를 받아 매니페스트 검사 → Tier 2면 동의 모달
      const list = (await window.tameShell.library.list()) as RegistryEntry[];
      const inst = list.find((e) => e.manifest.id === r.id);
      if (inst && inst.manifest.tier === 2 && (inst.manifest.permissions?.length ?? 0) > 0) {
        await promptTier2Consent(inst.manifest.id, inst.manifest.name, inst.manifest.permissions ?? []);
      }
    },
    [onToast, promptTier2Consent]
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
      if (e.key === "?" && !inEditable) {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && helpOpen) {
        setHelpOpen(false);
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
  }, [filtered, selectedEntry, selectedId, launch, helpOpen]);

  const pickAndInstall = useCallback(async () => {
    const filePath = await window.tameShell.library.pickEduapp();
    if (!filePath) return;
    const r = await window.tameShell.library.install(filePath);
    if (!r.ok) {
      onToast("error", `설치 실패:\n${r.error ?? "unknown"}`);
      return;
    }
    onToast("ok", `설치 완료: ${r.id}@${r.version}`);
    await refresh();
    // Tier 2면 권한 동의 모달
    const list = (await window.tameShell.library.list()) as RegistryEntry[];
    const inst = list.find((e) => e.manifest.id === r.id);
    if (inst && inst.manifest.tier === 2 && (inst.manifest.permissions?.length ?? 0) > 0) {
      await promptTier2Consent(inst.manifest.id, inst.manifest.name, inst.manifest.permissions ?? []);
    }
  }, [onToast, refresh, promptTier2Consent]);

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
        <button
          className="btn help-btn"
          onClick={() => setHelpOpen(true)}
          title="키보드 단축키 도움말 (단축키: ?)"
          aria-label="도움말"
        >
          ?
        </button>
      </div>

      <div
        className="lib-panes"
        style={{
          ["--lib-left" as string]: `${leftWidth}px`,
          ["--lib-right" as string]: `${rightWidth}px`,
        }}
      >
        <CategoryTree
          entries={entries}
          buckets={buckets}
          total={total}
          filter={filter}
          onChange={setFilter}
        />
        <div
          className="lib-splitter"
          onMouseDown={startResize("left")}
          role="separator"
          aria-orientation="vertical"
          title="드래그로 좌측 너비 조절"
        />
        <div className="lib-list">
          <AppTable
            entries={filtered}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onLaunch={launch}
            sort={sort}
            onSortChange={handleSortChange}
          />
        </div>
        <div
          className="lib-splitter"
          onMouseDown={startResize("right")}
          role="separator"
          aria-orientation="vertical"
          title="드래그로 우측 너비 조절"
        />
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

      <ConsentModal
        request={installConsent?.req ?? null}
        onCancel={() => setInstallConsent(null)}
        onConsent={async () => {
          if (!installConsent) return;
          const { appId, perms } = installConsent;
          await Promise.all(perms.map((p) => window.tameShell.consent.grant(`perm:${appId}:${p}`)));
          await window.tameShell.consent.grant(`tier2-install:${appId}`);
          onToast("ok", `'${appId}' 권한 ${perms.length}개 부여됨`);
          setInstallConsent(null);
        }}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
