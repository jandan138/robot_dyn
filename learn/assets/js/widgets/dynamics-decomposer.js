/* dynamics-decomposer — 2R 手臂：调 (q, q̇, q̈)，τ 实时分解为 M / V / G。
   挂载：6-4 / 6-5。另有控制模式：PD / PD+gravity / computed torque 跟踪对比。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["dynamics-decomposer"] = function (rootEl) {
  const W = window.EBW, D = window.dynCore;
  const DEG = W.DEG;
  const P = { m1: 2, m2: 1.5, l1: 1, l2: 0.8, g: 9.81 };

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "decompose";
  row.appendChild(W.seg([
    { label: "τ = M + V + G 分解", value: "decompose" },
    { label: "控制模式：跟踪实验", value: "control" },
  ], mode, (v) => { mode = v; syncUI(); redraw(); }));

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { q1: 30, q2: -50, qd1: 0.6, qd2: -1.0, qdd1: 0.5, qdd2: 0.8, kp: 40, kd: 8, ctrl: "pdg" };
  let sliderObjs = {};
  function syncUI() {
    sliderRow.innerHTML = ""; sliderObjs = {};
    const defs = mode === "decompose"
      ? [["θ₁", "q1", -180, 180, 1, "°"], ["θ₂", "q2", -180, 180, 1, "°"],
         ["θ̇₁", "qd1", -3, 3, 0.05, ""], ["θ̇₂", "qd2", -3, 3, 0.05, ""],
         ["θ̈₁", "qdd1", -3, 3, 0.05, ""], ["θ̈₂", "qdd2", -3, 3, 0.05, ""]]
      : [["目标 θ₁", "q1", -120, 120, 1, "°"], ["目标 θ₂", "q2", -120, 120, 1, "°"],
         ["Kp", "kp", 1, 100, 1, ""], ["Kd", "kd", 0, 30, 0.5, ""]];
    defs.forEach(([lab, k, mn, mx, st, u]) => {
      sliderObjs[k] = W.slider(lab, mn, mx, st, S[k], (v) => { S[k] = v; if (mode === "decompose") redraw(); else restart(); }, u);
      sliderRow.appendChild(sliderObjs[k].wrap);
    });
    if (mode === "control") {
      sliderRow.appendChild(W.seg([
        { label: "纯 PD", value: "pd" },
        { label: "PD + gravity", value: "pdg" },
        { label: "computed torque", value: "ct" },
      ], S.ctrl, (v) => { S.ctrl = v; restart(); }));
    }
  }

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.1fr) minmax(260px,.9fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(430, 360);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);
  const k = 140;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];

  /* ---------- decompose 模式 ---------- */
  function redraw() {
    if (mode === "control") { drawSim(); return; }
    const q = [S.q1 * DEG, S.q2 * DEG], qd = [S.qd1, S.qd2], qdd = [S.qdd1, S.qdd2];
    const M = D.massMatrix(q, P), V = D.velocityVector(q, qd, P), G = D.gravityVector(q, P);
    const tau = D.tauClosed(q, qd, qdd, P);
    const pts = W.planarChain([P.l1, P.l2], q, 0, 0);
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border");
    for (let r = 0.5; r <= 1.8; r += 0.5) { ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, r * k, 0, 7); ctx.stroke(); }
    W.drawArm(ctx, pts, toPx, {});
    // 分解条
    const comp = [
      ["M·θ̈", [M[0][0] * qdd[0] + M[0][1] * qdd[1], M[1][0] * qdd[0] + M[1][1] * qdd[1]], W.c("accent")],
      ["V(θ,θ̇)", V, W.c("g103")],
      ["G(θ)", G, W.c("warn")],
    ];
    let txt = `τ = M(θ)θ̈ + V(θ,θ̇) + G(θ)\n\n`;
    txt += `M = [${M[0][0].toFixed(3)}  ${M[0][1].toFixed(3)}]\n    [${M[1][0].toFixed(3)}  ${M[1][1].toFixed(3)}]  det = ${(M[0][0] * M[1][1] - M[0][1] * M[1][0]).toFixed(3)} > 0 ✓\n\n`;
    comp.forEach(([name, v, col]) => {
      txt += `${name.padEnd(8)} [${v[0].toFixed(2).padStart(7)}, ${v[1].toFixed(2).padStart(7)}]\n`;
    });
    txt += `${"─".repeat(34)}\nτ       [${tau[0].toFixed(2).padStart(7)}, ${tau[1].toFixed(2).padStart(7)}] N·m\n\n`;
    txt += `试着：把 θ̇ 归零 → V 项消失；把 θ̈ 归零 → M 项消失；\n改变姿态 → G 与 M 都跟着变（M 依赖姿态是动力耦合的根源）。`;
    out.textContent = txt;
    // 右侧画条图在 canvas 角落
    const barX = cv.w - 120, barY = 30, bw = 22, sc = 4;
    comp.forEach(([name, v, col], i) => {
      v.forEach((val, j) => {
        const x = barX + i * 30, y0 = 300;
        ctx.fillStyle = col;
        const h = -val * sc;
        ctx.fillRect(x, y0, bw, 0); // 占位
        ctx.fillRect(x, y0 - Math.max(0, h), bw, Math.abs(h));
        ctx.fillStyle = W.c("ink-soft"); ctx.font = "10px monospace";
        ctx.fillText(name[0] + (j + 1), x + 4, y0 + 14);
      });
    });
  }

  /* ---------- control 模式：仿真 ---------- */
  let sim = null;
  function restart() {
    sim = { y: [0.4, 0.6, 0, 0], t: 0, log: [] };
    const qd = [S.q1 * DEG, S.q2 * DEG];
    const dt = 0.004;
    for (let i = 0; i < 1500; i++) {
      const [q1, q2, w1, w2] = sim.y;
      const e = [qd[0] - q1, qd[1] - q2], ed = [-w1, -w2];
      let tau;
      const G = D.gravityVector([q1, q2], P);
      const V = D.velocityVector([q1, q2], [w1, w2], P);
      if (S.ctrl === "pd") {
        tau = [S.kp * e[0] + S.kd * ed[0], S.kp * e[1] + S.kd * ed[1]];
      } else if (S.ctrl === "pdg") {
        tau = [S.kp * e[0] + S.kd * ed[0] + G[0], S.kp * e[1] + S.kd * ed[1] + G[1]];
      } else {
        // computed torque：τ = M(Kp e + Kd ė) + V + G
        const M = D.massMatrix([q1, q2], P);
        const v = [S.kp * e[0] + S.kd * ed[0], S.kp * e[1] + S.kd * ed[1]];
        tau = [M[0][0] * v[0] + M[0][1] * v[1] + V[0] + G[0], M[1][0] * v[0] + M[1][1] * v[1] + V[1] + G[1]];
      }
      sim.y = D.rk4Step(sim.y, sim.t, dt, () => tau, P);
      sim.t += dt;
      if (i % 10 === 0) sim.log.push({ t: sim.t, q1: sim.y[0], q2: sim.y[1] });
    }
    drawSim();
  }
  function drawSim() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    if (!sim) { restart(); return; }
    // 误差曲线
    const qd1 = S.q1 * DEG, qd2 = S.q2 * DEG;
    const pad = 30, w = cv.w - 2 * pad, h = cv.h - 80;
    ctx.strokeStyle = W.c("border"); ctx.strokeRect(pad, 20, w, h);
    ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
    ctx.fillText("跟踪误差 e(t)（rad）", pad, 14);
    const scaleE = 0.5;
    ctx.strokeStyle = W.c("ink-faint"); ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(pad, 20 + h / 2); ctx.lineTo(pad + w, 20 + h / 2); ctx.stroke();
    ctx.setLineDash([]);
    [["q1", W.c("accent"), qd1, 0], ["q2", W.c("rl"), qd2, 1]].forEach(([name, col, qd, idx]) => {
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      sim.log.forEach((p, i) => {
        const e = (idx ? p.q2 : p.q1) - qd;
        const x = pad + (p.t / sim.t) * w;
        const y = 20 + h / 2 - e / scaleE * (h / 2);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = col; ctx.fillText("e" + name[1], pad + w - 30, 34 + idx * 14);
    });
    const e1 = (sim.y[0] - qd1), e2 = (sim.y[1] - qd2);
    const G0 = D.gravityVector([qd1, qd2], P);
    out.textContent =
      `控制器：${{ pd: "τ = Kp·e + Kd·ė", pdg: "τ = Kp·e + Kd·ė + G(q)", ct: "τ = M(Kp·e + Kd·ė) + V + G" }[S.ctrl]}\n` +
      `目标 = (${S.q1}°, ${S.q2}°)，Kp=${S.kp}, Kd=${S.kd}\n\n` +
      `稳态误差：e1 = ${e1.toFixed(4)} rad，e2 = ${e2.toFixed(4)} rad\n\n` +
      (S.ctrl === "pd" ? `纯 PD 有稳态误差（≈ Kp⁻¹·G(qd) = (${(G0[0] / S.kp).toFixed(3)}, ${(G0[1] / S.kp).toFixed(3)})）——\n重力一直在拉，控制器只能靠「持续误差」来产生对抗力矩。\n试试加大 Kp：误差变小但不会消失。` :
        S.ctrl === "pdg" ? `gravity feedforward 把 G(q) 直接补掉，稳态误差 ≈ 0。\n但 V(θ,θ̇) 未补偿，动态过程仍不完美。` :
        `computed torque 用完整动力学模型把系统「线性化」：\n每个关节变成一个独立的二阶系统，跟踪又快又准。`);
  }

  syncUI(); redraw();
  W.onTheme(redraw);
};
