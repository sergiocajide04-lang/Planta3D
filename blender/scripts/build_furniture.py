"""Genera el mobiliario y equipamiento de la vivienda con geometría modelada (biseles,
cojines, edredones, sanitarios…) y lo exporta como una biblioteca GLB.

    blender -b --python blender/scripts/build_furniture.py -- blender/out/furniture.glb src/data/models.json

Convenciones
- 1 unidad = 1 m. Cada pieza es un objeto raíz con el nombre del modelo.
- Origen: centro de la huella en planta, z = 0 en el suelo (lámparas colgantes: z = 0 en el techo).
- Frente de cada pieza hacia −Y de Blender (= +Z en glTF / en la escena).
- Los materiales solo llevan un nombre y un color de reserva: la web los sustituye por sus
  materiales PBR con texturas (src/models/house/Furnishings.tsx).
- UV en metros (proyección por cajas) para que las texturas tengan escala real.
"""
import sys, json, math, random
import bpy, bmesh
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "furniture.glb"
META = argv[1] if len(argv) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(7)

PALETTE = {
    "fabric": ((0.62, 0.62, 0.6), 0.95, 0), "fabric_accent": ((0.55, 0.38, 0.18), 0.95, 0),
    "oak": ((0.62, 0.47, 0.32), 0.55, 0), "white_matte": ((0.9, 0.9, 0.88), 0.6, 0),
    "white_gloss": ((0.92, 0.92, 0.9), 0.2, 0), "quartz": ((0.88, 0.87, 0.84), 0.25, 0),
    "steel": ((0.75, 0.75, 0.75), 0.3, 1), "black_metal": ((0.05, 0.05, 0.05), 0.45, 0.6),
    "black_glass": ((0.02, 0.02, 0.02), 0.08, 0), "ceramic": ((0.95, 0.95, 0.94), 0.1, 0),
    "glass": ((0.9, 0.95, 0.95), 0.02, 0), "linen": ((0.93, 0.92, 0.89), 0.95, 0),
    "linen_grey": ((0.6, 0.62, 0.62), 0.95, 0), "wool": ((0.78, 0.74, 0.66), 1.0, 0),
    "shell": ((0.93, 0.93, 0.91), 0.35, 0), "granite": ((0.6, 0.58, 0.55), 0.8, 0),
    "granite_polished": ((0.45, 0.44, 0.42), 0.3, 0), "teak": ((0.55, 0.4, 0.26), 0.7, 0),
    "sling": ((0.85, 0.84, 0.8), 0.9, 0), "aluminium": ((0.8, 0.8, 0.8), 0.35, 1),
    "emissive_warm": ((1.0, 0.85, 0.6), 0.5, 0), "mirror": ((0.95, 0.95, 0.95), 0.02, 1),
    "mattress": ((0.95, 0.95, 0.93), 0.9, 0), "concrete": ((0.7, 0.7, 0.68), 0.9, 0),
    "soil": ((0.15, 0.11, 0.08), 1.0, 0), "rug": ((0.8, 0.77, 0.7), 1.0, 0),
    "charcoal": ((0.04, 0.04, 0.04), 0.9, 0),
    # instalaciones y vestidor (materiales propios, la web los conserva)
    "pipe_green": ((0.18, 0.55, 0.2), 0.45, 0), "pipe_black": ((0.03, 0.03, 0.03), 0.8, 0),
    "red_paint": ((0.72, 0.06, 0.05), 0.35, 0), "brass": ((0.78, 0.6, 0.3), 0.3, 1),
    "pex_red": ((0.75, 0.12, 0.1), 0.5, 0), "pex_blue": ((0.1, 0.25, 0.7), 0.5, 0),
    "pump_grey": ((0.22, 0.24, 0.26), 0.5, 0.3),
    "cloth_navy": ((0.06, 0.09, 0.2), 0.95, 0), "cloth_white": ((0.88, 0.88, 0.86), 0.95, 0),
    "cloth_beige": ((0.62, 0.52, 0.4), 0.95, 0), "cloth_grey": ((0.35, 0.36, 0.37), 0.95, 0),
    "cloth_black": ((0.03, 0.03, 0.03), 0.95, 0), "cloth_olive": ((0.27, 0.3, 0.18), 0.95, 0),
    "leather_brown": ((0.25, 0.13, 0.06), 0.55, 0), "led": ((1.0, 0.9, 0.75), 0.5, 0),
}
MATS = {}


def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes.get("Principled BSDF")
        c, r, met = PALETTE.get(name, ((0.8, 0.8, 0.8), 0.5, 0))
        b.inputs["Base Color"].default_value = (*c, 1)
        b.inputs["Roughness"].default_value = r
        b.inputs["Metallic"].default_value = met
        MATS[name] = m
    return MATS[name]


PARTS = []


def _obj(name, bm, matname):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat(matname))
    PARTS.append(ob)
    return ob


def _mods(ob, bevel=0.0, segs=3, sub=0, solid=0.0):
    if bevel > 0:
        md = ob.modifiers.new("bevel", "BEVEL")
        md.width = bevel
        md.segments = segs
        md.limit_method = "ANGLE"
        md.angle_limit = math.radians(40)
    if solid:
        md = ob.modifiers.new("solid", "SOLIDIFY")
        md.thickness = solid
        md.offset = 0
    if sub:
        md = ob.modifiers.new("sub", "SUBSURF")
        md.levels = sub
        md.render_levels = sub
    return ob


def xform(ob, rx=0.0, ry=0.0, rz=0.0, pivot=(0, 0, 0)):
    p = Vector(pivot)
    M = Matrix.Translation(p) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Translation(-p)
    ob.data.transform(M)
    return ob


