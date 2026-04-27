import { z } from "zod";

/**
 * TAME .eduapp manifest v1
 * 권위 출처: TAME 개발자 명세서 §3.3, §10.1
 *
 * 모든 필드는 정적 검증기에서 강제된다.
 * 누락·오타·타입 불일치는 곧바로 등록 거부 사유.
 */

const REVERSE_DNS_RE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

export const CategoryEnum = z.enum([
  "classroom",
  "instruction",
  "assessment",
  "document",
  "data",
  "communication",
  "subject",
  "utility",
]);
export type Category = z.infer<typeof CategoryEnum>;

export const TierEnum = z.union([z.literal(1), z.literal(2)]);
export type Tier = z.infer<typeof TierEnum>;

export const PermissionEnum = z.enum([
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
export type Permission = z.infer<typeof PermissionEnum>;

export const GradeLevelEnum = z.enum(["elementary", "middle", "high"]);
export type GradeLevel = z.infer<typeof GradeLevelEnum>;

export const PreferredWindowEnum = z.enum(["embedded", "popout", "fullscreen"]);

export const InputTypeEnum = z.enum([
  "text",
  "textarea",
  "number",
  "boolean",
  "select",
  "csv",
  "json",
  "file",
]);

export const OutputTypeEnum = z.enum([
  "png",
  "pdf",
  "hwp",
  "hwpx",
  "xlsx",
  "docx",
  "json",
  "csv",
  "txt",
]);

const AuthorSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  url: z.string().url().optional(),
});

const EntrySchema = z.object({
  type: z.enum(["html", "js"]),
  main: z.string().optional(),
  logic: z.string().optional(),
});

const UiSchema = z
  .object({
    mode: z.enum(["auto", "custom"]).default("custom"),
    minWidth: z.number().int().positive().optional(),
    minHeight: z.number().int().positive().optional(),
    preferredWindow: PreferredWindowEnum.default("embedded"),
  })
  .partial();

const InputDeclSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.union([InputTypeEnum, z.string()]),
  required: z.boolean().optional(),
  schema: z.string().optional(),
});

const OutputDeclSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.union([OutputTypeEnum, z.string()]),
});

const BinarySchema = z.object({
  id: z.string(),
  platforms: z.record(
    z.enum(["win32", "darwin", "linux"]),
    z.object({
      path: z.string(),
      sha256: z.string().optional(),
    })
  ),
});

const SignatureSchema = z.object({
  algorithm: z.literal("ed25519"),
  publicKeyId: z.string(),
});

/**
 * 청중·동시 사용 모델. P9 터널 서버 도입 후 의미가 커진다.
 *   - "teacher": 교사 화면 시연 전용. 학생 접속 불가 (셸이 터널 라우팅 거부).
 *   - "students": 학생이 각자 자기 기기로 접속. 인스턴스마다 독립 상태.
 *   - "shared": 한 인스턴스 상태를 다수가 공유 (협업 캔버스·실시간 응답).
 * 미선언 시 "teacher".
 */
export const AudienceEnum = z.enum(["teacher", "students", "shared"]);
export type Audience = z.infer<typeof AudienceEnum>;

/**
 * 교육과정 메타데이터 (선택). 셸이 단원별 트리·필터를 그릴 때 사용.
 * 비어있으면 "기타"로 분류. 한 앱이 여러 단원에 걸쳐있으면 가장 핵심적인
 * 단원 1개를 majorUnit으로, 세부 주제를 minorUnit으로.
 */
export const CurriculumSchema = z.object({
  /** ISO 국가 코드. 기본 "KR". */
  country: z.string().default("KR"),
  /** 교육과정 개정 연도. 기본 "2022". */
  version: z.string().default("2022"),
  /** 학교급. */
  level: z.enum(["elementary", "middle", "high"]).optional(),
  /** 학년 (1, 2, 3). */
  grade: z.number().int().min(1).max(3).optional(),
  /** 과목 (예: "수학", "공통수학", "대수", "미적분I"). */
  subject: z.string().optional(),
  /** 대단원 또는 핵심 영역. */
  majorUnit: z.string().optional(),
  /** 중·소단원. */
  minorUnit: z.string().optional(),
});
export type Curriculum = z.infer<typeof CurriculumSchema>;

