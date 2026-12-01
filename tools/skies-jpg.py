"""Convierte los cielos en bruto (public/sky/*.npy, de make_skies.py) a JPEG 2048 × 1024."""
import glob, os
import numpy as np
from PIL import Image
for f in glob.glob(os.path.join(os.path.dirname(__file__), "..", "public", "sky", "*.npy")):
    im = Image.fromarray(np.load(f)).resize((2048, 1024), Image.LANCZOS)
    im.save(f[:-4] + ".jpg", quality=88, optimize=True, progressive=True)
    os.remove(f)
    print("cielo", os.path.basename(f[:-4]) + ".jpg")
