/* browser-audit.cjs — 线上/本地教程的浏览器视觉审计（配合 skills/browser-visual-review）
   依赖：playwright（/tmp/ebench-playwright 或 npm i playwright）
   用法：cd /tmp/ebench-playwright && node <repo>/learn/tools/browser-audit.cjs [baseURL]
   默认 baseURL = GitHub Pages；审计内容：HTTP 状态、console/page 错误、raw LaTeX、
   横向溢出、widget 挂载失败、空 canvas、公式真溢出（含可滚动祖先判定）、截图存档。 */
let playwright;
try { playwright = require("playwright"); }
catch (e) { playwright = require("/tmp/ebench-playwright/node_modules/playwright"); }
const { chromium } = playwright;
const fs = require("fs");
const path = require("path");
const BASE = process.argv[2] || "https://jandan138.github.io/robot_dyn/learn";
const OUT = process.argv[3] || "/tmp/opencode/audit";
const ROUTES = [
  "/index.html",
  "/chapters/00-orientation/0-1-why.html",
  "/chapters/01-spatial/1-1-rotation-matrix.html",
  "/chapters/01-spatial/1-2-euler-fixed-angles.html",
  "/chapters/01-spatial/1-3-homogeneous-transform.html",
  "/chapters/01-spatial/1-4-quaternion.html",
  "/chapters/02-fk/2-2-dh-frames.html",
  "/chapters/02-fk/2-4-fk-examples.html",
  "/chapters/03-ik/3-3-algebraic-geometric.html",
  "/chapters/03-ik/3-4-pieper.html",
  "/chapters/04-trajectory/4-5-lspb.html",
  "/chapters/04-trajectory/4-6-capstone.html",
  "/chapters/05-velocity/5-3-jacobian.html",
  "/chapters/06-dynamics/6-2-newton-euler.html",
  "/chapters/06-dynamics/6-4-state-space.html",
  "/chapters/07-control/7-1-control-basics.html",
  "/chapters/08-planning/8-1-motion-planning-intro.html",
  "/chapters/08-planning/8-2-potential-field.html",
  "/chapters/08-planning/8-3-rmp.html",
  "/chapters/08-planning/8-4-rmpflow-in-practice.html",
  "/chapters/08-planning/8-5-waypoints-and-astar.html",
  "/chapters/08-planning/8-6-method-map.html",
  "/chapters/appendix/a-a-notation.html",
  "/chapters/appendix/a-b-numbers.html",
];
const MOBILE_ONLY_SOME = new Set(["/index.html", "/chapters/01-spatial/1-1-rotation-matrix.html", "/chapters/02-fk/2-2-dh-frames.html", "/chapters/04-trajectory/4-5-lspb.html", "/chapters/06-dynamics/6-4-state-space.html", "/chapters/appendix/a-b-numbers.html"]);
const VIEWPORTS = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const launchOpts = BASE.includes("github.io")
    ? { proxy: { server: "https://aliyun-proxy.pjlab.org.cn:13128", username: "zhuzihou", password: "VBIStWwOFfRgsbJzWlpjNbNxMKMEKRuFkcwIzFOxZbH15lohbROPxq55ShQC" } }
    : {};
  const browser = await chromium.launch(launchOpts);
  const report = [];
  for (const route of ROUTES) {
    for (const [vn, vp] of Object.entries(VIEWPORTS)) {
      if (vn === "mobile" && !MOBILE_ONLY_SOME.has(route)) continue;
      const page = await browser.newPage({ viewport: vp, ignoreHTTPSErrors: true });
      const errors = [], failed = [], issues = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200)); });
      page.on("requestfailed", (r) => failed.push(r.url().slice(-80)));
      try {
        const resp = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 });
        if (!resp || resp.status() !== 200) issues.push("HTTP " + (resp && resp.status()));
        await page.waitForTimeout(1500);
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
        await page.waitForTimeout(800);
        const c = await page.evaluate(() => {
          const out = {};
          const se = document.scrollingElement || document.documentElement;
          out.hOverflow = se.scrollWidth > se.clientWidth + 2;
          const text = document.body.innerText;
          out.rawLatex = (text.match(/\$[^$]{2,60}\$|\\frac\{|\\begin\{(bmatrix|matrix|aligned|array)\}/g) || []).slice(0, 5);
          out.widgetFail = [...document.querySelectorAll("[data-widget]")].filter((w) => /未注册|初始化失败/.test(w.textContent)).length;
          out.emptyCanvas = [...document.querySelectorAll(".lab canvas")].filter((cv) => cv.width < 10 || cv.height < 10).length;
          function scrollableAncestor(el) {
            let p = el.parentElement;
            while (p && !p.classList.contains("article")) {
              const ox = getComputedStyle(p).overflowX;
              if (ox === "auto" || ox === "scroll") return p;
              p = p.parentElement;
            }
            return null;
          }
          out.realWideMath = [...document.querySelectorAll(".katex-display")].filter((m) => {
            const anc = scrollableAncestor(m);
            if (anc) return false; // 可滚动兜底
            return m.scrollWidth > document.documentElement.clientWidth;
          }).length;
          out.imgBroken = [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).length;
          return out;
        });
        if (c.hOverflow) issues.push("horizontal overflow");
        if (c.rawLatex.length) issues.push("raw LaTeX: " + JSON.stringify(c.rawLatex));
        if (c.widgetFail) issues.push("widget fail x" + c.widgetFail);
        if (c.emptyCanvas) issues.push("empty canvas x" + c.emptyCanvas);
        if (c.realWideMath) issues.push("unscrollable wide math x" + c.realWideMath);
        if (c.imgBroken) issues.push("broken img x" + c.imgBroken);
        if (errors.length) issues.push(errors.slice(0, 3).join(" | "));
        if (failed.length) issues.push("reqfail: " + failed.slice(0, 3).join(" | "));
        const name = (route.split("/").pop() || "index").replace(".html", "") + "-" + vn + ".png";
        await page.screenshot({ path: path.join(OUT, name), fullPage: vn === "desktop" });
        report.push({ route, viewport: vn, issues });
      } catch (e) {
        report.push({ route, viewport: vn, issues: ["NAV FAIL: " + e.message.slice(0, 120)] });
      }
      await page.close();
    }
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  const bad = report.filter((r) => r.issues.length);
  console.log("routes:", report.length, "| clean:", report.length - bad.length, "| with issues:", bad.length);
  bad.forEach((r) => console.log(" -", r.route, r.viewport, "=>", r.issues.join(" ;; ").slice(0, 300)));
  await browser.close();
})().catch((e) => { console.error("FATAL", e); process.exit(1); });
