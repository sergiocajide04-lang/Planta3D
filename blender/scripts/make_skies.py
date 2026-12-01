"""Prepara los cielos para la web a partir de HDRI equirectangulares (Poly Haven, CC0).

    blender -b --python blender/scripts/make_skies.py -- blender/sky-src public

Por cada <nombre>.hdr genera:
- public/hdri/<nombre>.hdr  — 1024 × 512, solo para la iluminación (PMREM): se procesa 4 veces más rápido
- public/sky/<nombre>.jpg   — 2048 × 1024, fondo visible; el navegador lo decodifica sin bloquear la página
  (Blender deja <nombre>.npy y tools/skies-jpg.py lo convierte a JPEG)
"""
import sys, os
import bpy
import numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
os.makedirs(os.path.join(OUT, "hdri"), exist_ok=True)
os.makedirs(os.path.join(OUT, "sky"), exist_ok=True)
for f in sorted(os.listdir(SRC)):
    if not f.endswith(".hdr"):
        continue
    name = f[:-4]
    img = bpy.data.images.load(os.path.join(SRC, f))
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    # fondo LDR: exposición + curva suave (evita recortar el cielo) + sRGB
    exposure = 0.55 if "noche" not in name else 0.9
    rgb = 1.0 - np.exp(-px[..., :3] * exposure)
    srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.clip(rgb, 0, 1), 1 / 2.4) - 0.055)
    # se guarda en bruto (8 bits) y tools/skies-jpg.py lo comprime a JPEG 2048 × 1024
    raw = (np.clip(srgb[::-1], 0, 1) * 255 + 0.5).astype(np.uint8)  # Blender guarda las filas de abajo arriba
    np.save(os.path.join(OUT, "sky", name + ".npy"), raw)
    # HDR reducido para la iluminación
    img.scale(1024, 512)
    img.filepath_raw = os.path.join(OUT, "hdri", name + ".hdr")
    img.file_format = "HDR"
    img.save()
    print("[skies]", name)
