# 台大机器人学（运动学+动力学）交互式教程 — 实现计划 (DESIGN v2)

> 一本"娓娓道来"的 HTML 书，不看视频也能完全学会 **林沛群《机器人学（一）》** 的运动学与动力学。
> 受众：有 **RL 数学基础 + GAMES103（物理仿真）基础** 的读者。
> 位置：`robot_dyn/learn/`（与 `EBench/learn` 同款零构建架构）。
> v2：经架构/完整性/风险三方审核后修订，修订点以 【v2】 标注。

## 0. 目标与约束

- **覆盖范围**：课程全部运动学（L1 导论 → L7 轨迹规划示例）+ 动力学（velocity/Jacobian/statics、Newton-Euler、Lagrangian、状态空间方程）。动力学以 Craig《Introduction to Robotics》(3rd ed., 本地 PDF) ch5–ch6 grounding，**符号全书只用 Craig convention**，其他书公式转译后才引用。
- **数学深度**：直觉 + 关键公式 + 推导要点。每个核心概念配交互 widget；每章末尾 checkpoint（`<details>` 折叠自检）+ 「三个核心公式」小节【v2，取代手工公式索引】。
- **语言**：中文叙述；英文保留术语（frame, revolute joint, DH parameters, Jacobian, singularity, Newton-Euler recursion, Coriolis…），`<span class="term">` 标记。桥接 callout 用 EBench 真实类名 `.bridge.rl` / `.bridge.g103`【v2 修正】。
- **技术栈**：零构建纯静态。**全部第三方依赖 vendor 到 `assets/vendor/`**（KaTeX 含 fonts、Three.js UMD r149）——`file://` + 离线必须可用【v2，R1】。禁止 ESM（`type="module"`）与 `fetch(`（file:// 下被 CORS 阻止），全站经典 script 标签【v2，R5】。
- **每讲对应课程影片**：章节 eyebrow 标注「对应课程 Lx」。

## 1. 资料来源（已收集）

1. **课件 PDF（7 讲）** `docs/tmp/课件+书籍/PPT/` → **提取文本已落盘 `learn/refs/lectures/*.txt`** + 人工校对的关键公式/数值转写表 `learn/refs/lectures/transcriptions.md`（KaTeX 格式）【v2，R4】。课件负责：符号约定、数值例、讲述顺序；公式形态以 Craig 书 PDF 为准，冲突以 Craig 为准并标注。
2. **书籍**（本地 PDF）：Craig 3rd ed（主）、Siciliano、MLS、Featherstone、Springer Handbook。
3. **模板**：`EBench/learn/`（content.js、book.css 基础+组件层、book.js 机制、widget registry/data-widget 懒挂载、node:test 标记测试）。
4. **数值 ground truth**（进测试）：L4 Pieper 例 θ₁=21.8°, θ₂=−52.2°, θ₃=2.5°；取放例 θ₄=−20°, θ₅=−42°, θ₆=15°；**L7** 的 V/a 数值表与 IK 数值（θ₁=58.61° 等）【v2 修正：L6 公式残缺，V/a 表实际在 L7】。

## 2. 信息架构（章节，35 节）【v2：按课程顺序重排，IK→轨迹→速度→动力学→控制】

- **Part 0 序章 · Orientation**（2 节）
  - 0-1 为什么机器人学值得学一遍（RL/仿真视角；课程地图；怎么读）
  - 0-2 刚体与 DOF（L1：平面 2+1 / 空间 3+3、frame、position/orientation、微分→速度的预告）
- **Part 1 空间描述 · Spatial Descriptions**（L1–L2，3 节）
  - 1-1 位置、姿态与 rotation matrix（三列=basis、direct cosines、R 三用法；**R 正交性质：R⁻¹=Rᵀ、det=+1、9 数 6 约束⇒3 DOF；Rx/Ry/Rz 显式矩阵**【v2 补】）
  - 1-2 三个角：X-Y-Z Fixed / Z-Y-X、Z-Y-Z Euler；反解与**两套退化（β=±90° 与 β=0°/180°）**；先转放后/先转放前口诀与 Euler(X′Y′Z′)≡Fixed(ZYX) 对照；angle-axis、quaternion、gimbal lock
  - 1-3 Homogeneous transform：mapping vs operator（先转后移 vs 先移后转）、frame 反向对偶、复合、**T⁻¹=[Rᵀ|−Rᵀp] 显式、transform equation 移项求解**、premultiply vs postmultiply
