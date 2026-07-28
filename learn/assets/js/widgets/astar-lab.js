/* astar-lab — 栅格 A* 与障碍膨胀实验台。
   挂载：8-5。涂刷栅格障碍，膨胀半径滑条（把机器人半径「外包」给地图），
   A* 步进动画（蓝=已扩展 closed，铜=最终路径），4/8 邻接切换。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["astar-lab"] = function (rootEl) {
  const W = window.EBW, P = window.planCore;

  const layout = W.el("div");
  rootEl.appendChild(layout);
  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);

  const R = 16, C = 28;
  const S = {
    grid: Array.from({ length: R }, () => Array(C).fill(0)),
    inflate: 0, conn: 4, mode: "paint",
    start: [8, 1], goal: [8, 26],
    res: null, reveal: 0, playing: false, painting: false,
  };

  row.appendChild(W.seg([
    { label: "✏️ 画障碍", value: "paint" },
    { label: "🧽 擦除", value: "erase" },
  ], S.mode, (v) => { S.mode = v; }));
  row.appendChild(W.slider("膨胀半径（格）", 0, 3, 1, S.inflate, (v) => { S.inflate = v; rerun(false); }, "").wrap);
  row.appendChild(W.seg([
    { label: "4 邻接", value: 4 },
    { label: "8 邻接", value: 8 },
  ], S.conn, (v) => { S.conn = v; rerun(false); }));
  const row2 = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row2);
  const preset = (name, fn) => row2.appendChild(W.button(name, () => { fn(); rerun(false); }));
  preset("空地图", () => { S.grid = Array.from({ length: R }, () => Array(C).fill(0)); });
  preset("一堵墙", () => {
    S.grid = Array.from({ length: R }, () => Array(C).fill(0));
    for (let r = 0; r < R - 3; r++) S.grid[r][14] = 1;
  });
  preset("窄缝", () => {
    S.grid = Array.from({ length: R }, () => Array(C).fill(0));
    for (let r = 0; r < R; r++) if (r !== 8) S.grid[r][14] = 1;
  });
  row2.appendChild(W.button("▶ 跑 A*", () => rerun(true), true));

  const CELL = 25;
  const cv = W.canvas(C * CELL, R * CELL);
  layout.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(out);

  function cellAt(e) {
    const r = cv.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * cv.w / r.width, py = (e.clientY - r.top) * cv.h / r.height;
    return [Math.floor(py / CELL), Math.floor(px / CELL)];
  }
  cv.canvas.addEventListener("pointerdown", (e) => {
    S.painting = true;
    const [r, c] = cellAt(e);
    if (r >= 0 && r < R && c >= 0 && c < C) {
      S.grid[r][c] = S.mode === "paint" ? 1 : 0;
      S.res = null; redraw();
    }
  });
  window.addEventListener("pointermove", (e) => {
    if (!S.painting) return;
    const [r, c] = cellAt(e);
    if (r >= 0 && r < R && c >= 0 && c < C) {
      const v = S.mode === "paint" ? 1 : 0;
      if (S.grid[r][c] !== v) { S.grid[r][c] = v; S.res = null; redraw(); }
    }
  });
  window.addEventListener("pointerup", () => { S.painting = false; });
  cv.canvas.style.touchAction = "none";

  function rerun(animate) {
    const gi = P.gridInflate(S.grid, S.inflate);
    S.inflated = gi;
    S.res = P.astar(gi, S.start, S.goal, { conn: S.conn });
    S.reveal = 0;
    S.playing = animate && !W.reduced;
    if (!S.playing) { S.reveal = S.res.order.length; redraw(); }
  }

  function redraw() {
    const ctx = cv.ctx;
    ctx.clearRect(0, 0, cv.w, cv.h);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      // 膨胀层：原图 free 但膨胀后 obstacle
      if (S.inflated && S.inflated[r][c] && !S.grid[r][c]) {
        ctx.fillStyle = W.c("warn"); ctx.globalAlpha = 0.25;
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL); ctx.globalAlpha = 1;
      }
      if (S.grid[r][c]) {
        ctx.fillStyle = W.c("ink-faint");
        ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
      ctx.strokeStyle = W.c("border"); ctx.lineWidth = 1;
      ctx.strokeRect(c * CELL, r * CELL, CELL, CELL);
    }
    // 已扩展（closed）
    if (S.res) {
      const n = Math.min(S.reveal, S.res.order.length);
      ctx.fillStyle = W.c("accent"); ctx.globalAlpha = 0.3;
      for (let i = 0; i < n; i++) {
        const [r, c] = S.res.order[i];
        ctx.fillRect(c * CELL + 2, r * CELL + 2, CELL - 4, CELL - 4);
      }
      ctx.globalAlpha = 1;
      // 最终路径（扩展播完后显示）
      if (n >= S.res.order.length && S.res.found) {
        ctx.strokeStyle = W.c("rl"); ctx.lineWidth = 4; ctx.lineJoin = "round";
        ctx.beginPath();
        S.res.path.forEach(([r, c], i) => {
          const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.stroke();
      }
    }
    // 起点 / 终点
    const dot = ([r, c], color, rad) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(c * CELL + CELL / 2, r * CELL + CELL / 2, rad, 0, 7); ctx.fill();
    };
    dot(S.start, W.c("accent"), 8);
    dot(S.goal, W.c("interactive"), 8);
    ctx.fillStyle = W.c("surface");
    ctx.beginPath(); ctx.arc(S.goal[1] * CELL + CELL / 2, S.goal[0] * CELL + CELL / 2, 3.5, 0, 7); ctx.fill();

    if (!S.res) {
      out.textContent = `在栅格上涂刷障碍（${R}×${C}），调膨胀半径，选邻接方式，然后「跑 A*」。\n` +
        `试试：预设「窄缝」→ 膨胀半径调到 1 → 缝被封死，A* 找不到路（found=false）。`;
    } else {
      out.textContent =
        `膨胀 ${S.inflate} 格   邻接 ${S.conn}   扩展节点 ${S.res.expanded}\n` +
        (S.res.found
          ? `✓ found   路径代价 ${S.res.cost.toFixed(2)}   经过 ${S.res.path.length} 格`
          : `✗ found=false：目标被（膨胀后的）障碍围死，A* 诚实地报告无解`);
    }
  }

  let acc = 0;
  W.loop(cv.canvas, () => {
    if (!S.playing || !S.res) return;
    acc += 4;
    if (acc >= 4) {
      S.reveal += 4; acc = 0;
      if (S.reveal >= S.res.order.length) { S.reveal = S.res.order.length; S.playing = false; }
      redraw();
    }
  });
  rerun(false);
  W.onTheme(redraw);
};
