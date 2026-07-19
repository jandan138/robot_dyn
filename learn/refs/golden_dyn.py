import sympy as sp

q1, q2, qd1, qd2, qdd1, qdd2 = sp.symbols('q1 q2 qd1 qd2 qdd1 qdd2', real=True)
m1, m2, l1, l2, g = sp.symbols('m1 m2 l1 l2 g', positive=True)

# 点质量位置（frame0，平面）
x1 = l1*sp.cos(q1); y1 = l1*sp.sin(q1)
x2 = x1 + l2*sp.cos(q1+q2); y2 = y1 + l2*sp.sin(q1+q2)
v1sq = sp.diff(x1,q1)**2*qd1**2 + sp.diff(y1,q1)**2*qd1**2
vx2 = sp.diff(x2,q1)*qd1 + sp.diff(x2,q2)*qd2
vy2 = sp.diff(y2,q1)*qd1 + sp.diff(y2,q2)*qd2
K = sp.Rational(1,2)*m1*v1sq + sp.Rational(1,2)*m2*(vx2**2+vy2**2)
P = m1*g*y1 + m2*g*y2
L = K - P

t1 = sp.diff(sp.diff(L, qd1), q1)*qd1 + sp.diff(sp.diff(L, qd1), q2)*qd2 + sp.diff(sp.diff(L, qd1), qd1)*qdd1 + sp.diff(sp.diff(L, qd1), qd2)*qdd2 - sp.diff(L, q1)
t2 = sp.diff(sp.diff(L, qd2), q1)*qd1 + sp.diff(sp.diff(L, qd2), q2)*qd2 + sp.diff(sp.diff(L, qd2), qd1)*qdd1 + sp.diff(sp.diff(L, qd2), qd2)*qdd2 - sp.diff(L, q2)
t1, t2 = sp.simplify(t1), sp.simplify(t2)

M11 = sp.expand(t1).coeff(qdd1); M12 = sp.expand(t1).coeff(qdd2)
M22 = sp.expand(t2).coeff(qdd2)
print("M11 =", sp.simplify(M11))
print("M12 =", sp.simplify(M12))
print("M22 =", sp.simplify(M22))

vals = {m1:2.0, m2:1.5, l1:0.8, l2:0.6, g:9.81}
import math
cases = [
  (0.3, -0.7, 0.5, -1.2, 0.8, 0.4),
  (1.2, 0.9, -0.6, 0.3, -0.5, 1.1),
  (-0.8, 2.4, 1.5, 0.9, 0.0, -0.7),
  (0.0, 0.0, 0.0, 0.0, 1.0, 1.0),
]
print("GOLDEN = [")
for c in cases:
    sub = dict(zip([q1,q2,qd1,qd2,qdd1,qdd2], c)); sub.update(vals)
    m11v = float(M11.subs(sub)); m12v = float(M12.subs(sub)); m22v = float(M22.subs(sub))
    Mv = [[m11v, m12v],[m12v, m22v]]
    tau1 = float(t1.subs(sub)); tau2 = float(t2.subs(sub))
    V1 = tau1 - (Mv[0][0]*c[4]+Mv[0][1]*c[5])
    V2 = tau2 - (Mv[1][0]*c[4]+Mv[1][1]*c[5])
    # G from static: tau at qd=qdd=0
    sub0 = dict(zip([q1,q2], c[:2])); sub0.update(vals); sub0.update({qd1:0,qd2:0,qdd1:0,qdd2:0})
    G1 = float(t1.subs(sub0)); G2 = float(t2.subs(sub0))
    V1 -= G1; V2 -= G2
    print(f"  {{q:{c[:2]}, qd:{c[2:4]}, qdd:{c[4:]}, M:[[{m11v:.10f},{m12v:.10f}],[{m12v:.10f},{m22v:.10f}]], V:[{V1:.10f},{V2:.10f}], G:[{G1:.10f},{G2:.10f}], tau:[{tau1:.10f},{tau2:.10f}]}},")
print("]")
