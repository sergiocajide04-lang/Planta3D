import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { H, WALLS, type Opening, type WallDef } from '../../data/house'
import { HOUSE_FFL, HOUSE_ORIGIN } from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { useMats } from '../../lib/materials'
import { toY } from '../../lib/terrain'
import { useStore } from '../../state/store'
import { wallFrame } from './wallGeometry'

/** Sentido de apertura de las puertas interiores: [lado (+1/−1 hacia +z/+x), bisagra en 'a' o 'b'] */
const DOOR_SWING: Record<string, [1 | -1, 'a' | 'b'][]> = {
  'banos-S': [[-1, 'b'], [-1, 'b']],
  'distrib-S': [[1, 'b'], [1, 'a']],
  'ppal-W': [[1, 'a']],
}

const PROFILE = 0.055 // ancho de perfil de aluminio
const D0 = 0.13, D1 = 0.2 // profundidad del marco (desde la cara exterior)

function buildExteriorOpenings() {
  const frames = new GeoBuilder(), glass = new GeoBuilder(), reveals = new GeoBuilder(), sills = new GeoBuilder()
  const doorOuter = new GeoBuilder(true), doorInner = new GeoBuilder()
  for (const w of WALLS) {
    if (!w.exterior) continue
    const f = wallFrame(w)
    for (const o of w.openings ?? []) {
      const { a, b, sill, head } = o
      // recercado (cajeado) de aluminio antracita
      reveals.box(...boxOf(f.rect(a, a + 0.02, 0, D0), sill, head))
      reveals.box(...boxOf(f.rect(b - 0.02, b, 0, D0), sill, head))
      reveals.box(...boxOf(f.rect(a, b, 0, D0), head - 0.02, head + 0.0))
      if (sill > 0.05) sills.box(...boxOf(f.rect(a - 0.03, b + 0.03, -0.05, D0), sill - 0.035, sill))
      if (o.kind === 'entrance') continue
      const leaves = o.kind === 'slider' ? 2 : b - a > 1.4 ? 2 : 1
      const lw = (b - a) / leaves
      // marco perimetral
      const ring = (x0: number, x1: number, y0: number, y1: number, d0: number, d1: number) => {
        frames.box(...boxOf(f.rect(x0, x0 + PROFILE, d0, d1), y0, y1))
        frames.box(...boxOf(f.rect(x1 - PROFILE, x1, d0, d1), y0, y1))
        frames.box(...boxOf(f.rect(x0, x1, d0, d1), y0, y0 + PROFILE))
        frames.box(...boxOf(f.rect(x0, x1, d0, d1), y1 - PROFILE, y1))
        glass.box(...boxOf(f.rect(x0 + PROFILE, x1 - PROFILE, (d0 + d1) / 2 - 0.006, (d0 + d1) / 2 + 0.006), y0 + PROFILE, y1 - PROFILE))
      }
      if (o.kind === 'slider') {
        // hoja fija + hoja corredera abierta (solapada sobre la fija)
        ring(a, a + lw + 0.03, sill, head, D0, (D0 + D1) / 2)
        ring(a + 0.08, a + lw + 0.11, sill, head, (D0 + D1) / 2, D1)
        frames.box(...boxOf(f.rect(a, b, D0, D1), sill, sill + 0.02)) // carril
      } else {
        for (let i = 0; i < leaves; i++) ring(a + i * lw, a + (i + 1) * lw, sill, head, D0, D1)
      }
    }
  }
  return {
    frames: frames.build(), glass: glass.build(), reveals: reveals.build(), sills: sills.build(),
    doorOuter: doorOuter.build(), doorInner: doorInner.build(),
  }
}

function boxOf(r: [number, number, number, number], y0: number, y1: number): [number, number, number, number, number, number] {
  return [r[0], y0, r[1], r[2], y1, r[3]]
}

function buildInteriorDoors() {
  const lining = new GeoBuilder(), leaves = new GeoBuilder(), handles = new GeoBuilder()
  for (const w of WALLS) {
    if (w.exterior) continue
    const f = wallFrame(w)
    const swings = DOOR_SWING[w.id] ?? []
    let di = 0
    for (const o of (w.openings ?? []) as Opening[]) {
      const t = w.thickness
      // tapajuntas y precerco lacados en blanco
      lining.box(...boxOf(f.rect(o.a - 0.06, o.a, -0.012, t + 0.012), 0, o.head + 0.06))
      lining.box(...boxOf(f.rect(o.b, o.b + 0.06, -0.012, t + 0.012), 0, o.head + 0.06))
      lining.box(...boxOf(f.rect(o.a - 0.06, o.b + 0.06, -0.012, t + 0.012), o.head, o.head + 0.06))
      lining.box(...boxOf(f.rect(o.a, o.a + 0.015, 0, t), 0, o.head))
      lining.box(...boxOf(f.rect(o.b - 0.015, o.b, 0, t), 0, o.head))
      lining.box(...boxOf(f.rect(o.a, o.b, 0, t), o.head - 0.015, o.head))
      if (o.kind !== 'door') continue
      const [side, hinge] = swings[di++] ?? [1, 'a']
      const leafW = o.b - o.a - 0.04
      const hp = hinge === 'a' ? o.a + 0.02 : o.b - 0.02
      leafOpen(leaves, handles, w, hp, side, leafW, o.head - 0.02)
    }
  }
  return { lining: lining.build(), leaves: leaves.build(), handles: handles.build() }
}

