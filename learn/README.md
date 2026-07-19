# 机器人学交互式教程（台大林沛群 · 运动学 + 动力学）

一本"娓娓道来"的 HTML 书，不看视频也能完全学会台大林沛群《机器人学（一）》的运动学与动力学。

受众：有 **强化学习数学基础 + GAMES103（物理仿真）基础** 的读者。中文叙述，英文保留术语。

## 怎么看

零构建（zero-build），全部依赖已 vendor（KaTeX / Three.js 在 `assets/vendor/`），可离线。任选其一：

```bash
# 方式一：本地静态服务器（推荐）
cd learn && python3 -m http.server 8000
# 浏览器打开 http://localhost:8000/index.html

# 方式二：直接双击打开 learn/index.html（file://）
```

入口是 `index.html`（封面 + 总目录）。`/` 或 <kbd>Ctrl/Cmd+K</kbd> 打开搜索；右上角切换深色/浅色。

## 内容（35 节 · 16 个交互部件）

- **Part 0** 序章（2 节）
- **Part 1** 空间描述：rotation matrix、fixed/Euler angles、homogeneous transform（3 节，对应课程 L1–L2）
- **Part 2** 顺向运动学：link/joint、DH 建系、link transform、RRR/SCARA/PUMA 560、三个 space（5 节，L3）
- **Part 3** 逆向运动学：workspace、多重解、代数/几何法、Pieper's solution、取放实战（5 节，L4）
- **Part 4** 轨迹规划：cubic/spline/quintic/LSPB、六轴取放 capstone（6 节，L5–L7）
- **Part 5** 速度与静力学：velocity/acceleration propagation、Jacobian、singularity、τ=JᵀF（4 节，Craig ch5）
- **Part 6** 动力学：inertia tensor、Newton-Euler、Lagrangian、τ=M+V+G、仿真与控制接口（5 节，Craig ch6）
- **Part 7** 番外：PD / feedforward / computed torque（1 节）
- **Appendix**：符号速查 / 数值例汇编 / 术语表 / 参考资料（4 节）

## 结构

- `index.html` —— 封面与目录；`content.js` —— 导航单一真相源（侧栏/上下页/搜索都由它驱动）
- `assets/css/book.css` —— 设计系统；`assets/js/book.js` —— 运行时（主题/搜索/scroll-spy/KaTeX/widget 懒挂载）
- `assets/js/math3d.js` `kin-core.js` `dyn-core.js` `traj-core.js` —— UMD 数值核心（widget 与 node 测试共用同一份实现）
- `assets/js/widgets/` —— 16 个交互部件（`data-widget` 自动发现 + 懒挂载 + Three.js 降级协议）
- `chapters/` —— 35 个章节；`refs/` —— 课件提取文本 + 公式数值转写表 + sympy/numpy 验证脚本
- `tests/` —— `node --test`（数值对拍 + 内容标记 + KaTeX 全公式校验 + 导航/widget 一致性）
- `tools/sync-widgets.mjs` —— 新增 widget 后重生成各章 script 标签

## 加新章节

1. 在 `content.js` 对应 Part 加一条 `{id, title, file, keywords}`。
2. 复制 `_template.html`，改 data-section / eyebrow / h1 / 正文。
3. 交互部件：正文放 `<div class="lab">…<div class="lab-body" data-widget="WIDGET_NAME"></div>…</div>`；
   新 widget 在 `assets/js/widgets/` 加文件并 `EBWidgets["WIDGET_NAME"]=init`，然后跑 `node tools/sync-widgets.mjs`。

## 测试

```bash
cd learn && node --test tests/*.test.mjs
```

覆盖：math3d/kin/dyn/traj 数值正确性（sympy 黄金值、Newton-Euler vs Lagrangian 互拍、课件数值例 L4/L6/L7、能量守恒）、全部 35 章的 KaTeX 公式可渲染性、结构基线（quiz/checkpoint/core-formulas）、导航与 widget 三方一致性。

## 浏览器视觉审计

```bash
node learn/tools/browser-audit.cjs [baseURL] [outDir]
# 默认审计线上 GitHub Pages（走 PJLab 代理），截图与 report.json 存 /tmp/opencode/audit/
```

审计项：HTTP 状态、console/page 错误、raw LaTeX、横向溢出、widget 挂载、空 canvas、公式真溢出（含可滚动祖先判定）。配合 `/root/.config/opencode/skills/browser-visual-review` 使用。
