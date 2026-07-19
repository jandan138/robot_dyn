import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

function loadBook() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(read("content.js"), sandbox);
  return sandbox.window.EBOOK;
}
const BOOK = loadBook();

test("结构基线：每章 h2≥4、quiz 有且只有一个 data-correct=1、checkpoint 存在", () => {
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    const h2s = (html.match(/<h2 id="/g) || []).length;
    assert.ok(h2s >= 4, `${s.id} 只有 ${h2s} 个 h2`);
    if (!s.id.startsWith("a-")) {
      const quizBlocks = html.split('<div class="quiz">').slice(1);
      assert.ok(quizBlocks.length >= 1, `${s.id} 缺 quiz`);
      quizBlocks.forEach((q) => {
        const block = q.split('<div class="q-fb">')[0];
        const correct = (block.match(/data-correct="1"/g) || []).length;
        assert.equal(correct, 1, `${s.id} 的 quiz 必须有且只有一个正确选项（实际 ${correct}）`);
        assert.ok(block.includes("data-fb="), `${s.id} 的 quiz 选项缺 data-fb`);
      });
      assert.ok(html.includes('<details class="checkpoint">'), `${s.id} 缺 checkpoint`);
      assert.ok(html.includes('id="core-formulas"'), `${s.id} 缺 core-formulas 小节`);
    }
  });
});

test("桥梁组件：Part 0-7 每章至少一个 bridge 或 callout", () => {
  BOOK.flat.filter((s) => !s.id.startsWith("a-")).forEach((s) => {
    const html = read(s.file);
    assert.ok(/class="bridge (rl|g103)"/.test(html) || /class="callout/.test(html), `${s.id} 缺 bridge/callout`);
  });
});

test("KaTeX 语法：全部 $...$ 与 $$...$$ 公式可被 KaTeX 渲染（vendor 本地加载）", async () => {
  const { createRequire } = await import("node:module");
  const require2 = createRequire(import.meta.url);
  const katex = require2("../assets/vendor/katex/katex.min.js");
  assert.ok(katex && katex.renderToString, "KaTeX 未能在 node 中加载");
  const errors = [];
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    // 去掉 code/quiz data 属性中的 $ 干扰：先提取正文文本（去标签）
    const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const display = [...text.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => m[1]);
    const inline = [...text.replace(/\$\$[\s\S]+?\$\$/g, "").matchAll(/\$([^$\n]+?)\$/g)].map((m) => m[1]);
    [...display, ...inline].forEach((tex, i) => {
      try { katex.renderToString(tex, { throwOnError: true, strict: "ignore", macros: { "\\R": "{}^{A}_{B}R", "\\T": "{}^{A}_{B}T", "\\Atan": "\\operatorname{Atan2}", "\\arraystretch": "1.28", "\\cA": "c\\alpha", "\\sA": "s\\alpha", "\\dd": "\\mathrm{d}" } }); }
      catch (e) { errors.push(`${s.id} 公式#${i}: ${tex.slice(0, 60)}… — ${e.message.slice(0, 80)}`); }
    });
  });
  assert.deepEqual(errors.slice(0, 10), [], errors.slice(0, 10).join("\n"));
  assert.ok(errors.length === 0, `${errors.length} 个 KaTeX 错误`);
});

test("正文禁手写 \\prescript（上下标统一 {}^{A}_{B}X 风格）", () => {
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    assert.ok(!html.includes("\\prescript"), `${s.id} 出现 \\prescript`);
  });
});

test("keywords 覆盖：章节 keywords 包含其正文出现的关键英文术语", () => {
  const mustTerms = [
    ["2-2", "dh"], ["3-4", "pieper"], ["4-5", "lspb"], ["5-3", "jacobian"],
    ["6-2", "newton-euler"], ["6-3", "lagrangian"], ["6-4", "mass matrix"],
  ];
  mustTerms.forEach(([id, term]) => {
    const sec = BOOK.flat.find((s) => s.id === id);
    assert.ok(sec.keywords.toLowerCase().includes(term), `${id} keywords 缺 "${term}"`);
  });
});
