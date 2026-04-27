import { memo, useEffect, useRef } from "react";
import type { RegistryEntry } from "./types";
import { CATEGORY_LABEL, formatGrade } from "./types";
import type { SortKey, SortState } from "./useFilteredApps";

interface Props {
  entries: RegistryEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onLaunch: (id: string) => void;
  sort: SortState;
  onSortChange: (sort: SortState) => void;
}

interface ColDef {
  key: SortKey | "icon" | "id" | "level" | "unit" | "category" | "tier" | "version" | "name";
  label: string;
  sortKey?: SortKey;
  width?: number;
  className?: string;
}

const COLS: ColDef[] = [
  { key: "icon", label: "", width: 22 },
  { key: "name", label: "이름", sortKey: "name" },
  { key: "id", label: "ID", sortKey: "id", width: 220 },
  { key: "level", label: "학년", sortKey: "level", width: 90 },
  { key: "unit", label: "대단원 / 소단원", width: 200 },
  { key: "category", label: "카테고리", sortKey: "category", width: 80 },
  { key: "tier", label: "Tier", sortKey: "tier", width: 60 },
  { key: "version", label: "버전", sortKey: "version", width: 70 },
];

export const AppTable = memo(function AppTable({
  entries,
  selectedId,
  onSelect,
  onLaunch,
  sort,
  onSortChange,
}: Props): React.ReactElement {
  function clickSort(col: ColDef): void {
    if (!col.sortKey) return;
    if (sort.key === col.sortKey) {
      onSortChange({ key: col.sortKey, dir: sort.dir === "asc" ? "desc" : "asc" });
    } else {
      onSortChange({ key: col.sortKey, dir: col.sortKey === "version" ? "desc" : "asc" });
    }
  }
  function sortIndicator(col: ColDef): string {
    if (!col.sortKey || sort.key !== col.sortKey) return "";
    return sort.dir === "asc" ? " ▲" : " ▼";
  }
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());

  useEffect(() => {
    if (!selectedId) return;
    const el = rowRefs.current.get(selectedId);
    el?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [selectedId]);

  if (entries.length === 0) {
    return (
      <div className="tbl-empty">
        <strong>표시할 .eduapp이 없습니다</strong>
        <span>좌측 트리에서 필터를 해제하거나, 우측 상단에서 .eduapp을 설치하세요.</span>
      </div>
    );
  }

  return (
    <div className="tbl-wrap">
      <table className="app-tbl">
        <thead>
          <tr>
            {COLS.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width }}
                className={col.sortKey ? "sortable" : ""}
                onClick={() => clickSort(col)}
                title={col.sortKey ? "클릭하여 정렬" : undefined}
              >
                {col.label}{sortIndicator(col)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const m = e.manifest;
            const c = m.curriculum;
            const isSel = m.id === selectedId;
            return (
              <tr
                key={m.id}
                ref={(el) => {
                  if (el) rowRefs.current.set(m.id, el);
                  else rowRefs.current.delete(m.id);
                }}
                className={isSel ? "row-sel" : ""}
                onClick={() => onSelect(m.id)}
                onDoubleClick={() => onLaunch(m.id)}
                title="클릭: 선택 / 더블클릭: 실행 / Enter 키: 실행"
              >
                <td className="cell-icon">
                  <img
                    src={`file:///${e.installDir.replace(/\\/g, "/")}/${m.icon}`}
                    alt=""
                    onError={(ev) => ((ev.target as HTMLImageElement).style.opacity = "0")}
                  />
                </td>
                <td className="cell-name">{m.name}</td>
                <td className="cell-mono">{m.id}</td>
                <td>{formatGrade(c?.level, c?.grade)}</td>
                <td className="cell-unit">
                  {c?.majorUnit ? (
                    <>
                      <span className="major">{c.majorUnit}</span>
                      {c.minorUnit && <span className="minor"> · {c.minorUnit}</span>}
                    </>
                  ) : (
                    <span className="dim">—</span>
                  )}
                </td>
                <td className="cell-cat">{CATEGORY_LABEL[m.category] ?? m.category}</td>
                <td>
                  <span className={`tier tier-${m.tier}`}>{m.tier}</span>
                </td>
                <td className="cell-mono">v{m.version}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
