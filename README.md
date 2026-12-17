# FINCA SADA · Recorrido 3D

Recreación tridimensional interactiva, en el navegador, de una finca de 657 m² en Sada (A Coruña) y de la vivienda modular que se va a construir en ella: fachada de paneles de hormigón y un interior cálido de madera.

Se puede recorrer a pie desde la carretera: cruzar el portal, pasear por el jardín, la barbacoa y la piscina, rodear la casa, entrar y visitar cada estancia (salón-cocina, vestíbulo, distribuidor, dos baños, vestidor, lavandería con las instalaciones y tres dormitorios). También hay vista orbital, vista aérea, planta 3D en sección y luz de mañana, mediodía, atardecer y noche.

![Vista general](docs/screenshots/17-orbita.jpg)

| | |
|---|---|
| ![Entrada de la finca](docs/screenshots/01-vial.jpg) | ![Barbacoa](docs/screenshots/06-barbacoa.jpg) |
| ![Piscina](docs/screenshots/08-piscina.jpg) | ![Fachada sur](docs/screenshots/09-fachada-sur.jpg) |
| ![Salón](docs/screenshots/10-salon.jpg) | ![Dormitorio principal](docs/screenshots/13-dormitorio.jpg) |
| ![Planta 3D](docs/screenshots/18-planta.jpg) | ![Noche](docs/screenshots/19-noche-fachada-sur.jpg) |

## Qué es real y qué es propuesta

| Categoría | Elementos | Fuente |
|---|---|---|
| **Real** | Forma y superficie de la parcela; relieve; seto de cipreses norte; murete y malla sur; muro del frente; carballo; vial; edificaciones vecinas | Catastro, levantamiento topográfico, fotografías y Street View |
| **Proyecto** | Vivienda (19,44 × 5,40 m + ala de dormitorios) y su posición en la parcela, distribución con 3 dormitorios, vestidor y lavandería, huecos, terraza cubierta, rocho, materiales | Anteproyecto Addomo, «Plano II modificado» (dic. 2026), y memoria de calidades |
| **Propuesta** | Piscina 8 × 4 m más allá del carballo, zona de barbacoa, adoquín gris, portal corredero, caseto de madera transversal al fondo, césped nuevo, mobiliario y decoración | Decisiones del propietario y de este modelo |

Las alturas de la vivienda son **supuestos** (no hay sección todavía). Todas las medidas y decisiones están en [docs/](docs/).

## Controles

| Modo | Cómo |
|---|---|
| **Caminar** | Clic en la escena para mirar con el ratón (`Esc` lo suelta) o arrastrar · `W` avanzar · `S` retroceder · `A`/`D` desplazarse · `Q`/`E` o flechas para girar · `Mayús` para correr. Velocidad regulable en el panel. El portal y las puertas se abren al acercarte. En móvil: joystick + arrastrar |
| **Órbita** | Arrastra para girar · rueda para acercar · botón derecho para desplazar |
| **Aérea** | Vista cenital de toda la finca |
| **Planta 3D** | Quita la cubierta y corta los muros a media altura para ver todas las estancias |
| **Plano** | Clic en el plano de la esquina inferior izquierda para ir caminando a ese punto |
| **Vistas** | Entrada, aparcamiento, fachadas, jardín, barbacoa, pérgola, piscina, salón, cocina, vestíbulo, lavandería, vestidor y los tres dormitorios · luz de mañana, mediodía, atardecer y noche · mostrar u ocultar cubierta, entorno, coches y luces |

## Instalación y uso

