import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  FRONT_WALL_HEIGHT, GATE, HEDGE_NORTH, IVY_PATH, LOW_WALL, LOW_WALL_PATH, PRIVACY_SCREEN, type V2,
} from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { useMats } from '../../lib/materials'
import { groundY } from '../../lib/terrain'
import { frontPoint } from '../../lib/collision'
import { useStore } from '../../state/store'
import { buildMass, cardInstances } from './Foliage'

/** Textura procedimental de bloque de hormigón (40 × 20 cm) con juntas */
function blockTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#8f8e8a'; g.fillRect(0, 0, 512, 256)
  for (let row = 0; row < 2; row++) for (let col = -1; col < 3; col++) {
    const x = col * 256 + (row % 2) * 128, y = row * 128
    const t = 128 + Math.floor(Math.random() * 30)
    g.fillStyle = `rgb(${t},${t - 2},${t - 6})`; g.fillRect(x + 4, y + 4, 248, 120)
    for (let k = 0; k < 900; k++) {
      const v = t + (Math.random() - 0.5) * 40
      g.fillStyle = `rgba(${v},${v},${v - 4},0.35)`
      g.fillRect(x + 4 + Math.random() * 248, y + 4 + Math.random() * 120, 2, 2)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.repeat.set(1 / 0.8, 1 / 0.4)
  tex.anisotropy = 8
  return tex
}

/** Murete de bloque escalonado + malla de simple torsión + postes */
function buildLowWall() {
  const wall = new GeoBuilder(), posts = new GeoBuilder()
  const fence: number[] = [], fuv: number[] = []
  const screen = new GeoBuilder()
  for (let i = 0; i < LOW_WALL_PATH.length - 1; i++) {
    const a = LOW_WALL_PATH[i], b = LOW_WALL_PATH[i + 1]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0])
    const n = Math.max(1, Math.ceil(len / 2.4))
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, tm = (t0 + t1) / 2
      const u = a[0] + (b[0] - a[0]) * tm, v = a[1] + (b[1] - a[1]) * tm
      const y = groundY(u, v)
      const top = y + LOW_WALL.height
      const l = (len / n) + 0.01
      wall.orientedBox(u, (top + y - 0.3) / 2, v, l, top - (y - 0.3), LOW_WALL.thickness, ang)
      // malla
      const ua = a[0] + (b[0] - a[0]) * t0, va = a[1] + (b[1] - a[1]) * t0
      const ub = a[0] + (b[0] - a[0]) * t1, vb = a[1] + (b[1] - a[1]) * t1
      const y0 = top, y1 = top + LOW_WALL.fenceHeight
      fence.push(ua, y0, va, ub, y0, vb, ub, y1, vb, ua, y0, va, ub, y1, vb, ua, y1, va)
      const d0 = (len * t0), d1 = (len * t1)
      fuv.push(d0, 0, d1, 0, d1, LOW_WALL.fenceHeight, d0, 0, d1, LOW_WALL.fenceHeight, d0, LOW_WALL.fenceHeight)
      // malla de ocultación (renovada) en el tramo sur indicado
      if (i === 1 && u > PRIVACY_SCREEN.u0 && u < PRIVACY_SCREEN.u1) {
        const off = 0.03
        const nx = Math.sin(ang) * off, nz = -Math.cos(ang) * off
        screen.orientedBox(u + nx, y0 + (LOW_WALL.fenceHeight - 0.05) / 2, v + nz, l, LOW_WALL.fenceHeight - 0.05, 0.02, ang)
      }
      // poste
      posts.orientedBox(ua, top + LOW_WALL.fenceHeight / 2, va, 0.05, LOW_WALL.fenceHeight + 0.05, 0.05, ang)
      // alambre tensor superior
      posts.orientedBox(u, y1 - 0.02, v, l, 0.012, 0.012, ang)
    }
  }
  const f = new THREE.BufferGeometry()
  f.setAttribute('position', new THREE.Float32BufferAttribute(fence, 3))
  f.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2))
  f.computeVertexNormals()
  return { wall: wall.build(), posts: posts.build(), fence: f, screen: screen.build() }
}

