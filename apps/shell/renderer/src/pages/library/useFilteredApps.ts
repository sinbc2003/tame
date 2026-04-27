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

export function useFilteredApps(
  entries: RegistryEntry[],
  filter: FilterState,
  search: string
): { filtered: RegistryEntry[]; buckets: Buckets; total: number } {
  const filtered = useMemo(
    () => entries.filter((e) => matchesFilter(e, filter) && matchesSearch(e, search)),
    [entries, filter, search]
  );
  const buckets = useMemo(() => bucketize(entries), [entries]);
  return { filtered, buckets, total: entries.length };
}
