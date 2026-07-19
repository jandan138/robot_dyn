/* =========================================================================
   dyn-core.js — 动力学核心计算（UMD，node/浏览器双端）
   内容：平面 2R 机械臂（link 末端集中质量，Craig 教材模型）
        - 闭式 M(q) / V(q,q̇) / G(q)（Lagrangian 路径，Craig ch6 结果）
        - Newton-Euler 迭代（outward/inward，含 gravity trick，返回逐步 trace）
        - forward dynamics（M⁻¹(τ−V−G)）+ RK4 积分
   两条独立路径（闭式 vs NE 递归）在 tests 里互对拍。
   约定：core 一律弧度；重力沿 −Y₀。
   ========================================================================= */
(function (root, factory) {
  const D = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = D;
  root.dynCore = D;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* params: {m1, m2, l1, l2, g}（点质量：lc1=l1, lc2=l2, I1=I2=0） */
  function defaultParams() { return { m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81 }; }

  /* ---------- 闭式（Lagrangian 路径，Craig eq. 6.x / 课件 L6 注解-1） ---------- */
  function massMatrix(q, p) {
    const c2 = Math.cos(q[1]);
    return [
      [p.l2 * p.l2 * p.m2 + 2 * p.l1 * p.l2 * p.m2 * c2 + p.l1 * p.l1 * (p.m1 + p.m2),
       p.l2 * p.l2 * p.m2 + p.l1 * p.l2 * p.m2 * c2],
      [p.l2 * p.l2 * p.m2 + p.l1 * p.l2 * p.m2 * c2,
       p.l2 * p.l2 * p.m2],
    ];
  }

  /* V(q,q̇)：coriolis + centrifugal */
  function velocityVector(q, qd, p) {
    const s2 = Math.sin(q[1]);
    const h = p.m2 * p.l1 * p.l2 * s2;
    return [
      -h * qd[1] * qd[1] - 2 * h * qd[0] * qd[1],
      h * qd[0] * qd[0],
    ];
  }

  /* 细分：centrifugal（q̇ᵢ² 项）与 coriolis（q̇ᵢq̇ⱼ 交叉项） */
  function velocityVectorSplit(q, qd, p) {
    const s2 = Math.sin(q[1]);
    const h = p.m2 * p.l1 * p.l2 * s2;
    return {
      centrifugal: [-h * qd[1] * qd[1], h * qd[0] * qd[0]],
      coriolis: [-2 * h * qd[0] * qd[1], 0],
    };
  }

  function gravityVector(q, p) {
    const c1 = Math.cos(q[0]), c12 = Math.cos(q[0] + q[1]);
    return [
      p.m2 * p.l2 * p.g * c12 + (p.m1 + p.m2) * p.l1 * p.g * c1,
      p.m2 * p.l2 * p.g * c12,
    ];
  }

  function tauClosed(q, qd, qdd, p) {
    const M = massMatrix(q, p), V = velocityVector(q, qd, p), G = gravityVector(q, p);
    return [
      M[0][0] * qdd[0] + M[0][1] * qdd[1] + V[0] + G[0],
      M[1][0] * qdd[0] + M[1][1] * qdd[1] + V[1] + G[1],
    ];
  }

  /* ---------- Newton-Euler 迭代路径（Craig ch6 算法，平面 2R） ----------
     gravity trick：基座以 g 向上加速 ⇒ 自动引入重力项。
     返回 { tau: [τ1, τ2], trace: [...] }（trace 供动画 widget 逐行高亮）。 */
  function newtonEuler2R(q, qd, qdd, p) {
    const Z = [0, 0, 1];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const rzT = (th) => { const c = Math.cos(th), s = Math.sin(th); return (v) => [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]]; };
    const rz = (th) => { const c = Math.cos(th), s = Math.sin(th); return (v) => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };

    const trace = [];
    /* outward i=1 */
    let w1 = [0, 0, qd[0]];
    let wd1 = [0, 0, qdd[0]];
    let vd1 = rzT(q[0])([0, p.g, 0]); // v̇0 = [0,g,0]（gravity trick），转到 frame1
    const PC1 = [p.l1, 0, 0];
    let vdc1 = add(add(cross(wd1, PC1), cross(w1, cross(w1, PC1))), vd1);
    let F1 = [p.m1 * vdc1[0], p.m1 * vdc1[1], p.m1 * vdc1[2]];
    let N1 = [0, 0, 0]; // 点质量 I=0
    trace.push({ i: 1, w: w1.slice(), wd: wd1.slice(), vd: vd1.slice(), vdc: vdc1.slice(), F: F1.slice(), N: N1.slice() });

    /* outward i=2 */
    let w2 = [0, 0, qd[0] + qd[1]];
    let wd2 = [0, 0, qdd[0] + qdd[1]];
    const P2 = [p.l1, 0, 0];
    const acc2_at_joint = add(add(cross(wd1, P2), cross(w1, cross(w1, P2))), vd1);
    let vd2 = rzT(q[1])(acc2_at_joint); // frame1 → frame2
    const PC2 = [p.l2, 0, 0];
    let vdc2 = add(add(cross(wd2, PC2), cross(w2, cross(w2, PC2))), vd2);
    let F2 = [p.m2 * vdc2[0], p.m2 * vdc2[1], p.m2 * vdc2[2]];
    let N2 = [0, 0, 0];
    trace.push({ i: 2, w: w2.slice(), wd: wd2.slice(), vd: vd2.slice(), vdc: vdc2.slice(), F: F2.slice(), N: N2.slice() });

    /* inward i=2 */
    let f2 = F2;
    let n2 = cross(PC2, F2);
    trace.push({ i: 2, f: f2.slice(), n: n2.slice(), tau: n2[2] });

    /* inward i=1 */
    const R12f2 = rz(q[1])(f2);
    let f1 = add(R12f2, F1);
    let n1 = add(add(cross(PC1, F1), cross(P2, R12f2)), [0, 0, n2[2]]);
    // 注：R_1^2 n2 平面下 z 分量不变
    trace.push({ i: 1, f: f1.slice(), n: n1.slice(), tau: n1[2] });

    return { tau: [n1[2], n2[2]], trace };
  }

  /* ---------- forward dynamics：q̈ = M⁻¹(τ − V − G) ---------- */
  function forwardAccel(q, qd, tau, p) {
    const M = massMatrix(q, p), V = velocityVector(q, qd, p), G = gravityVector(q, p);
    const b = [tau[0] - V[0] - G[0], tau[1] - V[1] - G[1]];
    const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    return [
      (b[0] * M[1][1] - b[1] * M[0][1]) / det,
      (M[0][0] * b[1] - M[1][0] * b[0]) / det,
    ];
  }

  /* RK4 单步：state y=[q1,q2,qd1,qd2]，tauFn(t)→[τ1,τ2] */
  function rk4Step(y, t, dt, tauFn, p) {
    const f = (yy, tt) => {
      const qdd = forwardAccel([yy[0], yy[1]], [yy[2], yy[3]], tauFn(tt), p);
      return [yy[2], yy[3], qdd[0], qdd[1]];
    };
    const k1 = f(y, t);
    const k2 = f(y.map((v, i) => v + dt / 2 * k1[i]), t + dt / 2);
    const k3 = f(y.map((v, i) => v + dt / 2 * k2[i]), t + dt / 2);
    const k4 = f(y.map((v, i) => v + dt * k3[i]), t + dt);
    return y.map((v, i) => v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }

  return { defaultParams, massMatrix, velocityVector, velocityVectorSplit, gravityVector, tauClosed, newtonEuler2R, forwardAccel, rk4Step };
});
