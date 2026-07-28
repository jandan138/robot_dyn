/* =========================================================================
   plan-core.js — 运动规划与避障核心计算（UMD，node/浏览器双端）
   内容：人工势场（吸引/排斥力与梯度下降）、RMP 教学版（leaf 加速度 +
        metric 加权 resolve）、栅格 A*（障碍膨胀 + 4/8 邻接）、
        平面 2-link 臂的 C-space 障碍图（线段-圆相交）。
   约定：长度米、角度弧度（UI 自行换算）；栅格 0=free 1=obstacle。
   ========================================================================= */
(function (root, factory) {
  const P = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = P;
  root.planCore = P;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* ================= 人工势场（Khatib 1986） =================
     障碍物统一为圆 {x, y, r}；距离一律从障碍表面算起：d = |p−c| − r */

  /* 吸引力：F_att = −k_att·(p − g)，指向目标的线性弹簧 */
  function attForce(px, py, gx, gy, kAtt) {
    return [-kAtt * (px - gx), -kAtt * (py - gy)];
  }

  /* 排斥力（经典 Khatib 形式）：只对最近障碍生效，
     d < d0 时大小 k_rep·(1/d − 1/d0)/d²，方向远离障碍；d ≥ d0 时为 0 */
  function repForce(px, py, obstacles, kRep, d0) {
    let best = null, bd = Infinity, bx = 0, by = 0;
    for (const o of obstacles) {
      const dx = px - o.x, dy = py - o.y;
      const d = Math.hypot(dx, dy) - o.r;
      if (d < bd) { bd = d; best = o; bx = dx; by = dy; }
    }
    if (!best || bd >= d0) return [0, 0];
    const d = Math.max(bd, 1e-3);
    const mag = kRep * (1 / d - 1 / d0) / (d * d);
    const n = Math.hypot(bx, by) || 1e-9;
    return [(bx / n) * mag, (by / n) * mag];
  }

  /* 合力 */
  function totalForce(px, py, goal, obstacles, params) {
    const a = attForce(px, py, goal.x, goal.y, params.kAtt);
    const r = repForce(px, py, obstacles, params.kRep, params.d0);
    return [a[0] + r[0], a[1] + r[1]];
  }

  /* 拟静态梯度下降：p ← p + F·dt（步长封顶 maxStep）。
     返回 { path: [[x,y],…], reached, stuck }；
     reached：进入 goal 半径 tol；
     stuck：合力近乎为零，或连续 stallSteps 步离目标的距离毫无长进（局部极小/震荡）。 */
  function potentialDescend(start, goal, obstacles, params, maxSteps) {
    const dt = params.dt || 0.1, maxStep = params.maxStep || 0.08;
    const tol = params.tol || 0.06, fEps = params.fEps || 1e-3;
    const stallSteps = params.stallSteps || 200;
    const n = maxSteps || 3000;
    const path = [[start[0], start[1]]];
    let x = start[0], y = start[1];
    let bestDg = Infinity, stall = 0;
    for (let i = 0; i < n; i++) {
      const dg = Math.hypot(x - goal.x, y - goal.y);
      if (dg <= tol) return { path, reached: true, stuck: false };
      if (dg < bestDg - 1e-4) { bestDg = dg; stall = 0; }
      else if (++stall >= stallSteps) return { path, reached: false, stuck: true };
      const f = totalForce(x, y, goal, obstacles, params);
      const fm = Math.hypot(f[0], f[1]);
      if (fm < fEps) return { path, reached: false, stuck: true };
      const step = Math.min(fm * dt, maxStep);
      x += (f[0] / fm) * step; y += (f[1] / fm) * step;
      path.push([x, y]);
    }
    return { path, reached: false, stuck: false };
  }

  /* ================= RMP 教学版（2D 质点） =================
     每个 leaf 输出期望加速度 f 与权重 w（metric 的标量化身）；
     resolve：f* = Σ wᵢfᵢ / Σ wᵢ（Σ wᵢ = 0 时输出 0）。 */

  /* target leaf：朝目标的 PD（位置弹簧 + 速度阻尼），权重恒定 */
  function rmpTarget(x, v, goal, kp, kd) {
    return {
      f: [kp * (goal.x - x[0]) - kd * v[0], kp * (goal.y - x[1]) - kd * v[1]],
      w: 1,
    };
  }

  /* collision leaf：只对最近障碍生效；d ≥ d0 时 w = 0（leaf 关闭）；
     权重随接近平方上升 w = ((d0−d)/d0)²，加速度沿远离方向线性上升 */
  function rmpCollision(x, v, obstacles, gain, d0) {
    let bd = Infinity, bx = 0, by = 0, found = false;
    for (const o of obstacles) {
      const dx = x[0] - o.x, dy = x[1] - o.y;
      const d = Math.hypot(dx, dy) - o.r;
      if (d < bd) { bd = d; bx = dx; by = dy; found = true; }
    }
    if (!found || bd >= d0) return { f: [0, 0], w: 0 };
    const d = Math.max(bd, 1e-3);
    const n = Math.hypot(bx, by) || 1e-9;
    const s = (d0 - d) / d0;
    const mag = gain * s;
    return { f: [(bx / n) * mag, (by / n) * mag], w: s * s };
  }

  /* damping leaf：全局刹车 f = −kd·v，小权重常数（防振） */
  function rmpDamping(v, kd, w) {
    return { f: [-kd * v[0], -kd * v[1]], w: w == null ? 0.1 : w };
  }

  /* resolve：metric 加权平均。leaves: [{f:[ax,ay], w},…] */
  function rmpResolve(leaves) {
    let sw = 0, ax = 0, ay = 0;
    for (const l of leaves) { sw += l.w; ax += l.w * l.f[0]; ay += l.w * l.f[1]; }
    if (sw <= 0) return { f: [0, 0], ws: leaves.map(() => 0) };
    return { f: [ax / sw, ay / sw], ws: leaves.map((l) => l.w / sw) };
  }

  /* ================= 栅格与 A* =================
     grid：行数组 grid[r][c]，0=free 1=obstacle */

  /* 障碍膨胀：欧氏距离 ≤ rad 格的自由格变障碍（Minkowski 和的栅格近似） */
  function gridInflate(grid, rad) {
    const R = grid.length, C = grid[0].length;
    if (rad <= 0) return grid.map((row) => row.slice());
    const out = grid.map((row) => row.slice());
    const r2 = rad * rad;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (grid[r][c]) {
        const k = Math.ceil(rad);
        for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) {
          if (dr * dr + dc * dc > r2) continue;
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < R && cc >= 0 && cc < C) out[rr][cc] = 1;
        }
      }
    }
    return out;
  }

  /* A*。opts: { conn: 4|8, heuristic: "manhattan"|"euclid" }。
     8 邻接禁止切角（两个正交邻居都必须 free）。
     返回 { found, path: [[r,c]…], cost, expanded, order }，order 为弹出顺序 */
  function astar(grid, start, goal, opts) {
    opts = opts || {};
    const conn = opts.conn || 4;
    const heu = opts.heuristic === "euclid"
      ? (r, c) => Math.hypot(r - goal[0], c - goal[1])
      : (r, c) => Math.abs(r - goal[0]) + Math.abs(c - goal[1]);
    const R = grid.length, C = grid[0].length;
    const free = (r, c) => r >= 0 && r < R && c >= 0 && c < C && !grid[r][c];
    if (!free(start[0], start[1]) || !free(goal[0], goal[1])) {
      return { found: false, path: [], cost: Infinity, expanded: 0, order: [] };
    }
    const key = (r, c) => r * C + c;
    const gScore = new Map([[key(start[0], start[1]), 0]]);
    const came = new Map();
    const open = [[heu(start[0], start[1]), start[0], start[1]]];
    const closed = new Set();
    const order = [];
    let expanded = 0;
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]];
    if (conn === 8) dirs.push([1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]);
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, r, c] = open.splice(bi, 1)[0];
      const k = key(r, c);
      if (closed.has(k)) continue;
      closed.add(k); order.push([r, c]); expanded++;
      if (r === goal[0] && c === goal[1]) {
        const path = [[r, c]];
        let cur = k;
        while (came.has(cur)) {
          const p = came.get(cur);
          path.push([Math.floor(p / C), p % C]); cur = p;
        }
        path.reverse();
        return { found: true, path, cost: gScore.get(k), expanded, order };
      }
      for (const [dr, dc, w] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (!free(nr, nc)) continue;
        if (dr !== 0 && dc !== 0 && (!free(r + dr, c) || !free(r, c + dc))) continue; // 禁切角
        const nk = key(nr, nc);
        if (closed.has(nk)) continue;
        const ng = gScore.get(k) + w;
        if (ng < (gScore.has(nk) ? gScore.get(nk) : Infinity)) {
          gScore.set(nk, ng); came.set(nk, k);
          open.push([ng + heu(nr, nc), nr, nc]);
        }
      }
    }
    return { found: false, path: [], cost: Infinity, expanded, order };
  }

  /* ================= 平面 2-link 臂的 C-space ================= */

  /* 线段 ab 与圆 (cx,cy,r) 是否相交 */
  function segCircleHit(ax, ay, bx, by, cx, cy, r) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((cx - ax) * dx + (cy - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx, py = ay + t * dy;
    const ddx = cx - px, ddy = cy - py;
    return ddx * ddx + ddy * ddy <= r * r;
  }

  /* 姿态 q=[q1,q2] 下臂体是否碰任一障碍圆（基座在原点） */
  function armCollide(links, q, obstacles) {
    const x1 = links[0] * Math.cos(q[0]), y1 = links[0] * Math.sin(q[0]);
    const x2 = x1 + links[1] * Math.cos(q[0] + q[1]), y2 = y1 + links[1] * Math.sin(q[0] + q[1]);
    for (const o of obstacles) {
      if (segCircleHit(0, 0, x1, y1, o.x, o.y, o.r)) return true;
      if (segCircleHit(x1, y1, x2, y2, o.x, o.y, o.r)) return true;
    }
    return false;
  }

  /* 采样 C-space 障碍图：n×n，θ₁、θ₂ ∈ [0,2π) 取格心。
     cells[j*n+i]：i→θ₁（列），j→θ₂（行）；1=碰撞 */
  function cspaceGrid(links, obstacles, n) {
    const cells = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) {
      const q2 = ((j + 0.5) / n) * 2 * Math.PI;
      for (let i = 0; i < n; i++) {
        const q1 = ((i + 0.5) / n) * 2 * Math.PI;
        cells[j * n + i] = armCollide(links, [q1, q2], obstacles) ? 1 : 0;
      }
    }
    return { n, cells };
  }

  return {
    attForce, repForce, totalForce, potentialDescend,
    rmpTarget, rmpCollision, rmpDamping, rmpResolve,
    gridInflate, astar,
    segCircleHit, armCollide, cspaceGrid,
  };
});
