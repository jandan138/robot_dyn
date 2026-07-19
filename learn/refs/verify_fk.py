import numpy as np
def dh(alpha, a, d, theta):
    ca, sa = np.cos(alpha), np.sin(alpha); ct, st = np.cos(theta), np.sin(theta)
    Rx = np.array([[1,0,0,0],[0,ca,-sa,0],[0,sa,ca,0],[0,0,0,1.]])
    Tx = np.array([[1,0,0,a],[0,1,0,0],[0,0,1,0],[0,0,0,1.]])
    Rz = np.array([[ct,-st,0,0],[st,ct,0,0],[0,0,1,0],[0,0,0,1.]])
    Tz = np.array([[1,0,0,0],[0,1,0,0],[0,0,1,d],[0,0,0,1.]])
    return Rx@Tx@Rz@Tz
D = np.pi/180
rows = [(0,0,0),(-90,-30,0),(0,340,0),(-90,-40,338),(90,0,0),(-90,0,0)]
def fk(qs):
    T = np.eye(4)
    for (alpha,a,d),th in zip(rows, qs):
        T = T @ dh(alpha*D, a, d, th*D)
    return T
T0 = fk([21.8,-52.2,2.5,-20,-42,15])
print("P0 pos:", T0[:3,3].round(1), "expect (381.3,151.8,19.5)")
print("P0 R:\n", T0[:3,:3].round(4), "\nexpect [[0,.5736,.8192],[0,-.8192,.5736],[1,0,0]]")
T2 = fk([58.61,-64.46,-11.98,25.30,-87.13,-56.19])
print("P2 pos:", T2[:3,3].round(1), "expect (227,372,188.6)")
print("P2 R:\n", T2[:3,:3].round(4), "\nexpect [[-.866,0,.5],[0,-1,0],[.5,0,.866]]")
