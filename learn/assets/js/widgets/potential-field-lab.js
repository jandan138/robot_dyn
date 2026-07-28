/* potential-field-lab — 人工势场法实验台。
   挂载：8-2。拖起点（蓝）/目标（绿）/障碍（红圆），力场箭头背景；
   「放小球」跑梯度下降，轨迹描迹；卡死时红色高亮局部极小。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["potential-field-lab"] = function (rootEl) {
  const W = window.EBW, P = window.planCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);

  const S = {
    kAtt: 1.0, kRep: 0.15, d0: 1.2,
    start: [1.0, 3.6], goal: { x: 8.6, y: 1.2 },
    obs: [{ x: 4.6, y: 2.3, r: 0.55 }, { x: 6.3, y: 3.4, r: 0.45 }],
    path: null, anim: 0, playing: false, drag: null,
  };
  const W2 = { x: 10, y: 5 }; // 世界尺寸（米）

  row.appendChild(W.slider("吸引增益 k_att", 0.2, 3, 0.1, S.kAtt, (v) => { S.kAtt = v; S.path = null; redraw(); }).wrap);
  row.appendChild(W.slider("排斥增益 k_rep", 0.01, 1, 0.01, S.kRep, (v) => { S.kRep = v; S.path = null; redraw(); }).wrap);
  row.appendChild(W.slider("影响距离 d0", 0.3, 2.5, 0.1, S.d0, (v) => { S.d0 = v; S.path = null; redraw(); }).wrap);
  const row2 = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row2);
  const bRun = W.button("▶ 放小球（梯度下降）", () => {
    S.path = P.potentialDescend(S.start, S.goal, S.obs, S);
    S.anim = 0; S.playing = !W.reduced;
    if (W.reduced) redraw();
  }, true);
  const bReset = W.button("✕ 清掉轨迹", () => { S.path = null; S.playing = false; redraw(); });
  row2.appendChild(bRun); row2.appendChild(bReset);

  const cv = W.canvas(860, 430);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(out);

  const w2px = (x, y) => [x / W2.x * cv.w, cv.h - y / W2.y * cv.h];
  const px2w = (px, py) => [px / cv.w * W2.x, (cv.h - py) / cv.h * W2.y];

  function pick(e) {
    const r = cv.canvas.getBoundingClientRect();
    const [x, y] = px2w((e.clientX - r.left) * cv.w / r.width, (e.clientY - r.top) * cv.h / r.height);
    if (Math.hypot(x - S.start[0], y - S.start[1]) < 0.35) return { type: "start" };
    if (Math.hypot(x - S.goal.x, y - S.goal.y) < 0.35) return { type: "goal" };
    for (let i = S.obs.length - 1; i >= 0; i--) {
      if (Math.hypot(x - S.obs[i].x, y - S.obs[i].y) < S.obs[i].r + 0.15) return { type: "obs", i };
    }
    return null;
  }
  cv.canvas.addEventListener("pointerdown", (e) => { S.drag = pick(e); });
  window.addEventListener("pointermove", (e) => {
    if (!S.drag) return;
    const r = cv.canvas.getBoundingClientRect();
    const [x, y] = px2w((e.clientX - r.left) * cv.w / r.width, (e.clientY - r.top) * cv.h / r.height);
    const cx = W.clamp(x, 0.2, W2.x - 0.2), cy = W.clamp(y, 0.2, W2.y - 0.2);
    if (S.drag.type === "start") S.start = [cx, cy];
    else if (S.drag.type === "goal") { S.goal.x = cx; S.goal.y = cy; }
    else { S.obs[S.drag.i].x = cx; S.obs[S.drag.i].y = cy; }
    S.path = null; S.playing = false; redraw();
  });
  window.addEventListener("pointerup", () => { S.drag = null; });
  cv.canvas.style.touchAction = "none";

  function drawScene(ctx) {
    ctx.clearRect(0, 0, cv.w, cv.h);
    // 力场箭头（粗网格采样，方向=合力，长度截断）
    for (let gy = 0.4; gy < W2.y; gy += 0.62) for (let gx = 0.4; gx < W2.x; gx += 0.62) {
      const f = P.totalForce(gx, gy, S.goal, S.obs, S);
      const fm = Math.hypot(f[0], f[1]);
      if (fm < 1e-6) continue;
      const L = Math.min(fm, 2.5) / 2.5 * 0.26;
      const a = w2px(gx, gy), b = w2px(gx + f[0] / fm * L, gy + f[1] / fm * L);
      W.arrow(ctx, a, b, W.c("border-strong"), 1);
    }
    // 障碍 + d0 影响圈
    S.obs.forEach((o) => {
      const c = w2px(o.x, o.y), sc = cv.w / W2.x;
      ctx.fillStyle = W.c("warn"); ctx.globalAlpha = 0.16;
      ctx.beginPath(); ctx.arc(c[0], c[1], (o.r + S.d0) * sc, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(c[0], c[1], o.r * sc, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    });
    // 目标（绿星）与起点（蓝点）
    const g = w2px(S.goal.x, S.goal.y);
    ctx.fillStyle = W.c("interactive");
    ctx.beginPath(); ctx.arc(g[0], g[1], 8, 0, 7); ctx.fill();
    ctx.fillStyle = W.c("surface");
    ctx.beginPath(); ctx.arc(g[0], g[1], 3, 0, 7); ctx.fill();
    const s = w2px(S.start[0], S.start[1]);
    ctx.fillStyle = W.c("accent");
    ctx.beginPath(); ctx.arc(s[0], s[1], 7, 0, 7); ctx.fill();
  }

  function drawPath(ctx, upto) {
    if (!S.path) return;
    const pts = S.path.path;
    const n = Math.min(upto == null ? pts.length : upto, pts.length);
    ctx.strokeStyle = W.c("rl"); ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = w2px(pts[i][0], pts[i][1]);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
    const e = w2px(pts[n - 1][0], pts[n - 1][1]);
    ctx.fillStyle = S.path.stuck && n === pts.length ? W.c("warn") : W.c("rl");
    ctx.beginPath(); ctx.arc(e[0], e[1], 6, 0, 7); ctx.fill();
  }

  function redraw() {
    drawScene(cv.ctx);
    drawPath(cv.ctx);
    report(S.path && !S.playing ? S.path : null);
  }
  function report(res) {
    if (!res) {
      out.textContent = "拖一拖起点/目标/障碍，调调三个旋钮，然后「放小球」。\n" +
        "试试：把障碍拖到起点与目标正中间 → 小球在障碍前「犹豫」乃至卡死（局部极小）。";
      return;
    }
    out.textContent =
      `步数 ${res.path.length}   结果：${res.reached ? "✓ 到达目标" : res.stuck ? "✗ 卡住——合力≈0，局部极小（local minimum）" : "… 步数耗尽"}\n` +
      (res.stuck ? "排斥力与吸引力在障碍正前方顶牛——势场法的死穴。下一节的 RMP 与 8-5 的 waypoint 都是绕开它的办法。" : "合力全程非零，小球沿负梯度滑到目标。");
  }

  // 动画：沿已算好的 path 播放
  let last = 0;
  W.loop(cv.canvas, (t) => {
    if (!S.playing || !S.path) return;
    if (t - last > 16) {
      last = t;
      S.anim += 3;
      drawScene(cv.ctx);
      drawPath(cv.ctx, S.anim);
      if (S.anim >= S.path.path.length) { S.playing = false; report(S.path); }
    }
  });
  redraw();
  W.onTheme(redraw);
};
