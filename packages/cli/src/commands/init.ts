import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import kleur from "kleur";

interface InitOpts {
  tier: string;
  dir: string;
}

const SAMPLE_ICON_BASE64 =
  // 1x1 transparent PNG (placeholder; 실제 256x256 아이콘으로 교체 필요)
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

export async function initCommand(name: string, opts: InitOpts): Promise<void> {
  const tier = Number(opts.tier);
  if (tier !== 1 && tier !== 2) {
    console.error(kleur.red(`✗ tier must be 1 or 2 (got: ${opts.tier})`));
    process.exit(1);
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const target = path.resolve(opts.dir, slug);

  if (existsSync(target)) {
    console.error(kleur.red(`✗ ${target} already exists`));
    process.exit(1);
  }

  await mkdir(target, { recursive: true });

  const id = `local.${slug}`;
  const manifest = {
    $schema: "https://edu-shin.com/schemas/eduapp/v1.json",
    manifestVersion: 1,
    id,
    name,
    shortDescription: "한 줄 설명",
    version: "0.1.0",
    author: { name: "TODO" },
    icon: "icon.png",
    tier,
    category: "utility",
    entry: { type: "html", main: "ui.html", logic: "main.js" },
    ui: { mode: "custom", minWidth: 800, minHeight: 600, preferredWindow: "embedded" },
    permissions: tier === 2 ? ["fs:read:user-pick"] : [],
    engines: { tame: ">=1.0.0 <2.0.0" },
    license: "MIT",
  };

  await writeFile(
    path.join(target, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  await writeFile(
    path.join(target, "icon.png"),
    Buffer.from(SAMPLE_ICON_BASE64, "base64")
  );

  await writeFile(
    path.join(target, "ui.html"),
    `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>${name}</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; }
    h1 { font-size: 22px; margin-bottom: 8px; }
    button { padding: 8px 16px; cursor: pointer; }
  </style>
</head>
<body>
  <h1>${name}</h1>
  <p>샘플 .eduapp입니다.</p>
  <button id="hello">알림</button>
  <script src="main.js" type="module"></script>
</body>
</html>
`,
    "utf8"
  );

  await writeFile(
    path.join(target, "main.js"),
    `// ${name} — Tier ${tier}
document.getElementById("hello").addEventListener("click", async () => {
  await window.tame.dialog.alert({ title: "${name}", message: "안녕하세요!" });
});

window.tame.events.on("activate", () => {
  window.tame.log.info("activated", { id: window.tame.app.id });
});
`,
    "utf8"
  );

  await writeFile(
    path.join(target, "README.md"),
    `# ${name}\n\nTier ${tier} TAME .eduapp.\n\n## 빌드\n\n\`\`\`\ntame validate\ntame build\n\`\`\`\n`,
    "utf8"
  );

  console.log(kleur.green(`✓ Created ${target}`));
  console.log(kleur.dim(`  next: cd ${slug} && tame validate`));
}