/** Muro blanco del frente (dos tramos a los lados del portal) con hornacina de contadores */
function buildFrontWall() {
  const w = new GeoBuilder(), cap = new GeoBuilder(), dark = new GeoBuilder()
  const piece = (v0: number, v1: number) => {
    const n = Math.max(1, Math.ceil((v1 - v0) / 1.2))
    for (let k = 0; k < n; k++) {
      const va = v0 + ((v1 - v0) * k) / n, vb = v0 + ((v1 - v0) * (k + 1)) / n
      const [ua] = frontPoint(va), [ub] = frontPoint(vb)
      const u = (ua + ub) / 2, v = (va + vb) / 2
      const y = Math.max(groundY(u - 0.4, v), groundY(u + 0.6, v))
      const ang = Math.atan2(vb - va, ub - ua)
      w.orientedBox(u, y - 0.25 + (FRONT_WALL_HEIGHT + 0.25) / 2, v, Math.hypot(ub - ua, vb - va) + 0.005, FRONT_WALL_HEIGHT + 0.25, 0.25, ang)
      cap.orientedBox(u, y + FRONT_WALL_HEIGHT + 0.03, v, Math.hypot(ub - ua, vb - va) + 0.005, 0.06, 0.3, ang)
    }
  }
  piece(-0.07, GATE.v0)
  piece(GATE.v1, 6.69)
  // pilares del portal
  for (const v of [GATE.v0 - 0.15, GATE.v1 + 0.15]) {
    const [u] = frontPoint(v)
    const y = groundY(u + 0.5, v)
    w.box(u - 0.15, y - 0.2, v - 0.15, u + 0.15, y + FRONT_WALL_HEIGHT + 0.15, v + 0.15)
    cap.box(u - 0.18, y + FRONT_WALL_HEIGHT + 0.15, v - 0.18, u + 0.18, y + FRONT_WALL_HEIGHT + 0.2, v + 0.18)
  }
  // hornacina de contadores y buzón (cara exterior)
  // (en el tramo sur del muro, fuera del hueco del portal)
  const vn = GATE.v1 + 1.1
  const [un] = frontPoint(vn)
  const yn = groundY(un + 0.6, vn)
  dark.box(un + 0.12, yn + 0.45, vn, un + 0.135, yn + 1.25, vn + 1.0)
  dark.box(un + 0.12, yn + 1.0, vn + 1.3, un + 0.2, yn + 1.3, vn + 1.7)
  return { wall: w.build(), cap: cap.build(), dark: dark.build() }
}

/** Portal corredero: bastidor de aluminio antracita + lamas verticales de pino */
function Gate() {
  const m = useMats()
  const ref = useRef<THREE.Group>(null)
  const setGateOpen = useStore((s) => s.setGateOpen)
  const width = GATE.v1 - GATE.v0
  const geo = useMemo(() => {
    const frame = new GeoBuilder(), slats = new GeoBuilder(true)
    const H = GATE.height
    frame.box(-0.03, 0.06, 0, 0.03, 0.12, width) // travesaño inferior
    frame.box(-0.03, H - 0.06, 0, 0.03, H, width)
    frame.box(-0.03, 0.06, 0, 0.03, H, 0.06)
    frame.box(-0.03, 0.06, width - 0.06, 0.03, H, width)
    for (let z = 0.09; z < width - 0.09; z += 0.115) {
      const t = 0.9 + Math.random() * 0.2
      slats.box(-0.022, 0.12, z, 0.022, H - 0.06, z + 0.085, { uvOffset: [Math.random() * 3, Math.random() * 3], color: new THREE.Color(t, t, t) })
    }
    return { frame: frame.build(), slats: slats.build() }
  }, [width])
  const base = useMemo(() => {
    const [u] = frontPoint((GATE.v0 + GATE.v1) / 2)
    return { u: u - 0.32, y: groundY(u - 0.5, (GATE.v0 + GATE.v1) / 2) + 0.03 }
  }, [])
  const state = useRef({ open: 0, last: false })
  useFrame(({ camera, gl, clock }, dt) => {
    const near = Math.hypot(camera.position.x - base.u, camera.position.z - (GATE.v0 + GATE.v1) / 2) < 11
    const want = near || useStore.getState().mode !== 'walk'
    const s = state.current
    const prev = s.open
    s.open = THREE.MathUtils.damp(s.open, want ? 1 : 0, 1.6, dt)
    // la hoja se mueve: refrescar las sombras estáticas como mucho 4 veces por segundo
    if (Math.abs(s.open - prev) > 1e-3 && clock.elapsedTime - shadowT > 0.25) { shadowT = clock.elapsedTime; gl.shadowMap.needsUpdate = true }
    if (ref.current) ref.current.position.z = GATE.v0 + s.open * (width - 0.15) // la hoja corre hacia el sur, tras el muro
    const isOpen = s.open > 0.85
    if (isOpen !== s.last) { s.last = isOpen; setGateOpen(isOpen) }
  })
  return (
    <group ref={ref} position={[base.u, base.y, GATE.v0]} name="portal-corredero">
      <mesh geometry={geo.frame} material={m.anthracite} castShadow receiveShadow />
      <mesh geometry={geo.slats} material={m.cladding} castShadow receiveShadow />
    </group>
  )
}

