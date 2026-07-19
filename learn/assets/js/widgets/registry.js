/* =========================================================================
   registry.js — widget 注册表 + 共享辅助
   每个 widget 文件向 window.EBWidgets[name] 注册一个 init(rootEl) 函数。
   book.js 扫描 [data-widget] 并在进入视口时挂载（懒加载）。
   规范：widget 不做数学计算（调 core）；颜色一律 EBW.c()；动画尊重 reduced
   与离屏 pause；数值直播用 Unicode 纯文本（不用 KaTeX）。
   ========================================================================= */
window.EBWidgets = window.EBWidgets || {};

window.EBW = {
  reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  ns: "http://www.w3.org/2000/svg",
  DEG: Math.PI / 180,

  /* 读取主题色 */
  c(name) {
    return getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim() || "#888";
  },
  el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "style") e.style.cssText = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (html != null) e.innerHTML = html;
    return e;
  },
  svg(tag, attrs) {
    const e = document.createElementNS(this.ns, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  },
  clamp(v, a, b) { return Math.max(a, Math.min(b, v)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  rng(seed) {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  },
  fmt(v, digits) {
    if (digits == null) digits = 2;
    if (!isFinite(v)) return "—";
    return (v >= 0 ? "+" : "") + v.toFixed(digits);
  },
  deg(rad) { return rad / this.DEG; },
  rad(deg) { return deg * this.DEG; },

  /* 控件构造 */
  slider(label, min, max, step, val, oninput, unit) {
    const wrap = this.el("div", { class: "ctrl" });
    const lab = this.el("label", null, `<span>${label}</span><b>${val}${unit || ""}</b>`);
    const inp = this.el("input", { type: "range", min, max, step, value: val });
    inp.addEventListener("input", () => { lab.querySelector("b").textContent = inp.value + (unit || ""); oninput(parseFloat(inp.value)); });
    wrap.appendChild(lab); wrap.appendChild(inp);
    return { wrap, input: inp, setVal: (v) => { inp.value = v; lab.querySelector("b").textContent = v + (unit || ""); } };
  },
  seg(options, val, onchange) {
    const wrap = this.el("div", { class: "seg" });
    options.forEach((o) => {
      const b = this.el("button", o.value === val ? { class: "on" } : null, o.label);
      b.addEventListener("click", () => {
        wrap.querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        onchange(o.value);
      });
      wrap.appendChild(b);
    });
    return wrap;
  },
  button(label, onclick, primary) {
    const b = this.el("button", { class: "btn" + (primary ? " primary" : "") }, label);
    b.addEventListener("click", onclick);
    return b;
  },

  /* DPR 感知的 canvas */
  canvas(w, h) {
    const c = this.el("canvas", { style: "width:100%;max-width:" + w + "px;aspect-ratio:" + w + "/" + h + ";" });
    const dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    return { canvas: c, ctx, w, h };
  },

  /* rAF 循环：离屏/hidden 自动 pause；返回句柄 */
  loop(el, fn) {
    let raf = null, running = false;
    const step = (t) => { fn(t); raf = requestAnimationFrame(step); };
    const start = () => { if (!running && !this.reduced) { running = true; raf = requestAnimationFrame(step); } };
    const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = null; };
    const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting && !document.hidden) ? start() : stop()));
    io.observe(el);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    fn(performance.now()); // 至少画一帧静态
    return { start, stop };
  },

  /* 主题切换时重绘 */
  onTheme(redraw) {
    document.addEventListener("themechange", () => redraw());
  },

  /* 平面串联臂几何：links=[l1,l2,..]，qs 为绝对/相对角度（相对）。返回各关节点 [{x,y},..] 含 base 与 tip */
  planarChain(links, qs, x0, y0) {
    let x = x0 || 0, y = y0 || 0, ang = 0;
    const pts = [{ x, y }];
    links.forEach((l, i) => {
      ang += qs[i];
      x += l * Math.cos(ang); y += l * Math.sin(ang);
      pts.push({ x, y });
    });
    return pts;
  },

  /* 画平面臂：ctx、pts（planarChain 输出）、坐标变换 toPx、样式 opts */
  drawArm(ctx, pts, toPx, opts) {
    opts = opts || {};
    const lw = opts.lw || 4;
    ctx.lineCap = "round";
    for (let i = 0; i < pts.length - 1; i++) {
      const a = toPx(pts[i].x, pts[i].y), b = toPx(pts[i + 1].x, pts[i + 1].y);
      ctx.strokeStyle = opts.linkColor || this.c("accent");
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    pts.forEach((p, i) => {
      const a = toPx(p.x, p.y);
      ctx.fillStyle = i === pts.length - 1 ? (opts.tipColor || this.c("interactive")) : (opts.jointColor || this.c("rl"));
      ctx.beginPath(); ctx.arc(a[0], a[1], i === 0 ? 5 : 4, 0, 7); ctx.fill();
    });
  },

  /* 画向量箭头：从 (x0,y0) 到 (x0+dx, y0+dy) */
  arrow(ctx, from, to, color, lw) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw || 2;
    ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.lineTo(to[0], to[1]); ctx.stroke();
    const ux = dx / len, uy = dy / len, s = 7;
    ctx.beginPath();
    ctx.moveTo(to[0], to[1]);
    ctx.lineTo(to[0] - ux * s - uy * s * 0.5, to[1] - uy * s + ux * s * 0.5);
    ctx.lineTo(to[0] - ux * s + uy * s * 0.5, to[1] - uy * s - ux * s * 0.5);
    ctx.closePath(); ctx.fill();
  },
};