export const ManifestV1Schema = z
  .object({
    $schema: z.string().url().optional(),
    manifestVersion: z.literal(1),

    id: z
      .string()
      .regex(REVERSE_DNS_RE, "id must be reverse-DNS (e.g., kr.edushin.seat-shuffle)"),
    name: z.string().min(1).max(50),
    shortDescription: z.string().max(80).optional(),
    description: z.string().max(2000).optional(),
    version: z.string().regex(SEMVER_RE, "version must be SemVer 2.0.0"),
    author: AuthorSchema,

    icon: z.string().regex(/\.png$/, "icon must end with .png"),
    screenshots: z.array(z.string()).max(8).optional(),

    tier: TierEnum,
    category: CategoryEnum,
    tags: z.array(z.string()).max(10).optional(),
    subjects: z.array(z.string()).optional(),
    gradeLevels: z.array(GradeLevelEnum).optional(),

    entry: EntrySchema,
    ui: UiSchema.optional(),

    inputs: z.array(InputDeclSchema).optional(),
    outputs: z.array(OutputDeclSchema).optional(),

    permissions: z.array(PermissionEnum).default([]),
    allowedHosts: z.array(z.string()).optional(),
    binaries: z.array(BinarySchema).optional(),

    engines: z.object({
      tame: z.string(),
    }),

    i18n: z
      .object({
        default: z.string(),
        supported: z.array(z.string()),
      })
      .optional(),

    license: z.string().optional(),
    homepage: z.string().url().optional(),
    repository: z.string().optional(),

    curriculum: CurriculumSchema.optional(),
    audience: AudienceEnum.optional(),

    /**
     * 셸이 설치 시 stage해야 할 vendor 자산.
     * 기본 ["katex"] (모든 .eduapp이 LaTeX 사용 가능).
     *   - "katex": 항상 stage (선언 없어도)
     *   - "three": Three.js + OrbitControls (3D 시각화 — 명시 선언 필요, ~1.2MB 추가)
     */
    requires: z.array(z.string()).optional(),

    signature: SignatureSchema.optional(),

    migrations: z
      .array(
        z.object({
          from: z.string(),
          to: z.string(),
          script: z.string(),
        })
      )
      .optional(),
  })
  .superRefine((m, ctx) => {
    if (m.tier === 1 && m.permissions.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tier 1 .eduapp must declare zero permissions",
        path: ["permissions"],
      });
    }
    if (m.tier === 2 && m.permissions.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tier 2 .eduapp must declare at least one permission",
        path: ["permissions"],
      });
    }
    if (m.permissions.includes("network:fetch")) {
      if (!m.allowedHosts || m.allowedHosts.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "network:fetch requires manifest.allowedHosts",
          path: ["allowedHosts"],
        });
      }
    }
    if (m.permissions.includes("shell:exec")) {
      if (!m.binaries || m.binaries.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "shell:exec requires manifest.binaries",
          path: ["binaries"],
        });
      }
    }
  });

export type ManifestV1 = z.infer<typeof ManifestV1Schema>;

export interface ValidationResult {
  ok: boolean;
  manifest?: ManifestV1;
  errors: { path: string; message: string }[];
}

export function validateManifest(input: unknown): ValidationResult {
  const parsed = ManifestV1Schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, manifest: parsed.data, errors: [] };
  }
  return {
    ok: false,
    errors: parsed.error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    })),
  };
}

export const MANIFEST_VERSION = 1 as const;
export const REVERSE_DNS_PATTERN = REVERSE_DNS_RE;
export const SEMVER_PATTERN = SEMVER_RE;
