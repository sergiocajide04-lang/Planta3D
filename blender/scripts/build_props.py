"""Descarga modelos CC0 de Poly Haven, los normaliza en Blender y los exporta como biblioteca GLB.

    blender -b --python blender/scripts/build_props.py -- blender/out/props.glb src/data/props-models.json

- Caché de descargas en blender/cache/polyhaven/ (no se sube al repositorio).
- Cada modelo queda como un objeto raíz con su nombre, origen en el centro de la huella y z = 0 en el suelo.
- Las texturas se reducen después a 1024 px WebP (tools/models.mjs optimize).
"""
import sys, os, json, urllib.request
import bpy
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0]
META = argv[1] if len(argv) > 1 else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CACHE = os.path.join(ROOT, "blender", "cache", "polyhaven")
UA = {"User-Agent": "finca-3d-pipeline"}

# id Poly Haven → (nombre en la biblioteca, escala a una altura objetivo en m o None)
ASSETS = {
    "potted_plant_01": ("plant_ficus", 1.15),
    "potted_plant_02": ("plant_monstera", 0.75),
    "potted_plant_04": ("plant_aloe", None),
    "ceramic_vase_01": ("vase", None),
    "wicker_basket_01": ("basket", None),
    "modern_arm_chair_01": ("armchair", None),
}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()


def download(aid):
    d = os.path.join(CACHE, aid)
    gltf = os.path.join(d, aid + ".gltf")
    if os.path.exists(gltf):
        return gltf
    os.makedirs(d, exist_ok=True)
    files = json.loads(get(f"https://api.polyhaven.com/files/{aid}"))
    g = files["gltf"]["1k"]["gltf"]
    with open(gltf, "wb") as f:
        f.write(get(g["url"]))
    for rel, inc in g.get("include", {}).items():
        p = os.path.normpath(os.path.join(d, rel))
        if not p.startswith(d):  # rutas fuera de la carpeta: se ignoran
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb") as f:
            f.write(get(inc["url"]))
    return gltf


bpy.ops.wm.read_factory_settings(use_empty=True)
meta = {}
for aid, (name, target_h) in ASSETS.items():
    path = download(aid)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    # hornear transformaciones en la malla y unir en un único objeto
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.data = o.data.copy()
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    a = meshes[0]
    if len(meshes) > 1:
        with bpy.context.temp_override(active_object=a, selected_editable_objects=meshes, object=a, selected_objects=meshes):
            bpy.ops.object.join()
    a.name = name
    a.data.name = name
    me = a.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    s = 1.0
    if target_h:
        s = target_h / (max(zs) - min(zs))
    me.transform(Matrix.Scale(s, 4) @ Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
    meta[name] = {
        "w": round((max(xs) - min(xs)) * s, 3), "d": round((max(ys) - min(ys)) * s, 3),
        "h": round((max(zs) - min(zs)) * s, 3), "z0": 0, "source": f"Poly Haven · {aid} (CC0)",
    }
    print("[props]", name, meta[name])

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True,
                          export_image_format="AUTO", export_cameras=False, export_lights=False)
if META:
    with open(META, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1, sort_keys=True)