def box(m, x0, y0, z0, x1, y1, z1, bevel=0.0, segs=3, sub=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    return _mods(_obj("p", bm, m), bevel, segs, sub)


def cyl(m, cx, cy, z0, z1, r, r2=None, n=24, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0)
    bmesh.ops.translate(bm, vec=(cx, cy, (z0 + z1) / 2), verts=bm.verts)
    return _mods(_obj("p", bm, m), bevel, 2)


def sphere(m, cx, cy, cz, r, sx=1, sy=1, sz=1, half=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r)
    if half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    for f in bm.faces:
        f.smooth = True
    return _obj("p", bm, m)


def sheet(m, prof, width, nx=16, thick=0.012, curl=0.0, sub=1, x0=None):
    """Lámina curva: perfil [(y, z)] extruido a lo largo de x, con levantamiento de bordes (curl)."""
    bm = bmesh.new()
    rows = []
    for i in range(nx + 1):
        t = i / nx
        x = (x0 if x0 is not None else -width / 2) + width * t
        e = abs(2 * t - 1) ** 3
        rows.append([bm.verts.new((x, y, z + curl * e)) for (y, z) in prof])
    for i in range(nx):
        for j in range(len(prof) - 1):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _mods(_obj("p", bm, m), 0, 0, sub, thick)


def arc(p0, p1, bulge, n=10):
    """Puntos de un arco suave entre p0 y p1 (y, z) con flecha `bulge`."""
    out = []
    for i in range(n + 1):
        t = i / n
        y = p0[0] + (p1[0] - p0[0]) * t
        z = p0[1] + (p1[1] - p0[1]) * t + bulge * math.sin(math.pi * t)
        out.append((y, z))
    return out


def cushion(m, x0, y0, z0, x1, y1, z1, r=0.045):
    return box(m, x0, y0, z0, x1, y1, z1, bevel=r, segs=4, sub=1)


def duvet(m, W, L, top, drop, yfoot, thick=0.04, n=40):
    """Edredón: lámina que cubre el colchón y cae por los lados y los pies, con arrugas suaves."""
    bm = bmesh.new()
    Wt, Lt = W + 2 * drop, L + drop
    nx, ny = n, int(n * Lt / Wt)
    grid = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x = -Wt / 2 + Wt * i / nx
            y = yfoot - drop + Lt * j / ny  # desde los pies (−y) hacia el cabecero
            ox = max(abs(x) - W / 2, 0)
            oy = max((yfoot) - y, 0)
            z = top
            px, py = x, y
            if ox > 0:
                px = math.copysign(W / 2 + 0.03 * math.sin(ox / drop * 1.57), x)
                z -= ox
            if oy > 0:
                py = yfoot - 0.03 * math.sin(oy / drop * 1.57)
                z -= oy
            wr = 0.012 * math.sin(x * 9.0 + y * 3.0) * math.sin(y * 5.0) + random.uniform(-0.003, 0.003)
            z += wr if ox == 0 and oy == 0 else 0
            row.append(bm.verts.new((px, py, z)))
        grid.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    for f in bm.faces:
        f.smooth = True
    return _mods(_obj("p", bm, m), 0, 0, 1, thick)


def boolean_diff(ob, cutter):
    md = ob.modifiers.new("bool", "BOOLEAN")
    md.operation = "DIFFERENCE"
    md.solver = "EXACT"
    md.object = cutter
    cutter.hide_render = True
    return ob


ITEMS = {}


def finish(name, center=True, keep_z=False):
    """Aplica modificadores, une las piezas, centra el origen, normales y UV en metros."""
    dg = bpy.context.evaluated_depsgraph_get()
    parts = [p for p in PARTS if not p.hide_render]
    cutters = [p for p in PARTS if p.hide_render]
    for ob in parts:
        if ob.modifiers:
            eo = ob.evaluated_get(dg)
            nm = bpy.data.meshes.new_from_object(eo)
            ob.modifiers.clear()
            ob.data = nm
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)
    a = parts[0]
    with bpy.context.temp_override(active_object=a, selected_editable_objects=parts, object=a, selected_objects=parts):
        bpy.ops.object.join()
    a.name = name
    a.data.name = name
    me = a.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx, cy = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2) if center else (0, 0)
    me.transform(Matrix.Translation((-cx, -cy, 0)))
    bm = bmesh.new()
    bm.from_mesh(me)
    uvl = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            co = l.vert.co
            l[uvl].uv = (co.x, co.y) if ax == 2 else ((co.y, co.z) if ax == 0 else (co.x, co.z))
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38):
            e.smooth = False
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    ITEMS[name] = {
        "w": round(max(xs) - min(xs), 3), "d": round(max(ys) - min(ys), 3),
        "h": round(max(zs) - min(zs), 3), "z0": round(min(zs), 3),
    }
    PARTS.clear()
    return a


# =====================================================================
#  SALÓN
# =====================================================================
def sofa_l():
    """Sofá rinconera 2,28 m con chaise longue a la izquierda del usuario sentado (−X)."""
    W, D, C = 2.28, 0.98, 1.68  # ancho (plano: 2,25 entre muro parcial y puerta), fondo, largo chaise
    x0, x1 = -W / 2, W / 2
    yb = D / 2  # respaldo en +Y
    cx1 = x0 + 0.92  # fin de la chaise
    box("black_metal", x0 + 0.06, -D / 2 + 0.06, 0, x1 - 0.06, yb - 0.06, 0.06)
    box("black_metal", x0 + 0.06, yb - C + 0.06, 0, cx1 - 0.06, -D / 2 + 0.1, 0.06)
    # bases tapizadas
    box("fabric", x0, -D / 2, 0.06, x1, yb, 0.27, bevel=0.03, segs=3)
    box("fabric", x0, yb - C, 0.06, cx1, -D / 2 + 0.02, 0.27, bevel=0.03, segs=3)
    # respaldo y brazo derecho
    box("fabric", x0, yb - 0.2, 0.27, x1, yb, 0.68, bevel=0.04, segs=4)
    box("fabric", x1 - 0.2, -D / 2, 0.27, x1, yb - 0.18, 0.58, bevel=0.05, segs=4)
    box("fabric", x0, yb - C, 0.27, x0 + 0.16, yb - 0.18, 0.5, bevel=0.05, segs=4)
    # cojines de asiento
    mid = (cx1 + x1 - 0.2) / 2
    cushion("fabric", cx1 + 0.01, -D / 2 + 0.03, 0.27, mid - 0.01, yb - 0.21, 0.43)
    cushion("fabric", mid + 0.01, -D / 2 + 0.03, 0.27, x1 - 0.21, yb - 0.21, 0.43)
    cushion("fabric", x0 + 0.17, yb - C + 0.03, 0.27, cx1 - 0.01, yb - 0.21, 0.43)
    # cojines de respaldo (ligeramente inclinados)
    segsx = [(x0 + 0.03, cx1), (cx1 + 0.02, mid), (mid + 0.02, x1 - 0.22)]
    for a, b in segsx:
        o = cushion("fabric", a, yb - 0.38, 0.4, b, yb - 0.19, 0.86, r=0.06)
        xform(o, rx=math.radians(-9), pivot=(0, yb - 0.2, 0.4))
    # cojines decorativos
    o = cushion("fabric_accent", -0.25, yb - 0.5, 0.42, 0.22, yb - 0.34, 0.86, r=0.07)
    xform(o, rx=math.radians(-14), rz=math.radians(8), pivot=(0, yb - 0.42, 0.6))
    o = cushion("linen", x1 - 0.68, yb - 0.5, 0.42, x1 - 0.25, yb - 0.35, 0.83, r=0.07)
    xform(o, rx=math.radians(-12), rz=math.radians(-6), pivot=(x1 - 0.45, yb - 0.42, 0.6))
    # manta doblada sobre la chaise
    box("wool", x0 + 0.2, yb - C + 0.25, 0.43, cx1 - 0.05, yb - C + 0.62, 0.47, bevel=0.015, segs=3)
    finish("sofa_l")


def coffee_table():
    box("oak", -0.6, -0.33, 0.33, 0.6, 0.33, 0.37, bevel=0.012, segs=3)
    for sx in (-1, 1):
        box("oak", sx * 0.56 - 0.02, -0.3, 0, sx * 0.56 + 0.02, 0.3, 0.33, bevel=0.004)
    box("oak", -0.54, -0.28, 0.1, 0.54, 0.28, 0.12, bevel=0.004)
    # objetos encima: libros y cuenco
    box("linen_grey", -0.42, -0.12, 0.37, -0.12, 0.1, 0.4, bevel=0.003)
    box("fabric_accent", -0.4, -0.1, 0.4, -0.15, 0.08, 0.425, bevel=0.003)
    sphere("ceramic", 0.25, 0.02, 0.37, 0.13, sz=0.45, half=True)
    finish("coffee_table")


def sideboard():
    W, D, Hh = 1.8, 0.42, 0.62
    box("black_metal", -W / 2 + 0.05, -D / 2 + 0.05, 0, W / 2 - 0.05, D / 2 - 0.02, 0.1)
    box("oak", -W / 2, -D / 2, 0.1, W / 2, D / 2, Hh, bevel=0.006)
    for i in range(3):
        a = -W / 2 + 0.02 + i * (W - 0.04) / 3
        box("white_matte", a + 0.002, -D / 2 - 0.012, 0.13, a + (W - 0.04) / 3 - 0.002, -D / 2 + 0.002, Hh - 0.03, bevel=0.003)
    cyl("ceramic", 0.55, 0.0, Hh, Hh + 0.3, 0.07, 0.05, n=20)
    box("linen_grey", -0.6, -0.1, Hh, -0.25, 0.12, Hh + 0.05, bevel=0.003)
    finish("sideboard")


def floor_lamp():
    cyl("black_metal", 0, 0, 0, 0.02, 0.15, n=32, bevel=0.005)
    cyl("black_metal", 0, 0, 0.02, 1.38, 0.011, n=12)
    cyl("linen", 0, 0, 1.3, 1.62, 0.21, 0.19, n=40)
    cyl("emissive_warm", 0, 0, 1.36, 1.4, 0.05, n=16)
    finish("floor_lamp")


