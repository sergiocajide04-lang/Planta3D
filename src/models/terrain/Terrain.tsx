import * as THREE from 'three'
import { useMemo } from 'react'
import { BBQ_PATIO, PARCEL, PARKING_SPOTS, PAVING_RECTS, SCENE_CENTER, STEPPING_STONES, type V2 } from '../../data/site'
import { bbqLevel } from '../../lib/collision'
import { FOOTPRINT } from '../../data/house'
import { clipConvex, convexHull, houseToSite, rng } from '../../lib/geo'
import { groundY } from '../../lib/terrain'
import { GeoBuilder, heightGrid } from '../../lib/builder'
import { useMats } from '../../lib/materials'

const HULL = convexHull(PARCEL)

/** Malla de césped recortada exactamente al polígono de la parcela */
function buildLawn(step = 0.4) {
  const xs = PARCEL.map((p) => p[0]), zs = PARCEL.map((p) => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
  const pos: number[] = [], uv: number[] = []
  for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
    const cell: V2[] = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]]
    const poly = clipConvex(cell, HULL)
    if (poly.length < 3) continue
    for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) {
      pos.push(p[0], groundY(p[0], p[1]), p[1]); uv.push(p[0], -p[1])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const m = mergeVerts(g)
  m.computeVertexNormals()
  return m
}
function mergeVerts(g: THREE.BufferGeometry) {
  const p = g.attributes.position.array as Float32Array, t = g.attributes.uv.array as Float32Array
  const map = new Map<string, number>(), pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i < p.length / 3; i++) {
    const k = `${p[i * 3].toFixed(3)},${p[i * 3 + 2].toFixed(3)}`
    let j = map.get(k)
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); uv.push(t[i * 2], t[i * 2 + 1]) }
    idx.push(j)
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  out.setIndex(idx)
  return out
}

/** Terreno próximo (260 × 260 m, paso 1,25 m) con faldón perimetral */
function buildNear() {
  const half = 130, [cx, cz] = SCENE_CENTER
  const g = heightGrid(cx - half, cz - half, cx + half, cz + half, 1.25, (x, z) => groundY(x, z) - 0.015)
  // faldón: bajar el anillo exterior para ocultar juntas con el terreno lejano
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    if (Math.abs(x - cx) > half - 0.01 || Math.abs(z - cz) > half - 0.01) p.setY(i, p.getY(i) - 2)
  }
  g.computeVertexNormals()
  return g
}
function buildFar() {
  const half = 1400, [cx, cz] = SCENE_CENTER
  return heightGrid(cx - half, cz - half, cx + half, cz + half, 20, (x, z) => groundY(x, z) - 0.3)
}

const inHouse = (u: number, v: number) => FOOTPRINT.some((r) => {
  const a = houseToSite(r[0], r[1]), b = houseToSite(r[2], r[3])
  return u > a[0] && u < b[0] && v > a[1] && v < b[1]
})

function buildPaving() {
  const parts: THREE.BufferGeometry[] = []
  for (const r of PAVING_RECTS) {
    parts.push(heightGrid(r.u0, r.v0, r.u1, r.v1, 0.25, (x, z) => groundY(x, z) + 0.035, (x, z) => {
      const inside = clipConvex([[x - 0.01, z - 0.01], [x + 0.01, z - 0.01], [x + 0.01, z + 0.01], [x - 0.01, z + 0.01]], HULL).length > 2
      return inside && !inHouse(x, z)
    }))
  }
  return parts
}

/** Bordillos de hormigón en los bordes del pavimento que dan al césped */
function buildCurbs() {
  const b = new GeoBuilder()
  const run = (u0: number, v0: number, u1: number, v1: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 0.5))
    for (let i = 0; i < n; i++) {
      const ua = u0 + ((u1 - u0) * i) / n, ub = u0 + ((u1 - u0) * (i + 1)) / n
      const va = v0 + ((v1 - v0) * i) / n, vb = v0 + ((v1 - v0) * (i + 1)) / n
      const y = groundY((ua + ub) / 2, (va + vb) / 2)
      const w = 0.05
      b.box(Math.min(ua, ub) - (u0 === u1 ? w : 0), y - 0.1, Math.min(va, vb) - (v0 === v1 ? w : 0),
        Math.max(ua, ub) + (u0 === u1 ? w : 0), y + 0.06, Math.max(va, vb) + (v0 === v1 ? w : 0))
    }
  }
  run(43.6, 0.95, 43.6, 3.0) // camino: testero oeste
  run(43.6, 0.95, 49.0, 0.95) // camino: borde junto al seto
  run(52.4, 9.7, 58.4, 9.7) // explanada: borde sur hacia el jardín
  run(52.4, 8.38, 52.4, 9.7)
  return b.build()
}

