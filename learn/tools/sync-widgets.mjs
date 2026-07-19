/* sync-widgets.mjs — 把 chapters 下所有 HTML 中的 WIDGETS:BEGIN/END 区块
   重写为当前 assets/js/widgets/*.js 的完整 script 标签列表（registry 除外，已单独加载）。
   用法：node tools/sync-widgets.mjs */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const wdir = join(root, "assets/js/widgets");
const widgets = readdirSync(wdir)
  .filter((f) => f.endsWith(".js") && f !== "registry.js" && f !== "three-loader.js")
  .sort();
const block = (indent) => [
  "<!-- WIDGETS:BEGIN（由 tools/sync-widgets.mjs 生成，勿手改） -->",
  ...widgets.map((w) => `<script src="${"${ROOT}"}assets/js/widgets/${w}"></script>`),
  "<!-- WIDGETS:END -->",
].join("\n" + indent);

function walk(dir) {
  const out = [];
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) out.push(...walk(join(dir, f.name)));
    else if (f.name.endsWith(".html")) out.push(join(dir, f.name));
  }
  return out;
}

let changed = 0;
for (const file of walk(join(root, "chapters"))) {
  const html = readFileSync(file, "utf8");
  const rel = file.slice(root.length);
  const depth = rel.split("/").length - 1; // chapters/<part>/<file> → "../../"
  const ROOT = "../".repeat(depth);
  const next = html.replace(
    /<!-- WIDGETS:BEGIN[\s\S]*?WIDGETS:END -->/,
    block("  ").replaceAll("${ROOT}", ROOT),
  );
  if (next !== html) { writeFileSync(file, next); changed++; }
}
console.log(`widgets: ${widgets.length} 个；更新章节: ${changed} 个`);