- **Part 2 顺向运动学 · Forward Kinematics**（L3，5 节）
  - 2-1 手臂解剖：link/joint（revolute/prismatic）、link length a / twist α、joint angle θ / offset d
  - 2-2 建系的艺术：Z 沿轴、X 沿公垂线（**a=0 时 frame 不唯一**）、**{0}/{n} 约定规则表**、Craig DH 四参数（widget 5 从此节起挂）
  - 2-3 Link transform：R-Q-P 三步、ⁱ⁻¹ᵢT 推导与连乘、FK 通式
  - 2-4 实战：RRR/RPR/晶圆 PRRR/SCARA/PUMA 560；Craig vs Standard DH 对照（**末端杆长落点差异**：Craig 需补 T_{X₃}[L₃,0,0]）
  - 2-5 Actuator / joint / Cartesian 三 space（齿轮比、leg-wheel 案例含 mapping 矩阵 [1 0; −p p]）
- **Part 3 逆向运动学 · Inverse Kinematics**（L4，5 节）
  - 3-1 问题本质：12 方程 6 未知、reachable/dexterous workspace、**subspace（RP 例）**
  - 3-2 多重解：解数目与 aᵢ、PUMA 8 解（**wrist flip：θ₄′=θ₄+180°, θ₅′=−θ₅, θ₆′=θ₆+180°**）、解的选择
  - 3-3 代数法与几何法：平面 RRR (x,y,φ) 双解全流程；**c₂∈[−1,1] 存在性检查**；acosθ+bsinθ=c 与 u=tan(θ/2)（**丢 θ=180° 特解陷阱**）
  - 3-4 Pieper's solution：三轴交点；f/g/k 层层分离 θ₃→θ₂→θ₁；**三种退化 case（a₁=0 / sα₁=0 / 椭圆方程）**；Z-Y-Z 解手腕 + **θ₄/θ₆ +180° 修正推导**【v2 P0】
  - 3-5 Frame 系统与取放案例：{B}{W}{T}{S}{G}、杯子取放全流程（显式执行 +180° 修正，数值对上课件）；一句番外：redundant DOF ⇒ 无限解需优化（RL 桥）
- **Part 4 轨迹规划 · Trajectory Planning**（L5–L7，6 节）
  - 4-1 轨迹与 via points；**姿态 6 参数化 P+ROT(K,θ)（为何不能直接插值 R）**；**各 DOF 的 via time stamps 必须一致**；joint-space vs Cartesian-space 两路线
  - 4-2 Cubic polynomial：单段四边界、矩阵解、系数公式
  - 4-3 多段 cubic：via 速度三选法（直接/自动/加速度连续 8×8，概念+矩阵，不展开手算）；**singular 附近不建议直接定义速度（互链 5-3）**；general cubic spline（4N、natural/clamped/periodic）
  - 4-4 Quintic polynomial（6 条件）
  - 4-5 LSPB：**不过 via 点（仅 a→∞ 过）**；单段推导（t_b、θ̈_min、退化形态 2 倍顶点速度）；多段（设加速度解时间 vs 设时间解加速度、首尾段）；**evaluation：给定 t 判段 + linear/parabolic 公式**；pseudo via points
  - 4-6 案例：a) RRR cubic vs LSPB 数值复刻（L5/L6）；b) **六轴取放 capstone（L7：四点 × 6 DOF × 7 段 LSPB、每个 via 重做 Pieper IK 含 +180° 修正、Cartesian vs joint 轨迹对比）**【v2 P0】
- **Part 5 速度与静力学 · Velocities & Statics**（Craig ch5，4 节）
  - 5-1 刚体线速度/角速度；**角速度向量与叠加性**；kinematics vs dynamics 分界作引子
  - 5-2 速度与**加速度**在 link 间传播（outward recursion：ω→ω̇→v̇；**离心项 ω×(ω×P)、Coriolis 项 2ω×v̇、prismatic/revolute 全公式**【v2 P0】）
  - 5-3 Jacobian：Ẋ=[v;ω]、J 定义与 **frame 依赖/换 frame（block-diagonal R）**、**几何求法 Ẑᵢ×(Pₙ−Pᵢ)**、奇异性（**workspace-boundary vs interior 分类**）
  - 5-4 静力学：力传播、虚功、τ=JᵀF；**singular 的力域解释（某方向免费抗任意大力）**；**twist/wrench 6×6 换基 [R 0; p×R R]**（GAMES103 桥）
