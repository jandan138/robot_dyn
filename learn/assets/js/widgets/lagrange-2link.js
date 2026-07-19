/* lagrange-2link — 2R 手臂 Lagrangian 实验台：
   摆一个姿态/速度，看动能 K、势能 P 的即时分解；播放自由摆动看 K↔P 互换与总量守恒。
   挂载：6-3。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["lagrange-2link"] = function (rootEl) {
  const W = window.EBW, D = window.dynCore;
  const DEG = W.DEG;
  const P = { m1: 2, m2: 1.5, l1: 1, l2: 0.8, g: 9.81 };

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { q1: 60, q2: -80, qd1: 0.5, qd2: 0.8 };
  [["θ₁", "q1", -180, 180, "°"], ["θ₂", "q2", -180, 180, "°"], ["θ̇₁", "qd1", -3, 3, " rad/s"], ["θ̇₂", "qd2", -3, 3, " rad/s"]].forEach(([lab, k, mn, mx, u]) => {
    sliderRow.appendChild(W.slider(lab, mn, mx, k.startsWith("qd") ? 0.05 : 1, S[k], (v) => { S[k] = v; redraw(); }, u).wrap);
  });
  const btnRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(btnRow);
  let playing = false, simY = null, simLog = [];
  btnRow.appendChild(W.button(playing ? "⏸ 停止自由摆动" : "▶ 从当前姿态自由摆动（τ=0）", () => {
    playing = !playing;
    if (playing) {
      simY = [S.q1 * DEG, S.q2 * DEG, S.qd1, S.qd2];
      simLog = [];
      loop.start();
    } else loop.stop();
    redrawBtn();
  }, true));
  function redrawBtn() { btnRow.querySelector("button").textContent = playing ? "⏸ 停止自由摆动" : "▶ 从当前姿态自由摆动（τ=0）"; }

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.05fr) minmax(250px,.95fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(420, 360);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);
  const k = 130;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];

  function energies(q, qd) {
    const [q1, q2] = q, [qd1, qd2] = qd;
    const c2 = Math.cos(q2);
    const v1sq = P.l1 * P.l1 * qd1 * qd1;
    const v2sq = v1sq + P.l2 * P.l2 * (qd1 + qd2) * (qd1 + qd2) + 2 * P.l1 * P.l2 * (qd1 * qd1 + qd1 * qd2) * c2;
    const K = 0.5 * P.m1 * v1sq + 0.5 * P.m2 * v2sq;
    const U = P.m1 * P.g * P.l1 * Math.sin(q1) + P.m2 * P.g * (P.l1 * Math.sin(q1) + P.l2 * Math.sin(q1 + q2));
    return { K, U };
  }

  const loop = W.loop(layout, () => {
    if (!playing) return;
    for (let i = 0; i < 3; i++) simY = D.rk4Step(simY, 0, 0.008, () => [0, 0], P);
    S.q1 = ((simY[0] / DEG + 540) % 360) - 180;
    S.q2 = ((simY[1] / DEG + 540) % 360) - 180;
    const e = energies([simY[0], simY[1]], [simY[2], simY[3]]);
    simLog.push(e);
    if (simLog.length > 500) simLog.shift();
    redraw(true);
  });

  function redraw(fromLoop) {
    const q = [S.q1 * DEG, S.q2 * DEG], qd = [S.qd1, S.qd2];
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border");
    for (let r = 0.5; r <= 1.8; r += 0.5) { ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, r * k, 0, 7); ctx.stroke(); }
    const pts = W.planarChain([P.l1, P.l2], q, 0, 0);
    W.drawArm(ctx, pts, toPx, {});
    const e = playing ? energies([simY[0], simY[1]], [simY[2], simY[3]]) : energies(q, qd);
    const L = e.K - e.U, H = e.K + e.U;
    out.textContent =
      `K（动能）= ${e.K.toFixed(2)} J\n` +
      `P（势能）= ${e.U.toFixed(2)} J\n` +
      `L = K − P = ${L.toFixed(2)} J\n` +
      `总能量 K + P = ${H.toFixed(2)} J${playing ? "（τ=0 自由摆动：总量守恒）" : ""}\n\n` +
      `K 的组成（用 Jacobian 组装）：\n` +
      `K = ½ θ̇ᵀ [ m₁J_v1ᵀJ_v1 + m₂J_v2ᵀJ_v2 ] θ̇\n` +
      `  = ½ θ̇ᵀ M(θ) θ̇   ← 质量矩阵就藏在动能里`;
    // 能量条
    const bx = cv.w - 90;
    [["K", e.K, W.c("accent")], ["P", e.U, W.c("warn")]].forEach(([name, val, col], i) => {
      const x = bx + i * 40, base = 330, sc = 3;
      ctx.fillStyle = col;
      const h = val * sc;
      ctx.fillRect(x, base - Math.max(0, h), 26, Math.abs(h) || 1);
      ctx.fillStyle = W.c("ink-soft"); ctx.font = "11px monospace";
      ctx.fillText(name, x + 6, base + 14);
    });
  }
  redraw();
  W.onTheme(redraw);
};
