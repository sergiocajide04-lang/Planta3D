import * as THREE from 'three'
import { useMemo } from 'react'
import { BASE_ELEVATION, NEIGHBOURS, NEIGHBOUR_WALL, ROAD_WIDTH, SCENE_CENTER, type Neighbour, type V2 } from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { rng } from '../../lib/geo'
import { useMats } from '../../lib/materials'
import { groundY, roadHeights, roadPolyline } from '../../lib/terrain'
import { useStore } from '../../state/store'
import { buildMass, cardInstances } from '../site/Foliage'

/* ======================= VIAL ======================= */
function buildRoad() {
  const pts = roadPolyline(), hs = roadHeights()
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const lines = new GeoBuilder()
  let dist = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
    const nx = -dz / l, nz = dx / l
    if (i > 0) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    const y = hs[i] - BASE_ELEVATION + 0.012
    const half = ROAD_WIDTH / 2
    pos.push(pts[i][0] + nx * half, y, pts[i][1] + nz * half, pts[i][0] - nx * half, y, pts[i][1] - nz * half)
    uv.push(half, dist, -half, dist)
    if (i > 0) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    // bordillo bajo de hormigón en el lado de las fincas (sin marcas viales: Street View)
    if (i > 0) {
      const p0 = pts[i - 1], seg = Math.hypot(pts[i][0] - p0[0], pts[i][1] - p0[1])
      const mx = (pts[i][0] + p0[0]) / 2, mz = (pts[i][1] + p0[1]) / 2
      lines.orientedBox(mx - nx * (half + 0.08), y - 0.02, mz - nz * (half + 0.08), seg + 0.02, 0.1, 0.16, Math.atan2(dz, dx), {})
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return { road: g, lines: lines.build() }
}

/* ======================= POSTES Y TENDIDO ======================= */
function buildPower() {
  const pts = roadPolyline(), hs = roadHeights()
  const poles = new GeoBuilder()
  const cables: THREE.BufferGeometry[] = []
  const tops: THREE.Vector3[] = []
  for (let i = 8; i < pts.length - 8; i += 34) {
    const a = pts[i - 1], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
    const u = pts[i][0] + (dz / l) * 3.4, v = pts[i][1] - (dx / l) * 3.4
    const y = groundY(u, v)
    poles.box(u - 0.11, y - 0.5, v - 0.11, u + 0.11, y + 8.5, v + 0.11)
    poles.box(u - 0.7, y + 8.1, v - 0.06, u + 0.7, y + 8.22, v + 0.06)
    tops.push(new THREE.Vector3(u, y + 8.3, v))
    void hs
  }
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-0.6, 0, 0.6]) {
    const a = tops[i].clone().add(new THREE.Vector3(off, 0, 0)), b = tops[i + 1].clone().add(new THREE.Vector3(off, 0, 0))
    const mid = a.clone().lerp(b, 0.5); mid.y -= 0.9
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
    cables.push(new THREE.TubeGeometry(curve, 16, 0.009, 4, false))
  }
  return { poles: poles.build(), cables }
}

/* ======================= EDIFICACIONES VECINAS ======================= */
/** Rectángulo orientado a partir de 4 esquinas aproximadas */
function orientedRect(c: V2[]) {
  const cx = c.reduce((s, p) => s + p[0], 0) / 4, cz = c.reduce((s, p) => s + p[1], 0) / 4
  const e1 = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), e2 = Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])
  const e3 = Math.hypot(c[3][0] - c[2][0], c[3][1] - c[2][1]), e4 = Math.hypot(c[0][0] - c[3][0], c[0][1] - c[3][1])
  const L = (e1 + e3) / 2, W = (e2 + e4) / 2
  const ang = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0])
  return L >= W ? { cx, cz, L, W, ang } : { cx, cz, L: W, W: L, ang: ang + Math.PI / 2 }
}

