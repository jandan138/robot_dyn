import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M3 = require("../assets/js/math3d.js");
const K = require("../assets/js/kin-core.js");
const DEG = Math.PI / 180;

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);

/* 课件 L7 六轴手臂 DH（Craig convention，单位 mm） */
const CUP_DH = [
  { alpha: 0, a: 0, d: 0 },
  { alpha: -90 * DEG, a: -30, d: 0 },
  { alpha: 0, a: 340, d: 0 },
  { alpha: -90 * DEG, a: -40, d: 338 },
  { alpha: 90 * DEG, a: 0, d: 0 },
  { alpha: -90 * DEG, a: 0, d: 0 },
];
const fk6 = (qs) => K.fkCraig(CUP_DH.map((r, i) => ({ ...r, joint: "r", q: qs[i] * DEG })))[5];

test("DH→T：RRR 平面臂零位形（L3 课件例）", () => {
  const rows = [
    { alpha: 0, a: 0, d: 0, joint: "r", q: 0 },
    { alpha: 0, a: 4, d: 0, joint: "r", q: 0 },
    { alpha: 0, a: 3, d: 0, joint: "r", q: 0 },
  ];
  const T = K.fkCraig(rows)[2];
  const p = M3.m4.posOf(T);
  close(p[0], 7); close(p[1], 0); close(p[2], 0);
});

test("Craig DH 连乘公式与课件矩阵结构一致（ⁱ⁻¹ᵢT 第一列 [cθ, sθcα, sθsα]）", () => {
  const T = K.dhCraig(0.3, 0.5, 0.2, 0.7);
  const c = Math.cos(0.7), s = Math.sin(0.7), ca = Math.cos(0.3), sa = Math.sin(0.3);
  close(T[0], c); close(T[4], s * ca); close(T[8], s * sa);
  close(T[1], -s); close(T[5], c * ca); close(T[9], c * sa);
  close(T[3], 0.5); close(T[11], ca * 0.2);
});

test("课件 capstone FK：P0 关节角 → 末端位姿（L4/L7 数值）", () => {
  const T = fk6([21.8, -52.2, 2.5, -20, -42, 15]);
  const p = M3.m4.posOf(T);
  close(p[0], 381.3, 0.6); close(p[1], 151.8, 0.7); close(p[2], 19.5, 0.3);
  const R = M3.m4.rotOf(T);
  const exp = [0, 0.5736, 0.8192, 0, -0.8192, 0.5736, 1, 0, 0];
  R.forEach((x, i) => close(x, exp[i], 3e-3));
});

test("课件 capstone FK：P2 关节角（含手腕 +180° 修正后的角）→ 末端位姿", () => {
  const T = fk6([58.61, -64.46, -11.98, 25.30, -87.13, -56.19]);
  const p = M3.m4.posOf(T);
  close(p[0], 227, 0.15); close(p[1], 372, 0.15); close(p[2], 188.6, 0.15);
  const R = M3.m4.rotOf(T);
  const exp = [-0.866, 0, 0.5, 0, -1, 0, 0.5, 0, 0.866];
  R.forEach((x, i) => close(x, exp[i], 2e-3));
});

test("平面 2R IK 双解 + 课件 L4 RRR 数值（l1=5, l2=2, 目标 (3,5)）", () => {
  const up = K.ik2R(5, 2, 3, 5, +1);   // θ2 > 0
  close(up.q2 / DEG, 75.5, 0.1);
  close(up.q1 / DEG, 39.6, 0.1);
  const down = K.ik2R(5, 2, 3, 5, -1);
  close(down.q2 / DEG, -75.5, 0.1);
  close(down.q1 / DEG, 78.5, 0.1);
  // FK 往返
  [up, down].forEach((s) => {
    const f = K.fk2R(5, 2, s.q1, s.q2);
    close(f.x, 3, 1e-9); close(f.y, 5, 1e-9);
  });
  // 不可达
  assert.equal(K.ik2R(5, 2, 100, 0, +1), null);
});

