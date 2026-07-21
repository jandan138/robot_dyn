/* quat-flatland-lab — 2D canvas × 3：降维投影练习（1-4 配套，3b1b 视角）。
   一维小人：圆上旅行者的投影 = 来回振荡的点（旋转的影子是振荡）。
   二维小人：S² 立体投影（从南极投到赤道面）——投影点半径 r = R·tan(α/2)，对跖点飞到无穷远。
   我们三维人：S³ 的同一画面（画截面），r = R·tan(θ/4)：原点=零旋转、单位球=180°、∞=−1。
   三块画布共享同一个 θ，播放同步走。挂载：1-4。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["quat-flatland-lab"] = function (rootEl) {
  const W = window.EBW, DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const ctrlRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(ctrlRow);
  let theta = 90, playing = false;
  const sT = W.slider("旅行者参数 θ（度）", 0, 360, 1, theta, (v) => { theta = v; draw(); }, "°");
  const btnPlay = W.button("▶ 播放（θ：0° → 360° 循环）", () => {
    playing = !playing; btnPlay.textContent = playing ? "⏸ 暂停" : "▶ 播放（θ：0° → 360° 循环）";
  }, true);
  ctrlRow.appendChild(sT.wrap); ctrlRow.appendChild(btnPlay);

  function panel(title) {
    const box = W.el("div", { style: "margin-top:12px;" });
    const cap = W.el("div", { style: "font-size:.84rem;font-weight:600;color:var(--ink);margin-bottom:4px;" }, title);
    const cv = W.canvas(470, 190);
    box.appendChild(cap); box.appendChild(cv.canvas);
    layout.appendChild(box);
    return cv;
  }
  const cvA = panel("① 一维小人的世界：圆的影子是振荡");
  const cvB = panel("② 二维小人的世界：球（S²）的立体投影");
  const cvC = panel("③ 我们的世界：四维球面（S³）的立体投影（截面图）");
  const readout = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(readout);

  /* ---------- 通用：在 canvas 上画「圆 + 南极投影射线 + 投影线」 ---------- */
  function drawStereo(cv, opts) {
    const ctx = cv.ctx, w = cv.w, h = cv.h;
    ctx.clearRect(0, 0, w, h);
    const soft = W.c("border-strong"), acc = W.c("accent"), inter = W.c("interactive"), rl = W.c("rl"), ink = W.c("ink");
    const cx = w * 0.30, cy = h / 2 + 6, R = 62;
    const alpha = (theta / 2) * DEG; // 极角：θ 0..360 → α 0..180
    // 圆与两极
    ctx.strokeStyle = soft; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    const N = [cx, cy - R], S = [cx, cy + R];
    // 投影线（低维世界，赤道面截面）
    const lineY = cy;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(18, lineY); ctx.lineTo(w - 18, lineY); ctx.stroke();
    ctx.setLineDash([]);
    // 旅行者（从北极起算极角 α）
    const tx = cx + R * Math.sin(alpha), ty = cy - R * Math.cos(alpha);
    // 射线：南极 → 旅行者 → 延长到投影线
    const dx = tx - S[0], dy = ty - S[1];
    const tHit = Math.abs(dy) > 1e-9 ? (lineY - S[1]) / dy : -1;
    ctx.strokeStyle = inter; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(S[0], S[1]);
    if (tHit > 0) ctx.lineTo(S[0] + dx * tHit, lineY); else ctx.lineTo(S[0] + dx * 3, S[1] + dy * 3);
    ctx.stroke();
    // 投影点
    if (tHit > 0) {
      const px = S[0] + dx * tHit;
      ctx.fillStyle = acc;
      ctx.beginPath(); ctx.arc(px, lineY, 5, 0, 7); ctx.fill();
      // 半径标注
      const rpx = Math.abs(px - cx) / R;
      ctx.fillStyle = acc; ctx.font = "11px monospace";
      ctx.fillText(`r = ${rpx < 1e6 ? rpx.toFixed(2) : "∞"}R`, Math.min(px + 8, w - 90), lineY - 8);
      if (rpx > (w - cx - 40) / R) {
        ctx.fillStyle = rl; ctx.fillText("→ 飞出画面（∞）", w - 150, lineY + 18);
      }
    }
    // 点与标签
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(tx, ty, 5, 0, 7); ctx.fill();
    ctx.fillStyle = soft; ctx.font = "11px monospace";
    ctx.fillText(opts.north, N[0] + 8, N[1] - 6);
    ctx.fillText(opts.south, S[0] + 8, S[1] + 14);
    ctx.fillText(opts.traveler, tx + 9, ty - 8);
    // 世界标注
    ctx.fillStyle = ink; ctx.font = "11px monospace";
    ctx.fillText(opts.world, w - 18 - ctx.measureText(opts.world).width, lineY - 8);
    // 左侧说明
    ctx.fillStyle = soft;
    (opts.note || []).forEach((s, i) => ctx.fillText(s, 14, 16 + i * 14));
  }

  /* ---------- 面板 A：一维（投影=振荡） ---------- */
  function drawA() {
    const ctx = cvA.ctx, w = cvA.w, h = cvA.h;
    ctx.clearRect(0, 0, w, h);
    const soft = W.c("border-strong"), acc = W.c("accent"), inter = W.c("interactive"), ink = W.c("ink");
    const cx = w * 0.30, cy = h / 2 - 14, R = 52;
    const phi = theta * DEG;
    ctx.strokeStyle = soft; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    const tx = cx + R * Math.cos(phi), ty = cy - R * Math.sin(phi);
    // 一维世界：底部水平线
    const lineY = h - 36;
    ctx.strokeStyle = ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, lineY); ctx.lineTo(w - 24, lineY); ctx.stroke();
    ctx.font = "11px monospace"; ctx.fillStyle = ink;
    ctx.fillText("一维世界（线）", w - 130, lineY - 8);
    // 投影（竖直向下投到线上 = x 坐标）
    ctx.setLineDash([3, 3]); ctx.strokeStyle = inter; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = acc;
    ctx.beginPath(); ctx.arc(tx, lineY, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(tx, ty, 5, 0, 7); ctx.fill();
    ctx.fillStyle = soft;
    ctx.fillText("旅行者", tx + 8, ty - 8);
    ctx.fillText(`投影点 x = cos ${theta}° = ${Math.cos(phi).toFixed(2)}`, tx + 8, lineY + 16);
    ctx.fillText("小人看不到圆，只看到点在线上来回振荡", 14, 16);
    ctx.fillText("——「旋转」在低维的影子是「振荡」", 14, 30);
  }

  function draw() {
    drawA();
    drawStereo(cvB, {
      north: "北极", south: "南极（投影中心）", traveler: `旅行者（极角 α = θ/2 = ${(theta / 2).toFixed(0)}°）`,
      world: "二维小人的世界（平面，截面为线）",
      note: ["球上旅行者从北极走向南极：", "投影点 中心 → 单位圆 → 无穷远", "（r = R·tan(α/2)，对跖点在南极/∞）"],
    });
    drawStereo(cvC, {
      north: "1（零旋转）", south: "−1（360°，投影中心）", traveler: `q(θ)：θ = ${theta.toFixed(0)}° 旋转`,
      world: "三维空间（S³ 的投影面，截面为线）",
      note: ["单位四元数球面 S³ 的截面：", "θ=0° → 原点（r=0）", "θ=180° → r=R·tan45°=R（180° 旋转）", "θ=360° → r→∞（−1 在无穷远）", "球面上 ±q 两个点 = 同一姿态（double cover）"],
    });
    const alpha = theta / 2;
    const rR = Math.tan(alpha / 2 * DEG);
    readout.textContent =
      `θ = ${theta.toFixed(0)}°    α（球面极角）= θ/2 = ${alpha.toFixed(1)}°\n` +
      `一维：投影点 x = cos θ = ${Math.cos(theta * DEG).toFixed(3)}（振荡）\n` +
      `二维/三维：投影半径 r = R·tan(α/2) = R·tan(${(alpha / 2).toFixed(1)}°) = ${rR > 1e3 ? "∞（飞出）" : rR.toFixed(3) + "R"}\n` +
      `含义：θ=0° 零旋转在原点；θ=180° 时 r=R（单位球=全体 180° 旋转）；θ→360° 时 r→∞（−1，即 360° 旋转，在无穷远）。`;
  }

  /* 动画驱动 */
  let last = null;
  W.loop(layout, (tms) => {
    const dt = last == null ? 16 : Math.min(50, tms - last); last = tms;
    if (playing) {
      theta += dt * 0.09; // 约 4s 一圈
      if (theta >= 360) theta = 0;
      sT.setVal(Math.round(theta));
      draw();
    }
  });

  draw();
  W.onTheme(draw);
};
