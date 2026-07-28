/* cspace-obstacle-lab — C-space 障碍图联动实验台。
   挂载：8-1。左：平面 2-link 臂 workspace（拖末端设目标→IK，拖圆障碍）；
   右：(θ₁,θ₂) C-space 栅格障碍图实时重算，白点为当前姿态。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["cspace-obstacle-lab"] = function (rootEl) {
  const W = window.EBW, P = window.planCore, K = window.kinCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const btnRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(btnRow);

  const S = {
    links: [1, 1],
    q: [W.rad(40), W.rad(50)],
    elbow: "down",
    obs: [{ x: 1.05, y: 0.55, r: 0.32 }, { x: -0.35, y: 1.15, r: 0.28 }],
    drag: null, // {type:"tip"} | {type:"obs", i} 
  };

  btnRow.appendChild(W.button("＋ 加一个障碍", () => {
    if (S.obs.length >= 5) return;
    const a = Math.random() * 2 * Math.PI, rr = 0.7 + Math.random() * 0.9;
    S.obs.push({ x: rr * Math.cos(a), y: Math.abs(rr * Math.sin(a)) * 0.9 + 0.15, r: 0.2 + Math.random() * 0.15 });
    recompute();
  }));
  btnRow.appendChild(W.button("－ 去掉一个", () => { if (S.obs.length > 1) { S.obs.pop(); recompute(); } }));

  const panes = W.el("div", { style: "display:flex;flex-wrap:wrap;gap:12px;" });
  layout.appendChild(panes);
  const cvW = W.canvas(420, 420); // workspace
  const cvC = W.canvas(420, 420); // c-space
  panes.appendChild(cvW.canvas); panes.appendChild(cvC.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(out);

  const WR = 2.3; // workspace 半宽（米）
  const w2px = (x, y) => [(x / WR * 0.5 + 0.5) * cvW.w, (0.5 - y / WR * 0.5) * cvW.h];
  const px2w = (px, py) => [(px / cvW.w - 0.5) * 2 * WR, (0.5 - py / cvW.h) * 2 * WR];
  const N = 110; // c-space 栅格分辨率
  let grid = null;

  function recompute() {
    grid = P.cspaceGrid(S.links, S.obs, N);
    redraw();
  }

  function hitObs(px, py) {
    const [x, y] = px2w(px, py);
    for (let i = S.obs.length - 1; i >= 0; i--) {
      const o = S.obs[i];
      if (Math.hypot(x - o.x, y - o.y) <= o.r + 0.12) return i;
    }
    return -1;
  }

  function onDown(e) {
    const r = cvW.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * cvW.w / r.width, py = (e.clientY - r.top) * cvW.h / r.height;
    const i = hitObs(px, py);
    S.drag = i >= 0 ? { type: "obs", i } : { type: "tip" };
    onMove(e);
  }
  function onMove(e) {
    if (!S.drag) return;
    const r = cvW.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * cvW.w / r.width, py = (e.clientY - r.top) * cvW.h / r.height;
    const [x, y] = px2w(px, py);
    if (S.drag.type === "obs") {
      const o = S.obs[S.drag.i];
      o.x = x; o.y = y;
      recompute();
    } else {
      const sol = K.ik2R(S.links[0], S.links[1], x, y, S.elbow);
      if (sol) { S.q = [sol.q1, sol.q2]; redraw(); }
    }
  }
  function onUp() { S.drag = null; }
  cvW.canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  cvW.canvas.style.touchAction = "none";

  function redraw() {
    // ---- workspace ----
    const ctx = cvW.ctx;
    ctx.clearRect(0, 0, cvW.w, cvW.h);
    // 可达圈
    const c0 = w2px(0, 0), scale = cvW.w / (2 * WR);
    ctx.strokeStyle = W.c("border"); ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c0[0], c0[1], (S.links[0] + S.links[1]) * scale, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // 障碍
    S.obs.forEach((o) => {
      const c = w2px(o.x, o.y);
      ctx.fillStyle = W.c("warn");
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(c[0], c[1], o.r * scale, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    });
    // 臂（碰撞时变红）
    const hit = P.armCollide(S.links, S.q, S.obs);
    const pts = W.planarChain(S.links, S.q, 0, 0);
    W.drawArm(ctx, pts, w2px, { linkColor: hit ? W.c("warn") : W.c("accent"), lw: 5 });
    ctx.fillStyle = W.c("ink-faint"); ctx.font = "11px monospace";
    ctx.fillText("workspace（拖末端 / 拖障碍）", 10, 16);

    // ---- c-space ----
    const cx = cvC.ctx;
    cx.clearRect(0, 0, cvC.w, cvC.h);
    const cell = cvC.w / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      cx.fillStyle = grid.cells[j * N + i] ? W.c("warn") : W.c("surface-2");
      cx.fillRect(i * cell, cvC.h - (j + 1) * cell, cell + 0.5, cell + 0.5);
    }
    // 当前姿态点（q 归一到 [0,2π)）
    const q1 = ((S.q[0] % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const q2 = ((S.q[1] % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const dotX = q1 / (2 * Math.PI) * cvC.w, dotY = cvC.h - q2 / (2 * Math.PI) * cvC.h;
    cx.fillStyle = W.c("interactive");
    cx.beginPath(); cx.arc(dotX, dotY, 5, 0, 7); cx.fill();
    cx.strokeStyle = W.c("ink"); cx.lineWidth = 1.5; cx.stroke();
    cx.fillStyle = W.c("ink-faint"); cx.font = "11px monospace";
    cx.fillText("C-space：x=θ₁  y=θ₂（铜色=C-obstacle）", 10, 16);

    out.textContent =
      `θ₁ = ${W.deg(S.q[0]).toFixed(1)}°，θ₂ = ${W.deg(S.q[1]).toFixed(1)}°` +
      `   状态：${hit ? "⚠ 碰撞中（C-space 里白点落在铜区）" : "自由"}\n` +
      `障碍数 ${S.obs.length}；C-space 栅格 ${N}×${N} 实时重算\n` +
      `观察：workspace 里一个小圆障碍，在 C-space 里变成一片扭曲的「补丁」。`;
  }

  recompute();
  W.onTheme(redraw);
};
