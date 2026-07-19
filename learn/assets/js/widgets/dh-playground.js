/* dh-playground — 可编辑 DH 表 → Three.js 骨架渲染 + 末端位姿。
   挂载：2-2 / 2-3 / 2-4。骨架渲染（frame 原点连线 + triad），不画 mesh。
   presets：RRR 平面臂、SCARA、PUMA 560（Craig）。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["dh-playground"] = function (rootEl) {
  const W = window.EBW, K = window.kinCore, M3 = window.math3d;
  const DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const PRESETS = {
    rrr: {
      name: "RRR 平面臂（课件 L3）",
      rows: [
        { alpha: 0, a: 0, d: 0, joint: "r", q: 30 },
        { alpha: 0, a: 1.2, d: 0, joint: "r", q: 40 },
        { alpha: 0, a: 0.9, d: 0, joint: "r", q: -20 },
      ],
    },
    scara: {
      name: "SCARA（课件 RRRP 例）",
      rows: [
        { alpha: 0, a: 0, d: 0.4, joint: "r", q: 30 },
        { alpha: 0, a: 0.8, d: 0.1, joint: "r", q: 40 },
        { alpha: 0, a: 0.6, d: 0, joint: "r", q: -20 },
        { alpha: 0, a: 0, d: 0.2, joint: "p", q: 0.1 },
      ],
    },
    puma: {
      name: "PUMA 560（Craig）",
      rows: [
        { alpha: 0, a: 0, d: 0, joint: "r", q: 20 },
        { alpha: -90, a: 0, d: 0, joint: "r", q: -30 },
        { alpha: 0, a: 0.9, d: 0.15, joint: "r", q: 40 },
        { alpha: -90, a: 0.1, d: 0.9, joint: "r", q: 0 },
        { alpha: 90, a: 0, d: 0, joint: "r", q: 30 },
        { alpha: -90, a: 0, d: 0, joint: "r", q: 0 },
      ],
    },
  };

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let cur = "rrr";
  row.appendChild(W.seg(Object.entries(PRESETS).map(([k, v]) => ({ label: v.name.split("（")[0], value: k })), cur, (v) => { cur = v; buildTable(); update(); }));

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const left = W.el("div"), right = W.el("div");
  grid.appendChild(left); grid.appendChild(right);

  // DH 表格（可编辑）
  const table = W.el("table", { style: "font-size:.8rem;" });
  left.appendChild(table);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.74rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:8px;white-space:pre;overflow-x:auto;" });
  left.appendChild(out);
  const holder = W.el("div", { style: "border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface-2);min-height:380px;" });
  right.appendChild(holder);

  let rows = [];
  function buildTable() {
    rows = PRESETS[cur].rows.map((r) => ({ ...r }));
    renderTable();
  }
  function renderTable() {
    let html = `<tr><th>i</th><th>α<sub>i-1</sub>°</th><th>a<sub>i-1</sub></th><th>d<sub>i</sub></th><th>θ<sub>i</sub>°</th><th>joint</th></tr>`;
    rows.forEach((r, i) => {
      html += `<tr><td>${i + 1}</td>` +
        ["alpha", "a", "d", "q"].map((k) => `<td><input data-i="${i}" data-k="${k}" value="${r[k]}" style="width:52px;font-family:var(--mono);font-size:.78rem;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:4px;padding:2px 4px;"></td>`).join("") +
        `<td>${r.joint === "r" ? "R" : "P"}</td></tr>`;
    });
    table.innerHTML = html;
    table.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("change", () => {
        const i = +inp.dataset.i, k = inp.dataset.k;
        const v = parseFloat(inp.value);
        if (isFinite(v)) { rows[i][k] = v; update(); }
      });
    });
  }

  // Three.js 场景（懒加载）
  let three = null; // {scene, cam, renderer, group}
  function ensureScene(THREE) {
    if (three) return;
    const w = holder.clientWidth || 420, h = 380;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, w / h, 0.01, 100);
    cam.position.set(2.4, 1.8, 3.0);
    cam.lookAt(0, 0.4, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.domElement.style.width = "100%";
    holder.innerHTML = "";
    holder.appendChild(renderer.domElement);
    scene.add(new THREE.AxesHelper(0.5));
    const gridH = new THREE.GridHelper(4, 8, 0x888888, 0xcccccc);
    gridH.material.transparent = true; gridH.material.opacity = 0.3;
    scene.add(gridH);
    const group = new THREE.Group();
    scene.add(group);
    three = { scene, cam, renderer, group, THREE };
    // 轨道拖拽
    let drag = null;
    renderer.domElement.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.008, dy = (e.clientY - drag.y) * 0.008;
      drag = { x: e.clientX, y: e.clientY };
      const r = cam.position.length();
      const th = Math.atan2(cam.position.x, cam.position.z) + dx;
      const ph = Math.acos(W.clamp(cam.position.y / r, -1, 1)) - dy;
      cam.position.set(r * Math.sin(ph) * Math.sin(th), Math.max(0.1, r * Math.cos(ph)), r * Math.sin(ph) * Math.cos(th));
      cam.lookAt(0, 0.4, 0);
      renderer.render(scene, cam);
    });
    window.addEventListener("pointerup", () => { drag = null; });
  }

  function update() {
    // FK
    const kin = rows.map((r) => ({ alpha: r.alpha * DEG, a: r.a, d: r.d, joint: r.joint, q: r.q * DEG }));
    const Ts = K.fkCraig(kin);
    const Tn = Ts[Ts.length - 1];
    const p = M3.m4.posOf(Tn);
    const R = M3.m4.rotOf(Tn);
    const f = (x) => (x >= 0 ? " " : "") + x.toFixed(3);
    out.textContent =
      `⁰_${rows.length}T 末端位姿：\n` +
      `位置 p = (${p.map((x) => x.toFixed(3)).join(", ")})\n` +
      `R = [${f(R[0])} ${f(R[1])} ${f(R[2])}]\n` +
      `    [${f(R[3])} ${f(R[4])} ${f(R[5])}]\n` +
      `    [${f(R[6])} ${f(R[7])} ${f(R[8])}]`;
    // 3D 骨架
    if (three) {
      const { group, renderer, scene, cam, THREE } = three;
      while (group.children.length) group.remove(group.children[0]);
      const origins = [[0, 0, 0]].concat(Ts.map((T) => M3.m4.posOf(T)));
      // 连线
      const pts3 = origins.map((o) => new THREE.Vector3(o[0], o[2], o[0] ? -o[1] : 0)); // 世界系：y_up = 数学 z
      // 采用 three 的 y-up：数学 (x,y,z) → three (x, z, -y)
      const toV3 = (o) => new THREE.Vector3(o[0], o[2], -o[1]);
      const linePts = origins.map(toV3);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(linePts),
        new THREE.LineBasicMaterial({ color: 0x3e7cb1, linewidth: 3 }));
      group.add(line);
      // 每个 frame 的 triad
      origins.forEach((o, i) => {
        const ax = new THREE.AxesHelper(i === origins.length - 1 ? 0.35 : 0.22);
        ax.position.copy(toV3(o));
        if (i > 0) {
          const Ri = M3.m4.rotOf(Ts[i - 1]);
          const m = new THREE.Matrix4();
          // 数学 R → three 坐标（换基：y↔z 带符号）
          const B = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
          const Bt = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
          const Rm = M3.m3.mul(B, M3.m3.mul(Ri, Bt));
          m.set(Rm[0], Rm[1], Rm[2], 0, Rm[3], Rm[4], Rm[5], 0, Rm[6], Rm[7], Rm[8], 0, 0, 0, 0, 1);
          ax.setRotationFromMatrix(m);
        }
        group.add(ax);
      });
      // 末端球
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), new THREE.MeshBasicMaterial({ color: 0xc8752d }));
      ball.position.copy(toV3(p));
      group.add(ball);
      renderer.render(scene, cam);
    }
  }

  window.EBWThree.load().then((THREE) => {
    if (!THREE) {
      window.EBWThree.fallback(holder, "3D 渲染不可用，但左侧 DH 表与 FK 计算仍可正常使用。");
      buildTable(); update();
      return;
    }
    ensureScene(THREE);
    buildTable(); update();
    // 首屏尺寸自适应
    new ResizeObserver(() => { if (three) three.renderer.render(three.scene, three.cam); }).observe(holder);
  });
};