def pendant():
    """Lámpara colgante (z = 0 en el techo)."""
    cyl("black_metal", 0, 0, -0.03, 0, 0.06, n=20)
    cyl("charcoal", 0, 0, -0.95, -0.03, 0.003, n=6)
    o = sphere("black_metal", 0, 0, -1.12, 0.17, sz=0.75, half=True)
    _mods(o, solid=0.006)
    cyl("emissive_warm", 0, 0, -1.13, -1.08, 0.05, n=16)
    finish("pendant", keep_z=True)


def rug(name, W, D, m="rug"):
    box(m, -W / 2, -D / 2, 0, W / 2, D / 2, 0.012, bevel=0.005, segs=2)
    finish(name)


# =====================================================================
#  COMEDOR
# =====================================================================
def dining_table():
    W, D, Hh = 2.0, 0.95, 0.75
    box("white_matte", -W / 2, -D / 2, Hh - 0.03, W / 2, D / 2, Hh, bevel=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box("oak", sx * (W / 2 - 0.09) - 0.03, sy * (D / 2 - 0.09) - 0.03, 0, sx * (W / 2 - 0.09) + 0.03, sy * (D / 2 - 0.09) + 0.03, Hh - 0.03, bevel=0.005)
    box("oak", -W / 2 + 0.09, -D / 2 + 0.07, Hh - 0.1, W / 2 - 0.09, -D / 2 + 0.09, Hh - 0.03)
    box("oak", -W / 2 + 0.09, D / 2 - 0.09, Hh - 0.1, W / 2 - 0.09, D / 2 - 0.07, Hh - 0.03)
    # centro de mesa: jarrón y frutero
    cyl("ceramic", -0.25, 0, Hh, Hh + 0.24, 0.06, 0.04, n=20)
    sphere("oak", 0.25, 0, Hh, 0.16, sz=0.35, half=True)
    finish("dining_table")


def dining_chair():
    """Silla de comedor: asiento tapizado claro y respaldo curvo de roble sobre patas de roble."""
    cushion("linen_grey", -0.225, -0.21, 0.43, 0.225, 0.2, 0.48, r=0.02)
    box("oak", -0.21, -0.2, 0.41, 0.21, 0.19, 0.43, bevel=0.006)
    # respaldo: lámina curva de roble
    prof = arc((0.0, 0.0), (0.0, 0.0), 0, 1)
    bm = bmesh.new()
    rows = []
    n = 14
    for i in range(n + 1):
        t = i / n
        x = -0.2 + 0.4 * t
        y = 0.2 + 0.05 * (1 - (2 * t - 1) ** 2)  # curvatura en planta
        rows.append([bm.verts.new((x, y, z)) for z in (0.6, 0.82)])
    for i in range(n):
        bm.faces.new((rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]))
    _mods(_obj("p", bm, "oak"), solid=0.018)
    del prof
    for sx in (-1, 1):
        for sy in (-1, 1):
            o = cyl("oak", 0, 0, 0, 0.42, 0.017, 0.013, n=12)
            xform(o, rx=sy * math.radians(5), ry=-sx * math.radians(4))
            o.data.transform(Matrix.Translation((sx * 0.18, sy * 0.17, 0)))
        # montantes traseros hasta el respaldo
        o = box("oak", sx * 0.18 - 0.014, 0.17, 0.43, sx * 0.18 + 0.014, 0.2, 0.75, bevel=0.004)
        xform(o, rx=math.radians(-6), pivot=(0, 0.18, 0.43))
    finish("dining_chair")


def stool():
    cyl("oak", 0, 0, 0.62, 0.65, 0.18, n=32, bevel=0.006)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        o = cyl("black_metal", 0, 0, 0, 0.62, 0.012, n=8)
        xform(o, rx=math.sin(a) * 0.12, ry=-math.cos(a) * 0.12)
        o.data.transform(Matrix.Translation((math.cos(a) * 0.14, math.sin(a) * 0.14, 0)))
    o = cyl("black_metal", 0, 0, 0.24, 0.25, 0.19, n=32)
    finish("stool")


# =====================================================================
#  COCINA (dimensiones según plano: frente norte 0,32–4,32 · península desde el muro oeste)
# =====================================================================
def fronts(x0, x1, z0, z1, y, n, m="white_matte", gap=0.003, depth=0.019):
    w = (x1 - x0) / n
    for i in range(n):
        box(m, x0 + i * w + gap, y - depth, z0, x0 + (i + 1) * w - gap, y, z1, bevel=0.0015, segs=1)


def kitchen_run():
    """Frente de cocina 2,80 m (base) + columnas 1,20 m. Origen en su centro; fondo contra +Y."""
    L, T = 2.8, 1.2
    x0 = -(L + T) / 2
    xb = x0 + L
    D = 0.62
    yb = D / 2
    yf = -D / 2
    # bancada
    box("charcoal", x0, yf + 0.06, 0, xb, yb, 0.1)
    box("white_matte", x0, yf + 0.02, 0.1, xb, yb, 0.88)
    fronts(x0, xb, 0.11, 0.87, yf + 0.02, 5)
    box("quartz", x0, yf - 0.01, 0.88, xb, yb, 0.91, bevel=0.003)
    # fregadero bajo encimera + grifo
    sx = x0 + 0.75
    box("steel", sx - 0.36, yf + 0.1, 0.905, sx + 0.36, yf + 0.5, 0.912)
    box("black_glass", sx - 0.33, yf + 0.12, 0.88, sx + 0.33, yf + 0.48, 0.906)
    cyl("steel", sx, yb - 0.08, 0.91, 1.22, 0.014, n=16)
    o = cyl("steel", 0, 0, 0, 0.2, 0.011, n=16)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((sx, yb - 0.08, 1.21)))
    # placa de inducción + campana de acero
    hx = x0 + 2.0
    box("black_glass", hx - 0.39, yf + 0.06, 0.91, hx + 0.39, yf + 0.58, 0.916, bevel=0.002)
    box("steel", hx - 0.45, yf + 0.02, 1.55, hx + 0.45, yb, 1.62, bevel=0.004)
    box("steel", hx - 0.14, yb - 0.26, 1.62, hx + 0.14, yb, 2.6)
    # balda de roble
    box("oak", x0 + 0.05, yb - 0.25, 1.48, hx - 0.55, yb, 1.52, bevel=0.003)
    for i, (a, h) in enumerate([(0.2, 0.18), (0.36, 0.12), (0.6, 0.22), (0.9, 0.1)]):
        cyl("ceramic" if i % 2 else "white_gloss", x0 + a, yb - 0.12, 1.52, 1.52 + h, 0.045, n=16)
    # columnas: frigorífico integrado + horno y microondas
    box("white_matte", xb, yf + 0.02, 0.1, xb + T, yb, 2.3)
    box("charcoal", xb, yf + 0.06, 0, xb + T, yb, 0.1)
    fronts(xb, xb + 0.6, 0.11, 1.25, yf + 0.02, 1)
    fronts(xb, xb + 0.6, 1.26, 2.29, yf + 0.02, 1)
    fronts(xb + 0.6, xb + T, 0.11, 0.6, yf + 0.02, 1)
    box("black_glass", xb + 0.603, yf - 0.002, 0.62, xb + T - 0.003, yf + 0.02, 1.2, bevel=0.002)
    box("steel", xb + 0.65, yf - 0.012, 1.12, xb + T - 0.05, yf, 1.135)
    box("black_glass", xb + 0.603, yf - 0.002, 1.22, xb + T - 0.003, yf + 0.02, 1.6, bevel=0.002)
    fronts(xb + 0.6, xb + T, 1.62, 2.29, yf + 0.02, 1)
    finish("kitchen_run")


