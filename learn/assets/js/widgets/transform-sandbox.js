/* transform-sandbox — 2D canvas：mapping vs operator 双视角 + T 链复合。
   挂载：1-3。可拖 frame {B}（位置+朝向）或切换 operator 模式对点做先转后移，
   实时显示 4×4 T 的数值与「同一个矩阵的两种读法」。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["transform-sandbox"] = function (rootEl) {
  const W = window.EBW, M3 = window.math3d;
  const DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "mapping";
  row.appendChild(W.seg([
    { label: "Mapping：描述 frame + 换坐标", value: "mapping" },
    { label: "Operator：先转后移，移动点", value: "operator" },
  ], mode, (v) => { mode = v; redraw(); }));

  const sliders = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliders);
  const S = { th: 30, tx: 100, ty: -50, px: 60, py: 40 };
  [["θ（B 相对 A 的朝向）", "th", -180, 180, "°"],
   ["tx（B 原点在 A 的 x）", "tx", -200, 200, ""],
   ["ty（B 原点在 A 的 y）", "ty", -200, 200, ""],
   ["点的 x（在 B 中 / 原坐标）", "px", -160, 160, ""],
   ["点的 y", "py", -160, 160, ""]].forEach(([lab, k, mn, mx, u]) => {
    sliders.appendChild(W.slider(lab, mn, mx, 1, S[k], (v) => { S[k] = v; redraw(); }, u).wrap);
  });

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.2fr) minmax(230px,.8fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(520, 380);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);

  // 画布坐标：y 向下为正；数学坐标 y 向上
  const toPx = (x, y) => [cv.w / 2 + x, cv.h / 2 - y];

  function drawFrame(ctx, T, scale, faded, label) {
    // T: 2D 刚体变换 [[c,-s,tx],[s,c,ty]]
    const o = toPx(T[0][2], T[1][2]);
    const axes = [[[T[0][0], T[1][0]], "#d8493b", "X"], [[T[0][1], T[1][1]], "#3d9a50", "Y"]];
    axes.forEach(([d, col, name]) => {
      const tip = toPx(T[0][2] + d[0] * scale, T[1][2] + d[1] * scale);
      ctx.strokeStyle = faded ? col + "55" : col; ctx.lineWidth = faded ? 1.5 : 3;
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      if (!faded) { ctx.fillStyle = col; ctx.font = "12px monospace"; ctx.fillText(name, tip[0] + 5, tip[1]); }
    });
    ctx.fillStyle = faded ? "#999" : "#c8752d";
    ctx.beginPath(); ctx.arc(o[0], o[1], 4, 0, 7); ctx.fill();
    if (label) { ctx.fillStyle = "#888"; ctx.font = "12px monospace"; ctx.fillText(label, o[0] + 8, o[1] - 8); }
  }

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    // 网格
    ctx.strokeStyle = "#8882"; ctx.lineWidth = 1;
    for (let x = -240; x <= 240; x += 40) { const [a, b] = [toPx(x, -170), toPx(x, 170)]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    for (let y = -160; y <= 160; y += 40) { const [a, b] = [toPx(-240, y), toPx(240, y)]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

    const c = Math.cos(S.th * DEG), s = Math.sin(S.th * DEG);
    const T = [[c, -s, S.tx], [s, c, S.ty]]; // ^A_B T 的 2×3 形式
    drawFrame(ctx, [[1, 0, 0], [0, 1, 0]], 60, true, "{A}");
    drawFrame(ctx, T, 60, false, "{B}");

    let resX, resY, note;
    if (mode === "mapping") {
      // ^A P = T · ^B P
      resX = c * S.px - s * S.py + S.tx;
      resY = s * S.px + c * S.py + S.ty;
      note = `Mapping：点 P 在 {B} 中坐标 (${S.px}, ${S.py})\n` +
        `  ᴬP = ᴬ_BT · ᴮP = (${resX.toFixed(1)}, ${resY.toFixed(1)})\n` +
        `  即：P 的世界坐标 = R·ᴮP + t`;
      // B 中的点：在 B 局部画
      const lp = toPx(S.tx + c * S.px - s * S.py, S.ty + s * S.px + c * S.py);
      ctx.fillStyle = "#0d9488";
      ctx.beginPath(); ctx.arc(lp[0], lp[1], 5, 0, 7); ctx.fill();
      ctx.font = "12px monospace"; ctx.fillText("P", lp[0] + 7, lp[1] - 7);
    } else {
      // operator：点在 {A} 中先转后移
      resX = c * S.px - s * S.py + S.tx;
      resY = s * S.px + c * S.py + S.ty;
      const p0 = toPx(S.px, S.py);
      ctx.fillStyle = "#888";
      ctx.beginPath(); ctx.arc(p0[0], p0[1], 4, 0, 7); ctx.fill();
      ctx.fillText("P₁", p0[0] + 7, p0[1] - 7);
      const p1 = toPx(resX, resY);
      ctx.fillStyle = "#0d9488";
      ctx.beginPath(); ctx.arc(p1[0], p1[1], 5, 0, 7); ctx.fill();
      ctx.fillText("P₂", p1[0] + 7, p1[1] - 7);
      ctx.strokeStyle = "#0d948866"; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      ctx.setLineDash([]);
      note = `Operator：P₁=(${S.px}, ${S.py}) 在 {A} 中先绕原点转 ${S.th}° 再平移 (${S.tx}, ${S.ty})\n` +
        `  P₂ = R(θ)·P₁ + t = (${resX.toFixed(1)}, ${resY.toFixed(1)})\n` +
        `  与 mapping 是同一个矩阵！差别只在「你读它的方式」。`;
    }
    const f = (x) => (x >= 0 ? " " : "") + x.toFixed(3);
    out.textContent =
      `ᴬ_BT = [R | t] =\n[ ${f(c)} ${f(-s)} ${f(S.tx)} ]\n[ ${f(s)}  ${f(c)} ${f(S.ty)} ]\n[ 0.000  0.000  1.000 ]\n\n` +
      note + `\n\n逆变换 ᴮ_AT = [Rᵀ | −Rᵀt]：\n` +
      (() => {
        const ix = c * -S.tx + s * -S.ty, iy = -s * -S.tx + c * -S.ty;
        return `[ ${f(c)} ${f(s)} ${f(ix)} ]\n[ ${f(-s)}  ${f(c)} ${f(iy)} ]`;
      })();
  }
  redraw();
  W.onTheme(redraw);
};
