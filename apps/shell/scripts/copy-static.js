/* eslint-disable */
// Copy non-TS assets (prompt.html, prompt.js) into dist/electron after tsc.
const { copyFileSync, mkdirSync, existsSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pairs = [
  ["electron/prompt/prompt.html", "dist/electron/prompt/prompt.html"],
  ["electron/prompt/prompt.js", "dist/electron/prompt/prompt.js"],
  ["electron/auto-form/auto-form.html", "dist/electron/auto-form/auto-form.html"],
  ["electron/auto-form/auto-form.js", "dist/electron/auto-form/auto-form.js"],
  ["electron/student-shim/tame-browser.js", "dist/electron/student-shim/tame-browser.js"],
];

for (const [src, dst] of pairs) {
  const srcAbs = path.join(root, src);
  const dstAbs = path.join(root, dst);
  if (!existsSync(srcAbs)) {
    console.error(`copy-static: source missing ${srcAbs}`);
    process.exit(1);
  }
  mkdirSync(path.dirname(dstAbs), { recursive: true });
  copyFileSync(srcAbs, dstAbs);
  console.log(`copy-static: ${src} → ${dst}`);
}
