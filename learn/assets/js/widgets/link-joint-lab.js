/* link-joint-lab — 2-1 专用，注册两个 widget：
     "joint-motion-lab"：revolute / prismatic 关节动画，看 1 DOF 与驱动变量。
     "dh-params-lab"：两条关节轴 + 公垂线的伪 3D 图，逐个高亮 α / a / d / θ。
   挂载：2-1。数学只用 math3d 的旋转工具；数值直播用 Unicode 纯文本。 */
window.EBWidgets = window.EBWidgets || {};

/* ------------------------------------------------------------------ *
 *  joint-motion-lab：两种关节，各放走一个自由度
 * ------------------------------------------------------------------ */
window.EBWidgets["joint-motion-lab"] = function (rootEl) {
  const W = window.EBW, DEG = W.DEG;
  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let type = "r";
  row.appendChild(W.seg([
    { label: "revolute（旋转关节）", value: "r" },
    { label: "prismatic（移动关节）", value: "p" },
  ], type, (v) => { type = v; redraw(); }));

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.15fr) minmax(230px,.85fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(480, 340);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.78rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);

  let phase = 0.5; // 0..1 正弦相位，loop 推进
  function jointVal() { return Math.sin(phase * 2 * Math.PI); } // -1..1

  function hatchBase(ctx, x0, x1, y) {
    ctx.strokeStyle = W.c("ink-faint"); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    for (let x = x0 + 6; x < x1; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 10); ctx.stroke();
    }
  }

  function drawRevolute(ctx, th) {
    const px = 235, py = 180;
    // 固定杆（左）+ 地面
    ctx.strokeStyle = W.c("ink-faint"); ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(70, py); ctx.lineTo(px, py); ctx.stroke();
    hatchBase(ctx, 60, 160, py + 26);
    ctx.font = "12px var(--sans)"; ctx.fillStyle = W.c("ink-faint");
    ctx.fillText("link i−1（固定）", 66, py + 48);
    // 可动杆
    const ang = -th; // canvas y 向下，取负使正角为逆时针
    const tx = px + 150 * Math.cos(ang), ty = py + 150 * Math.sin(ang);
    ctx.strokeStyle = W.c("accent"); ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = W.c("accent");
    ctx.font = "12px var(--sans)";
    ctx.fillText("link i", (px + tx) / 2 + 12, (py + ty) / 2 - 8);
    // 转角弧 + 方向箭头
    ctx.strokeStyle = W.c("interactive"); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 46, 0, ang, ang > 0);
    ctx.stroke();
    const ae = ang, ax = px + 46 * Math.cos(ae), ay = py + 46 * Math.sin(ae);
    W.arrow(ctx, [ax - (ae > 0 ? 1 : -1) * 0.1, ay], [ax, ay], W.c("interactive"), 2);
    // 铰链：轴 ⊥ 页面
    ctx.fillStyle = W.c("surface"); ctx.strokeStyle = W.c("rl"); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = W.c("rl");
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, 7); ctx.fill();
    ctx.fillText("joint axis（⊥ 页面，绕它转）", px - 60, py - 66);
    ctx.fillStyle = W.c("interactive");
    ctx.font = "14px var(--mono)";
    const qtxt = `θ = ${W.fmt(th / DEG, 1)}°`;
    ctx.strokeStyle = W.c("surface"); ctx.lineWidth = 4;
    ctx.strokeText(qtxt, px + 58, py - 40);
    ctx.fillText(qtxt, px + 58, py - 40);
  }

  function drawPrismatic(ctx, d) {
    const rail0 = 80, rail1 = 300, py = 180, scale = 80;
    // 滑轨（固定）+ 地面
    ctx.fillStyle = W.c("surface-2"); ctx.strokeStyle = W.c("ink-faint"); ctx.lineWidth = 2;
    ctx.fillRect(rail0, py - 13, rail1 - rail0, 26);
    ctx.strokeRect(rail0, py - 13, rail1 - rail0, 26);
    hatchBase(ctx, rail0 - 8, rail1 + 20, py + 40);
    ctx.font = "12px var(--sans)"; ctx.fillStyle = W.c("ink-faint");
    ctx.fillText("link i−1（固定滑轨）", rail0, py + 62);
    // 轴：双箭头贯穿滑轨
    W.arrow(ctx, [rail0 - 18, py], [rail1 + 34, py], W.c("rl"), 1.5);
    W.arrow(ctx, [rail1 + 34, py], [rail0 - 18, py], W.c("rl"), 1.5);
    ctx.fillStyle = W.c("rl");
    ctx.fillText("joint axis（沿它滑）", rail1 - 30, py - 58);
    // 滑块 + 可动杆
    const bx = 150 + d * scale;
    ctx.fillStyle = W.c("accent");
    ctx.fillRect(bx - 16, py - 22, 32, 44);
    ctx.strokeStyle = W.c("accent"); ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bx + 16, py); ctx.lineTo(bx + 130, py); ctx.stroke();
    ctx.font = "12px var(--sans)";
    ctx.fillText("link i", bx + 60, py - 30);
    // d 尺寸线：参考刻线 → 滑块中心
    ctx.strokeStyle = W.c("interactive"); ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(150, py + 22); ctx.lineTo(150, py + 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, py + 22); ctx.lineTo(bx, py + 74); ctx.stroke();
    ctx.setLineDash([]);
    W.arrow(ctx, [150, py + 68], [bx, py + 68], W.c("interactive"), 1.5);
    W.arrow(ctx, [bx, py + 68], [150, py + 68], W.c("interactive"), 1.5);
    ctx.fillStyle = W.c("interactive"); ctx.font = "14px var(--mono)";
    ctx.fillText(`d = ${W.fmt(d, 2)}`, Math.min(150, bx) + Math.abs(bx - 150) / 2 - 28, py + 92);
  }

  function panel() {
    const v = jointVal();
    if (type === "r") {
      const th = 55 * DEG * v;
      return `类型：revolute（旋转关节）
原型：门铰链
自由度：1 DOF（6 − 5 约束）
约束掉：3 个平移 + 2 个转动
放走：绕 joint axis 转动
驱动变量：θ = ${W.fmt(th / DEG, 1)}°
DH 账：θᵢ 是变量，dᵢ 是常数`;
    }
    const d = 0.7 + 0.5 * v;
    return `类型：prismatic（移动关节）
原型：抽屉滑轨
自由度：1 DOF（6 − 5 约束）
约束掉：3 个转动 + 2 个平移
放走：沿 joint axis 平移
驱动变量：d = ${W.fmt(d, 2)}
DH 账：dᵢ 是变量，θᵢ 是常数`;
  }

  function redraw() {
    const ctx = cv.ctx, v = jointVal();
    ctx.clearRect(0, 0, cv.w, cv.h);
    if (type === "r") drawRevolute(ctx, 55 * DEG * v);
    else drawPrismatic(ctx, 0.7 + 0.5 * v);
    out.textContent = panel();
  }

  W.loop(cv.canvas, (t) => { phase = (t / 4200) % 1; redraw(); });
  W.onTheme(redraw);
};

