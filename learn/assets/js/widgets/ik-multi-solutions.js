/* ik-multi-solutions — 平面 RRR 手臂：给定 (x, y, φ)，并排展示两组 IK 解。
   挂载：3-2/3-3。l1=5, l2=2, l3=1（课件 L4 数值）。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["ik-multi-solutions"] = function (rootEl) {
  const W = window.EBW, K = window.kinCore;
  const DEG = W.DEG;
  const l1 = 5, l2 = 2, l3 = 1;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const T = { x: 3, y: 5, phi: 45 };
  sliderRow.appendChild(W.slider("目标 x", -7, 7, 0.1, T.x, (v) => { T.x = v; redraw(); }).wrap);
  sliderRow.appendChild(W.slider("目标 y", -7, 7, 0.1, T.y, (v) => { T.y = v; redraw(); }).wrap);
  sliderRow.appendChild(W.slider("目标姿态 φ", -180, 180, 1, T.phi, (v) => { T.phi = v; redraw(); }, "°").wrap);

  const grid = W.el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:14px;" });
  layout.appendChild(grid);
  const cvA = W.canvas(400, 320), cvB = W.canvas(400, 320);
  const capA = W.el("div", { style: "font-size:.82rem;color:var(--ink-soft);margin-bottom:4px;" }, "解 ①（θ₂ > 0）");
  const capB = W.el("div", { style: "font-size:.82rem;color:var(--ink-soft);margin-bottom:4px;" }, "解 ②（θ₂ < 0）");
  const outA = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;color:var(--ink-soft);margin-top:4px;white-space:pre;" });
  const outB = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;color:var(--ink-soft);margin-top:4px;white-space:pre;" });
  const boxA = W.el("div"), boxB = W.el("div");
  boxA.appendChild(capA); boxA.appendChild(cvA.canvas); boxA.appendChild(outA);
  boxB.appendChild(capB); boxB.appendChild(cvB.canvas); boxB.appendChild(outB);
  grid.appendChild(boxA); grid.appendChild(boxB);
  const warn = W.el("div", { style: "margin-top:8px;" });
  layout.appendChild(warn);

  function drawOne(cv, elbow, out) {
    const ctx = cv.ctx, k = 22;
    const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border-strong"); ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, (l1 + l2 + l3) * k, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    const phi = T.phi * DEG;
    // 目标（末端 + 姿态短线）
    const tp = toPx(T.x, T.y);
    ctx.strokeStyle = W.c("warn"); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tp[0], tp[1], 6, 0, 7); ctx.stroke();
    const dd = 14;
    ctx.beginPath(); ctx.moveTo(tp[0], tp[1]);
    ctx.lineTo(tp[0] + dd * Math.cos(phi), tp[1] - dd * Math.sin(phi)); ctx.stroke();

    const sol = K.ik3R(l1, l2, l3, T.x, T.y, phi, elbow);
    if (!sol) { out.textContent = "无解（腕点超出可达范围）"; return false; }
    const pts = W.planarChain([l1, l2, l3], [sol.q1, sol.q2, sol.q3], 0, 0);
    W.drawArm(ctx, pts, toPx, {});
    out.textContent = `θ₁ = ${(sol.q1 / DEG).toFixed(1)}°\nθ₂ = ${(sol.q2 / DEG).toFixed(1)}°\nθ₃ = ${(sol.q3 / DEG).toFixed(1)}°`;
    return true;
  }

  function redraw() {
    const okA = drawOne(cvA, +1, outA);
    const okB = drawOne(cvB, -1, outB);
    warn.innerHTML = (okA && okB)
      ? `<div class="callout note" style="margin:0"><div class="c-h">同一个 (x, y, φ)，两组合法关节角</div><p>实际机器人只能选一组：通常选「离当前关节角最近」的那组（最快、最省能），或者能避开障碍物的那组。试试把 φ 转动 90°，观察两组解怎么「分家」。</p></div>`
      : `<div class="callout warn" style="margin:0"><div class="c-h">至少一组无解</div><p>目标（含姿态要求）已超出可达范围。注意 φ 会消耗一个自由度：能碰到点的位置，未必能以任意姿态碰到。</p></div>`;
  }
  redraw();
  W.onTheme(redraw);
};
