/* traj-arm-sim — RRR 平面臂走轨迹：joint-space cubic vs Cartesian LSPB 对比动画。
   挂载：4-6。课件 L5/L6 例：l=(4,3,1)，via 点 (t,x,y,θ) = (0,-4,0,90),(2,0,3,45),(4,3,3,30),(7,4,0,0)。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["traj-arm-sim"] = function (rootEl) {
  const W = window.EBW, T = window.trajCore, K = window.kinCore;
  const DEG = W.DEG;
  const l = [4, 3, 1];

  // via 点（课件）：(X,Y) 为 link2 末端，θ 为第三杆相对 X 轴夹角
  const vias = [
    { t: 0, x: -4, y: 0, th: 90 },
    { t: 2, x: 0, y: 3, th: 45 },
    { t: 4, x: 3, y: 3, th: 30 },
    { t: 7, x: 4, y: 0, th: 0 },
  ];
  const T7 = 7;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "joint";
  row.appendChild(W.seg([
    { label: "joint-space cubic（先 IK 再规划）", value: "joint" },
    { label: "Cartesian LSPB（规划末端再 IK）", value: "cart" },
  ], mode, (v) => { mode = v; restart(); }));
  let t = 0, playing = true;
  row.appendChild(W.slider("时间 t", 0, T7, 0.05, t, (v) => { t = v; playing = false; draw(); }, "s").wrap);

  const cv = W.canvas(560, 380);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;color:var(--ink-soft);margin-top:6px;white-space:pre;" });
  layout.appendChild(out);
  const k = 38;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k - 10];

  // 预计算轨迹
  function jointCubic() {
    // 对每个 via 求 IK（腕点=(x,y)，φ=th），取 elbow-down 分支，再对 θ1,θ2,θ3 各做 clamped spline
    const qs = vias.map((v) => K.ik3R(l[0], l[1], l[2], v.x + l[2] * Math.cos(v.th * DEG), v.y + l[2] * Math.sin(v.th * DEG), v.th * DEG, +1));
    const ts = vias.map((v) => v.t);
    const splines = [0, 1, 2].map((j) => T.cubicSpline(ts, qs.map((q) => [q.q1, q.q2, q.q3][j]), "clamped", 0, 0));
    return (t) => splines.map((sp, j) => T.splineEval(ts, sp, t).pos);
  }
  function cartLSPB() {
    const ts = vias.map((v) => v.t), tbs = [0.5, 0.5, 0.5, 0.5];
    const mk = (get) => T.lspbMulti(ts, vias.map(get), tbs);
    const solX = mk((v) => v.x), solY = mk((v) => v.y), solTh = mk((v) => v.th);
    return (t) => {
      const x = T.lspbEval(ts, vias.map((v) => v.x), tbs, solX, t).pos;
      const y = T.lspbEval(ts, vias.map((v) => v.y), tbs, solY, t).pos;
      const th = T.lspbEval(ts, vias.map((v) => v.th), tbs, solTh, t).pos;
      const q = K.ik3R(l[0], l[1], l[2], x + l[2] * Math.cos(th * DEG), y + l[2] * Math.sin(th * DEG), th * DEG, +1);
      return q ? [q.q1, q.q2, q.q3] : null;
    };
  }
  let trajFn = null;
  function restart() { trajFn = mode === "joint" ? jointCubic() : cartLSPB(); trail = []; draw(); }
  let trail = [];

  function draw() {
    if (!trajFn) restart();
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    // via 点标记
    vias.forEach((v) => {
      const p = toPx(v.x, v.y);
      ctx.strokeStyle = W.c("warn"); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.stroke();
      ctx.fillStyle = W.c("ink-faint"); ctx.font = "10px monospace";
      ctx.fillText(`t=${v.t}`, p[0] + 7, p[1] - 7);
    });
    // 末端参考轨迹（link2 末端）
    ctx.strokeStyle = W.c("border-strong"); ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const tt = T7 * i / 200;
      const q = trajFn(tt);
      if (!q) continue;
      const pts = W.planarChain(l, q, 0, 0);
      const wrist = pts[2];
      const p = toPx(wrist.x, wrist.y);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.setLineDash([]);
    // 当前手臂
    const q = trajFn(t);
    if (q) {
      const pts = W.planarChain(l, q, 0, 0);
      trail.push([pts[2].x, pts[2].y]);
      if (trail.length > 400) trail.shift();
      ctx.strokeStyle = W.c("interactive"); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6;
      ctx.beginPath();
      trail.forEach(([x, y], i) => { const p = toPx(x, y); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.stroke(); ctx.globalAlpha = 1;
      W.drawArm(ctx, pts, toPx, {});
      out.textContent = `t = ${t.toFixed(2)}s   θ = [${q.map((a) => (a / DEG).toFixed(1) + "°").join(", ")}]\n` +
        `腕点（link2 末端）= (${pts[2].x.toFixed(2)}, ${pts[2].y.toFixed(2)})   虚线 = 末端参考路径\n` +
        (mode === "joint" ? `joint-space：每个关节各自一条 smooth cubic —— 关节空间平滑，但末端路径不是直线。` : `Cartesian：末端按 LSPB 走「直线+抛物过渡」，再逐点 IK —— 路径可控，但 IK 计算量大。`);
    } else {
      out.textContent = `t = ${t.toFixed(2)}s：IK 无解（轨迹穿出 workspace！这正是 Cartesian 规划要检查的风险）。`;
    }
  }

  const loop = W.loop(layout, () => {
    if (!playing) return;
    t += 0.03;
    if (t > T7) { t = 0; trail = []; }
    // 同步 slider 显示
    const s = row.querySelector('input[type="range"]');
    if (s) { s.value = t; s.previousElementSibling && 0; }
    draw();
  });
  restart();
  W.onTheme(() => draw());
};
