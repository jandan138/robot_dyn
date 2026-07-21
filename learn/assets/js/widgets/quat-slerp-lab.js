/* quat-slerp-lab — Three.js + 速度曲线：slerp / lerp / nlerp 对比（1-4 配套）。
   旅行者 triad 从 q0 转到 q1：slerp 匀速贴球面；lerp 中途「缩扁」（模长下陷）；
   nlerp 便宜但速度不均。「故意不对齐半球」开关：点积为负也不取反，看插值绕远路（鬼畜翻身）。
   下方速度曲线：三种方法每一步转过的角度。挂载：1-4。 */
window.EBWidgets = window.EBWidgets || {};
window.EBWidgets["quat-slerp-lab"] = function (rootEl) {
  const W = window.EBW, Q = window.math3d.quat, M3 = window.math3d, DEG = W.DEG;

  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  let axisKey = "z", ang = 200, t = 1, method = "slerp", noFlip = false, playing = false;
  row.appendChild(W.seg([
    { label: "slerp（球面匀速）", value: "slerp" },
    { label: "lerp（直线偷懒）", value: "lerp" },
    { label: "nlerp（lerp+归一化）", value: "nlerp" },
  ], method, (v) => { method = v; update(); }));

  const ctrlRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(ctrlRow);
  const sAxis = W.seg([{ label: "q1：绕 X", value: "x" }, { label: "绕 Y", value: "y" }, { label: "绕 Z", value: "z" }], axisKey, (v) => { axisKey = v; update(); });
  const sAng = W.slider("q1 角度", 30, 330, 5, ang, (v) => { ang = v; update(); }, "°");
  const sT = W.slider("插值参数 t", 0, 1, 0.01, t, (v) => { t = v; update(); }, "");
  const btnPlay = W.button("▶ 播放 t：0→1", () => { playing = !playing; btnPlay.textContent = playing ? "⏸ 暂停" : "▶ 播放 t：0→1"; }, true);
  const chk = W.el("label", { style: "font-size:.82rem;display:flex;align-items:center;gap:6px;cursor:pointer;" });
  const cbox = W.el("input", { type: "checkbox" });
  cbox.addEventListener("change", () => { noFlip = cbox.checked; update(); });
  chk.appendChild(cbox); chk.appendChild(document.createTextNode("故意不做半球对齐（点积<0 也不取反）"));
  [sAxis, sAng.wrap, sT.wrap, btnPlay, chk].forEach((x) => ctrlRow.appendChild(x));

  const holder = W.el("div", { style: "border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface-2);min-height:330px;" });
  layout.appendChild(holder);
  const plot = W.canvas(470, 150);
  layout.appendChild(plot.canvas);
  const readout = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-top:10px;white-space:pre;overflow-x:auto;" });
  layout.appendChild(readout);

  const q0 = [1, 0, 0, 0];
  const q1 = () => Q.fromAxisAngle(AXES[axisKey], ang * DEG);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const norm = (q) => { const n = Math.hypot(...q) || 1; return q.map((x) => x / n); };
  const lerpQ = (a, b, tt) => a.map((x, i) => x + tt * (b[i] - x));
  function slerpNoFlip(a, b, tt) {
    const d = Math.max(-1, Math.min(1, dot(a, b)));
    const Om = Math.acos(d), s = Math.sin(Om) || 1e-9;
    return norm(a.map((x, i) => (Math.sin((1 - tt) * Om) * x + Math.sin(tt * Om) * b[i]) / s));
  }
  function qAt(tt) {
    const b = q1();
    if (method === "lerp") return lerpQ(q0, b, tt); // 不归一化：长度会缩
    if (method === "nlerp") return norm(lerpQ(q0, b, tt));
    return noFlip ? slerpNoFlip(q0, b, tt) : Q.slerp(q0, b, tt);
  }
  /* 两四元数间夹角（deg） */
  const angBetween = (a, b) => Math.acos(Math.min(1, Math.abs(dot(norm(a), norm(b))))) / DEG * 2;

  /* ---------- Three.js ---------- */
  let three = null;
  const B = [[1, 0, 0], [0, 0, -1], [0, 1, 0]], Bt = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  function ensureScene(THREE) {
    if (three) return;
    const w = holder.clientWidth || 460, h = 330;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, w / h, 0.01, 100);
    cam.position.set(2.0, 1.5, 2.4); cam.lookAt(0, 0.1, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h); renderer.domElement.style.width = "100%";
    holder.innerHTML = ""; holder.appendChild(renderer.domElement);
    scene.add(new THREE.AxesHelper(0.55));
    const grid = new THREE.GridHelper(3, 6, 0x888888, 0xcccccc);
    grid.material.transparent = true; grid.material.opacity = 0.3; scene.add(grid);
    three = { scene, cam, renderer, THREE, objs: {} };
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
      cam.lookAt(0, 0.1, 0); renderer.render(scene, cam);
    });
    window.addEventListener("pointerup", () => { drag = null; });
  }
  function setGroupQuat(g, q, THREE) {
    const Rm = M3.m3.mul(B, M3.m3.mul(Q.toMat3(norm(q)), Bt));
    const m = new THREE.Matrix4();
    m.set(Rm[0], Rm[1], Rm[2], 0, Rm[3], Rm[4], Rm[5], 0, Rm[6], Rm[7], Rm[8], 0, 0, 0, 0, 1);
    g.setRotationFromMatrix(m);
  }

  function update() {
    const b = q1(), d = dot(q0, b);
    const OmDeg = Math.acos(Math.min(1, Math.abs(d))) / DEG;
    const qc = qAt(t);
    const shrink = Math.hypot(...qc);

    /* 速度曲线采样（三种方法 + 不对齐 slerp） */
    const N = 60, series = {};
    const methods = { slerp: (tt) => Q.slerp(q0, b, tt), lerp: (tt) => lerpQ(q0, b, tt), nlerp: (tt) => norm(lerpQ(q0, b, tt)), noflip: (tt) => slerpNoFlip(q0, b, tt) };
    for (const k in methods) {
      const pts = []; let prev = methods[k](0), total = 0;
      for (let i = 1; i <= N; i++) {
        const cur = methods[k](i / N);
        const step = angBetween(prev, cur); total += step;
        pts.push(step); prev = cur;
      }
      series[k] = { pts, total };
    }

    /* 读数 */
    const names = { slerp: "slerp（球面匀速）", lerp: "lerp（直线，未归一化）", nlerp: "nlerp（lerp+归一化）" };
    readout.textContent =
      `q0 = 1（零旋转），q1 = 绕 ${axisKey.toUpperCase()} 转 ${ang}°    dot(q0,q1) = ${d.toFixed(3)}${d < 0 ? "（<0：两代表在对跖半球！）" : ""}\n` +
      `球面夹角 Ω = ${OmDeg.toFixed(1)}°（= q1 角度的半角的反余弦…即 acos|dot|）\n` +
      `当前方法：${names[method]}${method === "slerp" && noFlip ? " + 故意不对齐" : ""}   t = ${t.toFixed(2)}\n` +
      `q(t) = (${norm(qc).map((x) => (x >= 0 ? "+" : "") + x.toFixed(3)).join(", ")})${method === "lerp" ? `\n|q(t)| = ${shrink.toFixed(3)} —— 注意模长中途下陷（画面里 triad 缩扁），归一化后速度不均` : ""}\n` +
      `全程转过角度：slerp ${series.slerp.total.toFixed(0)}° | nlerp ${series.nlerp.total.toFixed(0)}° | 不对齐 slerp ${series.noflip.total.toFixed(0)}°${d < 0 ? "（远路！这就是没取反的代价）" : ""}`;

    /* 速度曲线图 */
    {
      const ctx = plot.ctx, w = plot.w, h = plot.h;
      ctx.clearRect(0, 0, w, h);
      const padL = 34, padB = 22;
      const maxV = Math.max(...series.noflip.pts, ...series.lerp.pts) * 1.15;
      ctx.strokeStyle = W.c("border-strong"); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, 8); ctx.lineTo(padL, h - padB); ctx.lineTo(w - 8, h - padB); ctx.stroke();
      ctx.fillStyle = W.c("border-strong"); ctx.font = "10px monospace";
      ctx.fillText("每步转角（速度）", padL + 4, 14);
      ctx.fillText("t →", w - 34, h - 8);
      const cols = { slerp: W.c("accent"), nlerp: W.c("interactive"), lerp: "#999999", noflip: W.c("rl") };
      const draw1 = (pts, color, dash) => {
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash || []);
        ctx.beginPath();
        pts.forEach((v, i) => {
          const x = padL + ((i + 0.5) / N) * (w - padL - 14);
          const y = h - padB - (v / maxV) * (h - padB - 16);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.stroke(); ctx.setLineDash([]);
      };
      draw1(series.lerp.pts, cols.lerp);
      draw1(series.nlerp.pts, cols.nlerp);
      if (noFlip && method === "slerp") draw1(series.noflip.pts, cols.noflip, [5, 4]);
      draw1(series.slerp.pts, cols.slerp);
      // 当前 t 竖线
      const xT = padL + t * (w - padL - 14);
      ctx.strokeStyle = W.c("ink"); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(xT, 8); ctx.lineTo(xT, h - padB); ctx.stroke(); ctx.setLineDash([]);
      // 图例
      let lx = padL + 6;
      const legend = [["slerp", cols.slerp], ["nlerp", cols.nlerp], ["lerp", cols.lerp]];
      if (noFlip && method === "slerp") legend.push(["不对齐", cols.noflip]);
      legend.forEach(([lab, c]) => {
        ctx.fillStyle = c; ctx.fillRect(lx, h - 14, 10, 3);
        ctx.fillStyle = W.c("ink"); ctx.fillText(lab, lx + 13, h - 9);
        lx += 13 + ctx.measureText(lab).width + 16;
      });
    }

    if (!three) return;
    const { scene, renderer, cam, THREE, objs } = three;
    ["ghost", "trav", "arc"].forEach((k) => { if (objs[k]) { scene.remove(objs[k]); objs[k] = null; } });
    const acc = parseInt(W.c("accent").replace("#", "0x")), soft = 0xaaaaaa;
    // q1 目标（半透明 triad）
    const g1 = new THREE.AxesHelper(0.85);
    g1.material.transparent = true; g1.material.opacity = 0.3;
    setGroupQuat(g1, b, THREE);
    scene.add(g1); objs.ghost = g1;
    // 旅行者 triad（lerp 时按模长缩放，直观「缩扁」）
    const g2 = new THREE.AxesHelper(0.95);
    g2.scale.setScalar(method === "lerp" ? shrink : 1);
    setGroupQuat(g2, qc, THREE);
    scene.add(g2); objs.trav = g2;
    // 参考弧：x 轴端点轨迹（采样当前方法的 q 作用于 (1,0,0)）
    const pts = [];
    for (let i = 0; i <= 50; i++) {
      const qq = method === "slerp" && noFlip ? slerpNoFlip(q0, b, i / 50) : (method === "lerp" ? norm(lerpQ(q0, b, i / 50)) : methods[method](i / 50));
      const vq = Q.mul(Q.mul(qq, [0, 1, 0, 0]), Q.conj(qq));
      pts.push(new THREE.Vector3(vq[1], vq[3], -vq[2]));
    }
    objs.arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: acc, transparent: true, opacity: 0.55 }));
    scene.add(objs.arc);
    renderer.render(scene, cam);
  }

  window.EBWThree.load().then((THREE) => {
    if (!THREE) { window.EBWThree.fallback(holder, "3D 不可用，但速度曲线与读数仍完整。"); update(); return; }
    ensureScene(THREE); update();
    new ResizeObserver(() => { if (three) three.renderer.render(three.scene, three.cam); }).observe(holder);
  });

  /* 播放 */
  let last = null;
  W.loop(layout, (tms) => {
    const dt = last == null ? 16 : Math.min(50, tms - last); last = tms;
    if (playing) {
      t += dt / 2500;
      if (t >= 1) { t = 1; playing = false; btnPlay.textContent = "▶ 播放 t：0→1"; }
      sT.setVal(Math.round(t * 100) / 100);
      update();
    }
  });

  update();
  W.onTheme(update);
};