def peninsula():
    """Península de 2,90 × 0,90 m adosada al muro oeste (frente hacia el comedor, −Y)."""
    L, D = 2.9, 0.9
    box("charcoal", -L / 2, -D / 2 + 0.06, 0, L / 2 - 0.06, D / 2 - 0.06, 0.1)
    box("white_matte", -L / 2, -D / 2 + 0.02, 0.1, L / 2 - 0.02, D / 2, 0.88)
    fronts(-L / 2, L / 2 - 0.02, 0.11, 0.87, -D / 2 + 0.02, 4)
    box("quartz", -L / 2, -D / 2, 0.88, L / 2, D / 2, 0.91, bevel=0.003)
    box("quartz", L / 2 - 0.03, -D / 2, 0.0, L / 2, D / 2, 0.88)
    # tabla y frutero
    box("oak", -0.7, -0.2, 0.91, -0.25, 0.08, 0.93, bevel=0.004)
    sphere("ceramic", 0.4, 0.1, 0.91, 0.14, sz=0.4, half=True)
    finish("peninsula")


# =====================================================================
#  ARMARIOS
# =====================================================================
def wardrobe(name, W, D=0.6, Hh=2.4, doors=None):
    n = doors or max(1, round(W / 0.6))
    box("white_matte", -W / 2, -D / 2 + 0.02, 0.06, W / 2, D / 2, Hh)
    box("charcoal", -W / 2, -D / 2 + 0.05, 0, W / 2, D / 2, 0.06)
    fronts(-W / 2, W / 2, 0.065, Hh - 0.005, -D / 2 + 0.02, n)
    # tirador-uñero vertical
    for i in range(n):
        xa = -W / 2 + (i + (1 if i % 2 == 0 else 0)) * W / n - (0.03 if i % 2 == 0 else -0.03)
        box("black_metal", xa - 0.006, -D / 2 - 0.004, 0.9, xa + 0.006, -D / 2 + 0.002, 1.3)
    finish(name)


# =====================================================================
#  DORMITORIOS
# =====================================================================
def bed(name, W, L=2.0, head=1.05):
    yh = L / 2  # cabecero en +Y
    yf = -L / 2
    box("linen_grey", -W / 2 - 0.04, yf - 0.03, 0.05, W / 2 + 0.04, yh, 0.32, bevel=0.025, segs=3)
    box("black_metal", -W / 2 + 0.1, yf + 0.1, 0, W / 2 - 0.1, yh - 0.1, 0.05)
    box("linen_grey", -W / 2 - 0.08, yh, 0.05, W / 2 + 0.08, yh + 0.09, head, bevel=0.035, segs=4)
    box("mattress", -W / 2 + 0.01, yf + 0.01, 0.32, W / 2 - 0.01, yh - 0.01, 0.52, bevel=0.03, segs=3)
    duvet("linen", W - 0.02, L - 0.38, 0.555, 0.26, yf + 0.01, thick=0.035)
    npill = 2 if W >= 1.3 else 1
    pw = (W - 0.12) / npill
    for i in range(npill):
        a = -W / 2 + 0.06 + i * pw
        o = cushion("linen", a + 0.02, yh - 0.42, 0.52, a + pw - 0.02, yh - 0.06, 0.66, r=0.06)
        xform(o, rx=math.radians(-16), pivot=(0, yh - 0.06, 0.52))
    o = cushion("linen_grey", -0.25, yh - 0.55, 0.53, 0.25, yh - 0.4, 0.84, r=0.06)
    xform(o, rx=math.radians(-18), pivot=(0, yh - 0.4, 0.55))
    # manta a los pies
    box("wool", -W / 2 - 0.02, yf + 0.18, 0.555, W / 2 + 0.02, yf + 0.55, 0.585, bevel=0.012, segs=3)
    finish(name)


def nightstand():
    box("oak", -0.24, -0.2, 0.12, 0.24, 0.2, 0.52, bevel=0.006)
    box("white_matte", -0.23, -0.212, 0.3, 0.23, -0.196, 0.5, bevel=0.002)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl("black_metal", sx * 0.2, sy * 0.16, 0, 0.12, 0.012, n=10)
    # lámpara de mesa
    cyl("ceramic", 0.08, 0.04, 0.52, 0.82, 0.06, 0.03, n=20)
    cyl("linen", 0.08, 0.04, 0.78, 0.98, 0.13, 0.11, n=32)
    cyl("emissive_warm", 0.08, 0.04, 0.8, 0.83, 0.03, n=12)
    box("linen_grey", -0.18, -0.12, 0.52, 0.0, 0.12, 0.56, bevel=0.003)
    finish("nightstand")


def desk():
    box("oak", -0.55, -0.27, 0.72, 0.55, 0.27, 0.75, bevel=0.004)
    for sx in (-1, 1):
        box("black_metal", sx * 0.5 - 0.015, -0.24, 0, sx * 0.5 + 0.015, 0.24, 0.72)
    box("white_matte", -0.45, 0.05, 0.75, -0.1, 0.2, 0.77)
    finish("desk")


# =====================================================================
#  BAÑOS
# =====================================================================
def wc():
    """Inodoro suspendido (frente −Y, pared en +Y)."""
    o = box("ceramic", -0.18, -0.27, 0.22, 0.18, 0.27, 0.42, bevel=0.07, segs=5, sub=1)
    box("ceramic", -0.2, -0.27, 0.42, 0.2, 0.27, 0.44, bevel=0.015, segs=3)
    box("ceramic", -0.2, 0.2, 0.44, 0.2, 0.27, 0.48, bevel=0.01)
    box("white_matte", -0.12, 0.26, 0.98, 0.12, 0.28, 1.14, bevel=0.004)
    finish("wc")


def bidet():
    box("ceramic", -0.18, -0.27, 0.2, 0.18, 0.27, 0.42, bevel=0.07, segs=5, sub=1)
    cyl("steel", 0, 0.2, 0.42, 0.5, 0.014, n=12)
    finish("bidet")


def vanity(W=0.8):
    D = 0.46
    box("oak", -W / 2, -D / 2, 0.45, W / 2, D / 2, 0.82, bevel=0.005)
    box("white_matte", -W / 2 + 0.01, -D / 2 - 0.012, 0.47, W / 2 - 0.01, -D / 2 + 0.002, 0.8, bevel=0.002)
    o = box("ceramic", -W / 2 + 0.06, -D / 2 + 0.02, 0.82, W / 2 - 0.06, D / 2 - 0.02, 0.95, bevel=0.03, segs=4)
    cut = box("ceramic", -W / 2 + 0.1, -D / 2 + 0.06, 0.86, W / 2 - 0.1, D / 2 - 0.1, 1.0, bevel=0.02)
    boolean_diff(o, cut)
    cyl("steel", 0, D / 2 - 0.06, 0.95, 1.15, 0.012, n=12)
    o = cyl("steel", 0, 0, 0, 0.13, 0.009, n=12)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0, D / 2 - 0.06, 1.14)))
    box("mirror", -W / 2 + 0.02, D / 2 - 0.005, 1.15, W / 2 - 0.02, D / 2 + 0.005, 1.95, bevel=0.003)
    box("black_metal", -W / 2 + 0.02, D / 2 - 0.006, 1.95, W / 2 - 0.02, D / 2 + 0.006, 1.965)
    finish("vanity")


def shower(L=1.6, W=0.8):
    """Plato de ducha a ras de suelo + mampara fija + rociador (pared en +Y del lado largo)."""
    box("white_matte", -L / 2, -W / 2, 0, L / 2, W / 2, 0.03, bevel=0.004)
    box("charcoal", -0.35, -0.03, 0.03, 0.35, 0.03, 0.032)
    box("glass", -L / 2 + 0.6, -W / 2, 0.03, L / 2, -W / 2 + 0.01, 2.0)
    box("black_metal", -L / 2 + 0.6, -W / 2, 1.99, L / 2, -W / 2 + 0.012, 2.01)
    cyl("black_metal", L / 2 - 0.4, W / 2 - 0.02, 0.9, 2.15, 0.011, n=10)
    o = cyl("black_metal", L / 2 - 0.4, W / 2 - 0.25, 2.12, 2.14, 0.13, n=32)
    box("black_metal", L / 2 - 0.41, W / 2 - 0.25, 2.135, L / 2 - 0.39, W / 2, 2.15)
    box("black_metal", L / 2 - 0.45, W / 2 - 0.03, 1.0, L / 2 - 0.35, W / 2, 1.1, bevel=0.005)
    finish("shower")


