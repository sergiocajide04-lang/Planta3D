import * as THREE from 'three'
import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { MODELS, type Placement } from '../../data/furniture'
import { useMats, type Mats } from '../../lib/materials'

const base = import.meta.env.BASE_URL
const URLS = { furniture: `${base}models/furniture.glb`, props: `${base}models/props.glb` }
/** Decodificador Draco servido desde la propia web (sin CDN): el mobiliario se exporta comprimido desde Blender */
const DRACO = `${base}draco/`

/** Material de la biblioteca de Blender (por nombre) → material PBR de la web */
function materialMap(m: Mats): Record<string, THREE.Material> {
  return {
    fabric: m.fabric, fabric_accent: m.fabricDark, oak: m.oakFurniture, white_matte: m.whiteMatte,
    white_gloss: m.whiteLacquer, quartz: m.quartz, steel: m.steel, black_metal: m.blackMetal,
    black_glass: m.tintedGlass, ceramic: m.ceramic, glass: m.glass, linen: m.linen, linen_grey: m.linenGrey,
    wool: m.rug, shell: m.whiteLacquer, granite: m.granite, granite_polished: m.granitePolished, teak: m.teak,
    sling: m.sling, aluminium: m.aluminium, emissive_warm: m.lampWarm, mirror: m.mirror, mattress: m.linen,
    concrete: m.concrete, soil: m.soil, rug: m.rug, charcoal: m.charcoal, car_paint: m.car,
  }
}

/** Plantilla de cada modelo, con materiales sustituidos y sombras activadas */
function useTemplates() {
  const m = useMats()
  const furn = useGLTF(URLS.furniture, DRACO, true)
  const props = useGLTF(URLS.props, false, true)
  return useMemo(() => {
    const map = materialMap(m)
    const out: Record<string, THREE.Object3D> = {}
    for (const lib of [furn.scene, props.scene]) {
      for (const child of lib.children) {
        // se conserva la transformación del nodo: con compresión meshopt incluye la escala de descuantización
        const t = new THREE.Group()
        t.add(child.clone(true))
        t.traverse((o) => {
          const mesh = o as THREE.Mesh
          if (!mesh.isMesh) return
          const name = (mesh.material as THREE.Material).name
          const rep = map[name]
          if (rep) mesh.material = rep
          else if (lib === props.scene) {
            const mm = mesh.material as THREE.MeshStandardMaterial
            mm.envMapIntensity = 1
            if (mm.map) mm.map.anisotropy = 8
          }
          const transparent = (mesh.material as THREE.Material).transparent
          mesh.castShadow = !transparent && name !== 'rug' && name !== 'wool'
          mesh.receiveShadow = true
        })
        out[child.name] = t
      }
    }
    return out
  }, [m, furn, props])
}

/** Coloca piezas de mobiliario (coordenadas del grupo padre). `floor(x, z)` da la altura de apoyo. */
export function Furnishings({ items, floor, visible = true }: { items: Placement[]; floor?: (x: number, z: number) => number; visible?: boolean }) {
  const tpl = useTemplates()
  const nodes = useMemo(() => items.map((p, i) => {
    const t = tpl[p.model]
    if (!t || !MODELS[p.model]) return null
    const o = t.clone(true)
    const y = (floor ? floor(p.x, p.z) : 0) + (p.y ?? 0)
    o.position.set(p.x, y, p.z)
    o.rotation.set(0, p.rot ?? 0, 0)
    o.name = `${p.model}-${i}`
    return o
  }).filter(Boolean) as THREE.Object3D[], [items, tpl, floor])
  return (
    <group name="mobiliario" visible={visible}>
      {nodes.map((o) => <primitive key={o.name} object={o} />)}
    </group>
  )
}

useGLTF.preload(URLS.furniture, DRACO, true)
useGLTF.preload(URLS.props, false, true)
