"""Exporta la escena .blend abierta a GLB para la web.

Uso (sin abrir la interfaz):
    blender -b escena.blend --python blender/scripts/export_glb.py -- salida.glb

- Aplica modificadores, exporta materiales PBR (Principled BSDF), normales y UV.
- Solo exporta objetos visibles en render; ignora las colecciones cuyo nombre empiece por "_".
- La optimización (meshopt, texturas WebP, tamaño) la hace después tools/models.mjs.
"""
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if not argv:
    raise SystemExit("Falta la ruta de salida: -- salida.glb")
out = argv[0]

# Ocultar colecciones auxiliares (_ref, _borrador...)
for col in bpy.data.collections:
    if col.name.startswith("_"):
        col.hide_render = True

for obj in bpy.context.scene.objects:
    obj.select_set(not obj.hide_render and obj.visible_get())

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_tangents=False,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_cameras=False,
    export_lights=False,
    export_animations=True,
)
print(f"[export_glb] OK -> {out}")
