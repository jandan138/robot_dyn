import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M3 = require("../assets/js/math3d.js");
const { v3, m3, m4, quat, DEG } = M3;

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);
const vclose = (a, b, eps = 1e-9) => a.forEach((x, i) => close(x, b[i], eps));

test("mat3 基本旋转矩阵正交且 det=+1", () => {
  [m3.rx(0.7), m3.ry(-1.2), m3.rz(2.1)].forEach((R) => {
    close(m3.det(R), 1, 1e-12);
    const I = m3.mul(m3.T(R), R);
    vclose(I, m3.I(), 1e-12);
  });
});

test("Rz(30°) 数值与课件一致（L2：cos30=0.866, sin30=0.5）", () => {
  const R = m3.rz(30 * DEG);
  close(R[0], 0.866, 1e-3); close(R[3], 0.5, 1e-3); close(R[1], -0.5, 1e-3); close(R[4], 0.866, 1e-3);
});

test("axis-angle ↔ R 往返一致", () => {
  const k = v3.unit([1, 2, 3]);
  const R = m3.fromAxisAngle(k, 0.9);
  const aa = m3.toAxisAngle(R);
  close(aa.th, 0.9, 1e-9);
  vclose(aa.k, k, 1e-9);
});

test("quaternion ↔ R 往返一致", () => {
  const k = v3.unit([0.3, -0.8, 0.52]);
  const q = quat.fromAxisAngle(k, 2.2);
  const R = quat.toMat3(q);
  const q2 = quat.fromMat3(R);
  const R2 = quat.toMat3(q2);
  R.forEach((x, i) => close(x, R2[i], 1e-9));
});

test("mat4 复合与闭式逆：T·T⁻¹ = I（课件 L2 逆公式 [Rᵀ|−Rᵀp]）", () => {
  const T = m4.chain(m4.rotz(0.5), m4.tx(3), m4.rotx(1.1), m4.tz(-2));
  const Ti = m4.rigidInverse(T);
  vclose(m4.mul(T, Ti), m4.I(), 1e-12);
  vclose(m4.mul(Ti, T), m4.I(), 1e-12);
});

test("mapping 示例：L2 Mapping-3（P=(3,7,0)，T=Rot30+Trans(10,5)）→ (9.098, 12.562, 0)", () => {
  const T = m4.fromRt(m3.rz(30 * DEG), [10, 5, 0]);
  const p = m4.apply(T, [3, 7, 0]);
  close(p[0], 9.098, 1e-3); close(p[1], 12.562, 1e-3); close(p[2], 0, 1e-9);
});

test("quat slerp 端点与中点", () => {
  const q0 = quat.fromAxisAngle([0, 0, 1], 0);
  const q1 = quat.fromAxisAngle([0, 0, 1], Math.PI / 2);
  const mid = quat.toMat3(quat.slerp(q0, q1, 0.5));
  const expect = m3.rz(Math.PI / 4);
  mid.forEach((x, i) => close(x, expect[i], 1e-9));
});
