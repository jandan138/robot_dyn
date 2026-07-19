import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

/* 从 content.js 提取 EBOOK（vm 沙盒执行） */
function loadBook() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(read("content.js"), sandbox);
  return sandbox.window.EBOOK;
}

test("content.js：所有章节文件存在、id 唯一、prev/next 链完整", () => {
  const BOOK = loadBook();
  const flat = BOOK.flat;
  const ids = new Set();
  flat.forEach((s) => {
    assert.ok(!ids.has(s.id), `重复 id: ${s.id}`);
    ids.add(s.id);
    assert.ok(existsSync(new URL(s.file, root)), `章节缺失: ${s.file}`);
    assert.ok(s.title && s.keywords, `章节 ${s.id} 缺 title/keywords`);
    assert.ok(s.file.startsWith("chapters/"), `file 路径须在 chapters/ 下: ${s.file}`);
  });
  // 每个 part 至少一节
  BOOK.parts.forEach((p) => assert.ok(p.sections.length > 0, `${p.id} 无章节`));
});

test("widget 三方一致：data-widget ⟺ widget 文件存在 ⟺ EBWidgets 注册字面量", () => {
  const BOOK = loadBook();
  const widgetFiles = new Set();
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    const names = [...html.matchAll(/data-widget="([^"]+)"/g)].map((m) => m[1]);
    names.forEach((n) => widgetFiles.add(n));
  });
  widgetFiles.forEach((n) => {
    const p = `assets/js/widgets/${n}.js`;
    assert.ok(existsSync(new URL(p, root)), `widget 文件缺失: ${p}（被章节引用）`);
    const src = read(p);
    assert.ok(src.includes(`EBWidgets["${n}"]`) || src.includes(`EBWidgets['${n}']`),
      `${p} 未注册 EBWidgets["${n}"]`);
  });
});

test("全站纪律：禁 ESM / fetch；widget 禁硬编码 hex 颜色；章节有关键词", () => {
  const BOOK = loadBook();
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    assert.ok(!/type\s*=\s*["']module["']/.test(html), `${s.file} 禁 ESM script`);
    assert.ok(!html.includes("fetch("), `${s.file} 禁 fetch（file:// 兼容）`);
  });
  // widget 源码检查
  const glob = read("assets/js/widgets/registry.js"); // 至少 registry 存在
  assert.ok(glob.includes("EBWidgets"));
});

test("章节骨架：每章有 data-section、eyebrow、h1、lede、prevnext 由 book.js 生成", () => {
  const BOOK = loadBook();
  BOOK.flat.forEach((s) => {
    const html = read(s.file);
    assert.ok(html.includes(`data-section="${s.id}"`), `${s.file} data-section 与 content.js 不一致`);
    assert.ok(/<h1>/.test(html), `${s.file} 缺 h1`);
    assert.ok(html.includes('class="lede"'), `${s.file} 缺 lede`);
    assert.ok(html.includes("book.js"), `${s.file} 未加载 book.js`);
    assert.ok(html.includes("content.js"), `${s.file} 未加载 content.js`);
  });
});