- **Part 6 动力学 · Dynamics**（Craig ch6，5 节）
  - 6-1 从 F=ma 到手臂动力学：正/逆动力学问题设定；为什么比单刚体难
  - 6-2 质量分布与 **inertia tensor**（6 独立分量、principal axes、**parallel axis theorem**、Euler 方程 N=Iω̇+ω×Iω 的 gyroscopic 项【v2 P0】）→ Newton-Euler 迭代：outward（ω→ω̇→v̇→F/N，**inward 两个叉积项 P_C×F 与 P×(Rf)**）→ **gravity trick（base 加速度=g）**
  - 6-3 Lagrangian：K/P、Euler-Lagrange、平面 2-link 完整推导；**用 Jacobian 组装动能 K=½q̇ᵀ[Σ(mJ_vᵀJ_v+J_ωᵀIJ_ω)]q̇ 读出 M**（焊接 Part 5 与 6）
  - 6-4 状态空间方程 τ=M(Θ)Θ̈+V(Θ,Θ̇)+G(Θ)：逐项读懂；**V 中 centrifugal(θ̇ᵢ²) vs Coriolis(θ̇ᵢθ̇ⱼ)**；M 对称正定等结构性质；M 随姿态变 ⇒ 同 τ 不同加速度（互链 4-5 注解）；**Cartesian 形式需 J 可逆 ⇒ singular 退化**
  - 6-5 动力学去哪用：正动力学=RK4 积分 M⁻¹(τ−V−G)（GAMES103 桥）；逆动力学控制；**摩擦模型（viscous+Coulomb）**；O(n) 递归 vs closed-form；sim2real / model-based RL 接口
- **Part 7 番外 · 控制初步（选读）**（1 节）
  - 7-1 单关节二阶系统、PD/PID、gravity feedforward、computed torque（含 widget 18）
- **Appendix**（4 节）
  - A 符号与约定速查（**第一批写**，作为全书符号基准【v2 R2】；上下标规则、DH 速查卡、Craig vs Standard）
  - B 数值例汇编（课件数值例集中对拍表）
  - C 中英术语表
  - D 参考资料

## 3. 交互 widget 清单（16 个）【v2：合并/降级后】

| # | widget | 挂载 | 说明 |
|---|--------|------|------|
| 1 | `frame-explorer` | 1-1 | Three.js 试点：frame {B}/{A} triad，拖角实时看 R 九个数与 basis 列 |
| 2 | `rotation-sequences-lab` | 1-2 | **2D canvas**：Fixed vs Euler 顺序动画、非交换对照、Euler(X′Y′Z′)≡Fixed(ZYX) 数值对照、退化演示；angle-axis/quaternion 转换器（含 gimbal lock）【v2 合并原 #2/#3 并降为 2D】 |
| 3 | `transform-sandbox` | 1-3 | 2D：mapping vs operator、T 链复合、点拖拽 |
| 4 | `dh-playground` | 2-2/2-3/2-4 | 可编辑 DH 表 → Three.js **骨架渲染**（frame 原点连线+triad+末端位姿，不画 mesh）；presets RRR/SCARA/PUMA；当前编辑行的 a/α/d/θ 几何量高亮；R-Q-P 四步 stepper 模式【v2 合并原 #6】 |
| 5 | `planar-fk-lab` | 2-4 | 平面 2/3 连杆拖关节角、末端描迹、FK 数值直播 |
| 6 | `workspace-explorer` | 3-1 | 2-link 关节限位 → reachable/dexterous workspace |
| 7 | `ik-2link-lab` | 3-3 | 拖目标点、肘上/下双解、余弦定理/atan2/c₂ 检查数值直播 |
| 8 | `ik-multi-solutions` | 3-2 | 平面 RRR (x,y,φ) 双解并排 + 最近解选择 |
| 9 | `jacobian-lab` | 5-2/5-3/5-4 | 2-link 舞台三模式：**propagation（逐 link v/ω 箭头）** / Jacobian（q̇→末端速度、manipulability ellipse、singularity 演示）/ 静力（拖末端 F → τ=JᵀF 条图）【v2 合并原 #11/#12 并加 propagation 模式】 |
| 10 | `newton-euler-animator` | 6-2 | outward/inward 逐步演示；**降级预案：分步静态图+数值表逐行高亮**（纯 DOM）【v2】 |
| 11 | `lagrange-2link` | 6-3 | Euler-Lagrange 推导 stepper；K/P 时序能量条 + 仿真动画（与 #12 共用 2-link sim stage，**不画 3D 曲面**）【v2】 |
| 12 | `dynamics-decomposer` | 6-4/6-5 | 调 (q,q̇,q̈) → τ 分解 M/V/G 堆叠条+数值；验证 M 对称正定；**控制模式**：目标 q_d，RK4 积分，PD / PD+gravity / computed torque 对比【v2 合并控制演示】 |
| 13 | `traj-cubic-lab` | 4-2/4-3/4-4 | cubic/quintic 边界滑条 → θ/θ̇/θ̈ 三曲线；via 点编辑器 |
| 14 | `lspb-lab` | 4-5/4-6 | 加速度滑条（θ̈<θ̈_min 警告）、t_b/速度剖面、**t 滑条显示当前段与公式**、pseudo via 演示 |
| 15 | `traj-arm-sim` | 4-6 | RRR 臂走 cubic vs LSPB 动画对比（Cartesian vs joint space） |
| 16 | `pd-torque-lab` | 7-1 | 单/双关节 PD/PID/computed torque 跟踪实验（复用 dyn-core RK4）【v2 新增，兑现桥承诺】 |

