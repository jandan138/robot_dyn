/*
 * content.js — 导航单一真相源 (single source of truth)
 * 驱动：左侧 TOC 树、上下页导航、封面目录、客户端搜索。
 * 每个 section: { id, title, file, keywords }
 * file 路径相对于 learn/ 根目录。
 */
window.EBOOK = {
  title: "机器人学",
  subtitle: "台大林沛群 · 运动学 + 动力学 · 交互式教程",
  parts: [
    {
      id: "p0", label: "Part 0", title: "序章 · Orientation",
      sections: [
        { id: "0-1", title: "为什么值得把机器人学认真学一遍", file: "chapters/00-orientation/0-1-why.html",
          keywords: "机器人学 robotics 课程地图 强化学习 rl sim2real vla 运动学 动力学 导论 怎么读 林沛群 台大" },
        { id: "0-2", title: "刚体与自由度：一切从描述状态开始", file: "chapters/00-orientation/0-2-rigid-body-dof.html",
          keywords: "刚体 rigid body 自由度 dof degree of freedom frame 坐标系 position orientation 位移 姿态 world frame body frame" },
      ],
    },
    {
      id: "p1", label: "Part 1", title: "空间描述 · Spatial Descriptions",
      sections: [
        { id: "1-1", title: "位置、姿态与 Rotation Matrix", file: "chapters/01-spatial/1-1-rotation-matrix.html",
          keywords: "rotation matrix 旋转矩阵 basis 基向量 direction cosines 方向余弦 正交矩阵 orthogonal determinant frame mapping operator 描述姿态 rx ry rz 基本旋转矩阵" },
        { id: "1-2", title: "三个角的学问：Fixed Angles 与 Euler Angles", file: "chapters/01-spatial/1-2-euler-fixed-angles.html",
          keywords: "fixed angles euler angles 欧拉角 x-y-z z-y-x z-y-z 万向锁 gimbal lock angle-axis 轴角 quaternion 四元数 duality 对偶 退化 atan2 旋转顺序 非交换" },
        { id: "1-3", title: "Homogeneous Transformation Matrix", file: "chapters/01-spatial/1-3-homogeneous-transform.html",
          keywords: "homogeneous transformation matrix 齐次变换矩阵 4x4 mapping operator 复合变换 inverse 逆变换 premultiply postmultiply transform equation 平移 旋转" },
        { id: "1-4", title: "四元数专章：从复数到四维球面", file: "chapters/01-spatial/1-4-quaternion.html",
          keywords: "quaternion 四元数 hamilton 哈密顿 复数 complex 双覆盖 double cover slerp nlerp 插值 3b1b 三维球面 3-sphere 立体投影 三明治 半角 共轭 gimbal lock 轴角 axis angle 姿态表示" },
      ],
    },
    {
      id: "p2", label: "Part 2", title: "顺向运动学 · Forward Kinematics",
      sections: [
        { id: "2-1", title: "手臂的解剖：Link、Joint 与四个几何参数", file: "chapters/02-fk/2-1-links-joints.html",
          keywords: "link joint revolute prismatic 旋转关节 移动关节 link length link twist joint angle link offset 杆件 关节 dof" },
        { id: "2-2", title: "建系的艺术：在 Link 上安放 Frame", file: "chapters/02-fk/2-2-dh-frames.html",
          keywords: "dh denavit-hartenberg frame 建系 公垂线 common perpendicular z轴 x轴 frame 0 frame n 约定 craig convention dh参数" },
        { id: "2-3", title: "Link Transformation 与 FK 通式", file: "chapters/02-fk/2-3-link-transform.html",
          keywords: "link transformation dh变换矩阵 连乘 forward kinematics 顺向运动学 r-q-p 变换链 fk 通式 变换矩阵推导" },
        { id: "2-4", title: "实战：从 RRR 到 PUMA 560", file: "chapters/02-fk/2-4-fk-examples.html",
          keywords: "rrr scara puma 560 晶圆机器人 wafer robot fk 计算 dh表 standard dh craig dh 对照 实例" },
        { id: "2-5", title: "Actuator、Joint 与 Cartesian 三个 Space", file: "chapters/02-fk/2-5-three-spaces.html",
          keywords: "actuator space joint space cartesian space 致动器 齿轮比 gear ratio leg-wheel 轮腿 映射 mapping" },
      ],
    },
    {
      id: "p3", label: "Part 3", title: "逆向运动学 · Inverse Kinematics",
      sections: [
        { id: "3-1", title: "IK 问题的本质：方程、Workspace 与 Subspace", file: "chapters/03-ik/3-1-ik-problem.html",
          keywords: "inverse kinematics 逆向运动学 nonlinear transcendental equations workspace reachable dexterous subspace 工作空间" },
        { id: "3-2", title: "多重解：一只手臂的几种摆法", file: "chapters/03-ik/3-2-multiple-solutions.html",
          keywords: "multiple solutions 多重解 puma 8解 elbow up elbow down wrist flip 手腕翻转 解的选择 避障 最近解" },
        { id: "3-3", title: "代数法与几何法：平面 RRR 全解", file: "chapters/03-ik/3-3-algebraic-geometric.html",
          keywords: "algebraic solution geometric solution 代数法 几何法 余弦定理 law of cosines atan2 半角代换 weierstrass 三角方程 acos bsin 平面三连杆" },
        { id: "3-4", title: "Pieper's Solution：三轴交点的礼物", file: "chapters/03-ik/3-4-pieper.html",
          keywords: "pieper solution 三轴交点 解析解 closed-form 手腕 wrist center 层层分离 z-y-z euler 180度修正 spherical wrist" },
        { id: "3-5", title: "Frame 系统与取放实战", file: "chapters/03-ik/3-5-pick-and-place.html",
          keywords: "base frame wrist frame tool frame station frame goal frame 取放 pick and place 杯子 transform equation 实战 redundant 冗余" },
      ],
    },
    {
      id: "p4", label: "Part 4", title: "轨迹规划 · Trajectory Planning",
      sections: [
        { id: "4-1", title: "轨迹、Via Points 与两条规划路线", file: "chapters/04-trajectory/4-1-trajectory-intro.html",
          keywords: "trajectory 轨迹 via points 途经点 joint space cartesian space 规划路线 smooth path 姿态参数化 rot angle-axis 时间戳" },
        { id: "4-2", title: "Cubic Polynomial：一段曲线的四个条件", file: "chapters/04-trajectory/4-2-cubic.html",
          keywords: "cubic polynomial 三次多项式 边界条件 boundary conditions 矩阵解 系数 速度连续 轨迹插值" },
        { id: "4-3", title: "多段 Cubic 与 Cubic Spline", file: "chapters/04-trajectory/4-3-cubic-spline.html",
          keywords: "cubic spline 三次样条 via point 速度选择 加速度连续 natural spline clamped spline periodic spline 8x8 方程组" },
        { id: "4-4", title: "Quintic Polynomial：连加速度也要听话", file: "chapters/04-trajectory/4-4-quintic.html",
          keywords: "quintic polynomial 五次多项式 加速度边界条件 jerk 平滑 六个条件" },
        { id: "4-5", title: "Linear + Parabolic Blends（LSPB）", file: "chapters/04-trajectory/4-5-lspb.html",
          keywords: "lspb linear function parabolic blends 抛物线过渡 直线轨迹 加速度 tb blend time pseudo via points 速度剖面 trapezoidal" },
        { id: "4-6", title: "Capstone：杯子取放的全流程轨迹", file: "chapters/04-trajectory/4-6-capstone.html",
          keywords: "capstone 取放 轨迹实例 rrr 六轴 cartesian joint space 对比 lspb cubic 数值例 全流程" },
      ],
    },
    {
      id: "p5", label: "Part 5", title: "速度与静力学 · Velocities & Statics",
      sections: [
        { id: "5-1", title: "刚体的速度：线速度与角速度", file: "chapters/05-velocity/5-1-rigid-velocity.html",
          keywords: "linear velocity angular velocity 线速度 角速度 omega 速度向量 旋转求导 角速度叠加" },
        { id: "5-2", title: "速度与加速度在 Link 间传播", file: "chapters/05-velocity/5-2-propagation.html",
          keywords: "velocity propagation acceleration propagation 速度传播 加速度传播 outward recursion 离心 coriolis 科氏力 递推" },
        { id: "5-3", title: "Jacobian：从关节速度到末端速度", file: "chapters/05-velocity/5-3-jacobian.html",
          keywords: "jacobian 雅可比 奇异性 singularity manipulability 可操作度 速度映射 几何法 frame 变换 twist" },
        { id: "5-4", title: "静力学：力、虚功与 τ = JᵀF", file: "chapters/05-velocity/5-4-statics.html",
          keywords: "statics 静力学 virtual work 虚功 jacobian transpose 力传播 wrench twist 力矩 平衡 奇异 力域" },
      ],
    },
    {
      id: "p6", label: "Part 6", title: "动力学 · Dynamics",
      sections: [
        { id: "6-1", title: "从 F = ma 到手臂动力学", file: "chapters/06-dynamics/6-1-intro-dynamics.html",
          keywords: "dynamics 动力学 forward dynamics inverse dynamics 正动力学 逆动力学 力矩 加速度 问题设定" },
        { id: "6-2", title: "Inertia Tensor 与 Newton-Euler 迭代", file: "chapters/06-dynamics/6-2-newton-euler.html",
          keywords: "inertia tensor 惯性张量 parallel axis theorem 平行移轴 newton-euler 迭代 递归 outward inward gravity trick 质心" },
        { id: "6-3", title: "Lagrangian：用能量写出运动方程", file: "chapters/06-dynamics/6-3-lagrangian.html",
          keywords: "lagrangian 拉格朗日 动能 势能 euler-lagrange 能量法 kinetic potential 推导 双连杆" },
        { id: "6-4", title: "状态空间方程：τ = M + V + G", file: "chapters/06-dynamics/6-4-state-space.html",
          keywords: "state space equation 状态空间方程 mass matrix 质量矩阵 coriolis centrifugal 科氏 离心 gravity 重力项 对称正定 结构性质" },
        { id: "6-5", title: "动力学去哪用：仿真、控制与 RL", file: "chapters/06-dynamics/6-5-dynamics-in-use.html",
          keywords: "forward dynamics simulation rk4 数值积分 摩擦 friction viscous coulomb model-based rl sim2real computed torque o(n)" },
      ],
    },
    {
      id: "p7", label: "Part 7", title: "番外 · 控制初步（选读）",
      sections: [
        { id: "7-1", title: "从动力学到控制：PD、Feedforward 与 Computed Torque", file: "chapters/07-control/7-1-control-basics.html",
          keywords: "control 控制 pd pid feedforward 前馈 computed torque 计算力矩 二阶系统 阻尼 轨迹跟踪" },
      ],
    },
    {
      id: "p8", label: "Part 8", title: "番外 · 运动规划与避障（选读）",
      sections: [
        { id: "8-1", title: "从轨迹规划到运动规划：C-Space 与 C-Obstacle", file: "chapters/08-planning/8-1-motion-planning-intro.html",
          keywords: "motion planning 运动规划 path 路径 trajectory c-space configuration space c-obstacle free space 位形空间 障碍 全局规划 反应式 reactive" },
        { id: "8-2", title: "人工势场法：最古老的避障思想", file: "chapters/08-planning/8-2-potential-field.html",
          keywords: "potential field 人工势场 attractive repulsive 吸引力 排斥力 gradient descent 梯度下降 local minimum 局部极小 khatib" },
        { id: "8-3", title: "RMP：多个「小控制器」的加权合成", file: "chapters/08-planning/8-3-rmp.html",
          keywords: "rmp riemannian motion policies leaf rmp metric resolve 加权合成 target collision damping joint limit 加速度 反应式控制" },
        { id: "8-4", title: "RMPFlow 实战：仿真器里的避障机械臂", file: "chapters/08-planning/8-4-rmpflow-in-practice.html",
          keywords: "rmpflow isaac sim lula motion policy collision spheres 碰撞球 robot descriptor 配置文件 四元数 wxyz control dt frame 工程坑" },
        { id: "8-5", title: "当反应式不够：Waypoint 状态机与 A*", file: "chapters/08-planning/8-5-waypoints-and-astar.html",
          keywords: "waypoint 状态机 state machine a-star 栅格 障碍膨胀 inflation 启发式 heuristic 窄缝 pregrasp insert 间隙预算" },
        { id: "8-6", title: "方法地图与失败模式：全书收口", file: "chapters/08-planning/8-6-method-map.html",
          keywords: "rrt prm 采样规划 轨迹优化 curobo chomp 失败模式 ik fail start-state collision 选型 决策树 planner 全景" },
      ],
    },
    {
      id: "px", label: "Appendix", title: "附录",
      sections: [
        { id: "a-a", title: "符号与约定速查", file: "chapters/appendix/a-a-notation.html",
          keywords: "符号 约定 notation 速查 上下标 dh 参数 craig standard 对照  cheat sheet" },
        { id: "a-b", title: "数值例汇编", file: "chapters/appendix/a-b-numbers.html",
          keywords: "数值例 课件 答案 对拍 例题 汇总" },
        { id: "a-c", title: "中英术语表", file: "chapters/appendix/a-c-glossary.html",
          keywords: "术语  glossary 中英对照 词汇表" },
        { id: "a-d", title: "参考资料", file: "chapters/appendix/a-d-references.html",
          keywords: "参考资料 课件 书籍 craig 文献 链接 references" },
      ],
    },
  ],
};

/* 扁平化 + 附 part 信息，供搜索与上下页 */
(function () {
  const flat = [];
  window.EBOOK.parts.forEach((p) => {
    p.sections.forEach((s) => flat.push(Object.assign({ part: p.title, partLabel: p.label }, s)));
  });
  window.EBOOK.flat = flat;
})();