/** Cubierta (dos o cuatro aguas, con vuelo) en coordenadas locales, luego transformada */
function pitchedRoof(b: GeoBuilder, gable: GeoBuilder | null, cx: number, y: number, cz: number, L: number, W: number, ang: number,
  type: 'gable' | 'hip', pitchDeg = 27, overhang = 0.45) {
  const l = L / 2 + overhang, w = W / 2 + overhang, h = Math.tan((pitchDeg * Math.PI) / 180) * w
  const r = type === 'gable' ? l : Math.max(0, l - w)
  const c = Math.cos(ang), s = Math.sin(ang)
  const T = (x: number, yy: number, z: number): THREE.Vector3Tuple => [cx + x * c - z * s, yy, cz + x * s + z * c]
  const tri = (bb: GeoBuilder, p: THREE.Vector3Tuple[], uvs: [number, number][]) => bb.quad([p[0], p[1], p[2], p[2]], [0, 1, 0], [uvs[0], uvs[1], uvs[2], uvs[2]])
  const sl = Math.hypot(w, h)
  const A = T(-l, y, -w), B = T(l, y, -w), C = T(l, y, w), D = T(-l, y, w), R1 = T(-r, y + h, 0), R2 = T(r, y + h, 0)
  b.quad([D, C, R2, R1], [0, 0, 0], [[-l, 0], [l, 0], [r, sl], [-r, sl]])
  b.quad([B, A, R1, R2], [0, 0, 0], [[l, 0], [-l, 0], [-r, sl], [r, sl]])
  // cara inferior del alero (sofito)
  b.quad([C, D, R1, R2].map((p, i) => (i < 2 ? [p[0], p[1] - 0.12, p[2]] : [p[0], y - 0.12 + h * 0.15, p[2]]) as THREE.Vector3Tuple), [0, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]])
  if (type === 'hip') {
    tri(b, [A, D, R1], [[-w, 0], [w, 0], [0, sl]])
    tri(b, [C, B, R2], [[-w, 0], [w, 0], [0, sl]])
  } else if (gable) {
    // piñones (paramento de fachada hasta la cumbrera), retranqueados el vuelo
    const L2 = L / 2, W2 = W / 2, hh = Math.tan((pitchDeg * Math.PI) / 180) * W2
    for (const sx of [-1, 1]) {
      const p0 = T(sx * L2, y, -W2), p1 = T(sx * L2, y, W2), p2 = T(sx * L2, y + hh, 0)
      gable.quad(sx < 0 ? [p1, p0, p2, p2] : [p0, p1, p2, p2], [0, 0, 0], [[0, 0], [W, 0], [W2, hh], [W2, hh]])
    }
  }
  return h
}

function fixQuadNormals(g: THREE.BufferGeometry) { g.computeVertexNormals(); return g }