3D widget 共 2 个（#1/#4），同章 ≤2 个 3D；其余全 2D canvas/SVG。
**quiz**：新写 `quiz.js`（选项 `data-correct`，点击即时反馈）+ 内容测试校验答案键【v2，EBench 无此组件】。
**widget 开发规范**【v2 新增】：
- widget 文件**不做任何数学计算**——全部调 core（kin-core/dyn-core/traj-core/math3d）。
- 数值直播一律 Unicode 符号+纯文本，不在 widget 内用 KaTeX【R10】。
- 颜色一律 `EBW.c()` 读 CSS 变量，禁硬编码 hex（测试 grep）【R7】；监听 `themechange` 重绘。
- 尊重 `EBW.reduced`（prefers-reduced-motion）；rAF 离屏/`document.hidden` 时 pause；init 返回 destroy 句柄【R9】。
- 角度 UI 用度、core 一律弧度，UI 层统一转换函数【R2】。

## 4. 技术与文件组织

```
learn/
├── DESIGN.md / index.html / content.js / _template.html
├── refs/lectures/            # 课件提取文本 + transcriptions.md（公式/数值校对表）【v2 R4】
├── assets/
│   ├── vendor/               # KaTeX(含fonts) + three.min.js(r149 UMD)【v2 全离线】
│   ├── css/book.css          # EBench base+组件层裁剪；主题「机械蓝+铜橙」（--rl 改铜橙系避免与链接蓝撞色【v2】）；禁 body[data-section] 选择器
│   └── js/
│       ├── book.js           # 复用 EBench；每个 init 独立 try/catch 隔离（修 localStorage 单点【R8】）；themechange 广播
│       ├── math3d.js         # UMD：mat33/mat44、rigid 逆、quat↔R、axis-angle↔R（不装 DH/动力学）
│       ├── kin-core.js       # UMD：DH→T、平面 FK/IK、2×2 J + 闭式奇异值；依赖注入模式 require/window 双兼容【v2】
│       ├── dyn-core.js       # UMD：2-link M/V/G 闭式、Newton-Euler（返回 trace 数组）、RK4
│       ├── traj-core.js      # UMD：cubic/quintic 系数、4N spline 高斯消元、LSPB 求解
│       ├── quiz.js           # 选择题即时反馈
│       └── widgets/          # registry.js + three-loader.js + 16 个 widget
├── chapters/  00-orientation 01-spatial 02-fk 03-ik 04-trajectory 05-velocity 06-dynamics 07-control appendix
└── tests/                    # node --test
```

**three-loader 协议**【v2】：3D widget 随页同步注册；init 内 `EBWThree.load().then(start)`（共享 pending promise，超时 3s → 注入 2D 降级 DOM+文案，降级路径有测试）；script 顺序固定 `registry → math3d → three-loader → cores → widgets → book.js`，写进 _template.html。
**script 加载策略**【v2 R5】：每章加载**全部** core+widget 文件（vendor 后无网络成本，懒挂载不执行），消灭按章手写清单的漂移面。

## 5. 测试策略（TDD）【v2 大幅强化】

