"""Lee el plano de emplazamiento (PDF vectorial de Addomo, página 1) y da posiciones en el sistema
local de la parcela (u a lo largo del lindero norte desde la esquina NO, v hacia el sur).
Uso: python tools/plan/siting.py <plano.pdf>"""
import sys, math, pymupdf as f
d = f.open(sys.argv[1]); p = d[0]; M = p.rotation_matrix
dr = p.get_drawings()
tp = lambda q: (lambda r: (r.x, r.y))(q * M)
col = lambda g, k: tuple(round(x, 2) for x in (g.get(k) or ()))
orange = []
for g in dr:
    if col(g, 'color') == (1.0, 0.75, 0.0):
        for it in g['items']:
            for q in it[1:]:
                if hasattr(q, 'x'):
                    t = tp(q)
                    if not orange or orange[-1] != t: orange.append(t)
nw = min(orange, key=lambda t: t[0] + t[1] * 0.2); ne = max(orange, key=lambda t: t[0] - t[1] * 0.2)
L = math.dist(nw, ne); s = L / 59.18
ux = ((ne[0] - nw[0]) / L, (ne[1] - nw[1]) / L); vx = (-ux[1], ux[0])
uv = lambda t: (((t[0] - nw[0]) * ux[0] + (t[1] - nw[1]) * ux[1]) / s, ((t[0] - nw[0]) * vx[0] + (t[1] - nw[1]) * vx[1]) / s)
print('escala pt/m', round(s, 3))
def pts(g):
    for it in g['items']:
        for q in it[1:]:
            if hasattr(q, 'x'): yield uv(tp(q))
            elif hasattr(q, 'x0'):
                for c in (f.Point(q.x0, q.y0), f.Point(q.x1, q.y1)): yield uv(tp(c))
groups = {}
for g in dr:
    k = col(g, 'fill')
    if k in [(0.94, 0.88, 0.81), (0.94, 0.94, 0.94), (0.6, 0.6, 0.6), (0.97, 0.97, 0.97)]:
        P = list(pts(g))
        if P and all(-2 < v < 16 and -2 < u < 62 for u, v in P): groups.setdefault(k, []).extend(P)
for k, P in groups.items():
    for name, sel in [('oeste (u<20)', lambda u: u < 20), ('este (u>=20)', lambda u: u >= 20)]:
        Q = [(u, v) for u, v in P if sel(u)]
        if Q: print(k, name, 'u', round(min(q[0] for q in Q), 2), round(max(q[0] for q in Q), 2), 'v', round(min(q[1] for q in Q), 2), round(max(q[1] for q in Q), 2), len(Q))
