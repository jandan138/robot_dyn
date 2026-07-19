import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../assets/js/traj-core.js");

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

test("cubic 系数满足四个边界条件", () => {
  const c = T.cubicCoeffs(10, 40, 0, 0, 4);
  close(T.cubicEval(c, 0).pos, 10); close(T.cubicEval(c, 4).pos, 40);
  close(T.cubicEval(c, 0).vel, 0); close(T.cubicEval(c, 4).vel, 0, 1e-9);
  // 非零速度边界
  const c2 = T.cubicCoeffs(0, 1, 0.5, -0.3, 2);
  close(T.cubicEval(c2, 0).vel, 0.5); close(T.cubicEval(c2, 2).vel, -0.3);
});

test("quintic 系数满足六个边界条件", () => {
  const c = T.quinticCoeffs(0.2, 1.1, 0.1, -0.2, 0.05, 0.3, 3);
  close(T.quinticEval(c, 0).pos, 0.2); close(T.quinticEval(c, 3).pos, 1.1);
  close(T.quinticEval(c, 0).vel, 0.1); close(T.quinticEval(c, 3).vel, -0.2);
  close(T.quinticEval(c, 0).acc, 0.05); close(T.quinticEval(c, 3).acc, 0.3);
});

test("cubic spline：过所有点、速度与加速度连续、natural 端点加速度为零", () => {
  const ts = [0, 2, 4, 7], ps = [-4, 0, 3, 4];
  const coeffs = T.cubicSpline(ts, ps, "natural");
  ps.forEach((p, i) => close(T.splineEval(ts, coeffs, ts[i]).pos, p, 1e-7));
  // 连续性（via 点两侧）
  for (let k = 1; k < ps.length - 1; k++) {
    const a = T.splineEval(ts, coeffs, ts[k] - 1e-9);
    const b = T.splineEval(ts, coeffs, ts[k] + 1e-9);
    close(a.vel, b.vel, 1e-4); close(a.acc, b.acc, 1e-3);
  }
  close(T.cubicEval(coeffs[0], 0).acc, 0, 1e-9);
  close(T.cubicEval(coeffs[coeffs.length - 1], ts[3] - ts[2]).acc, 0, 1e-9);
});

test("clamped spline：端点速度等于指定值", () => {
  const ts = [0, 1, 3], ps = [0, 1, 0];
  const coeffs = T.cubicSpline(ts, ps, "clamped", 0.5, -0.5);
  close(T.cubicEval(coeffs[0], 0).vel, 0.5);
  close(T.cubicEval(coeffs[1], 2).vel, -0.5);
});

test("单段 LSPB：tb 与 θ̈_min（课件 L6 公式）", () => {
  // p0=0, pf=1, tf=2：acc 取 2 → tb = (2*2 - sqrt(16-8))/4 = (4-2.828)/4
  const r = T.lspbSingle(0, 1, 2, 2);
  close(r.accMin, 1.0);
  close(r.tb, (4 - Math.sqrt(8)) / 4);
  // acc 不足 → null
  assert.equal(T.lspbSingle(0, 1, 2, 0.5), null);
  // acc = accMin 时 tb = tf/2（无 linear 段）
  const r2 = T.lspbSingle(0, 1, 2, 1.0);
  close(r2.tb, 1.0, 1e-9);
});

test("多段 LSPB 与课件 L6 数值一致（X 通道：点 (−4,0,3,4)，t (0,2,4,7)，blend 0.5s）", () => {
  const ts = [0, 2, 4, 7], ps = [-4, 0, 3, 4], tbs = [0.5, 0.5, 0.5, 0.5];
  const sol = T.lspbMulti(ts, ps, tbs);
  close(sol.v[0], 2.2857, 1e-3);   // 课件 V1 = 2.29
  close(sol.v[1], 1.5, 1e-9);      // 课件 V2 = 1.5
  close(sol.v[2], 0.3636, 1e-3);   // 课件 V3 = 0.36
  close(sol.a[0], 4.5714, 1e-3);   // 课件 a0 = 4.57
  close(sol.a[1], -1.5714, 1e-3);  // 课件 a1 = -1.57
  close(sol.a[2], -2.2727, 1e-3);  // 课件 a2 = -2.27
  close(sol.a[3], -0.7272, 1e-3);  // 课件 af = -0.72
});

test("多段 LSPB 与课件 L7 capstone 数值一致（Cartesian X：381.3,381.3,227,227）", () => {
  const ts = [0, 2, 6, 9], ps = [381.3, 381.3, 227, 227], tbs = [0.5, 0.5, 0.5, 0.5];
  const sol = T.lspbMulti(ts, ps, tbs);
  close(sol.v[0], 0, 1e-9);
  close(sol.v[1], -38.56, 0.02);   // 课件 V2(X) = -38.56
  close(sol.v[2], 0, 1e-9);
  close(sol.a[1], -77.13, 0.05);   // 课件 a1(X) = -77.13
  close(sol.a[2], 77.13, 0.05);    // 课件 a2(X) = 77.13
  // Z 通道
  const solZ = T.lspbMulti(ts, [19.5, 79.5, 188.6, 188.6], tbs);
  close(solZ.v[0], 34.29, 0.01);
  close(solZ.v[1], 27.27, 0.02);
  close(solZ.a[0], 68.57, 0.02);
});

test("多段 LSPB 求值：位置/速度连续，终点到达且速度为零", () => {
  const ts = [0, 2, 4, 7], ps = [-4, 0, 3, 4], tbs = [0.5, 0.5, 0.5, 0.5];
  const sol = T.lspbMulti(ts, ps, tbs);
  let prev = T.lspbEval(ts, ps, tbs, sol, 0);
  close(prev.pos, -4, 1e-12); close(prev.vel, 0, 1e-12);
  for (let t = 0.01; t <= 7; t += 0.01) {
    const cur = T.lspbEval(ts, ps, tbs, sol, t);
    assert.ok(Math.abs(cur.pos - prev.pos) < 0.05, `t=${t} 位置不连续`);
    assert.ok(Math.abs(cur.vel - prev.vel) < 0.05, `t=${t} 速度不连续`);
    prev = cur;
  }
  close(prev.pos, 4, 1e-9);   // 终点精确到达
  close(prev.vel, 0, 1e-9);
});