`node --test`：
1. **导航完整性**：content.js 全部 file 存在、id 唯一、prev/next 链完整；期望值全从 content.js 推导，不硬编码数量。
2. **widget 一致性（通用扫描）**：每章 `data-widget="X"` ⟺ X.js 存在 ⟺ X.js 含 `EBWidgets["X"]` 字面量；全站禁 `type="module"`/`fetch(`；widget 禁硬编码 hex；keywords 含正文英文术语 token。
3. **内容标记**：每章 `<h2 id>` 故事线顺序 + 关键公式/术语 marker；正文 `data-const` 数值与 core 输出**全量**比对（配 `tests/gen-fixtures.mjs` 打印待粘数值）【v2】。
4. **数值正确性**（core 先行）：
   - **NE vs Lagrange 互对拍**（同 q,q̇,q̈ → τ 相等）【v2 最强测试】
   - **sympy 黄金值**：离线符号推 2-link M/V/G 生成数值表硬编码
   - 不变量：M 对称正定；τ(q,q̇,0)−G(q) 为 q̇ 二次型且 q̇=0 为零；RK4 对单摆解析解收敛
   - 课件数值例：L4 Pieper（21.8°/−52.2°/2.5°）、L4 取放（−20°/−42°/15°）、L7 V/a 表与 IK 值
   - DH→T：PUMA 560 零位形已知位姿
5. **KaTeX 纪律**：全局 macros 集中于 renderMathInElement 配置；测试 grep 正文禁手写 `\prescript`。

## 6. 构建顺序【v2：数值 core 提前到 scaffold，动力学拆两批】

1. **scaffold**：vendor 依赖；book.css 裁剪改主题；book.js（+try/catch、themechange）；content.js 骨架；index.html；_template.html；registry/math3d/three-loader/quiz；refs 落盘；**kin-core + dyn-core + traj-core + 全部数值测试绿（含 NE-vs-Lagrange、sympy 黄金值）**；Appendix A 符号速查（作为全书基准先写）。
2. Part 0+1（5 节 + widget 1-3）——确立章节模式；3D loader 试点验证。
3. Part 2（5 节 + widget 4-5）。
4. Part 3（5 节 + widget 6-8）。
5. Part 4（6 节 + widget 13-15）。
6. Part 6a：6-1/6-4/6-5 + widget 12（信息量最高先交付）。
7. Part 6b：6-2/6-3 + widget 10-11；Part 5（4 节 + widget 9）。
8. Part 7 + Appendix B/C/D + widget 16。
9. 收尾：keywords 补全、术语表、全测试绿 + 主线通读。

**MVP 砍单预案**【v2 R3】：若需收敛，砍 Part 7、widget 8/10/11/15/16、3-4 展开代数（留思路）、6-3 的 8×8 数值；保 Part 0-3 全部 + 4-1/4-2/4-5 + 5-3/5-4 + 6-1/6-4 + widget 1/3/4/5/7/9/12/13/14。

## 7. 风险与对策（已并入上文，此处仅留索引）

- R1 CDN 离线 → vendor 一切（§0/§4）。
- R2 公式错 → 单一实现 core + NE/Lagrange 互拍 + sympy 黄金值 + 符号纪律（Appendix A 先写、KaTeX macros、弧度统一）（§5）。
- R3 动力学烂尾 → core 数值 scaffold 冻结、Part 6 拆批、widget 10 降级预案、MVP 砍单（§6）。
- R4 grounding 漂移 → refs 落盘 + 转写表 + 课件只管符号/数值/顺序（§1）。
- R5 三方一致性漂移 → 全量加载 + 通用扫描测试（§4/§5）。
- R6 3D 绿地 → 仅 2 个 3D widget、three-stage 脚手架、降级协议+测试（§3/§4）。
- R7 主题色错位 → EBW.c()+themechange+禁 hex 测试（§3）。
- R8 init 单点 → try/catch 隔离（§4）。
- R9 rAF 烧 CPU → 离屏 pause 规范（§3）。
- R10 widget 内 KaTeX → Unicode 纯文本规范（§3）。

## 8. Part 8 扩展计划（v3：运动规划与避障番外）

> 背景：课程本身不讲避障/运动规划，但实际仿真工作（RMPFlow、接触抓取、导航 A*）大量用到。
> 决策（已与作者确认）：**完整 6 节**；工程案例**改写为通用/匿名例子**（不绑定具体仓库）；
> **4 个新 widget 全做**（全部 2D canvas，不增加 3D 预算）；RMP 数学**只到"leaf 加速度 + metric 加权合成"直觉层**，
> 黎曼几何形式仅一句注解指向 Ratliff et al. 原文。
> 新增 **Part 8 番外 · 运动规划与避障（选读）**，插在 p7 与 px 之间，课程外内容，eyebrow 标「番外 · 课程外选读」。

### 8.1 章节设计

