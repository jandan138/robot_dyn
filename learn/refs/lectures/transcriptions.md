# 课件关键公式与数值转写表（人工校对版）

> 来源：`refs/lectures/*.txt`（pdftotext 提取，含 OCR 噪声）。本表为人工校对后的
> KaTeX 转写，供章节写作与测试对拍使用。符号一律 Craig convention。
> 独立验证脚本：`refs/golden_dyn.py`（sympy）、`refs/verify_fk.py`（numpy）。

## L1 导论

- 平面刚体：移动 2 DOF + 转动 1 DOF；空间刚体：移动 3 DOF + 转动 3 DOF。
- position vector：$P = [P_x, P_y, P_z]^T = {}^{A}P_{B_{org}}$（B 原点相对 A）。
- rotation matrix：${}^{A}_{B}R = [{}^{A}\hat{X}_B\ {}^{A}\hat{Y}_B\ {}^{A}\hat{Z}_B]$，
  各列为 B 的 basis 在 A 中的表达（direct cosines）。
- 例：$\hat{X}_B$ 为 A 的 −z，$\hat{Y}_B$ 与 A 的 y 重合，$\hat{Z}_B$ 与 A 的 x 重合 ⇒
  ${}^{A}_{B}R = \begin{bmatrix}0&0&1\\0&1&0\\-1&0&0\end{bmatrix}$。

## L2 Rotation Matrix 與轉角

- R 三用法：描述姿态 / mapping（${}^{A}P = {}^{A}_{B}R\,{}^{B}P$）/ operator（${}^{A}P' = R(\theta)\,{}^{A}P$）。
- X-Y-Z Fixed：${}^{A}_{B}R_{XYZ}(\gamma,\beta,\alpha) = R_Z(\alpha)R_Y(\beta)R_X(\gamma)$（先转的放后面）。
  展开：$\begin{bmatrix}c\alpha c\beta & c\alpha s\beta s\gamma - s\alpha c\gamma & c\alpha s\beta c\gamma + s\alpha s\gamma\\ s\alpha c\beta & s\alpha s\beta s\gamma + c\alpha c\gamma & s\alpha s\beta c\gamma - c\alpha s\gamma\\ -s\beta & c\beta s\gamma & c\beta c\gamma\end{bmatrix}$
- 反解（β≠±90°）：$\beta = \mathrm{Atan2}(-r_{31}, \sqrt{r_{11}^2+r_{21}^2})$，
  $\alpha = \mathrm{Atan2}(r_{21}/c\beta, r_{11}/c\beta)$，$\gamma = \mathrm{Atan2}(r_{32}/c\beta, r_{33}/c\beta)$。
- Z-Y-X Euler：${}^{A}_{B}R_{Z'Y'X'}(\alpha,\beta,\gamma) = R_{Z'}R_{Y'}R_{X'}$（先转的放前面），
  结果与 X-Y-Z Fixed $(\gamma,\beta,\alpha)$ 相同（duality）。
- Z-Y-Z Euler：展开与反解 $\beta = \mathrm{Atan2}(\sqrt{r_{31}^2+r_{32}^2}, r_{33})$，
  $\alpha = \mathrm{Atan2}(r_{23}/s\beta, r_{13}/s\beta)$，$\gamma = \mathrm{Atan2}(r_{32}/s\beta, -r_{31}/s\beta)$；
  退化 β=0°/180°。
- 数值例：$R_X(60°)R_Y(30°)$ 顺序不同结果不同（非交换）；$R = \begin{bmatrix}0.866&0.433&0.25\\0&0.5&-0.866\\-0.5&0.75&0.433\end{bmatrix}$
  ⇒ fixed 反解 (γ=60°, β=30°, α=0°)；$R_{X'}(60)R_{Y'}(30) = \begin{bmatrix}0.866&0&0.5\\0.433&0.5&-0.75\\-0.25&0.866&0.433\end{bmatrix}$
  ⇒ Z-Y-Z 反解 α=−56.3°, β=64.3°, γ=73.9°。
