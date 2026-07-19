/* =========================================================================
   math3d.js — 共享小型矩阵/旋转库（UMD：浏览器挂 window.math3d，node 可 require）
   只装通用数学：vec3 / mat3 / mat4 / quaternion / axis-angle。
   不装 DH、动力学、样条（那些在 kin-core / dyn-core / traj-core）。
   矩阵用扁平数组（行优先）：mat3 = [m11..m33]，mat4 = [m11..m44]。
   ========================================================================= */
(function (root, factory) {
  const M = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = M;
  root.math3d = M;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";
  const DEG = Math.PI / 180;

  /* ---------- vec3 ---------- */
  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    norm: (a) => Math.hypot(a[0], a[1], a[2]),
    unit(a) { const n = this.norm(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; },
  };

  /* ---------- mat3（行优先扁平 9 元） ---------- */
  const m3 = {
    I: () => [1, 0, 0, 0, 1, 0, 0, 0, 1],
    mul(A, B) {
      const C = new Array(9);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
      }
      return C;
    },
    mulv(A, v) {
      return [
        A[0] * v[0] + A[1] * v[1] + A[2] * v[2],
        A[3] * v[0] + A[4] * v[1] + A[5] * v[2],
        A[6] * v[0] + A[7] * v[1] + A[8] * v[2],
      ];
    },
    T: (A) => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]],
    det(A) {
      return A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]);
    },
    rx(th) {
      const c = Math.cos(th), s = Math.sin(th);
      return [1, 0, 0, 0, c, -s, 0, s, c];
    },
    ry(th) {
      const c = Math.cos(th), s = Math.sin(th);
      return [c, 0, s, 0, 1, 0, -s, 0, c];
    },
    rz(th) {
      const c = Math.cos(th), s = Math.sin(th);
      return [c, -s, 0, s, c, 0, 0, 0, 1];
    },
    /* axis-angle → R（Rodrigues），k 需单位向量 */
    fromAxisAngle(k, th) {
      const [x, y, z] = v3.unit(k);
      const c = Math.cos(th), s = Math.sin(th), v = 1 - c;
      return [
        x * x * v + c, x * y * v - z * s, x * z * v + y * s,
        y * x * v + z * s, y * y * v + c, y * z * v - x * s,
        z * x * v - y * s, z * y * v + x * s, z * z * v + c,
      ];
    },
    /* R → axis-angle；退化时返回 null */
    toAxisAngle(A) {
      const tr = A[0] + A[4] + A[8];
      let th = Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
      if (Math.abs(th) < 1e-9) return { k: [1, 0, 0], th: 0 };
      if (Math.abs(th - Math.PI) < 1e-6) {
        // θ=π 特例：从对角元恢复轴
        const xx = Math.sqrt(Math.max(0, (A[0] + 1) / 2));
        const yy = Math.sqrt(Math.max(0, (A[4] + 1) / 2));
        const zz = Math.sqrt(Math.max(0, (A[8] + 1) / 2));
        let k = [xx, yy, zz];
        if (A[2] - A[6] < 0) k[1] = -k[1];
        if (A[7] - A[5] < 0 && Math.abs(k[2]) < 1e-9) k[0] = -k[0];
        return { k: v3.unit(k), th };
      }
      const k = [
        (A[7] - A[5]) / (2 * Math.sin(th)),
        (A[2] - A[6]) / (2 * Math.sin(th)),
        (A[3] - A[1]) / (2 * Math.sin(th)),
      ];
      return { k: v3.unit(k), th };
    },
  };

  /* ---------- quaternion [w, x, y, z] ---------- */
  const quat = {
    fromAxisAngle(k, th) {
      const u = v3.unit(k), s = Math.sin(th / 2);
      return [Math.cos(th / 2), u[0] * s, u[1] * s, u[2] * s];
    },
    mul(q, p) {
      const [w1, x1, y1, z1] = q, [w2, x2, y2, z2] = p;
      return [
        w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2,
        w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
        w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
        w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2,
      ];
    },
    conj: (q) => [q[0], -q[1], -q[2], -q[3]],
    toMat3(q) {
      const [w, x, y, z] = q;
      return [
        1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
        2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
        2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
      ];
    },
    fromMat3(A) {
      const tr = A[0] + A[4] + A[8];
      let q;
      if (tr > 0) {
        const s = Math.sqrt(tr + 1) * 2;
        q = [s / 4, (A[7] - A[5]) / s, (A[2] - A[6]) / s, (A[3] - A[1]) / s];
      } else if (A[0] > A[4] && A[0] > A[8]) {
        const s = Math.sqrt(1 + A[0] - A[4] - A[8]) * 2;
        q = [(A[7] - A[5]) / s, s / 4, (A[1] + A[3]) / s, (A[2] + A[6]) / s];
      } else if (A[4] > A[8]) {
        const s = Math.sqrt(1 + A[4] - A[0] - A[8]) * 2;
        q = [(A[2] - A[6]) / s, (A[1] + A[3]) / s, s / 4, (A[7] + A[5]) / s];
      } else {
        const s = Math.sqrt(1 + A[8] - A[0] - A[4]) * 2;
        q = [(A[3] - A[1]) / s, (A[2] + A[6]) / s, (A[7] + A[5]) / s, s / 4];
      }
      const n = Math.hypot(...q) || 1;
      return q.map((x) => x / n);
    },
    /* 球面线性插值（轨迹姿态插值用） */
    slerp(q0, q1, t) {
      let d = q0[0] * q1[0] + q0[1] * q1[1] + q0[2] * q1[2] + q0[3] * q1[3];
      let b = q1;
      if (d < 0) { d = -d; b = q1.map((x) => -x); }
      if (d > 0.9995) {
        const r = q0.map((x, i) => x + t * (b[i] - x));
        const n = Math.hypot(...r) || 1;
        return r.map((x) => x / n);
      }
      const th = Math.acos(Math.max(-1, Math.min(1, d)));
      const s = Math.sin(th);
      const w0 = Math.sin((1 - t) * th) / s, w1 = Math.sin(t * th) / s;
      return q0.map((x, i) => w0 * x + w1 * b[i]);
    },
  };

  /* ---------- mat4（行优先扁平 16 元） ---------- */
  const m4 = {
    I: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    fromRt(R, p) {
      return [R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1];
    },
    rotOf: (T) => [T[0], T[1], T[2], T[4], T[5], T[6], T[8], T[9], T[10]],
    posOf: (T) => [T[3], T[7], T[11]],
    mul(A, B) {
      const C = new Array(16).fill(0);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += A[r * 4 + k] * B[k * 4 + c];
        C[r * 4 + c] = s;
      }
      return C;
    },
    chain(...Ts) { return Ts.reduce((acc, T) => this.mul(acc, T), this.I()); },
    apply(T, p) {
      return [
        T[0] * p[0] + T[1] * p[1] + T[2] * p[2] + T[3],
        T[4] * p[0] + T[5] * p[1] + T[6] * p[2] + T[7],
        T[8] * p[0] + T[9] * p[1] + T[10] * p[2] + T[11],
      ];
    },
    /* 刚体变换闭式逆：[Rᵀ | −Rᵀp] */
    rigidInverse(T) {
      const Rt = m3.T(this.rotOf(T));
      const p = this.posOf(T);
      const np = m3.mulv(Rt, p).map((x) => -x);
      return this.fromRt(Rt, np);
    },
    tx: (d) => [1, 0, 0, d, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    ty: (d) => [1, 0, 0, 0, 0, 1, 0, d, 0, 0, 1, 0, 0, 0, 0, 1],
    tz: (d) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, d, 0, 0, 0, 1],
    rotx(th) { return this.fromRt(m3.rx(th), [0, 0, 0]); },
    roty(th) { return this.fromRt(m3.ry(th), [0, 0, 0]); },
    rotz(th) { return this.fromRt(m3.rz(th), [0, 0, 0]); },
  };

  return { DEG, v3, m3, m4, quat };
});