export function Boundaries() {
  const m = useMats()
  const blockMat = useMemo(() => new THREE.MeshStandardMaterial({ map: blockTexture(), roughness: 0.95, normalMap: m.concrete.normalMap }), [m])
  const low = useMemo(buildLowWall, [])
  const front = useMemo(buildFrontWall, [])
  const hedge = useMemo(() => {
    const H = HEDGE_NORTH
    const path: V2[] = [[H.u0, H.vCenter], [H.u1, H.vCenter]]
    const mass = buildMass({ path, baseY: (u, v) => groundY(u, v + 0.8) - 0.05, height: H.height, thickness: H.thickness, seed: 5, cardsPerM2: 26, cardSize: [0.42, 0.42], roundTop: 0.35 })
    return { core: mass.core, cards: cardInstances(mass.cards, m.pineLeaf) }
  }, [m])
  const ivy = useMemo(() => {
    const mass = buildMass({ path: IVY_PATH, baseY: (u, v) => groundY(u, v), height: 1.75, thickness: 0.85, seed: 9, cardsPerM2: 48, cardSize: [0.3, 0.3], roundTop: 0.3 })
    return { core: mass.core, cards: cardInstances(mass.cards, m.ivyLeaf) }
  }, [m])
  const ivyCore = useMemo(() => { const c = m.moss.clone(); c.color = new THREE.Color(0.22, 0.32, 0.18); return c }, [m])
  const hedgeCore = useMemo(() => { const c = m.moss.clone(); c.color = new THREE.Color(0.2, 0.3, 0.17); return c }, [m])
  const screenMat = useMemo(() => { const c = m.moss.clone(); c.color = new THREE.Color(0.42, 0.56, 0.38); return c }, [m])
  return (
    <group name="linderos">
      <mesh geometry={hedge.core} material={hedgeCore} castShadow receiveShadow name="seto-cipres" />
      <primitive object={hedge.cards} />
      <mesh geometry={ivy.core} material={ivyCore} castShadow receiveShadow name="hiedra" />
      <primitive object={ivy.cards} />
      <mesh geometry={low.wall} material={blockMat} castShadow receiveShadow name="murete" />
      <mesh geometry={low.posts} material={m.galvanised} castShadow />
      <mesh geometry={low.fence} material={m.fence} castShadow name="malla" />
      <mesh geometry={low.screen} material={screenMat} castShadow receiveShadow name="malla-ocultacion" />
      <mesh geometry={front.wall} material={m.plaster} castShadow receiveShadow name="muro-frente" />
      <mesh geometry={front.cap} material={m.concrete} castShadow receiveShadow />
      <mesh geometry={front.dark} material={m.anthracite} />
      <Gate />
    </group>
  )
}

let shadowT = 0
