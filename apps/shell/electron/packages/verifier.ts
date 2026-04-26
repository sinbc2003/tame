import { validateManifest } from "@tame/manifest";
import type { ManifestV1 } from "@tame/manifest";

/**
 * .eduapp 패키지 정적 검증.
 * 권위 출처: TAME 개발자 명세서 §5.2
 *
 * v1에서 구현하는 검사:
 *   1) ZIP 무결성·크기 (50MB / 200MB unzipped — installer가 사전 체크)
 *   2) manifest.json 스키마
 *   3) 아이콘·진입점 파일 존재
 *   4) 코드 정적 패턴 스캔 (eval/Function/child_process 등)
 *
 * Ed25519 서명 검증은 P3 스토어 백엔드 + libsodium 도입 후 추가.
 */

const FORBIDDEN_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\beval\s*\(/, reason: "eval() 사용 금지" },
  { re: /\bnew\s+Function\s*\(/, reason: "Function 생성자 사용 금지" },
  { re: /require\s*\(\s*['"`]child_process['"`]\s*\)/, reason: "child_process 직접 import 금지" },
  { re: /require\s*\(\s*['"`]fs['"`]\s*\)/, reason: "fs 직접 import 금지" },
  { re: /from\s+['"`]child_process['"`]/, reason: "child_process 직접 import 금지" },
  { re: /from\s+['"`]fs['"`]/, reason: "fs 직접 import 금지" },
];

export interface VerificationIssue {
  code: string;
  message: string;
  path?: string;
}

export interface VerificationResult {
  ok: boolean;
  manifest?: ManifestV1;
  issues: VerificationIssue[];
}

export interface PackageEntry {
  /** 패키지 내 상대 경로 (POSIX). */
  name: string;
  /** 텍스트 콘텐츠 (코드 스캔용). 바이너리는 undefined. */
  text?: string;
  /** 바이트 크기. */
  size: number;
}

/**
 * 압축 해제된 패키지 엔트리들에 대해 정적 검증을 수행한다.
 * Installer가 ZIP을 풀고 이 함수를 호출한다.
 */
export function verifyPackage(entries: PackageEntry[]): VerificationResult {
  const issues: VerificationIssue[] = [];

  const manifestEntry = entries.find((e) => e.name === "manifest.json");
  if (!manifestEntry || !manifestEntry.text) {
    return {
      ok: false,
      issues: [{ code: "MANIFEST_MISSING", message: "manifest.json not found in package root" }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(manifestEntry.text);
  } catch (e) {
    return {
      ok: false,
      issues: [{ code: "MANIFEST_PARSE", message: (e as Error).message }],
    };
  }

  const result = validateManifest(parsed);
  if (!result.ok) {
    return {
      ok: false,
      issues: result.errors.map((e) => ({
        code: "MANIFEST_SCHEMA",
        message: e.message,
        path: e.path,
      })),
    };
  }
  const manifest = result.manifest!;

  const has = (name: string): boolean => entries.some((e) => e.name === name);

  if (!has(manifest.icon)) {
    issues.push({ code: "ICON_MISSING", message: `icon not found: ${manifest.icon}` });
  }
  if (manifest.entry.main && !has(manifest.entry.main)) {
    issues.push({ code: "ENTRY_MAIN_MISSING", message: `entry.main not found: ${manifest.entry.main}` });
  }
  if (manifest.entry.logic && !has(manifest.entry.logic)) {
    issues.push({ code: "ENTRY_LOGIC_MISSING", message: `entry.logic not found: ${manifest.entry.logic}` });
  }

  // 코드 정적 스캔 (.js/.mjs/.cjs/.html)
  for (const e of entries) {
    if (!e.text) continue;
    if (!/\.(js|mjs|cjs|html|tsx?)$/i.test(e.name)) continue;
    for (const { re, reason } of FORBIDDEN_PATTERNS) {
      if (re.test(e.text)) {
        issues.push({
          code: "FORBIDDEN_PATTERN",
          message: reason,
          path: e.name,
        });
      }
    }
  }

  return {
    ok: issues.length === 0,
    manifest,
    issues,
  };
}