def bathtub(L=1.6, W=0.8):
    o = box("ceramic", -L / 2, -W / 2, 0, L / 2, W / 2, 0.56, bevel=0.02, segs=3)
    cut = box("ceramic", -L / 2 + 0.07, -W / 2 + 0.07, 0.12, L / 2 - 0.07, W / 2 - 0.07, 0.7, bevel=0.12, segs=6)
    boolean_diff(o, cut)
    cyl("steel", L / 2 - 0.25, W / 2 - 0.035, 0.56, 0.7, 0.012, n=12)
    finish("bathtub")


def towel_rail():
    for z in (0.9, 1.1, 1.3, 1.5):
        o = cyl("black_metal", 0, 0, -0.25, 0.25, 0.009, n=10)
        xform(o, ry=math.radians(90))
        o.data.transform(Matrix.Translation((0, 0, z)))
    for sx in (-1, 1):
        cyl("black_metal", sx * 0.25, 0, 0.85, 1.55, 0.012, n=10)
    box("linen", -0.2, -0.04, 1.05, 0.2, -0.015, 1.5, bevel=0.01)
    finish("towel_rail")


# =====================================================================
#  EXTERIOR
# =====================================================================
def lounger():
    """Tumbona de aluminio con tejido técnico (como en la piscina de la casa Carla y Sabela)."""
    L, W = 1.95, 0.68
    for sx in (-1, 1):
        prof = [(-L / 2, 0.3), (L / 2 - 0.55, 0.36), (L / 2 - 0.3, 0.5), (L / 2 - 0.08, 0.86)]
        for (ya, za), (yb, zb) in zip(prof[:-1], prof[1:]):
            dl = math.hypot(yb - ya, zb - za)
            o = box("aluminium", -0.012, -dl / 2, -0.015, 0.012, dl / 2, 0.015, bevel=0.004)
            xform(o, rx=math.atan2(zb - za, yb - ya))
            o.data.transform(Matrix.Translation((sx * (W / 2 - 0.02), (ya + yb) / 2, (za + zb) / 2)))
        for y in (-L / 2 + 0.08, L / 2 - 0.5):
            box("aluminium", sx * (W / 2 - 0.02) - 0.012, y - 0.012, 0, sx * (W / 2 - 0.02) + 0.012, y + 0.012, 0.33, bevel=0.003)
    sling = arc((-L / 2 + 0.02, 0.33), (L / 2 - 0.55, 0.38), -0.03, 12) + [(L / 2 - 0.3, 0.52), (L / 2 - 0.1, 0.86)]
    sheet("sling", sling, W - 0.06, nx=10, thick=0.006, sub=1)
    cushion("sling", -W / 2 + 0.06, L / 2 - 0.22, 0.75, W / 2 - 0.06, L / 2 - 0.08, 0.88, r=0.04)
    finish("lounger")


def parasol():
    cyl("concrete", 0, 0, 0, 0.08, 0.25, n=32, bevel=0.01)
    cyl("aluminium", 0, 0, 0.08, 2.45, 0.022, n=12)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=8, radius1=1.5, radius2=0.04, depth=0.42)
    bmesh.ops.translate(bm, vec=(0, 0, 2.3), verts=bm.verts)
    _mods(_obj("p", bm, "sling"), solid=0.008)
    finish("parasol")


def outdoor_table():
    W, D, Hh = 1.9, 0.9, 0.74
    for i in range(9):
        a = -W / 2 + i * W / 9
        box("teak", a + 0.004, -D / 2, Hh - 0.03, a + W / 9 - 0.004, D / 2, Hh, bevel=0.004)
    box("aluminium", -W / 2, -D / 2, Hh - 0.08, W / 2, -D / 2 + 0.03, Hh - 0.03)
    box("aluminium", -W / 2, D / 2 - 0.03, Hh - 0.08, W / 2, D / 2, Hh - 0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box("aluminium", sx * (W / 2 - 0.03) - 0.025, sy * (D / 2 - 0.03) - 0.025, 0, sx * (W / 2 - 0.03) + 0.025, sy * (D / 2 - 0.03) + 0.025, Hh - 0.03, bevel=0.004)
    finish("outdoor_table")


def outdoor_chair():
    """Silla de exterior: bastidor fino de aluminio, asiento y respaldo de tejido técnico, brazos de teca."""
    W = 0.56
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.012)
        box("aluminium", x - 0.011, -0.25, 0, x + 0.011, -0.228, 0.62, bevel=0.003)  # pata delantera + brazo
        o = box("aluminium", x - 0.011, -0.011, 0, x + 0.011, 0.011, 0.84, bevel=0.003)  # pata trasera inclinada
        xform(o, rx=math.radians(-9))
        o.data.transform(Matrix.Translation((0, 0.21, 0)))
        box("aluminium", x - 0.011, -0.25, 0.4, x + 0.011, 0.22, 0.422, bevel=0.003)  # larguero del asiento
        box("teak", x - 0.026, -0.27, 0.62, x + 0.026, 0.25, 0.645, bevel=0.006)  # brazo
    seat = arc((-0.24, 0.43), (0.2, 0.42), -0.025, 10)
    sheet("sling", seat, W - 0.05, nx=8, thick=0.006, sub=1)
    back = arc((0.22, 0.47), (0.33, 0.83), 0.02, 8)
    sheet("sling", back, W - 0.05, nx=8, thick=0.006, sub=1)
    box("aluminium", -W / 2 + 0.01, 0.31, 0.81, W / 2 - 0.01, 0.335, 0.835, bevel=0.003)
    finish("outdoor_chair")


