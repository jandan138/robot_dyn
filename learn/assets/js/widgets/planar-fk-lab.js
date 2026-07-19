/* planar-fk-lab — 平面 2R/3R 手臂：拖关节角，看末端位置与 FK 数值，末端描迹。
   挂载：2-4。核心：FK 公式 = 你看到的图形。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["planar-fk-lab"] = function (rootEl) {
  const W = window.EBW, K = window.kinCore;
  const DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let n = 2;
  const segN = W.seg([{ label: "2 连杆", value: 2 }, { label: "3 连杆", value: 3 }], n, (v) => { n = v; syncSliders(); redraw(); });
  row.appendChild(segN);
  let tracing = true;
  const btnTrace = W.button("清除轨迹", () => { trail = []; redraw(); });
  row.appendChild(btnTrace);

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { q: [30, 45, -20], l: [120, 90, 60] };
  let trail = [];
  let sliderObjs = [];

  function syncSliders() {
    sliderRow.innerHTML = ""; sliderObjs = [];
    for (let i = 0; i < n; i++) {
      ((i) => {
        const s = W.slider(`θ${i + 1}（关节角）`, -180, 180, 1, S.q[i], (v) => { S.q[i] = v; step(); }, "°");
        sliderObjs.push(s); sliderRow.appendChild(s.wrap);
      })(i);
    }
  }

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.15fr) minmax(230px,.85fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(480, 400);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);

  const scale = 1.15;
  const toPx = (x, y) => [cv.w / 2 + x * scale, cv.h / 2 - y * scale];

  function fk() {
    const links = S.l.slice(0, n), qs = S.q.slice(0, n).map((d) => d * DEG);
    const pts = W.planarChain(links, qs, 0, 0);
    let phi = qs.reduce((a, b) => a + b, 0);
    return { pts, tip: pts[n], phi };
  }

  function step() {
    const { tip } = fk();
    trail.push([tip.x, tip.y]);
    if (trail.length > 3000) trail.shift();
    redraw();
  }

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    // 网格 + workspace 圆环
    ctx.strokeStyle = W.c("border"); ctx.lineWidth = 1;
    for (let r = 60; r <= 300; r += 60) { ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, r * scale / 2, 0, 7); ctx.stroke(); }
    const { pts, tip, phi } = fk();
    // workspace 边界
    const L = S.l.slice(0, n).reduce((a, b) => a + b, 0);
    ctx.strokeStyle = W.c("ink-faint"); ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, L * scale, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // 轨迹
    if (trail.length > 1) {
      ctx.strokeStyle = W.c("interactive"); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5;
      ctx.beginPath();
      trail.forEach(([x, y], i) => { const p = toPx(x, y); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    W.drawArm(ctx, pts, toPx, {});
    // 末端坐标十字线
    const tp = toPx(tip.x, tip.y);
    ctx.strokeStyle = W.c("interactive"); ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tp[0], tp[1]); ctx.lineTo(tp[0], cv.h / 2); ctx.moveTo(tp[0], tp[1]); ctx.lineTo(cv.w / 2, tp[1]); ctx.stroke();
    ctx.setLineDash([]);

    const qs = S.q.slice(0, n).map((d) => d * DEG);
    let txt = `关节角 θ = [${S.q.slice(0, n).map((d) => d + "°").join(", ")}]\n\n`;
    txt += `末端位置（FK）：\n  x = ${(tip.x / 100).toFixed(3)}\n  y = ${(tip.y / 100).toFixed(3)}\n  φ = ${(phi / DEG).toFixed(1)}°\n\n`;
    if (n === 2) {
      txt += `x = l₁c₁ + l₂c₁₂\ny = l₁s₁ + l₂s₁₂\n(l₁=1.2, l₂=0.9)`;
    } else {
      txt += `x = l₁c₁ + l₂c₁₂ + l₃c₁₂₃\ny = l₁s₁ + l₂s₁₂ + l₃s₁₂₃\n(l₁=1.2, l₂=0.9, l₃=0.6)`;
    }
    out.textContent = txt;
  }
  syncSliders(); redraw();
  W.onTheme(redraw);
};
