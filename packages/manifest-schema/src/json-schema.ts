/**
 * Standalone JSON Schema (Draft 2020-12) for .eduapp manifest v1.
 * Editor 자동완성·외부 검증기용. zod와 동기 유지.
 * 권위 출처: TAME 개발자 명세서 §10.1
 */
export const eduappManifestJsonSchema = {
  $id: "https://edu-shin.com/schemas/eduapp/v1.json",
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: [
    "manifestVersion",
    "id",
    "name",
    "version",
    "author",
    "icon",
    "tier",
    "category",
    "entry",
    "engines",
  ],
  properties: {
    manifestVersion: { const: 1 },
    id: {
      type: "string",
      pattern: "^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)+$",
    },
    name: { type: "string", minLength: 1, maxLength: 50 },
    shortDescription: { type: "string", maxLength: 80 },
    description: { type: "string", maxLength: 2000 },
    version: {
      type: "string",
      pattern: "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$",
    },
    author: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string" },
        email: { type: "string", format: "email" },
        url: { type: "string", format: "uri" },
      },
    },
    icon: { type: "string", pattern: "\\.png$" },
    screenshots: { type: "array", items: { type: "string" }, maxItems: 8 },
    tier: { enum: [1, 2] },
    category: {
      enum: [
        "classroom",
        "instruction",
        "assessment",
        "document",
        "data",
        "communication",
        "subject",
        "utility",
      ],
    },
    tags: { type: "array", items: { type: "string" }, maxItems: 10 },
    subjects: { type: "array", items: { type: "string" } },
    gradeLevels: {
      type: "array",
      items: { enum: ["elementary", "middle", "high"] },
    },
    entry: {
      type: "object",
      required: ["type"],
      properties: {
        type: { enum: ["html", "js"] },
        main: { type: "string" },
        logic: { type: "string" },
      },
    },
    ui: {
      type: "object",
      properties: {
        mode: { enum: ["auto", "custom"] },
        minWidth: { type: "integer", minimum: 1 },
        minHeight: { type: "integer", minimum: 1 },
        preferredWindow: { enum: ["embedded", "popout", "fullscreen"] },
      },
    },
    permissions: {
      type: "array",
      uniqueItems: true,
      items: {
        enum: [
          "fs:read:user-pick",
          "fs:write:user-pick",
          "fs:read:app-data",
          "network:fetch",
          "shell:exec",
          "clipboard:write",
          "clipboard:read",
          "notifications",
          "printer",
        ],
      },
    },
    curriculum: {
      type: "object",
      properties: {
        country: { type: "string" },
        version: { type: "string" },
        level: { enum: ["elementary", "middle", "high"] },
        grade: { type: "integer", minimum: 1, maximum: 3 },
        subject: { type: "string" },
        majorUnit: { type: "string" },
        minorUnit: { type: "string" },
      },
    },
    audience: { enum: ["teacher", "students", "shared"] },
    engines: {
      type: "object",
      required: ["tame"],
      properties: { tame: { type: "string" } },
    },
  },
  allOf: [
    {
      if: { properties: { tier: { const: 1 } } },
      then: { properties: { permissions: { maxItems: 0 } } },
    },
    {
      if: { properties: { tier: { const: 2 } } },
      then: { properties: { permissions: { minItems: 1 } } },
    },
  ],
} as const;
