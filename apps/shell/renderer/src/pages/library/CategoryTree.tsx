import { useState, useCallback, memo } from "react";
import type { FilterState, RegistryEntry } from "./types";
import { CATEGORY_LABEL, LEVEL_LABEL, emptyFilter, isAnyFilterActive } from "./types";

interface Buckets {
  level: Record<string, number>;
  grade: Record<string, number>;
  category: Record<string, number>;
  subject: Record<string, number>;
  tier: Record<string, number>;
  unitTree: Map<string, { count: number; minor: Map<string, number> }>;
}

interface Props {
  entries: RegistryEntry[];
  buckets: Buckets;
  total: number;
  filter: FilterState;
  onChange: (f: FilterState) => void;
}

interface NodeProps {
  label: string;
  count?: number;
  active?: boolean;
  onClick?: () => void;
  level?: number;
  icon?: string;
}

const TreeNode = memo(function TreeNode({ label, count, active, onClick, level = 0, icon }: NodeProps) {
  return (
    <button
      className={`tn ${active ? "tn-active" : ""}`}
      onClick={onClick}
      style={{ paddingLeft: 8 + level * 14 }}
    >
      <span className="tn-icon">{icon ?? "▪"}</span>
      <span className="tn-label">{label}</span>
      {typeof count === "number" && <span className="tn-count">{count}</span>}
    </button>
  );
});

interface SectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function TreeSection({ title, defaultOpen = true, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="ts">
      <button className="ts-head" onClick={() => setOpen((v) => !v)}>
        <span className="ts-arrow">{open ? "▼" : "▶"}</span>
        <span className="ts-title">{title}</span>
      </button>
      {open && <div className="ts-body">{children}</div>}
    </div>
  );
}

export function CategoryTree({ buckets, total, filter, onChange }: Props): React.ReactElement {
  const set = useCallback(
    (patch: Partial<FilterState>) => onChange({ ...filter, ...patch }),
    [filter, onChange]
  );

  const reset = useCallback(() => onChange(emptyFilter), [onChange]);

  const activeAny = isAnyFilterActive(filter);

  return (
    <div className="cat-tree">
      <TreeNode
        label="전체"
        count={total}
        active={!activeAny}
        onClick={reset}
        icon="▣"
      />

      <TreeSection title="학교급">
        {(["elementary", "middle", "high"] as const).map((lv) => (
          <TreeNode
            key={lv}
            label={LEVEL_LABEL[lv]}
            count={buckets.level[lv] ?? 0}
            active={filter.level === lv}
            onClick={() => set({ level: filter.level === lv ? null : lv, grade: null })}
            icon="◆"
          />
        ))}
      </TreeSection>

      {filter.level && (
        <TreeSection title={`${LEVEL_LABEL[filter.level]} 학년`}>
          {[1, 2, 3].map((g) => {
            const count = buckets.grade[`${filter.level}-${g}`] ?? 0;
            if (count === 0) return null;
            return (
              <TreeNode
                key={g}
                label={`${g}학년`}
                count={count}
                active={filter.grade === g}
                onClick={() => set({ grade: filter.grade === g ? null : g })}
                level={1}
                icon="◇"
              />
            );
          })}
        </TreeSection>
      )}

      <TreeSection title="대단원">
        {[...buckets.unitTree.entries()]
          .sort((a, b) => a[0].localeCompare(b[0], "ko"))
          .map(([major, node]) => (
            <UnitNode
              key={major}
              major={major}
              count={node.count}
              minor={node.minor}
              filter={filter}
              onChange={onChange}
            />
          ))}
      </TreeSection>

      <TreeSection title="카테고리">
        {Object.entries(buckets.category)
          .sort((a, b) => b[1] - a[1])
          .map(([cat, n]) => (
            <TreeNode
              key={cat}
              label={CATEGORY_LABEL[cat] ?? cat}
              count={n}
              active={filter.category === cat}
              onClick={() => set({ category: filter.category === cat ? null : cat })}
              icon="●"
            />
          ))}
      </TreeSection>

      <TreeSection title="Tier" defaultOpen={false}>
        {([1, 2] as const).map((t) => (
          <TreeNode
            key={t}
            label={`Tier ${t} ${t === 1 ? "(샌드박스)" : "(권한 필요)"}`}
            count={buckets.tier[String(t)] ?? 0}
            active={filter.tier === t}
            onClick={() => set({ tier: filter.tier === t ? null : t })}
            icon="◯"
          />
        ))}
      </TreeSection>
    </div>
  );
}

interface UnitNodeProps {
  major: string;
  count: number;
  minor: Map<string, number>;
  filter: FilterState;
  onChange: (f: FilterState) => void;
}

const UnitNode = memo(function UnitNode({ major, count, minor, filter, onChange }: UnitNodeProps) {
  const [open, setOpen] = useState(filter.majorUnit === major);
  const active = filter.majorUnit === major && filter.minorUnit === null;

  return (
    <>
      <div className="tn-row">
        <button
          className="tn-arrow"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "접기" : "펼치기"}
        >
          {minor.size > 0 ? (open ? "▾" : "▸") : "·"}
        </button>
        <button
          className={`tn ${active ? "tn-active" : ""}`}
          onClick={() =>
            onChange({
              ...filter,
              majorUnit: filter.majorUnit === major ? null : major,
              minorUnit: null,
            })
          }
          style={{ paddingLeft: 0 }}
        >
          <span className="tn-icon">▲</span>
          <span className="tn-label">{major}</span>
          <span className="tn-count">{count}</span>
        </button>
      </div>
      {open && minor.size > 0 && (
        <div className="tn-children">
          {[...minor.entries()].map(([m, c]) => (
            <TreeNode
              key={m}
              label={m}
              count={c}
              active={filter.minorUnit === m}
              onClick={() =>
                onChange({
                  ...filter,
                  majorUnit: major,
                  minorUnit: filter.minorUnit === m ? null : m,
                })
              }
              level={2}
              icon="·"
            />
          ))}
        </div>
      )}
    </>
  );
});