/* ------------------------------------------------------------------ *
 *  dh-params-lab：两条关节轴 + 公垂线，逐个高亮四个 DH 参数
 * ------------------------------------------------------------------ */
window.EBWidgets["dh-params-lab"] = function (rootEl) {
  const W = window.EBW, M3 = window.math3d, DEG = W.DEG;
  const rx = M3.m3.rx, rz = M3.m3.rz, mulv = M3.m3.mulv;
  const layout = W.el("div");
  rootEl.appendChild(layout);

  const row = W.el("div", { class: "ctrl-row" });
  layout.appendChild(row);
  let type = "r", hi = "all";
  row.appendChild(W.seg([
    { label: "revolute（θ 是变量）", value: "r" },
    { label: "prismatic（d 是变量）", value: "p" },
  ], type, (v) => { type = v; syncSliders(); redraw(); }));
  row.appendChild(W.seg([
    { label: "全部", value: "all" },
    { label: "α 扭角", value: "alpha" },
    { label: "a 杆长", value: "a" },
    { label: "d 偏移", value: "d" },
    { label: "θ 关节角", value: "theta" },
  ], hi, (v) => { hi = v; redraw(); }));

  const sliderRow = W.el("div", { class: "ctrl-row" });
  layout.appendChild(sliderRow);
  const S = { alpha: -35, a: 1.6, d: 0.7, theta: 40 };
  let phase = 0.5;

  const DEFS = {
    alpha: { label: "α(i−1) link twist", min: -90, max: 90, step: 5, unit: "°" },
    a: { label: "a(i−1) link length", min: 0, max: 2.2, step: 0.05, unit: "" },
    d: { label: "dᵢ link offset", min: 0, max: 1.4, step: 0.05, unit: "" },
    theta: { label: "θᵢ joint angle", min: -90, max: 90, step: 5, unit: "°" },
  };
  function syncSliders() {
    sliderRow.innerHTML = "";
    const varying = type === "r" ? "theta" : "d";
    ["alpha", "a", "d", "theta"].forEach((k) => {
      if (k === varying) return; // 变量交给动画
      const def = DEFS[k];
      const s = W.slider(def.label, def.min, def.max, def.step, S[k], (v) => { S[k] = v; redraw(); }, def.unit);
      sliderRow.appendChild(s.wrap);
    });
  }

  const grid = W.el("div", { style: "display:grid;grid-template-columns:minmax(0,1.2fr) minmax(230px,.8fr);gap:14px;align-items:start;" });
  layout.appendChild(grid);
  const cv = W.canvas(500, 380);
  grid.appendChild(cv.canvas);
  const out = W.el("div", { style: "font-family:var(--mono);font-size:.76rem;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:10px;white-space:pre;overflow-x:auto;" });
  grid.appendChild(out);

  // 伪 3D 投影：X 向右，Z 向上，Y 向页内（斜 30° 浅投影）
  const SC = 80, CX = 255, CY = 195, KX = 0.42 * Math.cos(Math.PI / 6), KY = 0.42 * Math.sin(Math.PI / 6);
  const proj = (v) => [CX + SC * (v[0] + KX * v[1]), CY - SC * (v[2] + KY * v[1])];

  function vals() {
    const v = Math.sin(phase * 2 * Math.PI);
    return {
      alpha: S.alpha * DEG,
      a: S.a,
      d: type === "p" ? 0.75 + 0.5 * v : S.d,
      theta: type === "r" ? 55 * DEG * v : S.theta * DEG,
    };
  }

  function dimmed(k) { return hi !== "all" && hi !== k; }

  function line3(ctx, p, q, color, lw, alpha) {
    const a = proj(p), b = proj(q);
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round";
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function label3(ctx, p, text, color, dx, dy) {
    const s = proj(p);
    ctx.fillStyle = color; ctx.font = "12px var(--sans)";
    ctx.fillText(text, s[0] + (dx || 0), s[1] + (dy || 0));
  }
  function arc3(ctx, center, dirFn, t0, t1, r, color, alpha) {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.globalAlpha = alpha;
    ctx.beginPath();
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const t = t0 + (t1 - t0) * (i / N), d = dirFn(t);
      const s = proj([center[0] + r * d[0], center[1] + r * d[1], center[2] + r * d[2]]);
      i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  function redraw() {
    const ctx = cv.ctx, V = vals();
    ctx.clearRect(0, 0, cv.w, cv.h);
    const cAxis = W.c("accent"), cLink = W.c("ink"), cDim = W.c("interactive"), cFaint = W.c("ink-faint");
    const P1 = [0, 0, -V.d / 2], Q1 = [-V.a, 0, -V.d / 2], P2 = [0, 0, V.d / 2];
    const u1 = mulv(rx(V.alpha), [0, 0, 1]);            // axis i−1 方向
    const u2 = mulv(rz(V.theta), [-1, 0, 0]);           // 下一条公垂线方向
    const Q2 = [P2[0] + 1.1 * u2[0], P2[1] + 1.1 * u2[1], P2[2]];

    // 关节轴 i（中央竖轴）与 axis i−1
    line3(ctx, [0, 0, -1.55], [0, 0, 1.55], cAxis, 3);
    label3(ctx, [0, 0, 1.62], "axis i（Zᵢ）", cAxis, -30);
    line3(ctx, [Q1[0] - 0.85 * u1[0], Q1[1] - 0.85 * u1[1], Q1[2] - 0.85 * u1[2]],
               [Q1[0] + 0.85 * u1[0], Q1[1] + 0.85 * u1[1], Q1[2] + 0.85 * u1[2]], cAxis, 3);
    label3(ctx, [Q1[0] - 0.95 * u1[0], Q1[1] - 0.95 * u1[1], Q1[2] - 0.95 * u1[2]], "axis i−1", cAxis, -24, 14);

    // 杆身：link i−1（沿公垂线 1）与 link i 的一段（沿公垂线 2 的短截）
    line3(ctx, P1, Q1, cLink, 7, dimmed("a") ? 0.25 : 0.9);
    line3(ctx, P2, Q2, cLink, 7, dimmed("theta") ? 0.25 : 0.9);
    label3(ctx, [P2[0] + 1.08 * u2[0], P2[1] + 1.08 * u2[1], P2[2]], "link i 公垂线", cFaint, -14, 20);

    // 垂足
    [P1, P2, Q1].forEach((p) => {
      const s = proj(p); ctx.fillStyle = cAxis;
      ctx.beginPath(); ctx.arc(s[0], s[1], 3.5, 0, 7); ctx.fill();
    });

    // a：公垂线段长度（尺寸线放杆下方，避开上方 stub 区）
    {
      const al = dimmed("a") ? 0.25 : 1, mid = [-V.a / 2, 0, -V.d / 2];
      const a2 = proj(P1), b2 = proj(Q1);
      W.arrow(ctx, [a2[0], a2[1] + 16], [b2[0], b2[1] + 16], cDim, 1.5);
      W.arrow(ctx, [b2[0], b2[1] + 16], [a2[0], a2[1] + 16], cDim, 1.5);
      ctx.globalAlpha = al;
      label3(ctx, mid, `a(i−1) = ${V.a.toFixed(2)}`, cDim, -26, 34);
      ctx.globalAlpha = 1;
    }
    // α：绕公垂线看，两轴夹角（在 Q1 处，虚线引出 Ẑ 的平行方向，从 Ẑ 扫到 u1）
    {
      const al = dimmed("alpha") ? 0.25 : 1;
      ctx.strokeStyle = cFaint; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.globalAlpha = al;
      const z0 = proj(Q1), z1 = proj([Q1[0], Q1[1], Q1[2] + 0.62]);
      ctx.beginPath(); ctx.moveTo(z0[0], z0[1]); ctx.lineTo(z1[0], z1[1]); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      arc3(ctx, Q1, (t) => mulv(rx(t), [0, 0, 1]), 0, V.alpha, 0.45, cDim, al);
      const m = mulv(rx(V.alpha / 2), [0, 0, 1]);
      ctx.globalAlpha = al;
      label3(ctx, [Q1[0] + 0.78 * m[0], Q1[1] + 0.78 * m[1], Q1[2] + 0.78 * m[2]],
        `α(i−1) = ${(V.alpha / DEG).toFixed(0)}°`, cDim, -44, 2);
      ctx.globalAlpha = 1;
    }
    // d：沿 axis i，两条公垂线的距离（右侧尺寸线）
    {
      const al = dimmed("d") ? 0.25 : 1;
      const a2 = proj([0.42, 0, -V.d / 2]), b2 = proj([0.42, 0, V.d / 2]);
      ctx.strokeStyle = cFaint; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      const e1 = proj(P1), e2 = proj(P2);
      ctx.beginPath(); ctx.moveTo(e1[0], e1[1]); ctx.lineTo(a2[0], a2[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e2[0], e2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = al;
      W.arrow(ctx, a2, b2, cDim, 1.5); W.arrow(ctx, b2, a2, cDim, 1.5);
      ctx.fillStyle = cDim; ctx.font = "13px var(--mono)";
      ctx.fillText(`dᵢ = ${V.d.toFixed(2)}`, (a2[0] + b2[0]) / 2 + 8, (a2[1] + b2[1]) / 2 + 4);
      ctx.globalAlpha = 1;
    }
    // θ：绕 axis i，两条公垂线的夹角（在 P1 高度，从公垂线 1 方向扫到公垂线 2 方向）
    {
      const al = dimmed("theta") ? 0.25 : 1;
      const zc = V.d / 2; // 画在 P2 高度：虚线把公垂线 1 的方向（−X）平移上来，弧从它扫到公垂线 2
      ctx.strokeStyle = cFaint; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.globalAlpha = al;
      const r0 = proj(P2), r1 = proj([P2[0] - 0.78, P2[1], zc]);
      ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      arc3(ctx, P2, (t) => mulv(rz(t), [-1, 0, 0]), 0, V.theta, 0.55, cDim, al);
      const m = mulv(rz(V.theta / 2), [-1, 0, 0]);
      ctx.globalAlpha = al;
      ctx.fillStyle = cDim; ctx.font = "13px var(--mono)";
      const s = proj([0.8 * m[0], 0.8 * m[1], zc]);
      ctx.fillText(`θᵢ = ${(V.theta / DEG).toFixed(1)}°`, s[0] - 20, s[1] - 12);
      ctx.globalAlpha = 1;
    }

    // 面板
    const EX = {
      all: "点上方按钮，逐个高亮四个参数",
      alpha: "沿公垂线看过去，两条关节轴的夹角——这根杆把运动轴扭了多少",
      a: "公垂线段的长度——两条关节轴的最短距离（≥ 0，相交时为 0）",
      d: "相邻两条公垂线沿 axis i 的距离——链在这里沿轴滑开多少",
      theta: "相邻两条公垂线绕 axis i 的夹角——链在这里绕轴拧多少",
    };
    const vr = type === "r";
    out.textContent =
      `${EX[hi]}

── 一环四参数（Craig）──
α(i−1) = ${(V.alpha / DEG).toFixed(0)}°   常量 · 杆 i−1 本体
a(i−1) = ${V.a.toFixed(2)}    常量 · 杆 i−1 本体
dᵢ     = ${V.d.toFixed(2)}    ${vr ? "常量（出厂定死）" : "← 驱动变量（电机在推）"}
θᵢ     = ${(V.theta / DEG).toFixed(1)}°  ${vr ? "← 驱动变量（电机在转）" : "常量（出厂定死）"}

${vr ? "revolute：绕 axis i 转 ⇒ θ 活、d 死" : "prismatic：沿 axis i 滑 ⇒ d 活、θ 死"}`;
  }

  syncSliders();
  W.loop(cv.canvas, (t) => { phase = (t / 4600) % 1; redraw(); });
  W.onTheme(redraw);
};
