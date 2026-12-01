# Herramientas y cadena de modelos

## Estado del entorno (1 dic 2026)

| Herramienta | Estado | Uso |
|---|---|---|
| Node.js 24.19 · npm 11.17 | Instalado | Desarrollo y compilación |
| three 0.187 · @react-three/fiber 9.8 · drei 10.7 · postprocessing 6.39 | Instalado | Visor 3D en el navegador |
| @gltf-transform/cli 4.5 | Instalado (dev) | Optimiza GLB: meshopt, texturas WebP, tamaño máximo 1024 px |
| gltf-validator (Khronos) | Instalado (dev) | Comprueba que cada GLB es válido antes de publicarlo |
| Python 3.12 · Git 2.55 · winget | Instalado | Utilidades |
| Blender 4.5.10 LTS | Instalado y en uso (sin interfaz, por script) | Mobiliario, cocina, baños, barbacoa, exterior y coche (`build_furniture.py`); preparación de modelos CC0 (`build_props.py`) |

## Instalar Blender

En una terminal (PowerShell):

```powershell
winget install --id BlenderFoundation.Blender.LTS.4.5 -e
```

Windows pedirá permiso de administrador: acepta. También se puede descargar el instalador desde https://www.blender.org/download/lts/.
Comprobación: `npm.cmd run blender:which` debe mostrar la ruta de `blender.exe`. Si se instala en otra carpeta, define la variable `BLENDER` con esa ruta.

## Flujo de trabajo

```
blender/scripts/build_*.py ─┐
blender/scenes/*.blend ──export──▶ blender/out/*.glb ──optimize──▶ public/models/*.glb ──▶ web (useGLTF)
```

| Comando | Qué hace |
|---|---|
| `npm run models:export` | Ejecuta cada `blender/scripts/build_*.py` (genera `<nombre>.glb` y `src/data/<nombre>-models.json` con las medidas de cada pieza) y exporta cada `.blend` de `blender/scenes/` |
| `npm run models:optimize` | Comprime geometría (meshopt) y texturas (WebP) |
| `npm run models:validate` | Valida los GLB con el validador oficial de Khronos |
| `npm run models` | Las tres cosas seguidas |
| `npm run skies` | Cielos: HDR de 1k para la iluminación y JPEG para el fondo, desde `blender/sky-src/*.hdr` (Poly Haven, no se suben al repositorio) |

- Las colecciones de Blender cuyo nombre empieza por `_` (referencias, borradores) no se exportan.
- Materiales: usar *Principled BSDF* (se traduce directamente a PBR glTF).
- Escala: 1 unidad = 1 m, igual que el resto del modelo.
- Compresión **meshopt** y no Draco: su decodificador va dentro de three, sin depender de servidores externos, y funciona en GitHub Pages.
- `blender/out/` y `blender/cache/` no se suben al repositorio; `public/models/` sí.
- Optimización sin fusionar piezas ni materiales (`--join/--palette/--instance/--flatten false`): la web coloca cada pieza por nombre y sustituye sus materiales por los PBR del proyecto.
