/* lspb-lab — Linear + Parabolic Blends 实验台。
   挂载：4-5 / 4-6。三段 via 结构（课件 L6 例：点 (−4,0,3,4) @ t (0,2,4,7)，blend 可调），
   t 滑条显示当前区域与公式；θ̈ 不足时警告；pseudo via 演示。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["lspb-lab"] = function (rootEl) {
  const W = window.EBW, T = window.trajCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { tb: 0.5, t: 1.0 };
  sliderRow.appendChild(W.slider("blend 时长 tb（每点相同）", 0.2, 1.2, 0.05, S.tb, (v) => { S.tb = v; redraw(); }, "s").wrap);
  sliderRow.appendChild(W.slider("时间 t（播放头）", 0, 7, 0.05, S.t, (v) => { S.t = v; redraw(); }, "s").wrap);

  const ts = [0, 2, 4, 7], ps = [-4, 0, 3, 4];
  const cv = W.canvas(860, 340);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(out);

  function redraw() {
    const tbs = [S.tb, S.tb, S.tb, S.tb];
    const sol = T.lspbMulti(ts, ps, tbs);
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    const padL = 50, padT = 20, w = cv.w - padL - 20, hP = 150, hV = 90;
    const t2x = (t) => padL + (t / 7) * w;
    const pMin = -5, pMax = 5, vMax = Math.max(3, ...sol.v.map(Math.abs)) * 1.3;
    const yP = (p) => padT + hP / 2 - (p / (pMax - pMin) * 2) * (hP / 2 - 6);
    const yV = (v) => padT + hP + 20 + hV / 2 - (v / vMax) * (hV / 2 - 6);
    // 区域底色
    for (let k = 0; k <= 3; k++) {
      const lo = k === 0 ? ts[0] : ts[k] - tbs[k] / 2;
      const hi = k === 3 ? ts[3] : ts[k] + tbs[k] / 2;
      ctx.fillStyle = "rgba(200,117,45,0.08)";
      ctx.fillRect(t2x(lo), padT, t2x(hi) - t2x(lo), hP + 20 + hV);
    }
    // pos 曲线
    ctx.strokeStyle = W.c("border-strong");
    ctx.strokeRect(padL, padT, w, hP);
    ctx.strokeRect(padL, padT + hP + 20, w, hV);
    ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
    ctx.fillText("θ(t)", 10, padT + hP / 2);
    ctx.fillText("θ̇(t)", 10, padT + hP + 20 + hV / 2);
    ctx.strokeStyle = W.c("accent"); ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 400; i++) {
      const t = 7 * i / 400;
      const e = T.lspbEval(ts, ps, tbs, sol, t);
      const x = t2x(t), y = yP(e.pos);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    // via 点（实际轨迹不过点！）
    ctx.fillStyle = W.c("warn");
    ps.forEach((p, i) => { ctx.beginPath(); ctx.arc(t2x(ts[i]), yP(p), 4, 0, 7); ctx.fill(); });
    // vel 曲线
    ctx.strokeStyle = W.c("interactive"); ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 400; i++) {
      const t = 7 * i / 400;
      const e = T.lspbEval(ts, ps, tbs, sol, t);
      const x = t2x(t), y = yV(e.vel);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    // 播放头
    const e = T.lspbEval(ts, ps, tbs, sol, S.t);
    ctx.strokeStyle = W.c("rl"); ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(t2x(S.t), padT); ctx.lineTo(t2x(S.t), padT + hP + 20 + hV); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = W.c("rl");
    ctx.beginPath(); ctx.arc(t2x(S.t), yP(e.pos), 5, 0, 7); ctx.fill();

    const regionNames = { blend0: "起始 parabolic 段", blendEnd: "末尾 parabolic 段" };
    const rn = regionNames[e.region] || (e.region.startsWith("linear") ? `linear 段 ${e.region.slice(6)}` : `via 点 parabolic 段（${e.region.slice(5)}）`);
    out.textContent =
      `t = ${S.t.toFixed(2)}s → ${rn}\n` +
      `θ = ${e.pos.toFixed(3)}，θ̇ = ${e.vel.toFixed(3)}，θ̈ = ${e.acc.toFixed(3)}\n\n` +
      `段速度 v = [${sol.v.map((x) => x.toFixed(2)).join(", ")}]\n` +
      `blend 加速度 a = [${sol.a.map((x) => x.toFixed(2)).join(", ")}]\n\n` +
      `注意：轨迹并不经过铜色的 via 点（除非 a→∞）。` +
      (S.tb > 0.8 ? `\n⚠ tb 越大，via 点附近「抄近道」越明显；要保证过点需用 pseudo via points。` : "");
  }
  redraw();
  W.onTheme(redraw);
};