function buildNeighbours(list: Neighbour[], detail = true) {
  const walls: Record<string, GeoBuilder> = { 'white-green': new GeoBuilder(), render: new GeoBuilder(), stone: new GeoBuilder(), shed: new GeoBuilder() }
  const roofs = new GeoBuilder(), windows = new GeoBuilder(), frames = new GeoBuilder(), posts = new GeoBuilder()
  const trim = new GeoBuilder(), plinth = new GeoBuilder(), greenFrames = new GeoBuilder()
  for (const n of list) {
    const { cx, cz, L, W, ang } = orientedRect(n.corners)
    const y0 = Math.min(...n.corners.map(([u, v]) => groundY(u, v))) - 0.3
    const hFloor = 2.85, H = n.floors * hFloor + 0.45
    const c = Math.cos(ang), s = Math.sin(ang)
    const P = (x: number, z: number): [number, number] => [cx + x * c - z * s, cz + x * s + z * c]
    if (n.open) {
      for (const [px, pz] of [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2], [0, W / 2], [0, -W / 2]]) {
        const [x, z] = P(px, pz)
        posts.box(x - 0.14, y0, z - 0.14, x + 0.14, y0 + 2.7, z + 0.14)
      }
      pitchedRoof(roofs, null, cx, y0 + 2.7, cz, L, W, ang, 'hip', 16, 0.3)
      continue
    }
    const wallB = walls[n.style]
    wallB.orientedBox(cx, y0 + H / 2, cz, L, H, W, ang, {})
    if (n.style !== 'stone') plinth.orientedBox(cx, y0 + 0.4, cz, L + 0.05, 0.8, W + 0.05, ang, {}) // zócalo de granito
    const roofType = n.roof ?? 'hip'
    const pitch = roofType === 'gable' ? 30 : 26
    const rh = pitchedRoof(roofs, wallB, cx, y0 + H, cz, L, W, ang, roofType, pitch, 0.5)
    // imposta blanca bajo el alero
    trim.orientedBox(cx, y0 + H - 0.08, cz, L + 0.06, 0.16, W + 0.06, ang, {})
    if (n.chimney) {
      const [x, z] = P(-L * 0.28, W * 0.12)
      wallB.orientedBox(x, y0 + H + rh * 0.6, z, 0.6, rh * 1.2 + 1.2, 0.5, ang, {})
      trim.orientedBox(x, y0 + H + rh * 1.2 + 0.65, z, 0.72, 0.08, 0.62, ang, {})
    }
    if (!detail) {
      for (let f = 0; f < n.floors; f++) for (const side of [-1, 1]) {
        const nw = Math.max(1, Math.floor(L / 3))
        for (let i = 0; i < nw; i++) {
          const [x, z] = P(-L / 2 + (L * (i + 0.5)) / nw, side * (W / 2 + 0.01))
          windows.orientedBox(x, y0 + 0.45 + f * hFloor + 1.6, z, 1.0, 1.2, 0.04, ang, {})
        }
      }
      continue
    }
    const fr = n.style === 'white-green' ? greenFrames : frames
    const win = (x: number, z: number, y: number, w: number, h: number, alongX: boolean, door = false) => {
      const [px, pz] = P(x, z)
      const ww = alongX ? w : 0.05, dd = alongX ? 0.05 : w
      windows.orientedBox(px, y + h / 2, pz, ww, h, dd, ang, {})
      fr.orientedBox(px, y + h / 2, pz, alongX ? w + 0.1 : 0.03, h + 0.1, alongX ? 0.03 : w + 0.1, ang, {})
      fr.orientedBox(px, y + h / 2, pz, alongX ? 0.05 : 0.035, h, alongX ? 0.035 : 0.05, ang, {}) // parteluz
      if (!door) trim.orientedBox(px, y - 0.04, pz, alongX ? w + 0.16 : 0.1, 0.06, alongX ? 0.1 : w + 0.16, ang, {}) // vierteaguas
    }
    for (let f = 0; f < n.floors; f++) {
      const wy = y0 + 0.45 + f * hFloor + 0.95
      for (const side of [-1, 1]) {
        const nw = Math.max(1, Math.round(L / 3.2))
        for (let i = 0; i < nw; i++) {
          const x = -L / 2 + (L * (i + 0.5)) / nw
          const isDoor = f === 0 && side === 1 && i === Math.floor(nw / 2)
          if (isDoor) win(x, side * (W / 2 + 0.02), y0 + 0.5, 1.0, 2.15, true, true)
          else win(x, side * (W / 2 + 0.02), wy, 1.1, 1.25, true)
        }
      }
      for (const side of [-1, 1]) {
        const nw2 = Math.max(1, Math.round(W / 3.4))
        for (let i = 0; i < nw2; i++) win(side * (L / 2 + 0.02), -W / 2 + (W * (i + 0.5)) / nw2, wy, 0.9, 1.25, false)
      }
    }
    if (n.oculus && roofType === 'gable') {
      // óculo en el piñón hacia el vial (+x local más próximo al vial)
      const [px, pz] = P(L / 2 + 0.03, 0)
      windows.orientedBox(px, y0 + H + rh * 0.45, pz, 0.05, 0.5, 0.5, ang, {})
      greenFrames.orientedBox(px, y0 + H + rh * 0.45, pz, 0.03, 0.62, 0.62, ang, {})
    }
  }
  return {
    walls: Object.fromEntries(Object.entries(walls).map(([k, b]) => [k, fixQuadNormals(b.build())])),
    roofs: fixQuadNormals(roofs.build()), windows: windows.build(), frames: frames.build(), greenFrames: greenFrames.build(),
    posts: posts.build(), trim: trim.build(), plinth: plinth.build(),
  }
}

/** Muro blanco con pilares (vecino, junto al vial) */
function buildNeighbourWall() {
  const b = new GeoBuilder(), pil = new GeoBuilder()
  for (let i = 1; i < NEIGHBOUR_WALL.length; i++) {
    const [a, c] = [NEIGHBOUR_WALL[i - 1], NEIGHBOUR_WALL[i]]
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ang = Math.atan2(c[1] - a[1], c[0] - a[0])
    const n = Math.ceil(len / 2.6)
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = a[0] + (c[0] - a[0]) * t, v = a[1] + (c[1] - a[1]) * t, y = groundY(u, v)
      pil.orientedBox(u, y + 0.8, v, 0.3, 1.6, 0.3, ang, {})
    }
    const mu = (a[0] + c[0]) / 2, mv = (a[1] + c[1]) / 2, y = groundY(mu, mv)
    b.orientedBox(mu, y + 0.6, mv, len, 1.3, 0.18, ang, {})
  }
  return { wall: b.build(), pillars: pil.build() }
}