- **8-1 从轨迹规划到运动规划**：Part 4 的两个隐含假设（via 已给好、不会撞）都不成立；path vs trajectory；
  C-space / C-obstacle / free space（回扣 2-5 三 space）；全局规划 vs 反应式控制全景地图。
  Widget 17 `cspace-obstacle-lab`：左 2-link 臂+可拖圆形障碍，右 (θ₁,θ₂) 栅格 C-obstacle 实时渲染联动。
- **8-2 人工势场法**：Khatib 1986；U_att 抛物面、U_rep（d<d₀ 才激活）、F=−∇U；局部极小（障碍夹在起点与目标之间卡死）。
  Widget 18 `potential-field-lab`：拖目标/障碍/起点，力场箭头+质点轨迹描迹，卡死高亮。
- **8-3 RMP：多个"小控制器"的加权合成**：leaf RMP（target/collision/joint_limit/joint_velocity_cap/damping）
  各输出期望加速度 fᵢ；metric Mᵢ=随状态变化的权重（如碰撞 leaf 随距离平方反比、截断）；resolve f=Σwᵢfᵢ；
  与势场对比表（加速度层 vs 力层、权重随状态、逐 leaf 独立调参）；一句注解：RMPflow 把 leaf 挂在任务空间
  多 frame 上经 Jacobian pullback 到关节空间（互链 5-3）。
  Widget 19 `rmp-leaf-lab`：2D 质点+目标+障碍；每 leaf 彩色加速度箭头、合成黑色箭头；gain 滑条；
  碰撞 leaf 开关（对应工程里 metric_scalar: 0 关避障）。
- **8-4 RMPFlow 实战（通用化案例）**：配置文件解剖——robot descriptor（cspace、default pose、加速度上限、
  ~60 个 collision spheres 近似机身）与 RMP 参数（各 leaf gain，repulsion_gain/metric_scalar 量级）；
  collision spheres 概念（mesh-mesh 距离 → point-sphere，便宜几个数量级）；
  使用循环=每控制步喂末端目标位姿→关节位置目标（反应式，不是预规划轨迹）；
  三个工程坑：控制 frame≠工具 frame 的固定偏差、四元数 wxyz/xyzw 约定、喂策略的 dt 必须是控制周期而非物理步长。
  无新 widget（2D 示意图+配置导读）。
- **8-5 当反应式不够：Waypoint 状态机与全局搜索**：窄缝案例（每侧 ~3mm 间隙，对角接近扫撞 → 需"从正上方直线插入"
  的结构性知识）；waypoint 状态机（pregrasp→align→insert→close→lift，每段给 RMPFlow 一个末端目标；
  阶段推进阈值必须小于间隙预算：0.5mm/0.5° 的教训）；移动底盘线：栅格+障碍膨胀（机器人半径→质点合法，
  回扣 8-1 C-obstacle）+A*。
  Widget 20 `astar-lab`：栅格涂障碍、膨胀半径滑条、A* 步进（open/closed 可视化）、曼哈顿/对角启发式切换。
- **8-6 方法地图与失败模式**：PRM/RRT/轨迹优化（CHOMP/cuRobo 类）/势场与 RMP/栅格搜索对照表（输入、保证、典型失败）；
  失败模式图鉴（local minima、start-state collision、IK_FAIL、窄缝、增益震荡）；选型决策树；
  全书收口：planner→trajectory(Part 4)→controller(Part 7)→dynamics(Part 6) 完整 pipeline。

### 8.2 基础设施与测试

- 新增 `plan-core.js`（UMD，与 kin/dyn/traj-core 同规范）：势场力、rmp resolve（leaf PD+metric 加权）、
  A*（4/8 邻接、启发式可配、障碍膨胀）、2-link C-space 栅格（FK+线段-圆相交）。widget 不做数学，全走 core。
- 数值测试：A* 手工栅格已知代价；无障碍势场收敛到目标；resolve 权重归一、关碰撞 leaf=纯 target；
  C-space 栅格与暴力 FK 逐格对拍。导航完整性/通用 widget 扫描/keywords 测试自动覆盖新内容。
- 附录：a-c 术语 + a-d 参考补 Khatib 1986、Ratliff et al. RMPflow、LaValle《Planning Algorithms》、
  Choset《Principles of Robot Motion》（docs/tmp 本地 PDF 可作 C-space grounding）。
- 构建顺序：plan-core+数值测试绿 → 8-1 → 8-2 → 8-3 → 8-4 → 8-5 → 8-6 → 附录收口 → 全测试绿。