def bbq():
    """Barbacoa de obra en granito gallego: parrilla con campana y chimenea, encimera de apoyo
    y fregadero. 2,60 × 0,75 m. Frente hacia −Y."""
    L, D = 2.6, 0.75
    x0, x1 = -L / 2, L / 2
    yf, yb = -D / 2, D / 2
    # cuerpo de mampostería
    box("granite", x0, yf + 0.04, 0, x1, yb, 0.86, bevel=0.012, segs=2)
    # encimera de granito pulido
    box("granite_polished", x0 - 0.03, yf - 0.02, 0.86, x1 + 0.03, yb, 0.92, bevel=0.006)
    # hueco de leña (izquierda) y puertas de almacenaje (derecha)
    box("charcoal", x0 + 0.12, yf + 0.02, 0.1, x0 + 0.92, yf + 0.06, 0.7)
    for i in range(8):
        box("oak", x0 + 0.16 + (i % 4) * 0.19, yf + 0.06, 0.12 + (i // 4) * 0.13, x0 + 0.33 + (i % 4) * 0.19, yb - 0.1, 0.24 + (i // 4) * 0.13, bevel=0.02)
    box("teak", x0 + 1.75, yf + 0.02, 0.12, x1 - 0.12, yf + 0.05, 0.76, bevel=0.003)
    # parrilla (zona central)
    gx0, gx1 = x0 + 0.95, x0 + 1.75
    box("charcoal", gx0, yf + 0.05, 0.62, gx1, yb - 0.08, 0.92)
    for i in range(16):
        x = gx0 + 0.04 + i * (gx1 - gx0 - 0.08) / 15
        box("black_metal", x - 0.004, yf + 0.06, 0.88, x + 0.004, yb - 0.12, 0.89)
    # mejillas laterales, campana y chimenea
    for x in (gx0 - 0.12, gx1):
        box("granite", x, yf + 0.04, 0.92, x + 0.12, yb, 1.55, bevel=0.01)
    box("granite", gx0 - 0.12, yb - 0.12, 0.92, gx1 + 0.12, yb, 1.55)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.62, radius2=0.24, depth=0.6)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 4, 3, "Z"), verts=bm.verts)
    bmesh.ops.scale(bm, vec=(1.15, 0.85, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((gx0 + gx1) / 2, 0.02, 1.85), verts=bm.verts)
    _mods(_obj("p", bm, "granite"), bevel=0.01, segs=2)
    box("granite", (gx0 + gx1) / 2 - 0.2, -0.13, 2.15, (gx0 + gx1) / 2 + 0.2, 0.25, 2.75, bevel=0.01)
    box("granite_polished", (gx0 + gx1) / 2 - 0.26, -0.19, 2.75, (gx0 + gx1) / 2 + 0.26, 0.31, 2.8)
    box("granite_polished", gx0 - 0.15, yf - 0.03, 1.55, gx1 + 0.15, yb, 1.6)
    # fregadero de apoyo
    box("steel", x1 - 0.6, yf + 0.12, 0.915, x1 - 0.2, yf + 0.5, 0.922)
    cyl("steel", x1 - 0.4, yb - 0.1, 0.92, 1.18, 0.012, n=12)
    finish("bbq")


def planter(name, W, D, Hh):
    box("concrete", -W / 2, -D / 2, 0, W / 2, D / 2, Hh, bevel=0.01, segs=2)
    box("soil", -W / 2 + 0.04, -D / 2 + 0.04, Hh - 0.06, W / 2 - 0.04, D / 2 - 0.04, Hh - 0.03)
    finish(name)


def car():
    """Turismo genérico (5 puertas, 4,40 × 1,80 m) para comprobar el espacio de aparcamiento."""
    L, W = 4.4, 1.8
    body = [(-L / 2, 0.32), (-L / 2 + 0.05, 0.75), (-L / 2 + 0.95, 0.88), (-L / 2 + 1.75, 1.42), (L / 2 - 1.0, 1.45), (L / 2 - 0.25, 1.05), (L / 2, 0.82), (L / 2 - 0.02, 0.32)]
    bm = bmesh.new()
    verts_l = [bm.verts.new((-W / 2 + 0.02, y, z)) for (y, z) in body]
    verts_r = [bm.verts.new((W / 2 - 0.02, y, z)) for (y, z) in body]
    bm.faces.new(verts_l)
    bm.faces.new(list(reversed(verts_r)))
    n = len(body)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((verts_l[i], verts_l[j], verts_r[j], verts_r[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = _obj("p", bm, "car_paint")
    _mods(ob, bevel=0.12, segs=4)
    # cristales (banda)
    win = [(-L / 2 + 1.0, 0.92), (-L / 2 + 1.73, 1.39), (L / 2 - 1.05, 1.41), (L / 2 - 0.35, 1.0)]
    bm = bmesh.new()
    vl = [bm.verts.new((-W / 2 + 0.0, y, z)) for (y, z) in win]
    vr = [bm.verts.new((W / 2 - 0.0, y, z)) for (y, z) in win]
    for i in range(len(win) - 1):
        bm.faces.new((vl[i], vl[i + 1], vr[i + 1], vr[i]))
    bm.faces.new(vl)
    bm.faces.new(list(reversed(vr)))
    _mods(_obj("p", bm, "black_glass"), solid=0.01)
    for sy in (-1, 1):
        for sx in (-1, 1):
            o = cyl("charcoal", 0, 0, -0.11, 0.11, 0.33, n=28, bevel=0.03)
            xform(o, ry=math.radians(90))
            o.data.transform(Matrix.Translation((sx * (W / 2 - 0.12), sy * 1.35, 0.33)))
            o = cyl("aluminium", 0, 0, -0.115, 0.115, 0.2, n=20)
            xform(o, ry=math.radians(90))
            o.data.transform(Matrix.Translation((sx * (W / 2 - 0.12), sy * 1.35, 0.33)))
    for sx in (-1, 1):
        box("emissive_warm", sx * 0.62 - 0.18, L / 2 - 0.08, 0.72, sx * 0.62 + 0.18, L / 2 + 0.005, 0.8, bevel=0.01)
    finish("car")


# =====================================================================

# =====================================================================
#  VESTIDOR (plano II: 2,60 × 1,66 m, entrada sin puerta en el lado sur)
# =====================================================================
CLOTHES = ["cloth_navy", "cloth_white", "cloth_beige", "cloth_grey", "cloth_black", "cloth_olive"]


def garments(x0, x1, y, z_rail, lengths=(0.75, 1.05), step=0.055):
    """Prendas colgadas de una barra: perchas y prendas con caída ligeramente girada."""
    o = cyl("steel", 0, 0, -0.0, 1, 0.011, n=10)
    xform(o, ry=math.radians(90))
    o.data.transform(Matrix.Scale(x1 - x0, 4, Vector((1, 0, 0))))
    o.data.transform(Matrix.Translation(((x0 + x1) / 2 - (x1 - x0) / 2, y, z_rail)))
    x = x0 + 0.04
    while x < x1 - 0.04:
        L = random.uniform(*lengths)
        th = random.uniform(0.018, 0.04)
        g = box(random.choice(CLOTHES), x - th / 2, y - 0.21, z_rail - 0.04 - L, x + th / 2, y + 0.21, z_rail - 0.05, bevel=0.008, segs=2)
        xform(g, rz=random.uniform(-0.12, 0.12), pivot=(x, y, z_rail))
        box("black_metal", x - 0.004, y - 0.2, z_rail - 0.06, x + 0.004, y + 0.2, z_rail - 0.045)
        x += step + th


def folded(x0, x1, y0, y1, z, n=3):
    w = (x1 - x0) / n
    for i in range(n):
        zz = z
        for k in range(random.randint(3, 6)):
            h = random.uniform(0.035, 0.05)
            box(random.choice(CLOTHES), x0 + i * w + 0.02, y0, zz, x0 + (i + 1) * w - 0.02, y1, zz + h, bevel=0.01, segs=2)
            zz += h


def walkin_closet():
    """Vestidor en U: frente norte de 2,60 (colgar, baldas con ropa doblada, cajonera) y laterales de 0,45
    (zapatero y camisero). Origen en el centro de la estancia (fondo hacia +Y = muro norte)."""
    W, D, Hh = 2.60, 1.66, 2.45
    xl, xr, yb, yf = -W / 2, W / 2, D / 2, -D / 2
    dn = 0.58  # fondo del frente norte
    # --- frente norte: carcasa de roble, 3 módulos
    box("oak", xl, yb - dn, Hh - 0.03, xr, yb, Hh, bevel=0.003)  # techo
    box("oak", xl, yb - dn, 0, xr, yb, 0.06)  # zócalo
    for x in (xl, xl + 0.86, xl + 1.74, xr - 0.019):
        box("oak", x, yb - dn, 0, x + 0.019, yb, Hh, bevel=0.002)
    box("white_matte", xl, yb - 0.01, 0, xr, yb, Hh)  # trasera
    # módulo 1 (izquierda): colgar prendas largas + balda alta con cajas
    m1 = (xl + 0.02, xl + 0.86)
    box("oak", m1[0], yb - dn, 2.02, m1[1], yb, 2.04)
    garments(m1[0] + 0.01, m1[1] - 0.01, yb - dn / 2, 1.95, (0.9, 1.25))
    for i in range(2):
        box("linen_grey", m1[0] + 0.05 + i * 0.4, yb - dn + 0.08, 2.04, m1[0] + 0.4 + i * 0.4, yb - 0.06, 2.3, bevel=0.01)
    # módulo 2 (centro): cajonera blanca + baldas con ropa doblada
    m2 = (xl + 0.88, xl + 1.74)
    for k in range(4):
        z = 0.08 + k * 0.19
        box("white_matte", m2[0] + 0.003, yb - dn - 0.005, z, m2[1] - 0.003, yb - dn + 0.015, z + 0.18, bevel=0.002)
        box("black_metal", (m2[0] + m2[1]) / 2 - 0.08, yb - dn - 0.012, z + 0.14, (m2[0] + m2[1]) / 2 + 0.08, yb - dn - 0.004, z + 0.15)
    box("oak", m2[0], yb - dn, 0.08, m2[1], yb - 0.01, 0.84)
    for z in (0.86, 1.22, 1.58, 1.94):
        box("oak", m2[0], yb - dn + 0.02, z, m2[1], yb, z + 0.02)
        folded(m2[0] + 0.02, m2[1] - 0.02, yb - dn + 0.1, yb - 0.1, z + 0.02)
    box("led", m2[0] + 0.02, yb - dn + 0.04, 2.28, m2[1] - 0.02, yb - dn + 0.06, 2.29)
    # módulo 3 (derecha): doble barra de camisas y pantalones
    m3 = (xl + 1.76, xr - 0.02)
    box("oak", m3[0], yb - dn, 1.12, m3[1], yb, 1.14)
    garments(m3[0] + 0.01, m3[1] - 0.01, yb - dn / 2, 2.1, (0.6, 0.8), 0.045)
    garments(m3[0] + 0.01, m3[1] - 0.01, yb - dn / 2, 1.05, (0.5, 0.65), 0.05)
    # --- lateral oeste: zapatero (baldas inclinadas) + baldas altas
    ds = 0.45
    y0, y1 = yf, yb - dn
    box("oak", xl, y0, 0, xl + ds, y0 + 0.019, Hh, bevel=0.002)
    box("white_matte", xl, y0, 0, xl + 0.01, y1, Hh)
    for k in range(5):
        z = 0.1 + k * 0.2
        o = box("oak", xl + 0.01, y0 + 0.02, z, xl + ds, y1, z + 0.018)
        xform(o, ry=math.radians(-12), pivot=(xl, 0, z))
        yy = y0 + 0.06
        while yy < y1 - 0.12:
            c = random.choice(["leather_brown", "cloth_black", "cloth_white", "cloth_navy"])
            for dy in (0, 0.1):
                sh = box(c, xl + 0.12, yy + dy, z + 0.03, xl + 0.4, yy + dy + 0.085, z + 0.11, bevel=0.025, segs=3)
                xform(sh, ry=math.radians(-12), pivot=(xl, 0, z))
            yy += 0.24
    for z in (1.3, 1.65, 2.0):
        box("oak", xl + 0.01, y0 + 0.02, z, xl + ds, y1, z + 0.02)
        folded(xl + 0.04, xl + ds - 0.04, y0 + 0.08, y1 - 0.08, z + 0.02, n=2)
    box("oak", xl, y0, Hh - 0.03, xl + ds, y1, Hh)
    # --- lateral este: barra corta + cajonera baja con encimera
    box("oak", xr - ds, y0, 0, xr, y0 + 0.019, Hh, bevel=0.002)
    box("white_matte", xr - 0.01, y0, 0, xr, y1, Hh)
    for k in range(3):
        z = 0.08 + k * 0.25
        box("white_matte", xr - ds + 0.005, y0 + 0.02, z, xr - ds + 0.025, y1 - 0.01, z + 0.24, bevel=0.002)
    box("oak", xr - ds, y0, 0.84, xr, y1, 0.87, bevel=0.003)
    o = box("ceramic", 0, 0, 0, 0.0, 0.0, 0.0)  # (marcador vacío, se elimina al unir)
    PARTS.remove(o); bpy.data.objects.remove(o, do_unlink=True)
    gy = (y0 + y1) / 2
    # barra paralela al lateral (prendas mirando al centro)
    for i, yy in enumerate([y0 + 0.08 + j * 0.06 for j in range(int((y1 - y0 - 0.16) / 0.06))]):
        L = random.uniform(0.55, 0.85)
        th = random.uniform(0.018, 0.035)
        g = box(random.choice(CLOTHES), xr - ds / 2 - 0.2, yy - th / 2, 1.95 - L, xr - ds / 2 + 0.2, yy + th / 2, 1.94, bevel=0.008, segs=2)
    o = cyl("steel", 0, 0, 0, 1, 0.011, n=10)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Scale(y1 - y0, 4, Vector((0, 1, 0))))
    o.data.transform(Matrix.Translation((xr - ds / 2, y1, 2.0)))
    box("oak", xr - ds, y0, Hh - 0.03, xr, y1, Hh)
    # espejo de cuerpo entero en el testero del lateral oeste y puf central
    box("mirror", xl + ds - 0.005, y0 + 0.03, 0.15, xl + ds + 0.005, y0 + 0.4, 1.95, bevel=0.002)
    o = cyl("fabric_accent", 0.0, -0.25, 0, 0.42, 0.22, n=32, bevel=0.03)
    finish("walkin_closet")


# =====================================================================
#  LAVANDERÍA E INSTALACIONES (aerotermia + ACS + suelo radiante)
# =====================================================================
def front_loader(name, dryer=False):
    """Lavadora / secadora de carga frontal 60 × 60 × 85 (frente hacia −Y)."""
    W, D, Hh = 0.598, 0.6, 0.85
    box("white_gloss", -W / 2, -D / 2, 0.02, W / 2, D / 2, Hh, bevel=0.012, segs=3)
    box("charcoal", -W / 2 + 0.02, -D / 2 + 0.02, 0, W / 2 - 0.02, D / 2 - 0.02, 0.02)
    # panel de mandos
    box("white_gloss", -W / 2 + 0.01, -D / 2 - 0.006, Hh - 0.13, W / 2 - 0.01, -D / 2 + 0.01, Hh - 0.02, bevel=0.004)
    box("black_glass", -0.05, -D / 2 - 0.009, Hh - 0.1, 0.12, -D / 2, Hh - 0.05, bevel=0.002)
    o = cyl("steel", 0, 0, 0, 0.025, 0.028, n=24, bevel=0.004)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0.2, -D / 2, Hh - 0.075)))
    if not dryer:
        box("white_gloss", -W / 2 + 0.03, -D / 2 - 0.008, Hh - 0.12, -0.1, -D / 2, Hh - 0.03, bevel=0.003)  # cajetín de detergente
    else:
        box("white_gloss", -W / 2 + 0.03, -D / 2 - 0.008, Hh - 0.12, -0.1, -D / 2, Hh - 0.03, bevel=0.003)  # depósito de condensación
    # puerta: aro cromado + cristal
    zc = 0.42
    o = cyl("steel", 0, 0, 0, 0.05, 0.215, n=40, bevel=0.012)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0, -D / 2 + 0.005, zc)))
    o = cyl("black_glass" if dryer else "glass", 0, 0, 0, 0.055, 0.165, n=40)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0, -D / 2 + 0.0, zc)))
    if not dryer:
        o = cyl("charcoal", 0, 0, 0, 0.01, 0.15, n=32)
        xform(o, rx=math.radians(90))
        o.data.transform(Matrix.Translation((0, -D / 2 + 0.06, zc)))
    box("pump_grey", -W / 2 + 0.04, -D / 2 - 0.004, 0.05, -W / 2 + 0.16, -D / 2, 0.13, bevel=0.003)  # tapa del filtro
    finish(name)


