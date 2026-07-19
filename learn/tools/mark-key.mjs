// 把每章 h2#core-formulas 之后的 math-block 标记为 .key（幂等）
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = new URL("../", import.meta.url).pathname;
function walk(dir) {
  const out = [];
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) out.push(...walk(join(dir, f.name)));
    else if (f.name.endsWith(".html")) out.push(join(dir, f.name));
  }
  return out;
}
let n = 0;
for (const file of walk(join(root, "chapters"))) {
  let html = readFileSync(file, "utf8");
  const idx = html.indexOf('id="core-formulas"');
  if (idx < 0) continue;
  const head = html.slice(0, idx), tail = html.slice(idx);
  // tail 中第一个 math-block（且不是已 key）
  const next = tail.replace('<div class="math-block">', '<div class="math-block key">');
  if (next !== tail) { writeFileSync(file, head + next); n++; }
}
console.log("marked key:", n);
