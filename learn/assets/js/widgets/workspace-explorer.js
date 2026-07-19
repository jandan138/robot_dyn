/* workspace-explorer — 2R 手臂的 reachable / dexterous workspace，关节限位实时可调。
   挂载：3-1。蒙特卡洛采样关节空间 → 末端点云。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["workspace-explorer"] = function (rootEl) {
  const W = window.EBW;
  const DEG = W.DEG;
  const l1 = 3, l2 = 2;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  const S = { q1min: -180, q1max: 180, q2min: -180, q2max: 180, dexterous: false };
  [["θ₁ min", "q1min", -180, 180], ["θ₁ max", "q1max", -180, 180], ["θ₂ min", "q2min", -180, 180], ["θ₂ max", "q2max", -180, 180]].forEach(([lab, k, mn, mx]) => {
    row.appendChild(W.slider(lab, mn, mx, 5, S[k], (v) => { S[k] = v; redraw(); }, "°").wrap);
  });
  row.appendChild(W.seg([{ label: "reachable（任意姿态可达）", value: false }, { label: "dexterous 近似（肘上+肘下都可达）", value: true }], S.dexterous, (v) => { S.dexterous = v; redraw(); }));

  const cv = W.canvas(460, 420);
  layout.appendChild(cv.canvas);
  const note = W.el("div", { style: "font-size:.8rem;color:var(--ink-faint);margin-top:6px;" });
  layout.appendChild(note);
  const k = 55;
  const toPx = (x, y) => [cv.w / 2 + x * k, cv.h / 2 - y * k];

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.strokeStyle = W.c("border"); ctx.lineWidth = 1;
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(...toPx(0, 0)); ctx.lineTo(...toPx(dx * 5.2, dy * 5.2)); ctx.stroke();
    });
    // 理论边界
    ctx.strokeStyle = W.c("ink-faint"); ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(cv.w / 2, cv.h / 2, (l1 + l2) * k, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    // 采样
    const N1 = 90, N2 = 90;
    const img = ctx.createImageData(cv.canvas.width, cv.canvas.height);
    const dpr = window.devicePixelRatio || 1;
    const hit = new Set();
    for (let i = 0; i <= N1; i++) {
      const q1 = (S.q1min + (S.q1max - S.q1min) * i / N1) * DEG;
      for (let j = 0; j <= N2; j++) {
        const q2 = (S.q2min + (S.q2max - S.q2min) * j / N2) * DEG;
        const x = l1 * Math.cos(q1) + l2 * Math.cos(q1 + q2);
        const y = l1 * Math.sin(q1) + l2 * Math.sin(q1 + q2);
        const gx = Math.round(x * 8), gy = Math.round(y * 8);
        const key = gx + ":" + gy;
        if (S.dexterous) {
          // 要求同一目标能用两种肘姿态到达：采样中记录每个格子出现的肘符号
          if (!hit.has(key)) hit.add(key, { pos: false, neg: false, count: 0 });
          const h = hit.get(key);
          const s2 = Math.sin(q2);
          if (s2 > 0.08) h.pos = true; else if (s2 < -0.08) h.neg = true;
          h.count++;
        } else {
          if (!hit.has(key)) hit.add(key, { count: 0 });
          hit.get(key).count++;
        }
      }
    }
    ctx.fillStyle = W.c("accent");
    hit.forEach((h, key) => {
      if (S.dexterous && !(h.pos && h.neg)) return;
      const [gx, gy] = key.split(":").map(Number);
      const p = toPx(gx / 8, gy / 8);
      ctx.globalAlpha = S.dexterous ? 0.85 : Math.min(0.85, 0.15 + h.count * 0.08);
      ctx.fillRect(p[0] - 2.5, p[1] - 2.5, 5, 5);
    });
    ctx.globalAlpha = 1;
    const inner = Math.abs(l1 - l2);
    note.textContent = S.dexterous
      ? `dexterous workspace ≈ 两种肘姿态都能到的点：它是 reachable 的子集（理论上只在 |l₁−l₂|=${inner} 到 l₁+l₂=${l1 + l2} 之间的部分区域）。`
      : `reachable workspace：末端能以「至少一种姿态」到达的点集。全关节范围时 = 半径 |l₁−l₂|=${inner} 到 l₁+l₂=${l1 + l2} 的圆环。`;
  }
  redraw();
  W.onTheme(redraw);
};
