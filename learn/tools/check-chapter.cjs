/* check-chapter.cjs — 单章快速校验（供写作时自查；完整测试见 tests/）
   用法：node tools/check-chapter.cjs chapters/08-planning/8-1-motion-planning-intro.html
   校验：KaTeX 全部可渲染（同 content-baseline 的 macros）、h2≥4、quiz 恰一个正确项、
        checkpoint、core-formulas、bridge/callout、禁 fetch/ESM/\prescript。 */
const fs = require("fs");
const path = require("path");
const katex = require(path.join(__dirname, "../assets/vendor/katex/katex.min.js"));

const file = process.argv[2];
if (!file) { console.error("用法: node tools/check-chapter.cjs <chapter.html>"); process.exit(2); }
const h = fs.readFileSync(file, "utf8");
let fail = 0;
const bad = (msg) => { console.log("✗ " + msg); fail++; };
const ok = (msg) => console.log("✓ " + msg);

// KaTeX（与 tests/content-baseline.test.mjs 同款提取与 macros）
const text = h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const display = [...text.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => m[1]);
const inline = [...text.replace(/\$\$[\s\S]+?\$\$/g, "").matchAll(/\$([^$\n]+?)\$/g)].map((m) => m[1]);
const macros = { "\\R": "{}^{A}_{B}R", "\\T": "{}^{A}_{B}T", "\\Atan": "\\operatorname{Atan2}", "\\arraystretch": "1.28", "\\cA": "c\\alpha", "\\sA": "s\\alpha", "\\dd": "\\mathrm{d}" };
let kerr = 0;
[...display, ...inline].forEach((tex, i) => {
  try { katex.renderToString(tex, { throwOnError: true, strict: "ignore", macros }); }
  catch (e) { kerr++; if (kerr <= 5) console.log(`  KaTeX ERR #${i}: ${tex.slice(0, 70)}… — ${e.message.slice(0, 90)}`); }
});
kerr ? bad(`KaTeX 错误 ${kerr} 处`) : ok(`KaTeX 全部可渲染（${display.length + inline.length} 条）`);

const h2 = (h.match(/<h2 id="/g) || []).length;
h2 >= 4 ? ok(`h2 ${h2} 个`) : bad(`h2 只有 ${h2} 个（需 ≥4）`);

const quizzes = h.split('<div class="quiz">').slice(1);
if (quizzes.length === 0) bad("缺 quiz");
quizzes.forEach((q, i) => {
  const blk = q.split('<div class="q-fb">')[0];
  const n = (blk.match(/data-correct="1"/g) || []).length;
  n === 1 ? ok(`quiz#${i} 恰一个正确项`) : bad(`quiz#${i} 正确项数 = ${n}`);
  blk.includes("data-fb=") ? ok(`quiz#${i} 有 data-fb`) : bad(`quiz#${i} 缺 data-fb`);
});

h.includes('<details class="checkpoint">') ? ok("checkpoint 存在") : bad("缺 checkpoint");
h.includes('id="core-formulas"') ? ok("core-formulas 存在") : bad("缺 core-formulas");
(/class="bridge (rl|g103)"/.test(h) || /class="callout/.test(h)) ? ok("bridge/callout 存在") : bad("缺 bridge/callout");
h.includes("fetch(") && bad("出现 fetch(");
/type\s*=\s*["']module["']/.test(h) && bad("出现 ESM script");
h.includes("\\prescript") && bad("出现 \\prescript");
h.includes("LEDE_TODO") && bad("lede 未写");
h.includes("BODY_TODO") && bad("正文未写");

console.log(fail ? `\n${fail} 项未过` : "\n全部通过");
process.exit(fail ? 1 : 0);