def heat_pump_tower():
    """Torre interior de aerotermia con depósito de ACS integrado (tipo uniTOWER): 0,60 × 0,70 × 1,88."""
    W, D, Hh = 0.6, 0.7, 1.88
    box("white_gloss", -W / 2, -D / 2, 0.03, W / 2, D / 2, Hh, bevel=0.03, segs=4)
    box("charcoal", -W / 2 + 0.04, -D / 2 + 0.04, 0, W / 2 - 0.04, D / 2 - 0.04, 0.03)
    # banda superior gris con pantalla y mando
    box("pump_grey", -W / 2 + 0.005, -D / 2 - 0.004, Hh - 0.42, W / 2 - 0.005, -D / 2 + 0.02, Hh - 0.02, bevel=0.01)
    box("white_gloss", -0.2, -D / 2 - 0.01, Hh - 0.36, 0.2, -D / 2, Hh - 0.2, bevel=0.01)
    box("black_glass", -0.14, -D / 2 - 0.016, Hh - 0.33, 0.03, -D / 2 - 0.008, Hh - 0.23, bevel=0.003)
    o = cyl("steel", 0, 0, 0, 0.02, 0.03, n=24)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0.1, -D / 2 - 0.01, Hh - 0.28)))
    # aro decorativo verde (indicador)
    o = cyl("pipe_green", 0, 0, 0, 0.004, 0.04, 0.035, n=32)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0.2, -D / 2 - 0.002, 1.0)))
    # tuberías de salida por arriba
    for i, (x, m) in enumerate([(-0.18, "pipe_black"), (-0.08, "pipe_black"), (0.06, "pipe_green"), (0.16, "pipe_green")]):
        cyl(m, x, D / 2 - 0.12, Hh - 0.02, 2.65, 0.022 if m == "pipe_green" else 0.035, n=14)
    finish("heat_pump_tower")


