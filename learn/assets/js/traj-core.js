/* =========================================================================
   traj-core.js — 轨迹规划核心计算（UMD，node/浏览器双端）
   内容：cubic / quintic 系数、general cubic spline（4N 系统高斯消元）、
        LSPB（单段与多段，方案与课件 L6/L7 数值严格一致）。
   约定：时间秒、角度弧度（UI 自行换算）。
   ========================================================================= */
(function (root, factory) {
  const T = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = T;
  root.trajCore = T;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* ---------- 单段 cubic：θ(t)=a0+a1t+a2t²+a3t³，t∈[0,T] ----------
     边界：pos(0)=p0, pos(T)=pf, vel(0)=v0, vel(T)=vf */
  function cubicCoeffs(p0, pf, v0, vf, T) {
    const a0 = p0, a1 = v0;
    const a2 = 3 / (T * T) * (pf - p0) - 2 / T * v0 - 1 / T * vf;
    const a3 = -2 / (T * T * T) * (pf - p0) + 1 / (T * T) * (vf + v0);
    return [a0, a1, a2, a3];
  }
  function cubicEval(c, t) {
    return {
      pos: c[0] + c[1] * t + c[2] * t * t + c[3] * t * t * t,
      vel: c[1] + 2 * c[2] * t + 3 * c[3] * t * t,
      acc: 2 * c[2] + 6 * c[3] * t,
    };
  }

  /* ---------- 单段 quintic：6 条件（pos/vel/acc 两端） ---------- */
  function quinticCoeffs(p0, pf, v0, vf, a0, af, T) {
    const T2 = T * T, T3 = T2 * T, T4 = T3 * T, T5 = T4 * T;
    const c0 = p0, c1 = v0, c2 = a0 / 2;
    const c3 = (20 * (pf - p0) - (8 * vf + 12 * v0) * T - (3 * a0 - af) * T2) / (2 * T3);
    const c4 = (30 * (p0 - pf) + (14 * vf + 16 * v0) * T + (3 * a0 - 2 * af) * T2) / (2 * T4);
    const c5 = (12 * (pf - p0) - (6 * vf + 6 * v0) * T - (a0 - af) * T2) / (2 * T5);
    return [c0, c1, c2, c3, c4, c5];
  }
  function quinticEval(c, t) {
    const t2 = t * t, t3 = t2 * t, t4 = t3 * t, t5 = t4 * t;
    return {
      pos: c[0] + c[1] * t + c[2] * t2 + c[3] * t3 + c[4] * t4 + c[5] * t5,
      vel: c[1] + 2 * c[2] * t + 3 * c[3] * t2 + 4 * c[4] * t3 + 5 * c[5] * t4,
      acc: 2 * c[2] + 6 * c[3] * t + 12 * c[4] * t2 + 20 * c[5] * t3,
    };
  }

  /* ---------- 高斯消元（部分主元），解 Ax=b ---------- */
  function gaussSolve(A, b) {
    const n = A.length;
    const M = A.map((row, i) => row.slice().concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < 1e-14) throw new Error("singular");
      [M[col], M[piv]] = [M[piv], M[col]];
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const f = M[r][col] / M[col][col];
        for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
      }
    }
    return M.map((row, i) => row[n] / M[i][i]);
  }

  /* ---------- general cubic spline：N 段、N+1 个点 (t_i, p_i) ----------
     mode: "natural"（端点加速度=0）| "clamped"（端点速度=v0,vf）
     返回每段系数 [[a0,a1,a2,a3], ...]（局部时间 τ=t−t_i） */
  function cubicSpline(ts, ps, mode, v0, vf) {
    const n = ts.length - 1; // 段数
    const unknowns = 4 * n;
    const A = Array.from({ length: unknowns }, () => new Array(unknowns).fill(0));
    const b = new Array(unknowns).fill(0);
    let row = 0;
    const idx = (seg, k) => seg * 4 + k;
    for (let j = 0; j < n; j++) {
      const dt = ts[j + 1] - ts[j];
      // pos 左端
      A[row][idx(j, 0)] = 1; b[row] = ps[j]; row++;
      // pos 右端
      A[row][idx(j, 0)] = 1; A[row][idx(j, 1)] = dt; A[row][idx(j, 2)] = dt * dt; A[row][idx(j, 3)] = dt * dt * dt;
      b[row] = ps[j + 1]; row++;
    }
    for (let j = 0; j < n - 1; j++) {
      const dt = ts[j + 1] - ts[j];
      // vel 连续
      A[row][idx(j, 1)] = 1; A[row][idx(j, 2)] = 2 * dt; A[row][idx(j, 3)] = 3 * dt * dt;
      A[row][idx(j + 1, 1)] = -1; row++;
      // acc 连续：2a2_j + 6a3_j·dt = 2a2_{j+1}
      A[row][idx(j, 2)] = 2; A[row][idx(j, 3)] = 6 * dt;
      A[row][idx(j + 1, 2)] = -2; row++;
    }
    if (mode === "clamped") {
      A[row][idx(0, 1)] = 1; b[row] = v0; row++;
      const dtl = ts[n] - ts[n - 1];
      A[row][idx(n - 1, 1)] = 1; A[row][idx(n - 1, 2)] = 2 * dtl; A[row][idx(n - 1, 3)] = 3 * dtl * dtl;
      b[row] = vf; row++;
    } else { // natural
      A[row][idx(0, 2)] = 2; row++;
      const dtl = ts[n] - ts[n - 1];
      A[row][idx(n - 1, 2)] = 2; A[row][idx(n - 1, 3)] = 6 * dtl; row++;
    }
    const x = gaussSolve(A, b);
    return Array.from({ length: n }, (_, j) => x.slice(j * 4, j * 4 + 4));
  }

  function splineEval(ts, coeffs, t) {
    const n = ts.length - 1;
    let seg = n - 1;
    for (let j = 0; j < n; j++) if (t <= ts[j + 1]) { seg = j; break; }
    return cubicEval(coeffs[seg], t - ts[seg]);
  }

  /* ---------- 单段 LSPB ----------
     给定 p0, pf, tf, acc：解 blend time tb（两端各 tb）。
     返回 null 若 acc 不足（acc < 4(pf-p0)/tf²）。 */
  function lspbSingle(p0, pf, tf, acc) {
    const dp = pf - p0;
    const disc = acc * acc * tf * tf - 4 * acc * dp;
    if (disc < 0) return null;
    const tb = (acc * tf - Math.sqrt(disc)) / (2 * acc);
    const accMin = 4 * dp / (tf * tf);
    return { tb, accMin, v: acc * tb };
  }

  /* ---------- 多段 LSPB（课件 L6/L7 方案，rest-to-rest） ----------
     ps: [p0..pn]，ts: [t0..tn]，tbs: 每个点的 blend 时长（端点为全宽 blend）。
     段速度：v_i = Δp/(Δt − (i==0? tb0/2:0) − (i==n−1? tbn/2:0))
     blend 加速度：a_0=v_0/tb_0；a_i=(v_i−v_{i−1})/tb_i；a_n=−v_{n−1}/tb_n
     blend 区间：start [t0, t0+tb0]；interior k：[tk−tbk/2, tk+tbk/2]；end [tn−tbn, tn]。 */
  function lspbMulti(ts, ps, tbs) {
    const n = ts.length - 1;
    const v = [], a = [];
    for (let i = 0; i < n; i++) {
      let dt = ts[i + 1] - ts[i];
      if (i === 0) dt -= tbs[0] / 2;
      if (i === n - 1) dt -= tbs[n] / 2;
      v.push((ps[i + 1] - ps[i]) / dt);
    }
    a.push(v[0] / tbs[0]);
    for (let k = 1; k < n; k++) a.push((v[k] - v[k - 1]) / tbs[k]);
    a.push(-v[n - 1] / tbs[n]);
    return { v, a };
  }

  /* 多段 LSPB 求值：从 t0 顺序走过各区域（段数少，直接模拟）。
     返回 {pos, vel, acc, region}；区域序列：
     blend0 → [linear0 → blend1 → linear1 → … → blend(n−1) → linear(n−1)] → blendEnd */
  function lspbEval(ts, ps, tbs, sol, t) {
    const n = ts.length - 1;
    const { v, a } = sol;
    const tt = Math.max(ts[0], Math.min(ts[n], t));
    let pos = ps[0], tcur = ts[0];
    // start blend
    {
      const dt = Math.min(tt, ts[0] + tbs[0]) - tcur;
      if (tt <= ts[0] + tbs[0]) {
        return { pos: pos + 0.5 * a[0] * dt * dt, vel: a[0] * dt, acc: a[0], region: "blend0" };
      }
      pos += 0.5 * a[0] * tbs[0] * tbs[0]; tcur = ts[0] + tbs[0];
    }
    for (let k = 1; k < n; k++) {
      // linear k−1：tcur → ts[k]−tbk/2
      const linEnd = ts[k] - tbs[k] / 2;
      if (tt <= linEnd) {
        return { pos: pos + v[k - 1] * (tt - tcur), vel: v[k - 1], acc: 0, region: "linear" + (k - 1) };
      }
      pos += v[k - 1] * (linEnd - tcur); tcur = linEnd;
      // blend k：tcur → ts[k]+tbk/2
      const blEnd = ts[k] + tbs[k] / 2;
      if (tt <= blEnd) {
        const dt = tt - tcur;
        return { pos: pos + v[k - 1] * dt + 0.5 * a[k] * dt * dt, vel: v[k - 1] + a[k] * dt, acc: a[k], region: "blend" + k };
      }
      pos += v[k - 1] * tbs[k] + 0.5 * a[k] * tbs[k] * tbs[k]; tcur = blEnd;
    }
    // linear n−1：tcur → ts[n]−tbn
    {
      const linEnd = ts[n] - tbs[n];
      if (tt <= linEnd) {
        return { pos: pos + v[n - 1] * (tt - tcur), vel: v[n - 1], acc: 0, region: "linear" + (n - 1) };
      }
      pos += v[n - 1] * (linEnd - tcur); tcur = linEnd;
    }
    // end blend：tcur → ts[n]
    const dt = tt - tcur;
    return { pos: pos + v[n - 1] * dt + 0.5 * a[n] * dt * dt, vel: v[n - 1] + a[n] * dt, acc: a[n], region: "blendEnd" };
  }

  return { cubicCoeffs, cubicEval, quinticCoeffs, quinticEval, gaussSolve, cubicSpline, splineEval, lspbSingle, lspbMulti, lspbEval };
});
