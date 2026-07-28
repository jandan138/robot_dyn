import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../assets/js/plan-core.js");

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

/* ---------- 人工势场 ---------- */

test("吸引力是指向目标的线性弹簧：F = −k(p−g)", () => {
  const f = P.attForce(1, 2, 4, 6, 0.5);
  close(f[0], -0.5 * (1 - 4)); close(f[1], -0.5 * (2 - 6));
  // 在目标处为零
  const f0 = P.attForce(4, 6, 4, 6, 0.5);
  close(f0[0], 0); close(f0[1], 0);
});

test("排斥力：d≥d0 为零；d<d0 方向远离障碍、随接近增大", () => {
  const obs = [{ x: 0, y: 0, r: 1 }];
  // 表面距离 2 ≥ d0=1 → 零
  const far = P.repForce(3, 0, obs, 1, 1);
  close(far[0], 0); close(far[1], 0);
  // 表面距离 0.5 < d0：方向 +x（远离原点），大小 = k(1/d−1/d0)/d²
  const near = P.repForce(1.5, 0, obs, 1, 1);
  assert.ok(near[0] > 0 && Math.abs(near[1]) < 1e-12, `方向应远离障碍: ${near}`);
  close(near[0], 1 * (1 / 0.5 - 1 / 1) / 0.25);
  // 更近 → 更大（单调）
  const nearer = P.repForce(1.25, 0, obs, 1, 1);
  assert.ok(nearer[0] > near[0], "排斥力应随接近增大");
  // 只对最近障碍生效：远处大障碍不响应
  const two = P.repForce(1.5, 0, [{ x: 0, y: 0, r: 1 }, { x: 100, y: 0, r: 5 }], 1, 1);
  close(two[0], near[0]); close(two[1], near[1]);
});

test("梯度下降：无障碍直线收敛到目标", () => {
  const r = P.potentialDescend([0, 0], { x: 3, y: 0 }, [], { kAtt: 1, kRep: 1, d0: 0.5 });
  assert.ok(r.reached, "应到达目标");
  const end = r.path[r.path.length - 1];
  assert.ok(Math.hypot(end[0] - 3, end[1]) <= 0.06 + 1e-9, "终点应落在 tol 内");
});

test("梯度下降：障碍夹在正中时出现局部极小（卡住）", () => {
  // 起点、障碍、目标共线：排斥力与吸引力正对顶 → 合力为零点
  const r = P.potentialDescend([0, 0], { x: 4, y: 0 }, [{ x: 2, y: 0, r: 0.5 }], { kAtt: 1, kRep: 0.05, d0: 1.5 });
  assert.ok(r.stuck, "应判定局部极小卡住");
  assert.ok(!r.reached);
});

test("梯度下降：障碍偏移时绕过去", () => {
  const r = P.potentialDescend([0, 0.5], { x: 4, y: 0 }, [{ x: 2, y: -0.3, r: 0.4 }], { kAtt: 1, kRep: 0.2, d0: 1.0 });
  assert.ok(r.reached, "绕障后应到达");
  // 轨迹任何点不得穿入障碍表面（允许 1cm 数值余量）
  for (const [x, y] of r.path) {
    assert.ok(Math.hypot(x - 2, y + 0.3) - 0.4 > -0.01, `穿入障碍: ${x},${y}`);
  }
});

/* ---------- RMP ---------- */

test("rmpTarget 是 PD：静止且偏离目标时加速度指向目标", () => {
  const l = P.rmpTarget([0, 0], [0, 0], { x: 1, y: 0 }, 10, 2);
  close(l.f[0], 10); close(l.f[1], 0); close(l.w, 1);
  // 有速度时阻尼项反向
  const l2 = P.rmpTarget([0, 0], [3, 0], { x: 1, y: 0 }, 10, 2);
  close(l2.f[0], 10 - 6);
});

test("rmpCollision：d≥d0 时 leaf 关闭（w=0）；接近时权重平方上升", () => {
  const obs = [{ x: 2, y: 0, r: 0.5 }];
  const far = P.rmpCollision([0, 0], [0, 0], obs, 50, 0.5);
  close(far.w, 0);
  const d1 = 0.4, d2 = 0.2; // 表面距离
  const l1 = P.rmpCollision([2 - 0.5 - d1, 0], [0, 0], obs, 50, 0.5);
  const l2 = P.rmpCollision([2 - 0.5 - d2, 0], [0, 0], obs, 50, 0.5);
  close(l1.w, ((0.5 - d1) / 0.5) ** 2, 1e-9);
  assert.ok(l2.w > l1.w, "权重应随接近上升");
  assert.ok(l2.f[0] < 0 && l2.f[0] < l1.f[0], "加速度应指向 −x 且更近更强");
  close(l2.f[1], 0, 1e-12);
});

test("rmpResolve：权重归一、加权平均正确", () => {
  const r = P.rmpResolve([{ f: [2, 0], w: 1 }, { f: [0, 4], w: 3 }]);
  close(r.f[0], 0.5); close(r.f[1], 3);
  close(r.ws[0] + r.ws[1], 1);
  close(r.ws[0], 0.25); close(r.ws[1], 0.75);
  // 全零权重 → 零加速度（不除零）
  const z = P.rmpResolve([{ f: [1, 1], w: 0 }, { f: [2, 2], w: 0 }]);
  close(z.f[0], 0); close(z.f[1], 0);
});