- angle-axis：对 $\hat{k}$ 转 θ（2+1=3 DOF）。quaternion：$q = \cos\frac{\theta}{2} + \sin\frac{\theta}{2}(k_x i + k_y j + k_z k)$，4 参数 1 约束。
- Homogeneous T：${}^{A}_{B}T = \begin{bmatrix}{}^{A}_{B}R & {}^{A}P_{B_{org}}\\0&1\end{bmatrix}$；
  复合 ${}^{A}_{C}T = {}^{A}_{B}T\,{}^{B}_{C}T$；逆 ${}^{A}_{B}T^{-1} = \begin{bmatrix}{}^{A}_{B}R^T & -{}^{A}_{B}R^T\,{}^{A}P_{B_{org}}\\0&1\end{bmatrix}$。
- mapping vs operator 数值例：$P=(3,7,0)$，绕 Z 转 30° 再平移 (10,5,0) ⇒ (9.098, 12.562, 0)。
- premultiply（对固定 A 的轴，operator 视角，先转放后面）vs postmultiply（对自身 B 的轴，mapping 视角，先转放前面）。

## L3 顺向运动学

- Craig DH：$\alpha_{i-1}$（绕 $X_{i-1}$，$Z_{i-1}$→$Z_i$ 夹角）、$a_{i-1}$（沿 $X_{i-1}$ 两 Z 距离）、
  $\theta_i$（绕 $Z_i$，$X_{i-1}$→$X_i$ 夹角）、$d_i$（沿 $Z_i$ 两 X 距离）。
- ${}^{i-1}_{i}T = T_X(\alpha_{i-1})T_X(a_{i-1})T_Z(\theta_i)T_Z(d_i)
  = \begin{bmatrix}c\theta_i & -s\theta_i & 0 & a_{i-1}\\ s\theta_i c\alpha_{i-1} & c\theta_i c\alpha_{i-1} & -s\alpha_{i-1} & -s\alpha_{i-1}d_i\\ s\theta_i s\alpha_{i-1} & c\theta_i s\alpha_{i-1} & c\alpha_{i-1} & c\alpha_{i-1}d_i\\ 0&0&0&1\end{bmatrix}$
- RRR 平面臂 DH：(0,0,0,θ₁),(0,L₁,0,θ₂),(0,L₂,0,θ₃)，末端 ${}^{3}P = [L_3,0,0]^T$。
- PUMA 560（Craig）：(0°,0,0,θ₁),(−90°,0,0,θ₂),(0°,a₂,d₃,θ₃),(−90°,a₃,d₄,θ₄),(90°,0,0,θ₅),(−90°,0,0,θ₆)。
- SCARA：(0,0,d₁,θ₁),(0,a₁,d₂,θ₂),(0,a₂,0,θ₃),(0,0,d₄,0)；晶圆 PRRR：(0,0,d₁,0),(0,0,d₂,θ₂),(0,a₂,d₃,θ₃),(0,a₃,d₄,θ₄)。
- Standard DH 对照：同一 RRR，末端 ${}^{3}P = [0,0,0]^T$，杆长含在 $a_i$ 内；Craig 需补 $T_{X_3}[L_3,0,0]$。

## L4 逆向运动学

- 12 nonlinear transcendental equations / 6 未知数；reachable vs dexterous workspace；subspace（RP 例）。
- 多重解数目：a₁=a₃=a₅=0 ⇒ ≤4；a₃=a₅=0 ⇒ ≤8；一般 ≤16。PUMA 8 解 = 4 姿态 × 2 手腕（θ₄′=θ₄+180°, θ₅′=−θ₅, θ₆′=θ₆+180°）。
- 平面 RRR 几何法：$c_2 = \frac{x^2+y^2-l_1^2-l_2^2}{2l_1l_2}$；$\cos\psi = \frac{l_2^2-(x^2+y^2)-l_1^2}{-2l_1\sqrt{x^2+y^2}}$；
  θ₁ = atan2(y,x) ± ψ（θ₂<0 取 +）；θ₃ = φ−θ₁−θ₂。
