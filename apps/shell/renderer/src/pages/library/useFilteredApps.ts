import { useMemo } from "react";
import type { RegistryEntry, FilterState } from "./types";

interface Buckets {
  level: Record<string, number>;
  grade: Record<string, number>;
  category: Record<string, number>;
  subject: Record<string, number>;
  tier: Record<string, number>;
  /** majorUnit별 소속 entries (단원 트리 펼치기용). */
  unitTree: Map<string, { count: number; minor: Map<string, number> }>;
}

function matchesFilter(entry: RegistryEntry, f: FilterState): boolean {
  const m = entry.manifest;
  const c = m.curriculum;
  if (f.level && c?.level !== f.level) return false;
  if (f.grade !== null && c?.grade !== f.grade) return false;
  if (f.subject && c?.subject !== f.subject) return false;
  if (f.category && m.category !== f.category) return false;
  if (f.tier !== null && m.tier !== f.tier) return false;
  if (f.majorUnit && c?.majorUnit !== f.majorUnit) return false;
  if (f.minorUnit && c?.minorUnit !== f.minorUnit) return false;
  return true;
}

function matchesSearch(entry: RegistryEntry, q: string): boolean {
  if (!q.trim()) return true;
  const k = q.trim().toLowerCase();
  const m = entry.manifest;
  return (
    m.name.toLowerCase().includes(k) ||
    m.id.toLowerCase().includes(k) ||
    (m.shortDescription ?? "").toLowerCase().includes(k) ||
    (m.curriculum?.majorUnit ?? "").toLowerCase().includes(k) ||
    (m.curriculum?.minorUnit ?? "").toLowerCase().includes(k) ||
    (m.tags ?? []).some((t) => t.toLowerCase().includes(k))
  );
}

function bucketize(entries: RegistryEntry[]): Buckets {
  const level: Record<string, number> = {};
  const grade: Record<string, number> = {};
  const category: Record<string, number> = {};
  const subject: Record<string, number> = {};
  const tier: Record<string, number> = {};
  const unitTree = new Map<string, { count: number; minor: Map<string, number> }>();

  for (const e of entries) {
    const m = e.manifest;
    const c = m.curriculum;
    if (c?.level) level[c.level] = (level[c.level] ?? 0) + 1;
    if (c?.grade !== undefined) {
      const k = `${c.level ?? "?"}-${c.grade}`;
      grade[k] = (grade[k] ?? 0) + 1;
    }
    if (c?.subject) subject[c.subject] = (subject[c.subject] ?? 0) + 1;
    category[m.category] = (category[m.category] ?? 0) + 1;
    tier[String(m.tier)] = (tier[String(m.tier)] ?? 0) + 1;
    if (c?.majorUnit) {
      const key = c.majorUnit;
      let node = unitTree.get(key);
      if (!node) {
        node = { count: 0, minor: new Map() };
        unitTree.set(key, node);
      }
      node.count++;
      if (c.minorUnit) {
        node.minor.set(c.minorUnit, (node.minor.get(c.minorUnit) ?? 0) + 1);
      }
    }
  }

  return { level, grade, category, subject, tier, unitTree };
}

export type SortKey =
  | "recent"      // lastLaunchedAt desc → installedAt
  | "name"        // 이름 asc (한글 로케일)
  | "category"    // 카테고리 asc → 이름
  | "id"          // ID asc
  | "level"       // 학교급 + 학년 asc
  | "tier"        // tier asc
  | "version";    // 버전 desc

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

const LEVEL_ORDER: Record<string, number> = { elementary: 1, middle: 2, high: 3 };

function compareEntries(a: RegistryEntry, b: RegistryEntry, key: SortKey): number {
  const am = a.manifest;
  const bm = b.manifest;
  switch (key) {
    case "recent": {
      const at = a.lastLaunchedAt ?? a.installedAt;
      const bt = b.lastLaunchedAt ?? b.installedAt;
      return bt.localeCompare(at); // 최근이 먼저
    }
    case "name":
      return am.name.localeCompare(bm.name, "ko");
    case "id":
      return am.id.localeCompare(bm.id);
    case "category":
      return (am.category.localeCompare(bm.category) || am.name.localeCompare(bm.name, "ko"));
    case "level": {
      const al = (LEVEL_ORDER[am.curriculum?.level ?? ""] ?? 99) * 10 + (am.curriculum?.grade ?? 0);
      const bl = (LEVEL_ORDER[bm.curriculum?.level ?? ""] ?? 99) * 10 + (bm.curriculum?.grade ?? 0);
      if (al !== bl) return al - bl;
      return am.name.localeCompare(bm.name, "ko");
    }
    case "tier":
      return (am.tier - bm.tier) || am.name.localeCompare(bm.name, "ko");
    case "version":
      return bm.version.localeCompare(am.version, undefined, { numeric: true });
    default:
      return 0;
  }
}

function sortEntries(entries: RegistryEntry[], sort: SortState): RegistryEntry[] {
  const sign = sort.dir === "desc" ? -1 : 1;
  return [...entries].sort((a, b) => sign * compareEntries(a, b, sort.key));
}

export function useFilteredApps(
  entries: RegistryEntry[],
  filter: FilterState,
  search: string,
  sort: SortState
): { filtered: RegistryEntry[]; buckets: Buckets; total: number } {
  const filtered = useMemo(
    () => sortEntries(
      entries.filter((e) => matchesFilter(e, filter) && matchesSearch(e, search)),
      sort
    ),
    [entries, filter, search, sort]
  );
  const buckets = useMemo(() => bucketize(entries), [entries]);
  return { filtered, buckets, total: entries.length };
}
