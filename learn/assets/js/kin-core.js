/* =========================================================================
   kin-core.js — 运动学核心计算（UMD，node/浏览器双端）
   依赖 math3d（注入模式：node require / window.math3d）。
   内容：Craig DH→T、串联 FK、平面 2R/3R FK·IK、2×2 Jacobian 与奇异值、
        X-Y-Z fixed / Z-Y-Z euler 反解。
   约定：core 一律弧度；UI 层自行做 deg↔rad。
   ========================================================================= */
(function (root, factory) {
  const M3 = (typeof require !== "undefined") ? require("./math3d.js") : root.math3d;
  const K = factory(M3);
  if (typeof module !== "undefined" && module.exports) module.exports = K;
  root.kinCore = K;
})(typeof self !== "undefined" ? self : globalThis, function (M3) {
  "use strict";
  const { m3, m4 } = M3;

  /* ---------- Craig DH：ⁱ⁻¹ᵢT = Rot_X(α_{i-1}) Trans_X(a_{i-1}) Rot_Z(θ_i) Trans_Z(d_i) ---------- */
  function dhCraig(alphaPrev, aPrev, d, theta) {
    return m4.chain(m4.rotx(alphaPrev), m4.tx(aPrev), m4.rotz(theta), m4.tz(d));
  }

  /* rows: [{alpha, a, d, theta, joint: 'r'|'p', q}]；revolute: theta=q；prismatic: d=q */
  function fkCraig(rows) {
    const Ts = [];
    let T = m4.I();
    rows.forEach((r) => {
      const theta = r.joint === "p" ? r.theta : r.q;
      const d = r.joint === "p" ? r.q : r.d;
      T = m4.mul(T, dhCraig(r.alpha, r.a, d, theta));
      Ts.push(T);
    });
    return Ts; // Ts[i] = T_0..i+1
  }

  /* ---------- 平面 2R ---------- */
  function fk2R(l1, l2, q1, q2) {
    const c1 = Math.cos(q1), s1 = Math.sin(q1);
    const c12 = Math.cos(q1 + q2), s12 = Math.sin(q1 + q2);
    return {
      x: l1 * c1 + l2 * c12,
      y: l1 * s1 + l2 * s12,
      phi: q1 + q2,
      elbow: [l1 * c1, l1 * s1],
    };
  }

  /* 平面 2R IK：elbow = +1（elbow-down, θ₂>0 的解）/ -1；不可达返回 null */
  function ik2R(l1, l2, x, y, elbow) {
    const r2 = x * x + y * y;
    let c2 = (r2 - l1 * l1 - l2 * l2) / (2 * l1 * l2);
    if (c2 > 1 + 1e-12 || c2 < -1 - 1e-12) return null;
    c2 = Math.max(-1, Math.min(1, c2));
    const s2 = (elbow >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - c2 * c2));
    const q2 = Math.atan2(s2, c2);
    const k1 = l1 + l2 * c2, k2 = l2 * s2;
    const q1 = Math.atan2(y, x) - Math.atan2(k2, k1);
    return { q1, q2 };
  }

  /* 平面 3R IK（给定 x, y, φ）：返回两组解 {elbow+1/-1} */
  function ik3R(l1, l2, l3, x, y, phi, elbow) {
    const wx = x - l3 * Math.cos(phi);
    const wy = y - l3 * Math.sin(phi);
    const sol = ik2R(l1, l2, wx, wy, elbow);
    if (!sol) return null;
    return { q1: sol.q1, q2: sol.q2, q3: phi - sol.q1 - sol.q2 };
  }

  /* ---------- 2R Jacobian（2×2，平面） ---------- */
  function jac2R(l1, l2, q1, q2) {
    const s1 = Math.sin(q1), c1 = Math.cos(q1);
    const s12 = Math.sin(q1 + q2), c12 = Math.cos(q1 + q2);
    return [
      [-l1 * s1 - l2 * s12, -l2 * s12],
      [l1 * c1 + l2 * c12, l2 * c12],
    ];
  }

  /* 2×2 矩阵奇异值（闭式）：[σ1, σ2]（σ1≥σ2≥0） */
  function svd2x2(J) {
    const [a, b] = J[0], [c, d] = J[1];
    const A = a * a + c * c, B = a * b + c * d, C = b * b + d * d;
    const tr = A + C, det = A * C - B * B;
    const disc = Math.sqrt(Math.max(0, tr * tr - 4 * det));
    const l1 = (tr + disc) / 2, l2 = (tr - disc) / 2;
    return [Math.sqrt(Math.max(0, l1)), Math.sqrt(Math.max(0, l2))];
  }

  /* ---------- X-Y-Z Fixed angles 反解（= Z-Y-X Euler） ----------
     R = Rz(α) Ry(β) Rx(γ)；β∈[−90°,90°]；退化时 α=0 */
  function xyzFixedFromR(R) {
    const [r11, r12, r13, r21, r22, r23, r31, r32, r33] = R;
    const sb = Math.max(-1, Math.min(1, -r31));
    const beta = Math.asin(sb);
    let alpha, gamma;
    if (Math.abs(Math.cos(beta)) > 1e-9) {
      alpha = Math.atan2(r21 / Math.cos(beta), r11 / Math.cos(beta));
      gamma = Math.atan2(r32 / Math.cos(beta), r33 / Math.cos(beta));
    } else {
      alpha = 0;
      gamma = beta > 0 ? Math.atan2(r12, r22) : -Math.atan2(r12, r22);
    }
    return { alpha, beta, gamma };
  }

  /* ---------- Z-Y-Z Euler 反解；退化 β=0/π 时 α=0 ---------- */
  function zyzEulerFromR(R) {
    const [r11, r12, r13, r21, r22, r23, r31, r32, r33] = R;
    const cb = Math.max(-1, Math.min(1, r33));
    const beta = Math.acos(cb);
    let alpha, gamma;
    const sb = Math.sin(beta);
    if (Math.abs(sb) > 1e-9) {
      alpha = Math.atan2(r23 / sb, r13 / sb);
      gamma = Math.atan2(r32 / sb, -r31 / sb);
    } else {
      alpha = 0;
      gamma = cb > 0 ? Math.atan2(-r12, r11) : Math.atan2(r12, -r11);
    }
    return { alpha, beta, gamma };
  }

  return { dhCraig, fkCraig, fk2R, ik2R, ik3R, jac2R, svd2x2, xyzFixedFromR, zyzEulerFromR };
});
