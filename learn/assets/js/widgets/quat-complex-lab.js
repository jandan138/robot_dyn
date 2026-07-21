/* quat-complex-lab — 2D canvas：复数乘法 = 旋转（1-4 四元数专章配套）。
   模式一「单次乘法」：拖 θ，z·e^{iθ} 沿弧从 z 转到目标，实时验证「模长相乘、角度相加」。
   模式二「连续连乘」：每一步都乘 e^{i30°}，看角度步步累加、模长不变（单位圆上的旅行）。
   挂载：1-4。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["quat-complex-lab"] = function (rootEl) {
  const W = window.EBW, DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let mode = "single";
  row.appendChild(W.seg([
    { label: "单次乘法：z × (cosθ + i sinθ)", value: "single" },
    { label: "连续连乘：每步 ×(cos30° + i sin30°)", value: "chain" },
  ], mode, (v) => { mode = v; reset(); syncUI(); draw(0); }));

  const ctrlRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(ctrlRow);
  const cv = W.canvas(460, 340);
  layout.appendChild(cv.canvas);
  const readout = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(readout);

  /* z 起点固定为课本例 (3+4i)；steps = 连乘步数；animT∈[0,1] 当前这步的进度 */
  const z0 = { x: 3, y: 4 };
  let theta = 30, steps = 0, animT = 1, playing = false, acc = 0;

  const sTheta = W.slider("乘数角度 θ", -180, 180, 1, theta, (v) => { theta = v; animT = 1; draw(0); }, "°");
  const btnPlay = W.button("▶ 播放", () => {
    if (mode === "single") { animT = 0; }
    else { playing = !playing; btnPlay.textContent = playing ? "⏸ 暂停" : "▶ 播放"; }
  }, true);
  const btnReset = W.button("↺ 归零", () => { reset(); draw(0); });

  function reset() { steps = 0; animT = 1; playing = false; acc = 0; btnPlay.textContent = "▶ 播放"; }
  function syncUI() {
    ctrlRow.innerHTML = "";
    if (mode === "single") ctrlRow.appendChild(sTheta.wrap);
    ctrlRow.appendChild(btnPlay); ctrlRow.appendChild(btnReset);
  }

  const stepDeg = () => (mode === "chain" ? 30 : theta);
  /* 当前步起点的 z */
  function curZ() {
    const phi = 30 * steps * DEG;
    return rot(z0, mode === "chain" ? phi : 0);
  }
  const rot = (p, phi) => ({ x: p.x * Math.cos(phi) - p.y * Math.sin(phi), y: p.x * Math.sin(phi) + p.y * Math.cos(phi) });
  const targetZ = () => rot(curZ(), stepDeg() * DEG);

  const sc = 34, pad = 36;
  const toPx = (x, y) => [cv.w / 2 + x * sc, cv.h / 2 - y * sc + 10];
  const ease = (t) => t * t * (3 - 2 * t);
  const fmtC = (p) => `${p.x >= 0 ? "+" : ""}${p.x.toFixed(3)} ${p.y >= 0 ? "+" : "−"} i${Math.abs(p.y).toFixed(3)}`;

  function draw(dtms) {
    const ctx = cv.ctx, w = cv.w, h = cv.h;
    if (animT < 1) animT = Math.min(1, animT + (dtms || 16) / 1100);
    const z = curZ(), zt = targetZ();
    const r0 = Math.hypot(z.x, z.y);
    const a0 = Math.atan2(z.y, z.x), a1 = Math.atan2(zt.y, zt.x);
    const angNow = a0 + (a1 - a0) * ease(animT);
    const zn = { x: r0 * Math.cos(angNow), y: r0 * Math.sin(angNow) };

    ctx.clearRect(0, 0, w, h);
    const ink = W.c("ink"), soft = W.c("border-strong"), acc = W.c("accent"), inter = W.c("interactive"), rl = W.c("rl");
    // 轴
    ctx.strokeStyle = soft; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad, toPx(0, 0)[1]); ctx.lineTo(w - pad, toPx(0, 0)[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(0, 0)[0], pad - 10); ctx.lineTo(toPx(0, 0)[0], h - pad + 10); ctx.stroke();
    ctx.fillStyle = soft; ctx.font = "11px monospace";
    ctx.fillText("Re", w - pad + 4, toPx(0, 0)[1] + 4);
    ctx.fillText("Im", toPx(0, 0)[0] + 4, pad - 12);
    // 单位圆与 |z| 圆
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = soft;
    ctx.beginPath(); ctx.arc(toPx(0, 0)[0], toPx(0, 0)[1], sc, 0, 7); ctx.stroke();
    ctx.strokeStyle = acc + "88";
    ctx.beginPath(); ctx.arc(toPx(0, 0)[0], toPx(0, 0)[1], r0 * sc, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // 目标弧与已走弧
    ctx.strokeStyle = inter; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(toPx(0, 0)[0], toPx(0, 0)[1], r0 * sc, -a1, -a0, a1 > a0); ctx.stroke();
    ctx.strokeStyle = acc; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(toPx(0, 0)[0], toPx(0, 0)[1], r0 * sc, -angNow, -a0, angNow > a0); ctx.stroke();
    // 向量
    W.arrow(ctx, toPx(0, 0), toPx(z.x, z.y), ink, 2);
    W.arrow(ctx, toPx(0, 0), toPx(zt.x, zt.y), soft, 1.5);
    W.arrow(ctx, toPx(0, 0), toPx(zn.x, zn.y), acc, 3);
    const m = { x: Math.cos(stepDeg() * DEG), y: Math.sin(stepDeg() * DEG) };
    W.arrow(ctx, toPx(0, 0), toPx(m.x, m.y), rl, 2);
    // 标签
    ctx.font = "11px monospace";
    ctx.fillStyle = ink; ctx.fillText("z", toPx(z.x, z.y)[0] + 6, toPx(z.x, z.y)[1] - 6);
    ctx.fillStyle = acc; ctx.fillText("z·e^{iθ}", toPx(zn.x, zn.y)[0] + 6, toPx(zn.x, zn.y)[1] - 6);
    ctx.fillStyle = rl; ctx.fillText("乘数", toPx(m.x, m.y)[0] + 6, toPx(m.x, m.y)[1] - 6);

    const degOf = (p) => Math.atan2(p.y, p.x) / DEG;
    if (mode === "single") {
      readout.textContent =
        `z = ${fmtC(z)}   |z| = ${r0.toFixed(3)}   arg z = ${degOf(z).toFixed(1)}°\n` +
        `乘数 = cos${theta}° + i sin${theta}°   （模长 1，角度 ${theta}°）\n` +
        `乘积 = ${fmtC(zt)}\n` +
        `验证：模长 ${r0.toFixed(3)}×1 = ${r0.toFixed(3)}（不变）；角度 ${degOf(z).toFixed(1)}° + ${theta}° = ${degOf(zt).toFixed(1)}° ✓`;
    } else {
      readout.textContent =
        `已连乘 ${steps} 步（每步 ×(cos30° + i sin30°)）\n` +
        `当前 z = ${fmtC(z)}   |z| = ${r0.toFixed(3)}   arg z = ${degOf(z).toFixed(1)}°\n` +
        `角度 = 53.1° + ${steps}×30° = ${(53.1 + 30 * steps).toFixed(1)}°（360° 循环）；模长永远是 5 ✓\n` +
        `${playing ? "播放中：每 0.5s 自动连乘一步。" : "▶ 播放：自动一步一步连乘，看 z 沿圆走圈。"}`;
    }
  }

  /* 动画驱动（离屏自动暂停） */
  let last = null;
  W.loop(layout, (tms) => {
    const dt = last == null ? 16 : Math.min(50, tms - last); last = tms;
    if (animT < 1) { draw(dt); return; }
    if (mode === "chain" && playing) {
      acc += dt;
      if (acc > 500) { acc = 0; steps += 1; animT = 0; draw(dt); }
    }
  });

  syncUI(); draw(0);
  W.onTheme(() => draw(0));
};