Requisitos: [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install        # instalar dependencias
npm run dev        # servidor de desarrollo → http://localhost:5173
npm run build      # versión de producción en dist/
npm run preview    # probar la versión de producción en local
npm run models     # regenerar los modelos con Blender → public/models (ver docs/tools.md)
```

### Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube el proyecto (rama `main`).
2. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada push a `main` ejecuta [.github/workflows/deploy.yml](.github/workflows/deploy.yml), que compila y publica la web.

Vite usa `base: './'` (rutas relativas), así que la web funciona bajo cualquier nombre de repositorio sin cambiar la configuración.

## Cómo está construido

- **Vite + React 19 + TypeScript**, **Three.js** con **React Three Fiber** y **Drei**.
- **Geometría paramétrica**: el terreno, la casa, los linderos, la piscina y el caseto se generan por código a partir de ficheros de datos con las medidas reales. Si el plano cambia, se cambian números en `src/data/` y se recarga.
- **Mobiliario modelado en Blender** por script (biseles, cojines, edredones, sanitarios, cocina, barbacoa) y modelos CC0 de Poly Haven, exportados a GLB, comprimidos con meshopt y validados con el validador de Khronos.
- **Materiales PBR** con texturas CC0 a escala real (UV en metros) y técnicas anti-repetición en césped y prados.
- **Iluminación**: cielo HDRI girado para que su sol coincida con el sol direccional calculado para Sada en cada momento del día, con sombras.
- **Postproceso**: oclusión ambiental (N8AO), bloom suave, mapeo tonal AgX, SMAA y viñeteado. Modo noche con iluminación interior y de jardín.
- **Vegetación**: carballo y arbolado cercano generados con ez-tree; arbolado lejano como impostores; seto y hiedra con tarjetas de hojas instanciadas; césped con hojas instanciadas que se mueven con el viento.
- **Navegación**: primera persona con ratón capturado, aceleración suave y colisiones por subpasos contra muros, mobiliario, seto, murete, portal, coches y edificios; órbita, vista aérea y planta 3D; transiciones animadas entre vistas.

### Estructura

```
src/
  data/          site.ts (parcela, relieve, jardín, entorno) · house.ts (muros, huecos, estancias)
                 furniture.ts (mobiliario) · views.ts (cámaras predefinidas)
  lib/           geo (coordenadas, sol) · terrain (cotas) · collision · builder (geometría) · materials
  models/
    terrain/     Terrain (césped, prados, adoquín, pasaderas) · GrassField (hojas de césped)
    site/        Boundaries (seto, murete, malla, muro del frente, portal) · Foliage
    house/       House (estructura, fachada, cubierta, techo) · Openings (carpinterías, puertas) · Interior · Furnishings (modelos GLB)
    garden/      Pool · Shed (caseto) · Trees (carballo y arbolado)
    environment/ Environment (vial, tendido, casas vecinas)
  scene/         Lighting · Effects · SiteLights (jardín, noche, sección)
  controls/      CameraRig (caminar, órbita, aérea, transiciones)
  ui/            Landing · Hud · Minimap
public/          textures/ · hdri/ · models/ (furniture.glb, props.glb) · CREDITS.md
blender/         scripts/ (build_furniture.py, build_props.py, export_glb.py) · scenes/
docs/            descripción, medidas, decisiones, cambios pendientes, capturas
tools/           capture.mjs (capturas y errores) · nav-test.mjs (navegación) · measure-rooms.mjs (medidas en la escena) · models.mjs (cadena Blender)
```

### Herramientas de prueba

Con el servidor de desarrollo en marcha (`npx vite --port 5199`), y Microsoft Edge o Chrome instalados:

```bash
node tools/capture.mjs http://127.0.0.1:5199/ docs/screenshots   # capturas de todas las vistas + errores de consola
node tools/nav-test.mjs http://127.0.0.1:5199/                   # portal, puertas, corredera, colisiones, dormitorios y modos
node tools/measure-rooms.mjs http://127.0.0.1:5199/              # mide las estancias en la escena y las compara con el plano
node tools/stress-test.mjs http://127.0.0.1:5199/                # cambia de luz y de vista repetidamente: tirones, errores y pérdidas de contexto
```

## Privacidad

El repositorio **no incluye** la referencia catastral, la dirección, las coordenadas, los planos originales, las fotografías de la finca ni las imágenes de referencia de Addomo. Están en la carpeta local `reference/`, excluida por `.gitignore`. El modelo usa coordenadas locales en metros, sin georreferencia.

## Créditos

Texturas, cielos y modelos CC0 de ambientCG y Poly Haven; mobiliario modelado en Blender; generador de árboles ez-tree (MIT). Detalle en [public/CREDITS.md](public/CREDITS.md). Estilo arquitectónico inspirado en las viviendas de Addomo Arquitectura Modular; este proyecto no está afiliado a la empresa.