def install_wall():
    """Pared técnica (según la foto de referencia): módulo hidráulico, colector de suelo radiante con grupo
    de bombas, vaso de expansión, tuberías verdes (PPR) y negras aisladas, centralita. 1,20 × 0,35 m."""
    W = 1.2
    yb = 0.17  # muro en +Y
    # módulo hidráulico (caja blanca)
    box("white_gloss", 0.02, yb - 0.22, 1.25, 0.47, yb, 1.95, bevel=0.012, segs=3)
    box("black_glass", 0.06, yb - 0.226, 1.68, 0.2, yb - 0.22, 1.76)
    # centralita de control
    box("white_gloss", -0.32, yb - 0.08, 1.35, -0.12, yb, 1.55, bevel=0.006)
    box("black_glass", -0.29, yb - 0.084, 1.45, -0.15, yb - 0.08, 1.52)
    for i in range(3):
        cyl("pex_blue" if i == 1 else "led", -0.27 + i * 0.05, yb - 0.085, 1.39, 1.4, 0.006, n=8)
    # colector de suelo radiante: barras de latón con salidas y circuitos
    for z, m in ((0.82, "pex_red"), (1.0, "pex_blue")):
        o = cyl("brass", 0, 0, 0, 1, 0.022, n=16)
        xform(o, ry=math.radians(90))
        o.data.transform(Matrix.Scale(0.62, 4, Vector((1, 0, 0))))
        o.data.transform(Matrix.Translation((-0.6 + 0.02, yb - 0.1, z)))
        for k in range(7):
            x = -0.55 + k * 0.08
            cyl("brass", x, yb - 0.1, z - 0.06, z, 0.012, n=10)
            cyl(m, x + (0.02 if m == "pex_blue" else -0.02), yb - 0.1 + (0.02 if m == "pex_blue" else 0), 0.0, z - 0.06, 0.009, n=8)
    # grupo de bombas de circulación (cuerpo gris, cabeza roja/negra)
    for x in (-0.48, -0.28):
        cyl("brass", x, yb - 0.1, 1.0, 1.3, 0.016, n=10)
        o = cyl("pump_grey", 0, 0, 0, 0.11, 0.05, n=20, bevel=0.006)
        xform(o, rx=math.radians(90))
        o.data.transform(Matrix.Translation((x, yb - 0.04, 1.18)))
        o = cyl("red_paint", 0, 0, 0, 0.03, 0.045, n=20)
        xform(o, rx=math.radians(90))
        o.data.transform(Matrix.Translation((x, yb - 0.15, 1.18)))
        cyl("pipe_black", x, yb - 0.1, 1.3, 2.65, 0.035, n=14)
    # vaso de expansión rojo
    sphere("red_paint", 0.42, yb - 0.17, 0.95, 0.16, sz=1.3)
    cyl("brass", 0.42, yb - 0.17, 1.15, 1.28, 0.012, n=10)
    box("black_metal", 0.4, yb - 0.04, 0.85, 0.44, yb, 1.1)
    # tuberías verdes (PPR) con codos
    for x in (0.12, 0.22, 0.32):
        cyl("pipe_green", x, yb - 0.05, 1.95, 2.65, 0.02, n=12)
        cyl("pipe_green", x, yb - 0.05, 0.6, 1.25, 0.02, n=12)
    o = cyl("pipe_green", 0, 0, 0, 1, 0.02, n=12)
    xform(o, ry=math.radians(90))
    o.data.transform(Matrix.Scale(0.6, 4, Vector((1, 0, 0))))
    o.data.transform(Matrix.Translation((-0.1, yb - 0.05, 0.6)))
    for x in (0.12, 0.22, 0.32):
        sphere("pipe_green", x, yb - 0.05, 0.6, 0.026)
        sphere("pipe_green", x, yb - 0.05, 2.0, 0.026)
    # válvulas de corte con maneta roja
    for x, z in ((0.12, 1.1), (0.22, 1.1), (-0.48, 1.45), (-0.28, 1.45)):
        box("red_paint", x - 0.045, yb - 0.1, z - 0.01, x + 0.045, yb - 0.08, z + 0.01, bevel=0.004)
    # manómetro
    o = cyl("white_gloss", 0, 0, 0, 0.02, 0.035, n=20)
    xform(o, rx=math.radians(90))
    o.data.transform(Matrix.Translation((0.3, yb - 0.25, 1.55)))
    # canaleta eléctrica
    box("white_matte", -0.6, yb - 0.04, 2.3, W / 2, yb, 2.36)
    finish("install_wall")


def tv_wall():
    """Televisor de 65" colgado (1,45 × 0,84 × 0,03; centro a 1,30 m). Origen en el suelo, pantalla hacia −Y."""
    W, Hh, zc = 1.45, 0.835, 1.3
    box("black_metal", -W / 2, -0.03, zc - Hh / 2, W / 2, 0.0, zc + Hh / 2, bevel=0.004)
    box("black_glass", -W / 2 + 0.006, -0.0325, zc - Hh / 2 + 0.006, W / 2 - 0.006, -0.03, zc + Hh / 2 - 0.006)
    box("black_metal", -0.2, 0.0, zc - 0.2, 0.2, 0.06, zc + 0.2)  # soporte de pared
    box("black_metal", -0.06, -0.034, zc - Hh / 2 - 0.004, 0.06, -0.028, zc - Hh / 2 + 0.004)
    finish("tv_wall")

builders = [
    sofa_l, coffee_table, sideboard, floor_lamp, pendant, dining_table, dining_chair, stool,
    kitchen_run, peninsula, nightstand, desk, wc, bidet, vanity, shower, bathtub, towel_rail,
    lounger, parasol, outdoor_table, outdoor_chair, bbq, car,
    walkin_closet, heat_pump_tower, install_wall, tv_wall,
]
for b in builders:
    b()
rug("rug_living", 2.4, 1.7)
rug("rug_bed", 2.2, 1.5, "wool")
bed("bed_160", 1.6, 2.0)
bed("bed_135", 1.35, 1.9, head=0.95)
wardrobe("wardrobe_280", 2.8)
wardrobe("wardrobe_180", 1.8, doors=3)
wardrobe("closet_163", 1.63, D=0.52, Hh=2.5, doors=2)
wardrobe("closet_116", 1.16, D=0.52, Hh=2.5, doors=2)
wardrobe("storage_182", 1.82, D=0.36, Hh=2.5, doors=3)
planter("planter_long", 1.2, 0.4, 0.45)
planter("planter_cube", 0.5, 0.5, 0.5)
front_loader("washer")
front_loader("dryer", dryer=True)

# extensión de material para el coche
MATS.setdefault("car_paint", mat("car_paint"))

for ob in bpy.context.scene.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=False, export_apply=True, export_yup=True,
    export_texcoords=True, export_normals=True, export_materials="EXPORT", export_cameras=False, export_lights=False,
    # compresión Draco en la propia exportación (el decodificador se sirve desde public/draco/, sin CDN)
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
)
if META:
    with open(META, "w", encoding="utf-8") as f:
        json.dump(ITEMS, f, indent=1, sort_keys=True)
print(f"[build_furniture] {len(ITEMS)} piezas -> {OUT}")
