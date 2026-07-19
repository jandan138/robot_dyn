/* frame-explorer — Three.js：拖三个角，看 frame {B} 相对 {A} 的姿态与 R 的 9 个数。
   挂载：1-1。依赖 EBWThree（vendor three.min.js），失败降级为提示。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["frame-explorer"] = function (rootEl) {
  const W = window.EBW, M3 = window.math3d;
  const wrap = W.el("div");
  rootEl.appendChild(wrap);

  window.EBWThree.load().then((THREE) => {
    if (!THREE) { window.EBWThree.fallback(wrap); return; }

    const stage = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.3fr) minmax(220px,.7fr);gap:14px;align-items:start;" });
    wrap.appendChild(stage);
    const viewW = 460, viewH = 380;
    const holder = W.el("div", { style: "min-width:0;border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface-2);" });
    stage.appendChild(holder);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, viewW / viewH, 0.1, 100);
    cam.position.set(3.2, 2.6, 4.2);
    cam.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(viewW, viewH);
    renderer.domElement.style.width = "100%";
    holder.appendChild(renderer.domElement);

    const mkTriad = (len, lw) => {
      const g = new THREE.Group();
      const cols = [0xd8493b, 0x3d9a50, 0x3e7cb1]; // X 红 / Y 绿 / Z 蓝
      const dirs = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      dirs.forEach((d, i) => {
        const mat = new THREE.LineBasicMaterial({ color: cols[i], linewidth: lw });
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(d[0] * len, d[1] * len, d[2] * len)]);
        g.add(new THREE.Line(geo, mat));
      });
      return g;
    };
    const triadA = mkTriad(1.6, 1); // {A} 虚线感：用透明
    triadA.children.forEach((l) => { l.material.transparent = true; l.material.opacity = 0.35; });
    scene.add(triadA);
    const triadB = mkTriad(1.6, 2);
    scene.add(triadB);
    // {B} 原点小球
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: 0xc8752d }));
    scene.add(ball);

    // 右侧：滑条 + R 矩阵读数
    const side = W.el("div", { style: "min-width:0;" });
    stage.appendChild(side);
    const Rbox = W.el("div", { style: "font-family:var(--mono);font-size:.8rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;" });
    side.appendChild(Rbox);

    const state = { rx: 30, ry: 20, rz: 40 }; // 单位：度（R = Rz·Ry·Rx，XYZ fixed）
    const redraw = () => {
      const R = M3.m3.mul(M3.m3.rz(state.rz * W.DEG), M3.m3.mul(M3.m3.ry(state.ry * W.DEG), M3.m3.rx(state.rx * W.DEG)));
      // three 的基变换：triadB 的旋转 = R（B 相对 A）
      const m = new THREE.Matrix4();
      m.set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1);
      triadB.setRotationFromMatrix(m);
      renderer.render(scene, cam);
      const f = (x) => (x >= 0 ? " " : "") + x.toFixed(3);
      Rbox.textContent =
        `R = Rz(${state.rz}°)·Ry(${state.ry}°)·Rx(${state.rx}°)\n` +
        `    [ ${f(R[0])}  ${f(R[1])}  ${f(R[2])} ]   ← X̂B 在 A 中\n` +
        `    [ ${f(R[3])}  ${f(R[4])}  ${f(R[5])} ]   ← ŶB 在 A 中\n` +
        `    [ ${f(R[6])}  ${f(R[7])}  ${f(R[8])} ]   ← ẐB 在 A 中\n` +
        `det(R) = ${M3.m3.det(R).toFixed(3)}   R⁻¹ = Rᵀ`;
    };

    [["Rx (绕 X, γ)", "rx", -180, 180], ["Ry (绕 Y, β)", "ry", -180, 180], ["Rz (绕 Z, α)", "rz", -180, 180]].forEach(([lab, key, mn, mx]) => {
      const s = W.slider(lab, mn, mx, 1, state[key], (v) => { state[key] = v; redraw(); }, "°");
      side.insertBefore(s.wrap, Rbox);
    });
    // 简单轨道拖拽
    let drag = null;
    renderer.domElement.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.01, dy = (e.clientY - drag.y) * 0.01;
      drag = { x: e.clientX, y: e.clientY };
      const r = cam.position.length();
      const th = Math.atan2(cam.position.x, cam.position.z) + dx;
      const ph = Math.acos(W.clamp(cam.position.y / r, -1, 1)) - dy;
      cam.position.set(r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th));
      cam.lookAt(0, 0, 0);
      renderer.render(scene, cam);
    });
    window.addEventListener("pointerup", () => { drag = null; });
    W.onTheme(redraw);
    redraw();
  });
};