/** Llagas oscuras que marcan las plazas de aparcamiento */
function buildParkingMarks() {
  const b = new GeoBuilder()
  for (const s of PARKING_SPOTS) {
    const edges: [number, number, number, number][] = [
      [s.u0, s.v0, s.u1, s.v0], [s.u1, s.v0, s.u1, s.v1], [s.u0, s.v1, s.u1, s.v1], [s.u0, s.v0, s.u0, s.v1],
    ]
    for (const [a, c, d, e] of edges) {
      const horiz = c === e
      const n = Math.ceil(Math.hypot(d - a, e - c) / 0.5)
      for (let i = 0; i < n; i++) {
        const u = a + ((d - a) * (i + 0.5)) / n, v = c + ((e - c) * (i + 0.5)) / n
        const y = groundY(u, v) + 0.037
        const l = Math.hypot(d - a, e - c) / n / 2
        if (horiz) b.box(u - l, y, v - 0.05, u + l, y + 0.004, v + 0.05, { skip: ['ny'] })
        else b.box(u - 0.05, y, v - l, u + 0.05, y + 0.004, v + l, { skip: ['ny'] })
      }
    }
  }
  return b.build()
}

/** Patio de la barbacoa: losas de granito de 60 × 40 a junta corrida */
function buildPatio() {
  const b = new GeoBuilder(true)
  const r = rng(17)
  const y = bbqLevel()
  const { u0, u1, v0, v1 } = BBQ_PATIO
  let row = 0
  for (let v = v0; v < v1 - 0.01; v += 0.6, row++) {
    for (let u = u0 - (row % 2) * 0.3; u < u1 - 0.01; u += 0.6) {
      const a = Math.max(u, u0), c = Math.min(u + 0.6, u1), e = Math.min(v + 0.6, v1)
      const tone = 0.88 + r() * 0.16
      b.box(a + 0.005, y - 0.12, v + 0.005, c - 0.005, y, e - 0.005, { uvOffset: [r() * 7, r() * 7], color: new THREE.Color(tone, tone * 0.99, tone * 0.97), skip: ['ny'] })
    }
  }
  return b.build()
}

function buildStones() {
  const b = new GeoBuilder(true)
  const r = rng(7)
  for (const [u, v] of STEPPING_STONES) {
    const y = groundY(u, v) + 0.02
    const tone = 0.92 + r() * 0.12
    b.orientedBox(u, y - 0.03, v, 0.45, 0.08, 0.75, (r() - 0.5) * 0.12, { uvOffset: [r() * 5, r() * 5], color: new THREE.Color(tone, tone, tone) })
  }
  return b.build()
}

export function Terrain() {
  const m = useMats()
  const lawn = useMemo(() => buildLawn(), [])
  const near = useMemo(() => buildNear(), [])
  const far = useMemo(() => buildFar(), [])
  const paving = useMemo(() => buildPaving(), [])
  const curbs = useMemo(() => buildCurbs(), [])
  const marks = useMemo(() => buildParkingMarks(), [])
  const stones = useMemo(() => buildStones(), [])
  const patio = useMemo(() => buildPatio(), [])
  const patioMat = m.graniteSlab
  const stoneMat = useMemo(() => { const s = m.concreteSlab.clone(); s.vertexColors = true; s.color = new THREE.Color(0.78, 0.74, 0.68); return s }, [m])
  return (
    <group name="terreno">
      <mesh geometry={lawn} material={m.lawn} receiveShadow name="cesped" />
      <mesh geometry={near} material={m.meadow} receiveShadow name="terreno-proximo" />
      <mesh geometry={far} material={m.meadowFar} name="terreno-lejano" />
      {paving.map((g, i) => <mesh key={i} geometry={g} material={m.paving} receiveShadow name="adoquin" />)}
      <mesh geometry={curbs} material={m.concrete} receiveShadow castShadow name="bordillos" />
      <mesh geometry={marks} material={m.pavingDark} receiveShadow name="plazas" />
      <mesh geometry={stones} material={stoneMat} receiveShadow castShadow name="pasaderas" />
      <mesh geometry={patio} material={patioMat} receiveShadow name="patio-barbacoa" />
    </group>
  )
}
