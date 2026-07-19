/* jacobian-lab — 2R 手臂三模式实验台：
   模式 propagation：逐 link 看 v/ω 如何沿链传播（q̇ → 各关节端点速度）；
   模式 jacobian：q̇ → 末端速度向量 + manipulability ellipse + 奇异性演示；
   模式 statics：末端受力 F → τ = JᵀF 各关节力矩。
   挂载：5-2 / 5-3 / 5-4。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["jacobian-lab"] = function (rootEl) {
  const W = window.EBW, K = window.kinCore;
  const DEG = W.DEG;
  const l1 = 1.2, l2 = 0.9;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "jacobian";
  row.appendChild(W.seg([
    { label: "速度传播", value: "propagation" },
    { label: "Jacobian 与奇异性", value: "jacobian" },
    { label: "静力学 τ = JᵀF", value: "statics" },
  ], mode, (v) => { mode = v; syncSliders(); redraw(); }));

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { q1: 35, q2: 60, qd1: 0.8, qd2: -0.5, fx: 3, fy: -2 };
  let sliderObjs = {};
  function syncSliders() {
    sliderRow.innerHTML = ""; sliderObjs = {};
    const defs = [["θ₁", "q1", -180, 180, "°"], ["θ₂", "q2", -179, 179, "°"]];
    if (mode !== "statics") defs.push(["θ̇₁", "qd1", -2, 2, " rad/s"], ["θ̇₂", "qd2", -2, 2, " rad/s"]);
    else defs.push(["F_x（末端受力）", "fx", -5, 5, " N"], ["F_y", "fy", -5, 5, " N"]);
    defs.forEach(([lab, k, mn, mx, u]) => {
      sliderObjs[k] = W.slider(lab, mn, mx, k.startsWith("qd") ? 0.05 : (k.startsWith("f") ? 0.1 : 1), S[k], (v) => { S[k] = v; redraw(); }, u);
      sliderRow.appendChild(sliderObjs[k].wrap);
    });
  }

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.15fr) minmax(250px,.85fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(470, 390);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);
  const k = 130;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border"); ctx.lineWidth = 1;
    for (let r = 0.5; r <= 2.1; r += 0.5) { ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, r * k, 0, 7); ctx.stroke(); }
    const q1 = S.q1 * DEG, q2 = S.q2 * DEG;
    const pts = W.planarChain([l1, l2], [q1, q2], 0, 0);
    const J = K.jac2R(l1, l2, q1, q2);
    const tip = pts[2], el = pts[1];
    W.drawArm(ctx, pts, toPx, {});
    const qd = [S.qd1, S.qd2];

    let txt = `θ = (${S.q1}°, ${S.q2}°)\nJ = [${J[0][0].toFixed(3)}  ${J[0][1].toFixed(3)}]\n    [${J[1][0].toFixed(3)}  ${J[1][1].toFixed(3)}]\n\n`;

    if (mode === "propagation" || mode === "jacobian") {
      const vTip = [J[0][0] * qd[0] + J[0][1] * qd[1], J[1][0] * qd[0] + J[1][1] * qd[1]];
      // 关节 1 端点速度（v1 = J(只含 col1)·qd1）
      const vEl = [-l1 * Math.sin(q1) * qd[0], l1 * Math.cos(q1) * qd[0]];
      const vs = 40;
      W.arrow(ctx, toPx(el.x, el.y), toPx(el.x + vEl[0] * vs / 100, el.y + vEl[1] * vs / 100), W.c("g103"));
      W.arrow(ctx, toPx(tip.x, tip.y), toPx(tip.x + vTip[0] * vs / 100, tip.y + vTip[1] * vs / 100), W.c("interactive"));
      if (mode === "propagation") {
        txt += `θ̇ = (${qd[0].toFixed(2)}, ${qd[1].toFixed(2)}) rad/s\n\n`;
        txt += `ω₁ = ${qd[0].toFixed(2)}，ω₂ = ${(qd[0] + qd[1]).toFixed(2)}（角速度沿链累加）\n\n`;
        txt += `关节1端点 v = Ẑ×P·θ̇₁ = (${vEl[0].toFixed(2)}, ${vEl[1].toFixed(2)})\n`;
        txt += `末端 v = J·θ̇ = (${vTip[0].toFixed(2)}, ${vTip[1].toFixed(2)}) m/s\n\n`;
        txt += `紫箭头 = 关节1端点速度；绿箭头 = 末端速度。\n注意末端速度是「继承的 + 新增的」之和。`;
      }
    }
    if (mode === "jacobian") {
      const [s1, s2] = K.svd2x2(J);
      // manipulability ellipse：ẋ = J q̇，|q̇|=1 → 椭圆，半轴 σ1, σ2
      const ptsE = [];
      for (let a = 0; a <= 64; a++) {
        const t = a / 64 * 2 * Math.PI;
        const u = [Math.cos(t), Math.sin(t)];
        const v = [J[0][0] * u[0] + J[0][1] * u[1], J[1][0] * u[0] + J[1][1] * u[1]];
        ptsE.push(v);
      }
      const es = 28;
      ctx.strokeStyle = W.c("rl"); ctx.lineWidth = 1.5;
      ctx.beginPath();
      ptsE.forEach((v, i) => { const p = toPx(tip.x + v[0] * es / 100, tip.y + v[1] * es / 100); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.closePath(); ctx.stroke();
      txt += `\n奇异值 σ = (${s1.toFixed(3)}, ${s2.toFixed(3)})\n`;
      txt += `manipulability w = σ₁·σ₂ = ${(s1 * s2).toFixed(3)}\n\n`;
      txt += `铜色椭圆：|θ̇|=1 的所有关节速度映射出的末端速度集合。\n`;
      if (s2 < 0.25) txt += `⚠ σ₂≈0：接近奇异位形！有一个方向几乎动不了（椭圆压扁），\n且产生该方向速度需要极大的 θ̇（J⁻¹ 发散）。`;
      else txt += `椭圆越扁（σ₂/σ₁ 越小）越接近奇异。把 θ₂ 拖到 0° 或 ±180° 试试。`;
    }
    if (mode === "statics") {
      const F = [S.fx, S.fy];
      const tau = [J[0][0] * F[0] + J[1][0] * F[1], J[0][1] * F[0] + J[1][1] * F[1]];
      const fs = 25;
      W.arrow(ctx, toPx(tip.x, tip.y), toPx(tip.x + F[0] * fs / 100, tip.y + F[1] * fs / 100), W.c("warn"), 3);
      txt += `末端受力 F = (${F[0].toFixed(1)}, ${F[1].toFixed(1)}) N\n\n`;
      txt += `τ = Jᵀ F：\n  τ₁ = ${tau[0].toFixed(2)} N·m\n  τ₂ = ${tau[1].toFixed(2)} N·m\n\n`;
      txt += `物理意义：要让末端「顶住」这个力，各关节需输出这些力矩。\n`;
      const [s1, s2] = K.svd2x2(J);
      if (s2 < 0.25) txt += `\n⚠ 接近奇异：沿某方向的力几乎不产生关节力矩 ——\n手臂可以「免费」抵抗任意大的该方向外力。`;
      // 力矩条
      txt += `\n\nτ₁ ${"█".repeat(Math.min(30, Math.round(Math.abs(tau[0]))))} ${tau[0].toFixed(2)}\nτ₂ ${"█".repeat(Math.min(30, Math.round(Math.abs(tau[1]))))} ${tau[1].toFixed(2)}`;
    }
    out.textContent = txt;
  }
  syncSliders(); redraw();
  W.onTheme(redraw);
};