- 数值例：l₁=5, l₂=2, l₃=1，目标 (3,5)，φ=45° ⇒ θ₂=75.5°, ψ=19.4°, θ₁=39.6°, θ₃=−70.2°；另一解 (78.4°, −75.5°, 42.1°)。
- 代数法：x = k₁c₁ − k₂s₁, y = k₁s₁ + k₂c₁（k₁ = l₁+l₂c₂, k₂ = l₂s₂）；
  变量变换 r = √(k₁²+k₂²), γ = Atan2(k₂,k₁) ⇒ θ₁ = Atan2(y,x) − Atan2(k₂,k₁)。
- 三角方程 a cosθ + b sinθ = c：u = tan(θ/2) ⇒ (a+c)u² − 2bu + c − a = 0；
  θ = 2·Atan 或 a+c=0 时 θ=180°（易丢）。
- Pieper：三轴交点 ⇒ ${}^{0}P_{4ORG} = {}^{0}P_{6ORG}$；f(θ₃)→g(θ₂,θ₃)→x,y 分离；
  $r = (k_1c_2+k_2s_2)2a_1 + k_3$，$z = (k_1s_2-k_2c_2)s\alpha_1 + k_4$；
  三 case：a₁=0 / sα₁=0 / 椭圆方程 $\frac{(r-k_3)^2}{4a_1^2} + \frac{(z-k_4)^2}{s^2\alpha_1} = k_1^2+k_2^2$；解 θ₃→θ₂→θ₁。
- 手腕：${}^{3}_{6}R = {}^{0}_{3}R^{-1}\,{}^{0}_{6}R$，以 Z-Y-Z Euler 解；**θ₄ = α+180°，θ₆ = γ+180°**（DH vs Euler frame 差异）。
- 取放例（单位 mm）：DH 同 L7；${}^{W}_{C}T$ 由桌子/杯子相对关系推得；
  ${}^{0}_{6}T = ({}^{W}_{0}T)^{-1}\,{}^{W}_{C}T\,({}^{6}_{C}T)^{-1} =
  \begin{bmatrix}0&0.5736&0.8192&381.3\\0&-0.8192&0.5736&151.8\\1&0&0&19.5\\0&0&0&1\end{bmatrix}$；
  解得 θ₁=21.8°, θ₂=−52.2°, θ₃=2.5°；手腕 θ₄=−20°, θ₅=−42°, θ₆=15°。

## L5 轨迹规划引言

- 轨迹 = 位置/速度/加速度对时间的历程；{T} 相对 {G} 的状态历程（{G} 可动，如输送带）。
- 姿态以 6 参数表达：$[{}^{G}P_{T_{org}};\ \mathrm{ROT}({}^{G}\hat{K}_T, \theta)]$（不直接插值 R）。
- joint-space 路线：定义点 → IK → 各 joint 规划 smooth 轨迹 → FK 检查；各 DOF 的 via time stamps 必须一致。
- Cartesian-space 路线：定义点 → 规划 → 轨迹点逐点 IK → 检查；运算量大。
- 单段 cubic：θ(t)=a₀+a₁t+a₂t²+a₃t³，4 边界条件；
  $a_2 = \frac{3}{\Delta t^2}(\theta_f-\theta_0) - \frac{2}{\Delta t}\dot\theta_0 - \frac{1}{\Delta t}\dot\theta_f$，
  $a_3 = -\frac{2}{\Delta t^3}(\theta_f-\theta_0) + \frac{1}{\Delta t^2}(\dot\theta_f+\dot\theta_0)$。
- 多段 cubic：via 速度三选法（直接定义〔singular 附近不建议〕/ 变号取 0、同号取平均 / 加速度连续联立）。
- 一 via 点 8×8 系统（加速度连续）：8 方程 8 未知，det = 4Δt₁⁴Δt₂³ + 4Δt₁³Δt₂⁴ ≠ 0。
- general cubic spline：N 段 4N 未知 = 2N 位置 + 2(N−1) 连续 + 2 端点（natural / clamped / periodic）。
- quintic：6 条件（含两端加速度），系数见 Craig eq. 7.x。

## L6 Linear + Parabolic Blends

- 单段：$\ddot\theta\,t_b^2 - \ddot\theta\,t_f t_b + (\theta_f-\theta_0) = 0$，
  $t_b = \frac{\ddot\theta t_f - \sqrt{\ddot\theta^2 t_f^2 - 4\ddot\theta(\theta_f-\theta_0)}}{2\ddot\theta}$，
  $\ddot\theta \ge \ddot\theta_{min} = \frac{4(\theta_f-\theta_0)}{t_f^2}$；取等时 t_b = t_f/2 无 linear 段，顶点速度 = 2(θ_f−θ_0)/t_f。