/** Hoja abierta 90° hacia el lado indicado, con la bisagra en `hp` (coordenada a lo largo del muro) */
function leafOpen(leaves: GeoBuilder, handles: GeoBuilder, w: WallDef, hp: number, side: 1 | -1, lw: number, h: number) {
  const c = w.at + (side > 0 ? w.thickness : 0)
  const s0 = c, s1 = c + side * lw
  if (w.axis === 'x') {
    leaves.box(hp - 0.02, 0.01, Math.min(s0, s1), hp + 0.02, h, Math.max(s0, s1))
    handles.box(hp - 0.045, 1.02, s1 - side * 0.09, hp + 0.045, 1.04, s1 - side * 0.07)
  } else {
    leaves.box(Math.min(s0, s1), 0.01, hp - 0.02, Math.max(s0, s1), h, hp + 0.02)
    handles.box(s1 - side * 0.09, 1.02, hp - 0.045, s1 - side * 0.07, 1.04, hp + 0.045)
  }
}

/** Hueco de la puerta de entrada (muro norte), leído de los datos del plano */
const ENT = WALLS.find((w) => w.id === 'N')!.openings!.find((o) => o.kind === 'entrance')!

/** Puerta de entrada: hoja revestida de lamas de pino; se abre al acercarse */
function EntranceDoor() {
  const m = useMats()
  const ref = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const outer = new GeoBuilder(true), inner = new GeoBuilder(), steel = new GeoBuilder()
    const W = 0.98, Hh = H.doorHead - 0.02
    inner.box(0, 0.01, 0.025, W, Hh, 0.06)
    for (let x = 0.0; x < W - 0.01; x += 0.098) {
      const t = 0.9 + Math.random() * 0.2
      outer.box(x, 0.01, 0.0, Math.min(x + 0.088, W), Hh, 0.025, { color: new THREE.Color(t, t, t), uvOffset: [Math.random() * 3, 0] })
    }
    steel.box(W - 0.14, 0.55, -0.07, W - 0.11, 1.75, -0.04)
    steel.box(W - 0.14, 0.6, -0.04, W - 0.11, 0.63, 0.0)
    steel.box(W - 0.14, 1.67, -0.04, W - 0.11, 1.7, 0.0)
    return { outer: outer.build(), inner: inner.build(), steel: steel.build() }
  }, [])
  const ffl = toY(HOUSE_FFL)
  useFrame(({ camera }, dt) => {
    if (!ref.current) return
    const lx = camera.position.x - HOUSE_ORIGIN[0] - (ENT.a + ENT.b) / 2, lz = camera.position.z - HOUSE_ORIGIN[1] - 0.1
    const near = Math.hypot(lx, lz) < 2.6 && camera.position.y - ffl < 3 && useStore.getState().mode === 'walk'
    const target = near ? -1.5 : 0
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, target, 4, dt)
  })
  const clad = useMemo(() => { const c = m.cladding.clone(); return c }, [m])
  return (
    <group ref={ref} position={[ENT.a + 0.01, 0, 0.13]} name="puerta-entrada">
      <mesh geometry={geo.outer} material={clad} castShadow receiveShadow />
      <mesh geometry={geo.inner} material={m.whiteLacquer} castShadow receiveShadow />
      <mesh geometry={geo.steel} material={m.steel} />
    </group>
  )
}

function ExteriorLights() {
  const m = useMats()
  const lighting = useStore((s) => s.lighting)
  const lamp = useMemo(() => {
    const b = new GeoBuilder(), e = new GeoBuilder()
    for (const x of [ENT.a - 0.4, ENT.b + 0.35]) { b.box(x - 0.05, 1.95, -0.1, x + 0.05, 2.25, 0.0); e.box(x - 0.035, 1.94, -0.085, x + 0.035, 1.95, -0.015) }
    for (const z of [1.6, 3.8]) e.box(-1.3, H.ceiling - 0.012, z - 0.06, -1.18, H.ceiling - 0.002, z + 0.06)
    return { body: b.build(), emit: e.build() }
  }, [])
  const emit = useMemo(() => {
    const e = m.lampWarm.clone()
    return e
  }, [m])
  emit.emissiveIntensity = lighting === 'tarde' ? 6 : 0.4
  return (
    <group>
      <mesh geometry={lamp.body} material={m.anthracite} castShadow />
      <mesh geometry={lamp.emit} material={emit} />
    </group>
  )
}

export function Openings() {
  const m = useMats()
  const ext = useMemo(buildExteriorOpenings, [])
  const int = useMemo(buildInteriorDoors, [])
  return (
    <group name="carpinterias">
      <mesh geometry={ext.frames} material={m.anthracite} castShadow receiveShadow name="carpinteria-aluminio" />
      <mesh geometry={ext.reveals} material={m.anthracite} castShadow receiveShadow />
      <mesh geometry={ext.sills} material={m.anthracite} castShadow receiveShadow />
      <mesh geometry={ext.glass} material={m.glass} name="vidrio" renderOrder={2} />
      <mesh geometry={int.lining} material={m.whiteLacquer} castShadow receiveShadow />
      <mesh geometry={int.leaves} material={m.whiteLacquer} castShadow receiveShadow name="puertas-interiores" />
      <mesh geometry={int.handles} material={m.steel} />
      <EntranceDoor />
      <ExteriorLights />
    </group>
  )
}
