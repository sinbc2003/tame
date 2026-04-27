/**
 * 권한 검증 단일 게이트. 모든 시스템 호출은 이 모듈을 통과해야 한다.
 * 권위 출처: TAME 개발자 명세서 §5.4
 */

import type { ManifestV1, Permission } from "@tame/manifest";

const ALLOWED = new Set<Permission>([
  "fs:read:user-pick",
  "fs:write:user-pick",
  "fs:read:app-data",
  "network:fetch",
  "shell:exec",
  "clipboard:write",
  "clipboard:read",
  "notifications",
  "printer",
]);

/**
 * Tier 1에서도 허용되는 메서드 (사용자가 매 호출마다 명시 선택).
 * 다이얼로그 기반 fs 접근은 사용자 동의가 호출 시점에 자동 발생하므로 권한 선언 불필요.
 */
const TIER1_ALLOWED_OPS = new Set<string>([
  "dialog.alert", "dialog.confirm", "dialog.prompt",
  "storage.get", "storage.set", "storage.delete", "storage.list", "storage.clear",
  "fs.pickOpenFile", "fs.pickOpenFiles", "fs.pickSaveFile", "fs.pickFolder",
  "fs.readText", "fs.readBytes", "fs.writeText", "fs.writeBytes",
  "clipboard.writeText",
  "log",
  "events",
  "app.getConfig", "app.setConfig", "app.reload", "app.close", "app.manifest",
  "shared",
]);

export class PermissionDeniedError extends Error {
  readonly code = "PERMISSION_DENIED" as const;
  constructor(public reason: string, public meta?: Record<string, unknown>) {
    super(`PERMISSION_DENIED: ${reason}`);
  }
}

export function isTier1AllowedOp(op: string): boolean {
  return TIER1_ALLOWED_OPS.has(op) || op.startsWith("shared.");
}

export function checkPermission(
  manifest: ManifestV1,
  perm: Permission,
  consented: (appId: string, perm: Permission) => boolean
): void {
  if (!ALLOWED.has(perm)) {
    throw new PermissionDeniedError("permission_unknown", { perm });
  }
  if (manifest.tier !== 2) {
    throw new PermissionDeniedError("tier1_cannot_use_permissioned_api", { perm });
  }
  if (!manifest.permissions.includes(perm)) {
    throw new PermissionDeniedError("permission_not_declared", { perm });
  }
  if (!consented(manifest.id, perm)) {
    throw new PermissionDeniedError("user_not_consented", { perm });
  }
}
