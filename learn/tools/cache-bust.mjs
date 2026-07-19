// 给所有本地 assets 引用加版本号 ?v=XXXX（幂等：先清旧版本号）
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = new URL("../", import.meta.url).pathname;
const V = process.argv[2] || "20260719";
const files = [join(root, "index.html"), join(root, "_template.html")];
function walk(dir) {
  const out = [];
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) out.push(...walk(join(dir, f.name)));
    else if (f.name.endsWith(".html")) out.push(join(dir, f.name));
  }
  return out;
}
files.push(...walk(join(root, "chapters")));
let n = 0;
for (const file of files) {
  let html = readFileSync(file, "utf8");
  // 只处理 src/href 属性内的 assets 引用（先清旧版本号再加新的），不碰正文文本
  html = html.replace(/((?:src|href)="[^"]*?assets\/[^"?]+?\.(?:css|js))(?:\?v=[^"]*)?(")/g, `$1?v=${V}$2`);
  writeFileSync(file, html); n++;
}
console.log(`cache-bust ?v=${V}: ${n} files`);
