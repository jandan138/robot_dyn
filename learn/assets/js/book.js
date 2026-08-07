/* =========================================================================
   book.js — 教程核心运行时（加固版）
   职责：侧栏/导航渲染、主题切换（含 themechange 广播）、阅读进度、
        scroll-spy、搜索、上下页、代码复制+高亮、KaTeX 触发、widget 自动挂载。
   与 EBench/learn 的差异：每个 init 独立 try/catch 隔离；localStorage 安全封装；
   KaTeX 缺失时显示横幅；KaTeX 全局 macros。
   ========================================================================= */
(function () {
  "use strict";
  const ROOT = document.body.dataset.root || "";
  const SECTION_ID = document.body.dataset.section || null;
  const BOOK = window.EBOOK;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  /* ---------- 主题 ---------- */
  function initTheme() {
    const saved = store.get("robotbook-theme");
    if (saved) document.documentElement.dataset.theme = saved;
    const btn = document.getElementById("theme-toggle");
    const apply = (t) => {
      document.documentElement.dataset.theme = t;
      store.set("robotbook-theme", t);
      if (btn) btn.textContent = t === "dark" ? "☀︎" : "☾";
      document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: t } }));
    };
    if (btn) btn.addEventListener("click", () => {
      apply(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
    if (btn) btn.textContent = document.documentElement.dataset.theme === "dark" ? "☀︎" : "☾";
  }

  /* ---------- 侧栏 ---------- */
  function renderSidebar() {
    const el = document.getElementById("sidebar");
    if (!el || !BOOK) return;
    let html = "";
    BOOK.parts.forEach((p) => {
      html += `<div class="part"><div class="part-h">${p.label}</div><div class="part-t">${p.title}</div>`;
      p.sections.forEach((s) => {
        const active = s.id === SECTION_ID ? " active" : "";
        html += `<a class="sec${active}" href="${ROOT}${s.file}"><span class="num">${s.id}</span>${s.title}</a>`;
      });
      html += `</div>`;
    });
    el.innerHTML = html;
    const act = el.querySelector("a.sec.active");
    if (act) act.scrollIntoView({ block: "center" });
  }

  /* ---------- 上下页 ---------- */
  function renderPrevNext() {
    if (!SECTION_ID || !BOOK) return;
    const flat = BOOK.flat;
    const i = flat.findIndex((s) => s.id === SECTION_ID);
    if (i < 0) return;
    const art = document.querySelector(".article");
    if (!art) return;
    const prev = flat[i - 1], next = flat[i + 1];
    const wrap = document.createElement("div");
    wrap.className = "prevnext";
    if (prev) wrap.innerHTML += `<a class="prev" href="${ROOT}${prev.file}"><div class="pn-label">← 上一节</div><div class="pn-title">${prev.title}</div></a>`;
    if (next) wrap.innerHTML += `<a class="next" href="${ROOT}${next.file}"><div class="pn-label">下一节 →</div><div class="pn-title">${next.title}</div></a>`;
    art.appendChild(wrap);
  }

  /* ---------- 右栏 On this page + scroll-spy ---------- */
  function renderRail() {
    const rail = document.getElementById("rail");
    const art = document.querySelector(".article");
    if (!rail || !art) return;
    const heads = [...art.querySelectorAll("h2, h3")].filter((h) => h.id);
    if (!heads.length) { rail.style.display = "none"; return; }
    let html = `<div class="rail-h">On this page</div>`;
    heads.forEach((h) => {
      html += `<a class="${h.tagName === "H3" ? "h3" : ""}" href="#${h.id}">${h.textContent}</a>`;
    });
    rail.innerHTML = html;
    const links = [...rail.querySelectorAll("a")];
    const spy = () => {
      let cur = heads[0];
      const y = window.scrollY + 120;
      heads.forEach((h) => { if (h.offsetTop <= y) cur = h; });
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + cur.id));
    };
    window.addEventListener("scroll", spy, { passive: true });
    spy();
  }

  /* ---------- 进度条 ---------- */
  function initProgress() {
    const bar = document.querySelector(".progress");
    if (!bar) return;
    const upd = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
    };
    window.addEventListener("scroll", upd, { passive: true });
    upd();
  }

  /* ---------- 移动端菜单 ---------- */
  function initMenu() {
    const t = document.querySelector(".menu-toggle");
    const sb = document.getElementById("sidebar");
    const scrim = document.querySelector(".scrim");
    if (!t || !sb) return;
    const close = () => { sb.classList.remove("open"); if (scrim) scrim.classList.remove("open"); };
    t.addEventListener("click", () => { sb.classList.toggle("open"); if (scrim) scrim.classList.toggle("open"); });
    if (scrim) scrim.addEventListener("click", close);
    sb.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
  }

  /* ---------- 搜索 ---------- */
  function initSearch() {
    if (!BOOK) return;
    const overlay = document.getElementById("search-overlay");
    const input = document.getElementById("search-input");
    const results = document.getElementById("search-results");
    const openBtn = document.getElementById("search-btn");
    if (!overlay || !input || !results) return;
    let sel = 0, items = [];

    function render(q) {
      q = q.trim().toLowerCase();
      const list = !q ? BOOK.flat : BOOK.flat.filter((s) =>
        (s.title + " " + s.id + " " + (s.keywords || "") + " " + s.part).toLowerCase().includes(q));
      items = list;
      if (!list.length) { results.innerHTML = `<div class="search-empty">没有匹配的小节。</div>`; return; }
      results.innerHTML = list.map((s, idx) =>
        `<a href="${ROOT}${s.file}" class="${idx === 0 ? "sel" : ""}" data-i="${idx}">
           <div class="sr-part">${s.partLabel} · ${s.id}</div>
           <div class="sr-title">${s.title}</div></a>`).join("");
      sel = 0;
    }
    function open() { overlay.classList.add("open"); input.value = ""; render(""); input.focus(); }
    function close() { overlay.classList.remove("open"); }
    function move(d) {
      const links = [...results.querySelectorAll("a")];
      if (!links.length) return;
      links[sel] && links[sel].classList.remove("sel");
      sel = (sel + d + links.length) % links.length;
      links[sel].classList.add("sel");
      links[sel].scrollIntoView({ block: "nearest" });
    }
    if (openBtn) openBtn.addEventListener("click", open);
    input.addEventListener("input", () => render(input.value));
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
      else if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); open(); }
      else if (overlay.classList.contains("open")) {
        if (e.key === "Escape") close();
        else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
        else if (e.key === "Enter") { const a = results.querySelector("a.sel"); if (a) location.href = a.href; }
      }
    });
  }

  /* ---------- 代码：复制 + 极简高亮 ---------- */
  const KW = /\b(def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|with|try|except|finally|raise|lambda|yield|async|await|self|export|const|let|var|function)\b/g;
  const BUILTIN = /\b(np|torch|print|len|range|list|dict|str|int|float|enumerate|zip|super)\b/g;
  function escapeHtml(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
  function hlPlain(text, lang) {
    let s = escapeHtml(text);
    if (lang !== "text") {
      s = s.replace(KW, '<span class="tok-kw">$1</span>');
      s = s.replace(BUILTIN, '<span class="tok-builtin">$1</span>');
    }
    s = s.replace(/\b(\d+\.?\d*)\b/g, '<span class="tok-num">$1</span>');
    return s;
  }
  function highlight(raw, lang) {
    const re = /(#[^\n]*)|(\/\/[^\n]*)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')/g;
    let out = "", last = 0, m;
    while ((m = re.exec(raw)) !== null) {
      out += hlPlain(raw.slice(last, m.index), lang);
      if (m[1] || m[2]) out += `<span class="tok-com">${escapeHtml(m[0])}</span>`;
      else out += `<span class="tok-str">${escapeHtml(m[0])}</span>`;
      last = re.lastIndex;
    }
    out += hlPlain(raw.slice(last), lang);
    return out;
  }
  function initCode() {
    document.querySelectorAll(".code").forEach((box) => {
      const code = box.querySelector("code");
      if (code && !code.dataset.hl) {
        const lang = box.dataset.lang || "python";
        code.innerHTML = highlight(code.textContent, lang);
        code.dataset.hl = "1";
      }
      const cp = box.querySelector(".cp");
      if (cp) cp.addEventListener("click", () => {
        navigator.clipboard.writeText(code.textContent).then(() => {
          const t = cp.textContent; cp.textContent = "已复制 ✓";
          setTimeout(() => (cp.textContent = t), 1200);
        });
      });
    });
  }

  /* ---------- KaTeX（vendor 本地；缺失时横幅提示） ---------- */
  const KATEX_MACROS = {
    "\\R": "{}^{A}_{B}R",
    "\\T": "{}^{A}_{B}T",
    "\\Atan": "\\operatorname{Atan2}",
    "\\arraystretch": "1.28",
    "\\cA": "c\\alpha", "\\sA": "s\\alpha",
    "\\dd": "\\mathrm{d}",
  };
  const KATEX_OPTS = {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
    ],
    macros: KATEX_MACROS,
    strict: "ignore",
    throwOnError: false,
  };
  function renderMathIn(el) {
    if (window.renderMathInElement) window.renderMathInElement(el, KATEX_OPTS);
  }
  function renderMath() {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, KATEX_OPTS);
    } else {
      const art = document.querySelector(".article") || document.body;
      const warn = document.createElement("div");
      warn.className = "callout warn";
      warn.innerHTML = `<div class="c-h">数学渲染未加载</div><p>KaTeX 资源缺失，公式将以原始文本显示。请确认 assets/vendor/katex/ 完整。</p>`;
      art.prepend(warn);
    }
  }

  /* ---------- Widget 自动挂载（懒加载） ---------- */
  function initWidgets() {
    const nodes = document.querySelectorAll("[data-widget]");
    if (!nodes.length) return;
    const mount = (el) => {
      const name = el.dataset.widget;
      const reg = window.EBWidgets || {};
      if (reg[name]) {
        try { reg[name](el); } catch (e) { console.error("widget", name, e); el.innerHTML = `<div class="search-empty">部件 ${name} 初始化失败。</div>`; }
      } else {
        el.innerHTML = `<div class="search-empty">未注册的部件：${name}</div>`;
      }
      el.dataset.mounted = "1";
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && !en.target.dataset.mounted) { mount(en.target); io.unobserve(en.target); }
        });
      }, { rootMargin: "200px" });
      nodes.forEach((n) => io.observe(n));
    } else {
      nodes.forEach(mount);
    }
  }

  /* ---------- quiz ---------- */
  function initQuiz() {
    document.querySelectorAll(".quiz").forEach((q) => {
      const fb = q.querySelector(".q-fb");
      q.querySelectorAll(".q-opt").forEach((opt) => {
        opt.addEventListener("click", () => {
          const ok = opt.dataset.correct === "1";
          q.querySelectorAll(".q-opt").forEach((o) => o.classList.remove("correct", "wrong"));
          opt.classList.add(ok ? "correct" : "wrong");
          if (fb) {
            fb.textContent = ok ? (opt.dataset.fb || "✓ 回答正确。") : (opt.dataset.fb || "✗ 再想想。");
            renderMathIn(fb);
          }
        });
      });
    });
  }

  /* ---------- init（每个 init 独立隔离，互不传染） ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    [initTheme, renderSidebar, renderPrevNext, renderRail, initProgress,
     initMenu, initSearch, initCode, initWidgets, initQuiz, renderMath,
    ].forEach((fn) => { try { fn(); } catch (e) { console.error(fn.name, e); } });
  });
})();