- 多段（设定时间解加速度）：中间段 $\dot\theta_{jk} = \frac{\theta_k-\theta_j}{t_{djk}}$；
  首段 $\dot\theta_{12} = \frac{\theta_2-\theta_1}{t_{d12}-t_1/2}$；$\ddot\theta_k = \frac{\dot\theta_{kl}-\dot\theta_{jk}}{t_k}$；
  $t_{jk} = t_{djk} - \frac{1}{2}t_j - \frac{1}{2}t_k$。
- 头尾段：首段 blend 区间 [t₀, t₀+t₁]（全宽），末段 [t_n−t_n, t_n]。
- **LSPB 轨迹不经过 via points**（仅 a→∞ 经过）；必须过 ⇒ pseudo via points。
- evaluation：linear 段 θ(t) = θ_j + θ̇_jk(t − t_θj)；parabolic 段 θ(t) = θ_j + θ̇_jk Δt₁ + ½ θ̈_k Δt₂²（Δt₂ 自 blend 起点计）。
- RRR 数值例（X 通道，blend 0.5s）：V = [0, 2.29, 1.5, 0.36, 0]，a = [4.57, −1.57, −2.27, −0.72]。

## L7 轨迹规划示例（capstone）

- 任务：杯子 P0→P1→P2→Pf，四点（X,Y,Z,Φx,Φy,Φz，对 world 的 XYZ fixed angles）：
  P0(0s): (550,270,19.5, 0,0,35)；P1(2s): (550,270,79.5, 0,0,35)；
  P2(6s): (330,372,367, 0,−60,0)；Pf(9s): (330,472,367, 0,−60,0)。
- ${}^{0}P_{6ORG}$ 四点：(381.3,151.8,19.5, −145,−90,0)、(381.3,151.8,79.5, …)、(227,372,188.6, 0,−30,180)、(227,472,188.6, …)。
- Cartesian LSPB（blend 0.5s）：
  V₂ 行 = (−38.56, 55.04, 27.27, 36.25, 15, 45)；a₁ 行 = (−77.13, 110.08, −14.02, 72.5, 30, 90)。
- P2 点 IK（详尽）：√(x²+y²) = 435.79，z = 188.6；
  Eq3：40²+338²+340²+2·40·340(−c₃)+2·338·340(−s₃) = 252530 ⇒
  θ₃ = −11.98° or 178.48°；θ₂ = −64.46° or 20.37°；θ₁ = atan2(y,x) = 58.61°。
- 手腕：${}^{0}_{3}R = R_X(0°)R_Z(58.61°)R_X(−90°)R_Z(−64.46°)R_X(0°)R_Z(−11.98°)$
  $= \begin{bmatrix}0.1222&0.5064&-0.8536\\0.2003&0.8298&0.5209\\0.9721&-0.2346&0\end{bmatrix}$；
  ${}^{0}_{3''}R = {}^{0}_{3}R\,R_X(-90°)$；${}^{3''}_{6}R = \begin{bmatrix}0.3802&-0.2003&0.9030\\-0.7393&0.5209&0.4268\\-0.5558&-0.8298&0.05\end{bmatrix}$
  ⇒ ZYZ: β=±87.13°, α=−154.70° or 25.30°, γ=123.81° or −56.19°
  ⇒ **θ₄ = α+180° = 25.30°，θ₅ = β = −87.13°，θ₆ = γ+180° = −56.19°**（所选分支）。
- FK 验证：θ=(58.61,−64.46,−11.98,25.30,−87.13,−56.19)° 回代 ⁰₆T₂ 一致。
- joint-space 四角表：P0(22,−52,2.5,−20,−42,15)；P1(22,−59,1,−24,−34,20)；P2(59,−64,−12,25,−87,−56)；Pf(64,−49,−35,27,−82,−65)。
- 注解：坐标型机器人无需 FK/IK；闭链（DELTA/Stewart）另算；redundant DOF ⇒ 无限解需优化。
