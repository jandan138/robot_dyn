/* quat-sandwich-lab — Three.js：三明治乘法 v' = q v q* 动画（1-4 配套）。
   选转轴、拖 θ、播放：看向量被 q v q* 一步步转过去，q 的四个分量实时直播（半角记账）。
   开关「用 −q 再转一遍」：亲眼看到 double cover —— −q 给出完全相同的旋转。
   挂载：1-4。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["quat-sandwich-lab"] = function (rootEl) {
  const W = window.EBW, Q = window.math3d.quat, V3 = window.math3d.v3, DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], d: V3.unit([1, 1, 1]) };
  let axisKey = "z", theta = 120, neg = false, animT = 1;
  row.appendChild(W.seg([
    { label: "绕 X", value: "x" }, { label: "绕 Y", value: "y" },
    { label: "绕 Z", value: "z" }, { label: "绕 (1,1,1)", value: "d" },
  ], axisKey, (v) => { axisKey = v; animT = 1; update(); }));

  const ctrlRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(ctrlRow);
  const sTheta = W.slider("转角 θ", 0, 360, 1, theta, (v) => { theta = v; animT = 1; update(); }, "°");
  const btnPlay = W.button("▶ 播放三明治", () => { animT = 0; }, true);
  const btnNeg = W.button("演示 −q（结果应相同）", () => { neg = true; animT = 0; });
  ctrlRow.appendChild(sTheta.wrap); ctrlRow.appendChild(btnPlay); ctrlRow.appendChild(btnNeg);

  const holder = W.el("div", { style: "border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface-2);min-height:360px;" });
  layout.appendChild(holder);
  const readout = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(readout);

  const v = V3.unit([1, 0.4, 0.25]); // 被旋转向量（避开坐标轴，哪个轴都有戏看）

  /* 数学：q(θ·t) 与 v'(t) = q v q*（neg 时用 −q，结果应一致） */
  function stateAt(t) {
    const th = theta * DEG * W.lerp(0, 1, ease(t));
    let q = Q.fromAxisAngle(AXES[axisKey], th);
    if (neg) q = q.map((x) => -x);
    const vq = [0, ...v];
    const vp = Q.mul(Q.mul(q, vq), Q.conj(q));
    return { q, vp: [vp[1], vp[2], vp[3]], th };
  }
  const ease = (t) => t * t * (3 - 2 * t);

  /* ---------- Three.js 场景 ---------- */
  let three = null;
  const toV3 = (THREE, p) => new THREE.Vector3(p[0], p[2], -p[1]); // 数学(x,y,z)→three(x,z,−y)

  function ensureScene(THREE) {
    if (three) return;
    const w = holder.clientWidth || 460, h = 360;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, w / h, 0.01, 100);
    cam.position.set(2.2, 1.6, 2.6); cam.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h); renderer.domElement.style.width = "100%";
    holder.innerHTML = ""; holder.appendChild(renderer.domElement);
    scene.add(new THREE.AxesHelper(0.7));
    const grid = new THREE.GridHelper(3, 6, 0x888888, 0xcccccc);
    grid.material.transparent = true; grid.material.opacity = 0.3; scene.add(grid);
    three = { scene, cam, renderer, THREE, objs: {} };
    // 简易轨道
    let drag = null;
    renderer.domElement.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.008, dy = (e.clientY - drag.y) * 0.008;
      drag = { x: e.clientX, y: e.clientY };
      const r = cam.position.length();
      const th = Math.atan2(cam.position.x, cam.position.z) + dx;
      const ph = Math.acos(W.clamp(cam.position.y / r, -1, 1)) - dy;
      cam.position.set(r * Math.sin(ph) * Math.sin(th), Math.max(0.15, r * Math.cos(ph)), r * Math.sin(ph) * Math.cos(th));
      cam.lookAt(0, 0, 0); renderer.render(scene, cam);
    });
    window.addEventListener("pointerup", () => { drag = null; });
  }

  function update() {
    const { q, vp, th } = stateAt(animT);
    const half = th / 2;
    const sgn = neg ? "−q = " : "q = ";
    readout.textContent =
      `转轴 k̂ = (${AXES[axisKey].map((x) => x.toFixed(2)).join(", ")})，当前转角 ${(th / DEG).toFixed(0)}°\n` +
      `${sgn}cos(${(th / DEG).toFixed(0)}°/2) + sin(${(th / DEG).toFixed(0)}°/2)·k̂ = (${q[0] >= 0 ? "+" : ""}${q[0].toFixed(3)}, ${q[1] >= 0 ? "+" : ""}${q[1].toFixed(3)}, ${q[2] >= 0 ? "+" : ""}${q[2].toFixed(3)}, ${q[3] >= 0 ? "+" : ""}${q[3].toFixed(3)})\n` +
      `注意：向量转了 ${(th / DEG).toFixed(0)}°，四元数分量里装的却是半角 ${(half / DEG).toFixed(0)}° 的 cos/sin。\n` +
      `v' = q v q* = (${vp.map((x) => (x >= 0 ? "+" : "") + x.toFixed(3)).join(", ")})${neg ? "\n−q 的四个分量全反，但三明治里两个负号抵消 —— v' 完全相同（double cover）。" : ""}`;

    if (!three) return;
    const { scene, renderer, cam, THREE, objs } = three;
    ["axis", "v0", "v1", "trail"].forEach((k) => { if (objs[k]) { scene.remove(objs[k]); objs[k] = null; } });
    const acc = parseInt(W.c("accent").replace("#", "0x")), inter = parseInt(W.c("interactive").replace("#", "0x")), soft = 0x999999, rlC = parseInt(W.c("rl").replace("#", "0x"));
    const o = new THREE.Vector3(0, 0, 0);
    // 转轴（双向长直线）
    const ak = toV3(THREE, AXES[axisKey]);
    const axPts = [ak.clone().multiplyScalar(-1.4), ak.clone().multiplyScalar(1.4)];
    objs.axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints(axPts), new THREE.LineBasicMaterial({ color: rlC, linewidth: 2 }));
    scene.add(objs.axis);
    // 原向量（灰）与当前向量（accent）
    objs.v0 = new THREE.ArrowHelper(toV3(THREE, v), o, 1.0, soft, 0.12, 0.07);
    objs.v1 = new THREE.ArrowHelper(toV3(THREE, vp), o, 1.0, acc, 0.14, 0.09);
    scene.add(objs.v0); scene.add(objs.v1);
    // 轨迹弧：从 v 到当前 vp 的采样
    const pts = [];
    const steps = 40;
    const thFull = th;
    for (let i = 0; i <= steps; i++) {
      const qi = Q.fromAxisAngle(AXES[axisKey], (thFull * i) / steps);
      const vpi = Q.mul(Q.mul(qi, [0, ...v]), Q.conj(qi));
      pts.push(toV3(THREE, [vpi[1], vpi[2], vpi[3]]));
    }
    objs.trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: inter, linewidth: 2 }));
    scene.add(objs.trail);
    renderer.render(scene, cam);
  }

  window.EBWThree.load().then((THREE) => {
    if (!THREE) { window.EBWThree.fallback(holder, "3D 不可用，但 q 的数值读数仍实时更新。"); update(); return; }
    ensureScene(THREE); update();
    new ResizeObserver(() => { if (three) three.renderer.render(three.scene, three.cam); }).observe(holder);
  });

  /* 动画驱动 */
  let last = null;
  W.loop(layout, (tms) => {
    const dt = last == null ? 16 : Math.min(50, tms - last); last = tms;
    if (animT < 1) { animT = Math.min(1, animT + dt / 1400); update(); }
  });
  update();
};