test("平面 3R IK（L4：φ=45° → θ3 = φ−θ1−θ2）", () => {
  // 课件 (x,y)=(3,5) 是腕点（link2 末端）；ik3R 接受末端点，故加回 l3 段
  const phi = 45 * DEG;
  const tipX = 3 + 1 * Math.cos(phi), tipY = 5 + 1 * Math.sin(phi);
  const s = K.ik3R(5, 2, 1, tipX, tipY, phi, +1);
  close(s.q1 / DEG, 39.6, 0.1);
  close(s.q2 / DEG, 75.5, 0.1);
  close(s.q3 / DEG, 45 - 39.6 - 75.5, 0.2); // ≈ −70.1°
  const s2 = K.ik3R(5, 2, 1, tipX, tipY, phi, -1);
  close(s2.q3 / DEG, 42.1, 0.2);
});

test("2R Jacobian：奇点（手臂伸直 q2=0）时 σ_min → 0", () => {
  const J = K.jac2R(1, 1, 0.3, 0);
  const [s1, s2] = K.svd2x2(J);
  assert.ok(s1 > 1);
  close(s2, 0, 1e-12);
  // 非奇异位形 σ_min > 0，且 J·q̇ = 末端速度（与差分一致）
  const q1 = 0.4, q2 = 0.8;
  const J2 = K.jac2R(1, 1, q1, q2);
  const [sa, sb] = K.svd2x2(J2);
  assert.ok(sb > 0.1);
  const qd = [0.3, -0.2];
  const v = [J2[0][0] * qd[0] + J2[0][1] * qd[1], J2[1][0] * qd[0] + J2[1][1] * qd[1]];
  const eps = 1e-7;
  const f0 = K.fk2R(1, 1, q1, q2);
  const f1 = K.fk2R(1, 1, q1 + eps * qd[0], q2 + eps * qd[1]);
  close(v[0], (f1.x - f0.x) / eps, 1e-5);
  close(v[1], (f1.y - f0.y) / eps, 1e-5);
});

test("X-Y-Z fixed 反解：课件 L2 例矩阵 → (γ=60°, β=30°, α=0°)", () => {
  const R = [0.866, 0.433, 0.25, 0, 0.5, -0.866, -0.5, 0.75, 0.433];
  const { alpha, beta, gamma } = K.xyzFixedFromR(R);
  close(beta / DEG, 30, 0.05);
  close(alpha / DEG, 0, 0.05);
  close(gamma / DEG, 60, 0.05);
  // 往返
  const R2 = M3.m3.mul(M3.m3.rz(alpha), M3.m3.mul(M3.m3.ry(beta), M3.m3.rx(gamma)));
  R.forEach((x, i) => close(x, R2[i], 1e-3));
});

test("Z-Y-Z Euler 反解：课件 L2 Euler-6 例 → β=64.3°, α=−56.3°, γ=73.9°", () => {
  const R = [0.866, 0, 0.5, 0.433, 0.5, -0.75, -0.25, 0.866, 0.433];
  const { alpha, beta, gamma } = K.zyzEulerFromR(R);
  close(beta / DEG, 64.3, 0.1);
  close(alpha / DEG, -56.3, 0.1);
  close(gamma / DEG, 73.9, 0.1);
});

test("Z-Y-Z Euler 反解：课件 L7 手腕矩阵（分支 + 等价变换 + +180° 修正链路）", () => {
  const R = [0.3802, -0.2003, 0.9030, -0.7393, 0.5209, 0.4268, -0.5558, -0.8298, 0.05];
  const { alpha, beta, gamma } = K.zyzEulerFromR(R);
  // 本实现返回 β∈[0,π] 分支：(25.30°, 87.13°, −56.19°)
  close(beta / DEG, 87.13, 0.05);
  close(alpha / DEG, 25.30, 0.05);
  close(gamma / DEG, -56.19, 0.05);
  // 重构 R
  const R2 = M3.m3.mul(M3.m3.rz(alpha), M3.m3.mul(M3.m3.ry(beta), M3.m3.rz(gamma)));
  R.forEach((x, i) => close(x, R2[i], 1e-3));
  // 等价分支 (α+180°, −β, γ+180°) 即课件的 (−154.70°, −87.13°, 123.81°)
  const a2 = alpha / DEG + 180, b2 = -beta / DEG, g2 = gamma / DEG + 180;
  close(a2 - 360, -154.70, 0.05);
  close(b2, -87.13, 0.05);
  close(g2, 123.81, 0.05);
  // DH 修正 θ4 = α+180°（取课件 α=−154.70° 分支）→ 25.30°；θ6 = γ+180°（γ=123.81°）→ 303.81° ≡ −56.19°
  close((a2 - 360) + 180, 25.30, 0.05);
  close(((g2 + 180) % 360) - 360, -56.19, 0.05);
});
