import { readFile } from "node:fs/promises";
import { existsSync, createWriteStream, statSync } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import kleur from "kleur";
import yazl from "yazl";
import { validateManifest } from "@tame/manifest";

interface BuildOpts {
  out?: string;
}

export async function buildCommand(targetPath: string | undefined, opts: BuildOpts): Promise<void> {
  const root = path.resolve(targetPath ?? ".");
  const manifestPath = path.join(root, "manifest.json");

  if (!existsSync(manifestPath)) {
    console.error(kleur.red(`✗ manifest.json not found at ${manifestPath}`));
    process.exit(1);
  }

  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as unknown;
  const result = validateManifest(manifest);
  if (!result.ok) {
    console.error(kleur.red("✗ validate failed before build:"));
    for (const err of result.errors) {
      console.error(kleur.red(`    - ${err.path}: ${err.message}`));
    }
    process.exit(1);
  }

  const m = result.manifest!;
  const slug = m.id.replace(/[^a-z0-9.-]/g, "_");
  const outPath = opts.out ?? path.resolve(`${slug}-${m.version}.eduapp`);

  const zip = new yazl.ZipFile();
  const files = await collectFiles(root);

  for (const file of files) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    zip.addFile(file, rel);
  }
  zip.end();

  const ws = createWriteStream(outPath);
  await pipeline(zip.outputStream, ws);

  const size = statSync(outPath).size;
  console.log(kleur.green(`✓ Built ${outPath} (${(size / 1024).toFixed(1)} KB, ${files.length} files)`));

  if (size > 50 * 1024 * 1024) {
    console.warn(kleur.yellow(`⚠ size exceeds 50MB store limit`));
  }
}

async function collectFiles(root: string): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      if (e.name.startsWith(".") && e.name !== ".eduapp") continue;
      if (e.name === "node_modules" || e.name === "dist" || e.name === "build") continue;
      if (e.name.endsWith(".eduapp")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else out.push(full);
    }
  }
  await walk(root);
  return out;
}
