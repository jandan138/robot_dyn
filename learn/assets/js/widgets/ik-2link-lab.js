/* ik-2link-lab — 平面 2R 逆向运动学：拖目标点，看肘上/肘下两组解 + 余弦定理数值。
   挂载：3-3。l1=5, l2=2（与课件 L4 例一致），默认目标 (3,5)。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["ik-2link-lab"] = function (rootEl) {
  const W = window.EBW, K = window.kinCore;
  const DEG = W.DEG;
  const l1 = 5, l2 = 2;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let elbow = +1;
  const segE = W.seg([{ label: "解 ①：elbow down（θ₂>0）", value: +1 }, { label: "解 ②：elbow up（θ₂<0）", value: -1 }], elbow, (v) => { elbow = v; redraw(); });
  row.appendChild(segE);

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const T = { x: 3, y: 5 };
  sliderRow.appendChild(W.slider("目标 x", -7, 7, 0.1, T.x, (v) => { T.x = v; redraw(); }).wrap);
  sliderRow.appendChild(W.slider("目标 y", -7, 7, 0.1, T.y, (v) => { T.y = v; redraw(); }).wrap);

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.15fr) minmax(240px,.85fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(470, 400);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);

  const k = 26; // px per unit
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];

  // 拖动目标点
  let dragging = false;
  const pick = (e) => {
    const r = cv.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (cv.w / r.width), my = (e.clientY - r.top) * (cv.h / r.height);
    return [(mx - cv.w / 2) / k, -(my - cv.h / 2) / k];
  };
  cv.canvas.addEventListener("pointerdown", (e) => { dragging = true; const [x, y] = pick(e); T.x = +x.toFixed(1); T.y = +y.toFixed(1); redraw(); });
  window.addEventListener("pointermove", (e) => { if (!dragging) return; const [x, y] = pick(e); T.x = +x.toFixed(1); T.y = +y.toFixed(1); redraw(); });
  window.addEventListener("pointerup", () => { dragging = false; });

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    // workspace 圆环
    ctx.strokeStyle = W.c("border-strong"); ctx.setLineDash([5, 5]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, (l1 + l2) * k, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, Math.abs(l1 - l2) * k, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // 目标点
    const tp = toPx(T.x, T.y);
    ctx.strokeStyle = W.c("warn"); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tp[0], tp[1], 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tp[0] - 10, tp[1]); ctx.lineTo(tp[0] + 10, tp[1]); ctx.moveTo(tp[0], tp[1] - 10); ctx.lineTo(tp[0], tp[1] + 10); ctx.stroke();

    const r2 = T.x * T.x + T.y * T.y;
    const c2 = (r2 - l1 * l1 - l2 * l2) / (2 * l1 * l2);
    let txt = `目标 P = (${T.x.toFixed(1)}, ${T.y.toFixed(1)})，l₁=${l1}, l₂=${l2}\n\n`;
    txt += `余弦定理：c₂ = (x²+y²−l₁²−l₂²)/(2l₁l₂)\n  = (${r2.toFixed(2)}−${l1 * l1}−${l2 * l2})/${2 * l1 * l2} = ${c2.toFixed(4)}\n\n`;

    if (c2 < -1 || c2 > 1) {
      txt += `|c₂| > 1 ⇒ 目标在 reachable workspace 之外，无解！`;
      out.textContent = txt;
      out.style.color = W.c("warn");
      return;
    }
    out.style.color = "";
    const sol = K.ik2R(l1, l2, T.x, T.y, elbow);
    const pts = W.planarChain([l1, l2], [sol.q1, sol.q2], 0, 0);
    W.drawArm(ctx, pts.map((p) => ({ x: p.x, y: p.y })), toPx, {});
    // 另一个解（虚影）
    const sol2 = K.ik2R(l1, l2, T.x, T.y, -elbow);
    const pts2 = W.planarChain([l1, l2], [sol2.q1, sol2.q2], 0, 0);
    ctx.globalAlpha = 0.25;
    W.drawArm(ctx, pts2, toPx, {});
    ctx.globalAlpha = 1;

    const q1d = sol.q1 / DEG, q2d = sol.q2 / DEG;
    const psi = Math.abs(Math.atan2(Math.sqrt(1 - c2 * c2), c2));
    txt += `θ₂ = ${elbow > 0 ? "+" : "−"}acos(|c₂|) = ${q2d.toFixed(1)}°\n`;
    txt += `ψ = ${(psi / DEG).toFixed(1)}°，θ₁ = atan2(y,x) ${elbow > 0 ? "−" : "+"} ψ = ${q1d.toFixed(1)}°\n\n`;
    txt += `FK 验证：x = ${(l1 * Math.cos(sol.q1) + l2 * Math.cos(sol.q1 + sol.q2)).toFixed(2)}，y = ${(l1 * Math.sin(sol.q1) + l2 * Math.sin(sol.q1 + sol.q2)).toFixed(2)} ✓\n`;
    txt += `（虚影为另一组解，切换上方按钮查看）`;
    out.textContent = txt;
  }
  redraw();
  W.onTheme(redraw);
};
