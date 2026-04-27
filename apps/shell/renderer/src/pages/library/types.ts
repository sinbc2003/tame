/**
 * Library 화면이 다루는 타입.
 * Shell 메인 프로세스가 IPC로 보내주는 RegistryEntry의 일부 필드를 그대로 받는다.
 */

export interface Curriculum {
  country?: string;
  version?: string;
  level?: "elementary" | "middle" | "high";
  grade?: number;
  subject?: string;
  majorUnit?: string;
  minorUnit?: string;
}

export interface AppManifestSummary {
  id: string;
  name: string;
  version: string;
  shortDescription?: string;
  description?: string;
  icon: string;
  tier: 1 | 2;
  category: string;
  tags?: string[];
  subjects?: string[];
  gradeLevels?: string[];
  curriculum?: Curriculum;
  audience?: "teacher" | "students" | "shared";
  requires?: string[];
  author?: { name: string; email?: string; url?: string };
  ui?: { mode?: "auto" | "custom"; preferredWindow?: string };
  permissions?: string[];
  homepage?: string;
  license?: string;
}

export interface RegistryEntry {
  manifest: AppManifestSummary;
  installDir: string;
  dataDir: string;
  installedAt: string;
  lastLaunchedAt?: string;
  snapshotPath?: string;
  snapshotAt?: string;
}

export interface FilterState {
  /** 단일 선택 — null이면 미적용. */
  level: "elementary" | "middle" | "high" | null;
  grade: number | null;
  category: string | null;
  subject: string | null;
  tier: 1 | 2 | null;
  majorUnit: string | null;
  minorUnit: string | null;
}

export const emptyFilter: FilterState = {
  level: null,
  grade: null,
  category: null,
  subject: null,
  tier: null,
  majorUnit: null,
  minorUnit: null,
};

export function isAnyFilterActive(f: FilterState): boolean {
  return Object.values(f).some((v) => v !== null);
}

export const CATEGORY_LABEL: Record<string, string> = {
  classroom: "학급 운영",
  instruction: "수업 도구",
  assessment: "평가",
  document: "문서 처리",
  data: "데이터·통계",
  communication: "소통",
  subject: "교과 (수학)",
  utility: "유틸리티",
};

export const LEVEL_LABEL: Record<string, string> = {
  elementary: "초등학교",
  middle: "중학교",
  high: "고등학교",
};

export function formatGrade(level?: string, grade?: number): string {
  if (!level) return "-";
  const base = LEVEL_LABEL[level] ?? level;
  if (grade) return `${base.replace("학교", "")}${grade}`;
  return base;
}
