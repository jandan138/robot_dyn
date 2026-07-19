/* traj-cubic-lab — cubic / quintic / spline 轨迹曲线实验台。
   挂载：4-2 / 4-3 / 4-4。边界条件滑条 → θ/θ̇/θ̈ 三曲线；via 点编辑器看多段 spline。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["traj-cubic-lab"] = function (rootEl) {
  const W = window.EBW, T = window.trajCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "cubic";
  row.appendChild(W.seg([
    { label: "单段 cubic", value: "cubic" },
    { label: "单段 quintic", value: "quintic" },
    { label: "多段 cubic spline", value: "spline" },
  ], mode, (v) => { mode = v; syncUI(); redraw(); }));

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { p0: 10, pf: 40, v0: 0, vf: 0, a0: 0, af: 0, tf: 4 };
  let sliderObjs = {};
  function syncUI() {
    sliderRow.innerHTML = ""; sliderObjs = {};
    const defs = [["θ₀", "p0", -90, 90, "°"], ["θf", "pf", -90, 90, "°"], ["θ̇₀", "v0", -60, 60, "°/s"]];
    if (mode !== "spline") defs.push(["θ̇f", "vf", -60, 60, "°/s"]);
    if (mode === "quintic") defs.push(["θ̈₀", "a0", -60, 60, "°/s²"], ["θ̈f", "af", -60, 60, "°/s²"]);
    defs.push(["时长 tf", "tf", 1, 8, "s"]);
    defs.forEach(([lab, k, mn, mx, u]) => {
      sliderObjs[k] = W.slider(lab, mn, mx, 1, S[k], (v) => { S[k] = v; redraw(); }, u);
      sliderRow.appendChild(sliderObjs[k].wrap);
    });
  }

  const cv = W.canvas(860, 380);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;color:var(--ink-soft);margin-top:8px;white-space:pre;" });
  layout.appendChild(out);

  function curves() {
    // 返回 [{t, pos, vel, acc}]（deg 单位）
    const pts = [];
    if (mode === "cubic") {
      const c = T.cubicCoeffs(S.p0, S.pf, S.v0, S.vf, S.tf);
      for (let i = 0; i <= 100; i++) { const t = S.tf * i / 100; pts.push({ t, ...T.cubicEval(c, t) }); }
    } else if (mode === "quintic") {
      const c = T.quinticCoeffs(S.p0, S.pf, S.v0, S.vf, S.a0, S.af, S.tf);
      for (let i = 0; i <= 100; i++) { const t = S.tf * i / 100; pts.push({ t, ...T.quinticEval(c, t) }); }
    } else {
      // 三段 spline：固定 via 结构，端点速度由 S.v0 控制（clamped）
      const ts = [0, S.tf * 0.3, S.tf * 0.6, S.tf];
      const ps = [S.p0, (S.p0 + S.pf) / 2 + 25, (S.p0 + S.pf) / 2 - 15, S.pf];
      const coeffs = T.cubicSpline(ts, ps, "clamped", S.v0, 0);
      for (let i = 0; i <= 200; i++) { const t = S.tf * i / 200; pts.push({ t, ...T.splineEval(ts, coeffs, t) }); }
      return { pts, vias: ts.map((t, i) => ({ t, p: ps[i] })) };
    }
    return { pts, vias: [{ t: 0, p: S.p0 }, { t: S.tf, p: S.pf }] };
  }

  function redraw() {
    const { pts, vias } = curves();
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    const rows = [
      ["pos (°)", (p) => p.pos, W.c("accent")],
      ["vel (°/s)", (p) => p.vel, W.c("interactive")],
      ["acc (°/s²)", (p) => p.acc, W.c("warn")],
    ];
    const tf = S.tf;
    const colW = 120, rowH = 120, padL = 60;
    const maxV = Math.max(30, ...pts.map((p) => Math.abs(p.vel)));
    const maxA = Math.max(30, ...pts.map((p) => Math.abs(p.acc)));
    const maxP = Math.max(30, ...pts.map((p) => Math.abs(p.pos)));
    const maxs = [maxP, maxV, maxA];
    rows.forEach(([name, get, col], r) => {
      const y0 = r * rowH + 20, hh = rowH - 34;
      ctx.strokeStyle = W.c("border-strong");
      ctx.strokeRect(padL, y0, cv.w - padL - 20, hh);
      ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
      ctx.fillText(name, 6, y0 + hh / 2);
      // 零线
      ctx.strokeStyle = W.c("border"); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(padL, y0 + hh / 2); ctx.lineTo(cv.w - 20, y0 + hh / 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => {
        const x = padL + (p.t / tf) * (cv.w - padL - 20);
        const y = y0 + hh / 2 - (get(p) / maxs[r]) * (hh / 2 - 4);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
      if (r === 0) {
        ctx.fillStyle = W.c("warn");
        vias.forEach((v) => {
          const x = padL + (v.t / tf) * (cv.w - padL - 20);
          const y = y0 + hh / 2 - (v.p / maxs[r]) * (hh / 2 - 4);
          ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
        });
      }
    });
    if (mode === "cubic") {
      const c = T.cubicCoeffs(S.p0, S.pf, S.v0, S.vf, S.tf);
      out.textContent = `θ(t) = ${c[0].toFixed(1)} ${c[1] >= 0 ? "+" : ""}${c[1].toFixed(2)}t ${c[2] >= 0 ? "+" : ""}${c[2].toFixed(2)}t² ${c[3] >= 0 ? "+" : ""}${c[3].toFixed(2)}t³\n` +
        `a₂ = 3(θf−θ₀)/tf² − (2θ̇₀+θ̇f)/tf = ${c[2].toFixed(2)}，a₃ = −2(θf−θ₀)/tf³ + (θ̇f+θ̇₀)/tf² = ${c[3].toFixed(2)}`;
    } else if (mode === "quintic") {
      out.textContent = `quintic 同时锁定两端的位置、速度、加速度（6 条件 6 未知数）。\n对比 cubic：把 θ̈₀/θ̈f 调大，加速度曲线两端被「钉」住。`;
    } else {
      out.textContent = `4 个点 3 段 cubic：via 点处速度与加速度自动连续（12 未知数 12 方程）。\n注意 via 点（铜点）处曲线光滑通过 —— 这正是 spline 的定义性性质。`;
    }
  }
  syncUI(); redraw();
  W.onTheme(redraw);
};