test("关掉碰撞 leaf（w=0）时 resolve 退化为纯 target", () => {
  const t = P.rmpTarget([0, 0], [1, 0], { x: 3, y: 1 }, 10, 2);
  const cOff = { f: [99, 99], w: 0 }; // metric_scalar = 0 的教学对应
  const r = P.rmpResolve([t, cOff, P.rmpDamping([1, 0], 0, 0)]);
  close(r.f[0], t.f[0]); close(r.f[1], t.f[1]);
});

/* ---------- A* 与膨胀 ---------- */

test("A*：无障碍直线（4 邻接曼哈顿代价 = 曼哈顿距离）", () => {
  const g = Array.from({ length: 5 }, () => Array(5).fill(0));
  const r = P.astar(g, [0, 0], [4, 4]);
  assert.ok(r.found);
  close(r.cost, 8);
  close(r.path.length, 9);
  // 路径首尾正确
  assert.deepEqual(r.path[0], [0, 0]); assert.deepEqual(r.path[8], [4, 4]);
});

test("A*：绕墙、且解最优（与已知代价对拍）", () => {
  // 5×5，第 2 列除 (0,2) 外全堵
  const g = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (let r = 1; r < 5; r++) g[r][2] = 1;
  const r4 = P.astar(g, [2, 0], [2, 4]);
  assert.ok(r4.found);
  close(r4.cost, 8); // 上绕：(2,0)→(0,0…2)→(0,2)→(2,2?) 唯一缺口在 (0,2)：|2|+|4|+2·2=8… 验证：必须经第 0 行
  for (const [r, c] of r4.path) assert.ok(!g[r][c], "路径不得穿墙");
  // 全堵死 → found=false
  const g2 = Array.from({ length: 5 }, () => Array(5).fill(0));
  for (let r = 0; r < 5; r++) g2[r][2] = 1;
  assert.ok(!P.astar(g2, [2, 0], [2, 4]).found);
});

test("A*：8 邻接更短且禁切角", () => {
  const g = Array.from({ length: 5 }, () => Array(5).fill(0));
  const r8 = P.astar(g, [0, 0], [4, 4], { conn: 8 });
  close(r8.cost, 4 * Math.SQRT2);
  // 切角禁止：对角缝不可穿
  const g2 = Array.from({ length: 2 }, () => Array(2).fill(0));
  g2[0][1] = 1; g2[1][0] = 1;
  assert.ok(!P.astar(g2, [0, 0], [1, 1], { conn: 8 }).found, "对角缝不可穿");
});

test("障碍膨胀：窄缝被封死", () => {
  // 7×7，中间一列留 1 格宽的缝
  const g = Array.from({ length: 7 }, () => Array(7).fill(0));
  for (let r = 0; r < 7; r++) if (r !== 3) g[r][3] = 1;
  assert.ok(P.astar(g, [3, 0], [3, 6]).found, "原图可穿缝");
  const gi = P.gridInflate(g, 1);
  assert.ok(!P.astar(gi, [3, 0], [3, 6]).found, "膨胀 1 格后缝被封死");
  // 膨胀半径 0 = 原图
  assert.deepEqual(P.gridInflate(g, 0), g);
});

/* ---------- C-space ---------- */

test("segCircleHit：端点内、贯穿、相离三种情形", () => {
  assert.ok(P.segCircleHit(0, 0, 2, 0, 1, 0, 0.5), "贯穿");
  assert.ok(P.segCircleHit(0, 0, 0.4, 0, 0, 0, 0.5), "端点在圆内");
  assert.ok(!P.segCircleHit(0, 1, 2, 1, 1, 0, 0.5), "相离");
  assert.ok(!P.segCircleHit(0, 0.6, 2, 0.6, 1, 0, 0.5), "恰好相离（切线外）");
});

test("armCollide：已知姿态的碰与不碰", () => {
  const links = [1, 1];
  const obs = [{ x: 1.5, y: 0, r: 0.3 }];
  assert.ok(P.armCollide(links, [0, 0], obs), "q=(0,0) 伸直指向障碍应碰");
  assert.ok(!P.armCollide(links, [Math.PI / 2, 0], obs), "q=(90°,0) 指向 +y 应不碰");
  assert.ok(P.armCollide(links, [Math.PI / 4, 0], [{ x: 0.5, y: 0.5, r: 0.3 }]), "q=(45°,0) 杆1穿过 (0.5,0.5) 应碰");
});

test("cspaceGrid：与逐点 armCollide 一致 + 已知结构", () => {
  const links = [1, 1];
  const obs = [{ x: 1.2, y: 0.5, r: 0.3 }];
  const n = 16;
  const { cells } = P.cspaceGrid(links, obs, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q1 = ((i + 0.5) / n) * 2 * Math.PI, q2 = ((j + 0.5) / n) * 2 * Math.PI;
    assert.equal(cells[j * n + i], P.armCollide(links, [q1, q2], obs) ? 1 : 0, `cell(${i},${j})`);
  }
  // 无障碍 → 全 0
  const free = P.cspaceGrid(links, [], 8);
  assert.ok(free.cells.every((v) => v === 0));
});
