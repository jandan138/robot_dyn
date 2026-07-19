/* rotation-sequences-lab — 2D canvas：旋转顺序的两个核心事实。
   挂载：1-2。
   模式一「非交换」：先 X 后 Y vs 先 Y 后 X，两个结果并排（课件 Fixed-2/Euler-2 例）。
   模式二「Duality」：X-Y-Z Fixed(γ,β,α) ≡ Z-Y-X Euler(α,β,γ)，同一 R（课件 Euler-1 结论）。
   β=±90° 时给出 gimbal lock 退化提示。轴测投影，纯 2D canvas。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["rotation-sequences-lab"] = function (rootEl) {
  const W = window.EBW, M3 = window.math3d;
  const DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "noncommute";
  row.appendChild(W.seg([
    { label: "顺序非交换（先 X 后 Y vs 先 Y 后 X）", value: "noncommute" },
    { label: "Duality：Fixed(XYZ) ≡ Euler(ZYX)", value: "duality" },
  ], mode, (v) => { mode = v; syncUI(); redraw(); }));

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const grid = W.el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:14px;" });
  layout.appendChild(grid);
  const cvA = W.canvas(430, 300), cvB = W.canvas(430, 300);
  const capA = W.el("div", { style: "font-size:.82rem;color:var(--ink-soft);margin-bottom:6px;" });
  const capB = W.el("div", { style: "font-size:.82rem;color:var(--ink-soft);margin-bottom:6px;" });
  const boxA = W.el("div"); boxA.appendChild(capA); boxA.appendChild(cvA.canvas);
  const boxB = W.el("div"); boxB.appendChild(capB); boxB.appendChild(cvB.canvas);
  grid.appendChild(boxA); grid.appendChild(boxB);
  const readout = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(readout);

  const A = { x: 60, y: 30, g: 60, b: 30, a: 0 };
  let sliders = [];

  function syncUI() {
    sliderRow.innerHTML = ""; sliders = [];
    const defs = mode === "noncommute"
      ? [["θx（绕 X 的角度）", "x"], ["θy（绕 Y 的角度）", "y"]]
      : [["γ（X / X′）", "g"], ["β（Y / Y′）", "b"], ["α（Z / Z′）", "a"]];
    defs.forEach(([lab, key]) => {
      const s = W.slider(lab, -180, 180, 0.5, A[key], (v) => { A[key] = v; redraw(); }, "°");
      sliders.push(s); sliderRow.appendChild(s.wrap);
    });
    capA.textContent = mode === "noncommute" ? "① 先 X 后 Y：R = Ry(θy)·Rx(θx)" : "X-Y-Z Fixed：R = Rz(α)·Ry(β)·Rx(γ)";
    capB.textContent = mode === "noncommute" ? "② 先 Y 后 X：R = Rx(θx)·Ry(θy)" : "Z-Y-X Euler：R = Rz′(α)·Ry′(β)·Rx′(γ)";
  }

  function project(v) {
    const k = 70;
    return [k * (v[0] - v[1] * 0.5), -k * (v[2] - v[1] * 0.35)];
  }
  function drawTriad(ctx, w, h, R, title) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2 + 20);
    const cols = ["#d8493b", "#3d9a50", "#3e7cb1"];
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((ax, i) => {
      const p = project(ax);
      ctx.strokeStyle = cols[i] + "55"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p[0] * 1.35, p[1] * 1.35); ctx.stroke();
    });
    for (let i = 0; i < 3; i++) {
      const p = project([R[i], R[3 + i], R[6 + i]]);
      ctx.strokeStyle = cols[i]; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p[0], p[1]); ctx.stroke();
      ctx.fillStyle = cols[i]; ctx.font = "11px monospace";
      ctx.fillText("XYZ"[i], p[0] + 4, p[1] - 4);
    }
    ctx.restore();
    ctx.fillStyle = "#888"; ctx.font = "11px monospace";
    ctx.fillText(title, 8, 14);
  }

  const fmtR = (R) => {
    const f = (x) => (x >= 0 ? " " : "") + x.toFixed(3);
    return `[${f(R[0])} ${f(R[1])} ${f(R[2])}]\n[${f(R[3])} ${f(R[4])} ${f(R[5])}]\n[${f(R[6])} ${f(R[7])} ${f(R[8])}]`;
  };

  function redraw() {
    let RA, RB;
    if (mode === "noncommute") {
      RA = M3.m3.mul(M3.m3.ry(A.y * DEG), M3.m3.rx(A.x * DEG));
      RB = M3.m3.mul(M3.m3.rx(A.x * DEG), M3.m3.ry(A.y * DEG));
    } else {
      // X-Y-Z fixed(γ,β,α) 与 Z-Y-X euler(α,β,γ) 数学上是同一个 R
      RA = M3.m3.mul(M3.m3.rz(A.a * DEG), M3.m3.mul(M3.m3.ry(A.b * DEG), M3.m3.rx(A.g * DEG)));
      RB = RA.slice();
    }
    drawTriad(cvA.ctx, cvA.w, cvA.h, RA, capA.textContent);
    drawTriad(cvB.ctx, cvB.w, cvB.h, RB, capB.textContent);
    if (mode === "noncommute") {
      const same = RA.every((x, i) => Math.abs(x - RB[i]) < 1e-9);
      readout.textContent = `① R =\n${fmtR(RA)}\n\n② R =\n${fmtR(RB)}\n\n` +
        (same ? "两个结果相同（这只在特殊角度成立）" : "两个结果不同 —— 旋转不可交换（non-commutative），所以「顺序」必须写进定义。");
    } else {
      readout.textContent = `两种拆解得到完全相同的 R：\n${fmtR(RA)}\n\n` +
        `X-Y-Z Fixed(γ=${A.g}°, β=${A.b}°, α=${A.a}°) ≡ Z-Y-X Euler(α=${A.a}°, β=${A.b}°, γ=${A.g}°)\n` +
        `口诀：Fixed 先转的放「后面」（operator 视角）；Euler 先转的放「前面」（mapping 视角）。`;
      if (Math.abs(Math.abs(A.b) - 90) < 1) {
        readout.textContent += `\n\n⚠ β≈±90°：退化点！第一转与第三转绕同一方向 —— gimbal lock，反解公式失效。`;
      }
    }
  }
  syncUI(); redraw();
  W.onTheme(redraw);
};
