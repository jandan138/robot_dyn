/* rmp-leaf-lab — RMP 加权合成实验台。
   挂载：8-3。2D 质点实时仿真：target / collision / damping 三个 leaf
   各出加速度（彩色箭头），resolve 加权合成（黑箭头）；碰撞 leaf 可开关
   （w=0，对应工程里 metric_scalar: 0）。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["rmp-leaf-lab"] = function (rootEl) {
  const W = window.EBW, P = window.planCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);

  const S = {
    kp: 6, kd: 3, gain: 12, d0: 1.0, kdDamp: 1.2, wDamp: 0.15,
    collOn: true,
    goal: { x: 8.4, y: 1.4 },
    obs: [{ x: 4.4, y: 2.6, r: 0.6 }],
    x: [1.0, 3.6], v: [0, 0],
    trace: [], playing: true, drag: null,
  };
  const W2 = { x: 10, y: 5 };

  row.appendChild(W.slider("target：位置增益 kp", 1, 20, 0.5, S.kp, (v) => { S.kp = v; }).wrap);
  row.appendChild(W.slider("target：速度阻尼 kd", 0, 8, 0.2, S.kd, (v) => { S.kd = v; }).wrap);
  row.appendChild(W.slider("collision：增益", 0, 40, 1, S.gain, (v) => { S.gain = v; }).wrap);
  row.appendChild(W.slider("collision：激活距离 d0", 0.3, 2.5, 0.1, S.d0, (v) => { S.d0 = v; }).wrap);
  const row2 = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row2);
  const bToggle = W.button("", () => {
    S.collOn = !S.collOn; syncToggle();
  });
  function syncToggle() { bToggle.textContent = S.collOn ? "碰撞 leaf：开（点我关闭 → w=0）" : "碰撞 leaf：关（w=0，等于 metric_scalar: 0）"; }
  syncToggle();
  const bReset = W.button("↺ 重置小球", () => { S.x = [1.0, 3.6]; S.v = [0, 0]; S.trace = []; });
  row2.appendChild(bToggle); row2.appendChild(bReset);

  const cv = W.canvas(860, 430);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(out);

  const w2px = (x, y) => [x / W2.x * cv.w, cv.h - y / W2.y * cv.h];
  const px2w = (px, py) => [px / cv.w * W2.x, (cv.h - py) / cv.h * W2.y];

  cv.canvas.addEventListener("pointerdown", (e) => {
    const r = cv.canvas.getBoundingClientRect();
    const [x, y] = px2w((e.clientX - r.left) * cv.w / r.width, (e.clientY - r.top) * cv.h / r.height);
    if (Math.hypot(x - S.goal.x, y - S.goal.y) < 0.35) S.drag = { type: "goal" };
    else {
      for (let i = S.obs.length - 1; i >= 0; i--) {
        if (Math.hypot(x - S.obs[i].x, y - S.obs[i].y) < S.obs[i].r + 0.15) S.drag = { type: "obs", i };
      }
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (!S.drag) return;
    const r = cv.canvas.getBoundingClientRect();
    const [x, y] = px2w((e.clientX - r.left) * cv.w / r.width, (e.clientY - r.top) * cv.h / r.height);
    const cx = W.clamp(x, 0.2, W2.x - 0.2), cy = W.clamp(y, 0.2, W2.y - 0.2);
    if (S.drag.type === "goal") { S.goal.x = cx; S.goal.y = cy; }
    else { S.obs[S.drag.i].x = cx; S.obs[S.drag.i].y = cy; }
  });
  window.addEventListener("pointerup", () => { S.drag = null; });
  cv.canvas.style.touchAction = "none";

  const DT = 1 / 60;
  let leaves = null, composed = null;

  function step() {
    const lt = P.rmpTarget(S.x, S.v, S.goal, S.kp, S.kd);
    const lc = S.collOn ? P.rmpCollision(S.x, S.v, S.obs, S.gain, S.d0) : { f: [0, 0], w: 0 };
    const ld = P.rmpDamping(S.v, S.kdDamp, S.wDamp);
    leaves = [lt, lc, ld];
    composed = P.rmpResolve(leaves);
    S.v[0] += composed.f[0] * DT; S.v[1] += composed.f[1] * DT;
    // 限速，防止激进增益下发散
    const vm = Math.hypot(S.v[0], S.v[1]);
    if (vm > 4) { S.v[0] *= 4 / vm; S.v[1] *= 4 / vm; }
    S.x[0] += S.v[0] * DT; S.x[1] += S.v[1] * DT;
    S.x[0] = W.clamp(S.x[0], 0.05, W2.x - 0.05); S.x[1] = W.clamp(S.x[1], 0.05, W2.y - 0.05);
    if (S.trace.length === 0 || Math.hypot(S.x[0] - S.trace[S.trace.length - 1][0], S.x[1] - S.trace[S.trace.length - 1][1]) > 0.04) {
      S.trace.push([S.x[0], S.x[1]]);
      if (S.trace.length > 1200) S.trace.shift();
    }
  }

  function draw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    const sc = cv.w / W2.x;
    // d0 影响圈 + 障碍
    S.obs.forEach((o) => {
      const c = w2px(o.x, o.y);
      if (S.collOn) {
        ctx.fillStyle = W.c("warn"); ctx.globalAlpha = 0.14;
        ctx.beginPath(); ctx.arc(c[0], c[1], (o.r + S.d0) * sc, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = W.c("warn"); ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(c[0], c[1], o.r * sc, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    });
    // 轨迹
    ctx.strokeStyle = W.c("accent"); ctx.lineWidth = 2;
    ctx.beginPath();
    S.trace.forEach((p, i) => { const q = w2px(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.stroke();
    // 目标
    const g = w2px(S.goal.x, S.goal.y);
    ctx.fillStyle = W.c("interactive");
    ctx.beginPath(); ctx.arc(g[0], g[1], 8, 0, 7); ctx.fill();
    ctx.fillStyle = W.c("surface");
    ctx.beginPath(); ctx.arc(g[0], g[1], 3, 0, 7); ctx.fill();
    // 小球 + 各 leaf 加速度箭头
    const p = w2px(S.x[0], S.x[1]);
    if (leaves && composed) {
      const draw1 = (f, color, lw) => {
        const m = Math.hypot(f[0], f[1]);
        if (m < 1e-3) return;
        const L = Math.min(m, 6) * 14; // px，6 m/s² 封顶
        W.arrow(ctx, p, [p[0] + f[0] / m * L, p[1] - f[1] / m * L], color, lw);
      };
      draw1(leaves[0].f, W.c("interactive"), 2);
      if (S.collOn) draw1(leaves[1].f, W.c("warn"), 2);
      draw1(leaves[2].f, W.c("border-strong"), 2);
      const fm = Math.hypot(composed.f[0], composed.f[1]);
      if (fm > 1e-3) {
        const L = Math.min(fm, 6) * 14;
        W.arrow(ctx, p, [p[0] + composed.f[0] / fm * L, p[1] - composed.f[1] / fm * L], W.c("ink"), 3.5);
      }
    }
    ctx.fillStyle = W.c("accent");
    ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.fill();
    ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
    ctx.fillText("青=target  橙=collision  灰=damping  黑=合成", 10, 16);

    if (leaves && composed) {
      const pc = (w) => (w * 100).toFixed(0).padStart(3) + "%";
      out.textContent =
        `权重 w：target ${pc(composed.ws[0])}   collision ${pc(composed.ws[1])}   damping ${pc(composed.ws[2])}\n` +
        `|f|：target ${Math.hypot(...leaves[0].f).toFixed(2)}   collision ${Math.hypot(...leaves[1].f).toFixed(2)}   合成 ${Math.hypot(...composed.f).toFixed(2)}\n` +
        `速度 |v| = ${Math.hypot(...S.v).toFixed(2)} m/s\n` +
        (S.collOn
          ? (composed.ws[1] > 0.5 ? "碰撞 leaf 权重过半——此刻「别撞」比「到达」更重要，这就是 metric 在干活。"
            : leaves[1].w === 0 ? "小球在 d0 圈外：碰撞 leaf 关闭（w=0），完全由 target 主导。" : "小球进入 d0 圈：碰撞 leaf 权重随接近平方上升。")
          : "碰撞 leaf 已关（w=0）：径直冲向目标——撞上障碍也不会躲。");
    }
  }

  W.loop(cv.canvas, () => {
    if (!document.hidden) { step(); draw(); }
  });
  // reduced / 首帧：至少画一帧静态
  step(); draw();
  W.onTheme(draw);
};