/** Casas dispersas de la parroquia (contexto lejano) */
function scatteredHouses(): Neighbour[] {
  const r = rng(99)
  const out: Neighbour[] = []
  const [cx, cz] = SCENE_CENTER
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = 140 + Math.pow(r(), 0.7) * 560
    const u = cx + Math.cos(a) * d, v = cz + Math.sin(a) * d
    if (u > -110 && u < 30 && v > -10 && v < 70) continue // zona de bosque inmediato
    const L = 8 + r() * 6, W = 7 + r() * 3, ang = r() * Math.PI
    const c = Math.cos(ang), s = Math.sin(ang)
    const corners: V2[] = [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]].map(([x, z]) => [u + x * c - z * s, v + x * s + z * c])
    out.push({ id: `c${i}`, corners, floors: r() < 0.55 ? 2 : 1, style: r() < 0.75 ? 'render' : 'stone', roof: r() < 0.55 ? 'gable' : 'hip' })
  }
  return out
}

/** Jardín de la vivienda vecina: seto de ciprés hacia el vial (Street View) */
function NeighbourGarden() {
  const m = useMats()
  const hedge = useMemo(() => {
    const mass = buildMass({ path: [[60.2, -0.6], [59.6, -6], [58.8, -12.5]], baseY: (u, v) => groundY(u - 1, v), height: 2.6, thickness: 1.0, seed: 13, cardsPerM2: 22, cardSize: [0.42, 0.42] })
    return { core: mass.core, cards: cardInstances(mass.cards, m.pineLeaf) }
  }, [m])
  return (
    <group name="jardin-vecino">
      <mesh geometry={hedge.core} material={m.moss} castShadow receiveShadow />
      <primitive object={hedge.cards} />
    </group>
  )
}

export function Surroundings() {
  const m = useMats()
  const show = useStore((s) => s.showContext)
  const road = useMemo(buildRoad, [])
  const power = useMemo(buildPower, [])
  const near = useMemo(() => buildNeighbours(NEIGHBOURS), [])
  const far = useMemo(() => buildNeighbours(scatteredHouses(), false), [])
  const nwall = useMemo(buildNeighbourWall, [])
  const wallMat: Record<string, THREE.Material> = { 'white-green': m.plaster, render: m.plasterWarm, stone: m.granite, shed: m.granite }
  return (
    <group name="entorno">
      <mesh geometry={road.road} material={m.asphalt} receiveShadow name="vial" />
      <mesh geometry={road.lines} material={m.concrete} receiveShadow castShadow name="bordillo" />
      <group visible={show}>
        <mesh geometry={power.poles} material={m.poleWood} castShadow />
        {power.cables.map((g, i) => <mesh key={i} geometry={g} material={m.cable} />)}
        {Object.entries(near.walls).map(([k, g]) => <mesh key={k} geometry={g} material={wallMat[k]} castShadow receiveShadow />)}
        <mesh geometry={near.roofs} material={m.roofTiles} castShadow receiveShadow />
        <mesh geometry={near.windows} material={m.darkWindow} />
        <mesh geometry={near.frames} material={m.whitePaint} />
        <mesh geometry={near.greenFrames} material={m.greenFrame} />
        <mesh geometry={near.trim} material={m.whitePaint} castShadow />
        <mesh geometry={near.plinth} material={m.granite} castShadow receiveShadow />
        <mesh geometry={near.posts} material={m.granite} castShadow />
        <mesh geometry={nwall.wall} material={m.plaster} castShadow receiveShadow name="muro-vecino" />
        <mesh geometry={nwall.pillars} material={m.concrete} castShadow receiveShadow />
        {Object.entries(far.walls).map(([k, g]) => <mesh key={k} geometry={g} material={wallMat[k]} />)}
        <mesh geometry={far.roofs} material={m.roofTiles} />
        <mesh geometry={far.windows} material={m.darkWindow} />
        <NeighbourGarden />
      </group>
    </group>
  )
}
