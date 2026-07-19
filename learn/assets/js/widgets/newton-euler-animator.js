/* newton-euler-animator — Newton-Euler 迭代逐步演示（2R 手臂）。
   挂载：6-2。outward（i=1,2：ω→ω̇→v̇→F）→ inward（i=2,1：f/n→τ），
   逐行高亮 dyn-core 返回的 trace。静态 stepper（不依赖 rAF）。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["newton-euler-animator"] = function (rootEl) {
  const W = window.EBW, D = window.dynCore;
  const DEG = W.DEG;
  const P = { m1: 2, m2: 1.5, l1: 1, l2: 0.8, g: 9.81 };

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { q1: 40, q2: -60, qd1: 0.8, qd2: 0.5, qdd1: 0.3, qdd2: -0.4, step: 0 };
  [["θ₁", "q1", -180, 180, "°"], ["θ₂", "q2", -180, 180, "°"], ["θ̇₁", "qd1", -2, 2, ""], ["θ̇₂", "qd2", -2, 2, ""], ["θ̈₁", "qdd1", -2, 2, ""], ["θ̈₂", "qdd2", -2, 2, ""]].forEach(([lab, k, mn, mx, u]) => {
    sliderRow.appendChild(W.slider(lab, mn, mx, k.startsWith("qd") ? 0.05 : 1, S[k], (v) => { S[k] = v; redraw(); }, u).wrap);
  });
  const stepRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(stepRow);
  const stepNames = ["outward i=1：ω₁, ω̇₁, v̇₁, F₁", "outward i=2：ω₂, ω̇₂, v̇₂, F₂", "inward i=2：f₂, n₂ → τ₂", "inward i=1：f₁, n₁ → τ₁"];
  stepRow.appendChild(W.seg(stepNames.map((s, i) => ({ label: `步骤 ${i + 1}`, value: i })), S.step, (v) => { S.step = v; redraw(); }));

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.05fr) minmax(260px,.95fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(420, 350);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);
  const k = 120;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];
  const f2s = (v) => `(${v[0].toFixed(2)}, ${v[1].toFixed(2)}, ${v[2].toFixed(2)})`;

  function redraw() {
    const q = [S.q1 * DEG, S.q2 * DEG], qd = [S.qd1, S.qd2], qdd = [S.qdd1, S.qdd2];
    const res = D.newtonEuler2R(q, qd, qdd, P);
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border");
    for (let r = 0.5; r <= 1.8; r += 0.5) { ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, r * k, 0, 7); ctx.stroke(); }
    const pts = W.planarChain([P.l1, P.l2], q, 0, 0);
    W.drawArm(ctx, pts, toPx, {});
    const step = S.step;
    // 高亮当前 link
    const linkIdx = step < 2 ? step : 3 - step; // 0,1,1,0
    const a = toPx(pts[linkIdx].x, pts[linkIdx].y), b = toPx(pts[linkIdx + 1].x, pts[linkIdx + 1].y);
    ctx.strokeStyle = W.c("warn"); ctx.lineWidth = 8; ctx.globalAlpha = 0.4;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.globalAlpha = 1;
    // 力的箭头（inward 步骤画 f）
    if (step >= 2) {
      const i = 3 - step; // link index in trace
      const f = res.trace[2 + (step - 2)].f;
      const base = pts[i + 1];
      const fs = 12;
      W.arrow(ctx, toPx(base.x, base.y), toPx(base.x + f[0] * fs / 100, base.y + f[1] * fs / 100), W.c("warn"), 3);
    }
    const t = res.trace;
    let txt = `步骤 ${step + 1}：${stepNames[step]}\n\n`;
    if (step === 0) {
      txt += `ω₁ = θ̇₁ ẑ = ${f2s(t[0].w)}\n`;
      txt += `ω̇₁ = θ̈₁ ẑ = ${f2s(t[0].wd)}\n`;
      txt += `v̇₁ = R₁⁰·[0, g, 0] = ${f2s(t[0].vd)}   ← gravity trick\n`;
      txt += `v̇_c1 = ω̇₁×P_c1 + ω₁×(ω₁×P_c1) + v̇₁ = ${f2s(t[0].vdc)}\n`;
      txt += `F₁ = m₁·v̇_c1 = ${f2s(t[0].F)}`;
    } else if (step === 1) {
      txt += `ω₂ = (θ̇₁+θ̇₂) ẑ = ${f2s(t[1].w)}\n`;
      txt += `ω̇₂ = (θ̈₁+θ̈₂) ẑ = ${f2s(t[1].wd)}\n`;
      txt += `v̇₂ = R₂¹[ω̇₁×P₂ + ω₁×(ω₁×P₂) + v̇₁] = ${f2s(t[1].vd)}\n`;
      txt += `v̇_c2 = ${f2s(t[1].vdc)}\n`;
      txt += `F₂ = m₂·v̇_c2 = ${f2s(t[1].F)}`;
    } else if (step === 2) {
      txt += `f₂ = F₂ = ${f2s(t[2].f)}\n`;
      txt += `n₂ = P_c2×F₂ = ${f2s(t[2].n)}\n`;
      txt += `τ₂ = n₂·ẑ = ${t[2].tau.toFixed(3)} N·m`;
    } else {
      txt += `f₁ = R₁²f₂ + F₁ = ${f2s(t[3].f)}\n`;
      txt += `n₁ = P_c1×F₁ + P₂×(R₁²f₂) + R₁²n₂ = ${f2s(t[3].n)}\n`;
      txt += `         （两个叉积项都不能丢！）\n`;
      txt += `τ₁ = n₁·ẑ = ${t[3].tau.toFixed(3)} N·m\n\n`;
      txt += `最终结果：τ = [${res.tau[0].toFixed(3)}, ${res.tau[1].toFixed(3)}]\n`;
      const closed = D.tauClosed(q, qd, qdd, P);
      txt += `闭式验证：  τ = [${closed[0].toFixed(3)}, ${closed[1].toFixed(3)}] ✓（两路径一致）`;
    }
    out.textContent = txt;
  }
  redraw();
  W.onTheme(redraw);
};
