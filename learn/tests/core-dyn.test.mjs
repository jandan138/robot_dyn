import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const D = require("../assets/js/dyn-core.js");

const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);
const P = { m1: 2.0, m2: 1.5, l1: 0.8, l2: 0.6, g: 9.81 };

/* sympy 黄金值（独立 Lagrangian 推导，见 refs/golden_dyn.py） */
const GOLDEN = [
  { q: [0.3, -0.7], qd: [0.5, -1.2], qdd: [0.8, 0.4], M: [[3.8813727497, 1.0906863748], [1.0906863748, 0.5400000000]], V: [0.1113208164, -0.1159591837], G: [34.3732301994, 8.1320475161], tau: [38.0259237654, 9.1046374322] },
  { q: [1.2, 0.9], qd: [-0.6, 0.3], qdd: [-0.5, 1.1], M: [[3.6751183543, 0.9875591772], [0.9875591772, 0.5400000000]], V: [0.1522787512, 0.2030383350], G: [5.4959565425, -4.4572862575], tau: [4.8969912114, -4.1540275111] },
  { q: [-0.8, 2.4], qd: [1.5, 0.9], qdd: [0.0, -0.7], M: [[1.7181530496, 0.0090765248], [0.0090765248, 0.5400000000]], V: [-1.7070305499, 1.0942503525], G: [18.8793373099, -0.2578025824], tau: [17.1659531927, 0.4584477701] },
  { q: [0.0, 0.0], qd: [0.0, 0.0], qdd: [1.0, 1.0], M: [[4.2200000000, 1.2600000000], [1.2600000000, 0.5400000000]], V: [0, 0], G: [36.2970000000, 8.8290000000], tau: [41.7770000000, 10.6290000000] },
];

test("闭式 M/V/G/τ 与 sympy 黄金值一致", () => {
  GOLDEN.forEach((c) => {
    const M = D.massMatrix(c.q, P);
    close(M[0][0], c.M[0][0], 1e-9); close(M[0][1], c.M[0][1], 1e-9);
    close(M[1][0], c.M[1][0], 1e-9); close(M[1][1], c.M[1][1], 1e-9);
    const V = D.velocityVector(c.q, c.qd, P);
    close(V[0], c.V[0], 1e-9); close(V[1], c.V[1], 1e-9);
    const G = D.gravityVector(c.q, P);
    close(G[0], c.G[0], 1e-9); close(G[1], c.G[1], 1e-9);
    const tau = D.tauClosed(c.q, c.qd, c.qdd, P);
    close(tau[0], c.tau[0], 1e-9); close(tau[1], c.tau[1], 1e-9);
  });
});

test("Newton-Euler 递归 vs Lagrangian 闭式：两条独立路径互对拍", () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 4 - 2;
  for (let k = 0; k < 50; k++) {
    const q = [rnd() * 1.5, rnd() * 1.5], qd = [rnd(), rnd()], qdd = [rnd(), rnd()];
    const a = D.tauClosed(q, qd, qdd, P);
    const b = D.newtonEuler2R(q, qd, qdd, P).tau;
    close(a[0], b[0], 1e-9);
    close(a[1], b[1], 1e-9);
  }
});

test("结构性质：M 对称正定；V(q,0)=0；τ(q,0,0)=G(q)；V 是 q̇ 的二次型", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 4 - 2;
  for (let k = 0; k < 30; k++) {
    const q = [rnd() * 1.5, rnd() * 1.5], qd = [rnd(), rnd()];
    const M = D.massMatrix(q, P);
    close(M[0][1], M[1][0], 1e-12);
    assert.ok(M[0][0] > 0 && M[0][0] * M[1][1] - M[0][1] * M[1][0] > 0, "M 必须正定");
    const V0 = D.velocityVector(q, [0, 0], P);
    close(V0[0], 0, 1e-12); close(V0[1], 0, 1e-12);
    const tauStatic = D.tauClosed(q, [0, 0], [0, 0], P);
    const G = D.gravityVector(q, P);
    close(tauStatic[0], G[0], 1e-12); close(tauStatic[1], G[1], 1e-12);
    // 二次型：V(q, λ q̇) = λ² V(q, q̇)
    const lam = 1.7;
    const V1 = D.velocityVector(q, qd, P);
    const V2 = D.velocityVector(q, [lam * qd[0], lam * qd[1]], P);
    close(V2[0], lam * lam * V1[0], 1e-9);
    close(V2[1], lam * lam * V1[1], 1e-9);
  }
});

test("forward dynamics：τ=M q̈+V+G 反解 q̈ 与闭式一致", () => {
  const q = [0.5, -1.1], qd = [0.4, 0.9], qdd = [1.3, -0.6];
  const tau = D.tauClosed(q, qd, qdd, P);
  const rec = D.forwardAccel(q, qd, tau, P);
  close(rec[0], qdd[0], 1e-9);
  close(rec[1], qdd[1], 1e-9);
});

test("RK4 仿真：零力矩自由摆能量守恒（K+P 漂移 < 0.1%）", () => {
  let y = [1.0, -0.5, 0, 0];
  const dt = 0.002;
  const energy = (yy) => {
    // 动能（点质量）+ 势能
    const [q1, q2, qd1, qd2] = yy;
    const c2 = Math.cos(q2), s12 = Math.sin(q1 + q2), c1 = Math.cos(q1), s1 = Math.sin(q1);
    const v1sq = P.l1 * P.l1 * qd1 * qd1;
    const v2sq = v1sq + P.l2 * P.l2 * (qd1 + qd2) * (qd1 + qd2) + 2 * P.l1 * P.l2 * (qd1 * qd1 + qd1 * qd2) * c2;
    const K = 0.5 * P.m1 * v1sq + 0.5 * P.m2 * v2sq;
    const U = P.m1 * P.g * P.l1 * s1 + P.m2 * P.g * (P.l1 * s1 + P.l2 * s12);
    return K + U;
  };
  const E0 = energy(y);
  for (let i = 0; i < 1000; i++) y = D.rk4Step(y, i * dt, dt, () => [0, 0], P);
  const E1 = energy(y);
  assert.ok(Math.abs(E1 - E0) / Math.abs(E0) < 1e-3, `能量漂移过大: ${E0} → ${E1}`);
});

test("gravity trick 验证：NE 在 q̇=q̈=0 时的 τ 等于 G(q)", () => {
  const q = [0.9, -0.4];
  const ne = D.newtonEuler2R(q, [0, 0], [0, 0], P);
  const G = D.gravityVector(q, P);
  close(ne.tau[0], G[0], 1e-9);
  close(ne.tau[1], G[1], 1e-9);
});
