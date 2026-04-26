import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import kleur from "kleur";
import { validateManifest } from "@tame/manifest";

const FORBIDDEN_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\beval\s*\(/g, reason: "eval() 사용 금지" },
  { re: /\bnew\s+Function\s*\(/g, reason: "Function 생성자 사용 금지" },
  { re: /require\s*\(\s*['"`]child_process['"`]\s*\)/g, reason: "child_process 직접 import 금지 (Tier 2는 tame.shell.exec 사용)" },
  { re: /require\s*\(\s*['"`]fs['"`]\s*\)/g, reason: "fs 직접 import 금지 (tame.fs 사용)" },
  { re: /from\s+['"`]child_process['"`]/g, reason: "child_process 직접 import 금지" },
  { re: /from\s+['"`]fs['"`]/g, reason: "fs 직접 import 금지" },
];

export async function validateCommand(targetPath?: string): Promise<void> {
  const root = path.resolve(targetPath ?? ".");
  const manifestPath = path.join(root, "manifest.json");

  if (!existsSync(manifestPath)) {
    console.error(kleur.red(`✗ manifest.json not found at ${manifestPath}`));
    process.exit(1);
  }

  let manifest: unknown;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (e) {
    console.error(kleur.red(`✗ manifest.json parse error: ${(e as Error).message}`));
    process.exit(1);
  }

  console.log(kleur.cyan("→ manifest schema"));
  const result = validateManifest(manifest);
  if (!result.ok) {
    console.error(kleur.red("✗ manifest validation failed:"));
    for (const err of result.errors) {
      console.error(kleur.red(`    - ${err.path || "(root)"}: ${err.message}`));
    }
    process.exit(1);
  }
  console.log(kleur.green("  ✓ schema ok"));

  const m = result.manifest!;

  console.log(kleur.cyan("→ icon"));
  const iconPath = path.join(root, m.icon);
  if (!existsSync(iconPath)) {
    console.error(kleur.red(`  ✗ icon missing: ${iconPath}`));
    process.exit(1);
  }
  console.log(kleur.green("  ✓ icon ok"));

  console.log(kleur.cyan("→ entry files"));
  if (m.entry.main && !existsSync(path.join(root, m.entry.main))) {
    console.error(kleur.red(`  ✗ entry.main missing: ${m.entry.main}`));
    process.exit(1);
  }
  if (m.entry.logic && !existsSync(path.join(root, m.entry.logic))) {
    console.error(kleur.red(`  ✗ entry.logic missing: ${m.entry.logic}`));
    process.exit(1);
  }
  console.log(kleur.green("  ✓ entry ok"));

  console.log(kleur.cyan("→ static code scan (forbidden patterns)"));
  const sources = await collectSources(root);
  let codeIssues = 0;
  for (const file of sources) {
    const text = await readFile(file, "utf8");
    for (const { re, reason } of FORBIDDEN_PATTERNS) {
      const found = text.match(re);
      if (found) {
        console.error(kleur.red(`  ✗ ${path.relative(root, file)}: ${reason} (${found.length}건)`));
        codeIssues++;
      }
    }
  }
  if (codeIssues > 0) process.exit(1);
  console.log(kleur.green(`  ✓ no forbidden patterns (${sources.length} files scanned)`));

  console.log();
  console.log(kleur.green().bold(`✓ ${m.id}@${m.version} validation passed`));
}

async function collectSources(root: string): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      if (e.name === "node_modules") continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else if (/\.(js|mjs|cjs|ts|tsx|html)$/.test(e.name)) out.push(full);
    }
  }
  await walk(root);
  return out;
}
