/* pd-torque-lab — 单关节（单摆）控制实验：PD / PID / gravity feedforward。
   挂载：7-1。模型：ml²θ̈ + cθ̇ + mgl·sinθ = τ（真实单摆，非线性）。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["pd-torque-lab"] = function (rootEl) {
  const W = window.EBW;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  const S = { target: 90, kp: 20, ki: 0, kd: 4, ff: false };
  let sliderObjs = {};
  const defs = [["目标角度", "target", -170, 170, "°"], ["Kp", "kp", 0, 60, ""], ["Ki", "ki", 0, 20, ""], ["Kd", "kd", 0, 15, ""]];
  defs.forEach(([lab, k, mn, mx, u]) => {
    sliderObjs[k] = W.slider(lab, mn, mx, k === "target" ? 1 : 0.5, S[k], (v) => { S[k] = v; restart(); }, u);
    row.appendChild(sliderObjs[k].wrap);
  });
  row.appendChild(W.seg([{ label: "无 gravity feedforward", value: false }, { label: "加 gravity feedforward", value: true }], S.ff, (v) => { S.ff = v; restart(); }));

  const cv = W.canvas(860, 300);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;color:var(--ink-soft);margin-top:6px;white-space:pre;" });
  layout.appendChild(out);

  const m = 1, l = 1, g = 9.81, cVisc = 0.5;
  let log = null;
  function restart() {
    log = [];
    let th = 0, w = 0, integ = 0;
    const tgt = S.target * W.DEG;
    const dt = 0.005, T = 6;
    for (let t = 0; t < T; t += dt) {
      const e = tgt - th;
      integ += e * dt;
      const ff = S.ff ? m * g * l * Math.sin(th) : 0;
      const tau = S.kp * e + S.ki * integ - S.kd * w + ff;
      const acc = (tau - cVisc * w - m * g * l * Math.sin(th)) / (m * l * l);
      // 半隐式 Euler（控制循环足够）
      w += acc * dt;
      th += w * dt;
      if (log.length % 5 === 0 || true) log.push({ t, th, e });
    }
    draw();
  }
  function draw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    const padL = 55, padT = 24, w = cv.w - padL - 20, h = cv.h - padT - 30;
    ctx.strokeStyle = W.c("border-strong"); ctx.strokeRect(padL, padT, w, h);
    const tgt = S.target;
    const t2x = (t) => padL + (t / 6) * w;
    const yMin = Math.min(-10, tgt - 30, ...log.map((p) => p.th / W.DEG)) - 10;
    const yMax = Math.max(10, tgt + 30, ...log.map((p) => p.th / W.DEG)) + 10;
    const th2y = (d) => padT + h - ((d - yMin) / (yMax - yMin)) * h;
    // 目标线
    ctx.strokeStyle = W.c("warn"); ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(padL, th2y(tgt)); ctx.lineTo(padL + w, th2y(tgt)); ctx.stroke();
    ctx.setLineDash([]);
    // 响应曲线
    ctx.strokeStyle = W.c("accent"); ctx.lineWidth = 2; ctx.beginPath();
    log.forEach((p, i) => {
      const x = t2x(p.t), y = th2y(p.th / W.DEG);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
    ctx.fillText(`θ(t)（°），虚线 = 目标 ${tgt}°`, padL, 14);
    const last = log[log.length - 1];
    const ssErr = tgt - last.th / W.DEG;
    out.textContent =
      `模型：ml²θ̈ + ${cVisc}θ̇ + mgl·sinθ = τ（真实非线性单摆）\n` +
      `控制律：τ = Kp·e ${S.ki > 0 ? "+ Ki·∫e " : ""}+ Kd·ė${S.ff ? " + mgl·sinθ（feedforward）" : ""}\n\n` +
      `稳态误差 ≈ ${ssErr.toFixed(2)}°` +
      (!S.ff && S.ki === 0 ? `（纯 PD 顶不住重力 → 恒有静差；加 Ki 或 feedforward 可消除）` :
        S.ki > 0 ? `（Ki 把长期误差积回来 → 静差趋于 0，但可能带来超调/振荡）` :
        `（feedforward 直接补偿重力项 → 无静差且不需要积分）`);
  }
  restart();
  W.onTheme(draw);
};
