import * as THREE from 'three'
import { AXIS_U_AZIMUTH, HOUSE_ORIGIN, type V2 } from '../data/site'

export const DEG = Math.PI / 180

/** Vectores unitarios de los ejes u (x) y v (z) en coordenadas geográficas (Este, Norte) */
const uAz = AXIS_U_AZIMUTH * DEG
const vAz = (AXIS_U_AZIMUTH + 90) * DEG
const U_EN: V2 = [Math.sin(uAz), Math.cos(uAz)]
const V_EN: V2 = [Math.sin(vAz), Math.cos(vAz)]

/** Dirección (unitaria) hacia el sol en coordenadas de escena */
export function sunDirection(azimuthDeg: number, elevationDeg: number): THREE.Vector3 {
  const a = azimuthDeg * DEG
  const e = elevationDeg * DEG
  const E = Math.sin(a) * Math.cos(e)
  const N = Math.cos(a) * Math.cos(e)
  return new THREE.Vector3(E * U_EN[0] + N * U_EN[1], Math.sin(e), E * V_EN[0] + N * V_EN[1]).normalize()
}

/** Dirección del norte en la escena (para la brújula y el plano) */
export const NORTH_IN_SCENE = new THREE.Vector2(U_EN[1], V_EN[1]).normalize()

/** Coordenadas de la casa (x,z locales) → parcela (u,v) */
export const houseToSite = (x: number, z: number): V2 => [HOUSE_ORIGIN[0] + x, HOUSE_ORIGIN[1] + z]

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Generador pseudoaleatorio determinista (mulberry32) */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ruido de valor 2D suave (determinista) */
function hash2(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
export function noise2(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1)
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5, f = 1
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5 }
  return s
}

/** Punto dentro de polígono (par-impar) */
export function insidePolygon(p: V2, poly: V2[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Distancia de un punto a un segmento */
export function distToSegment(p: V2, a: V2, b: V2) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0
  t = clamp(t, 0, 1)
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1]
  return { d: Math.hypot(x, y), t }
}

/** Polilínea suavizada (Catmull-Rom) muestreada cada `step` metros */
export function smoothPolyline(pts: V2[], step = 1): V2[] {
  const curve = new THREE.CatmullRomCurve3(pts.map(([u, v]) => new THREE.Vector3(u, 0, v)), false, 'centripetal')
  const n = Math.max(2, Math.round(curve.getLength() / step))
  return curve.getSpacedPoints(n).map((p) => [p.x, p.z] as V2)
}

/** Recorta un polígono contra otro CONVEXO (Sutherland–Hodgman) */
export function clipConvex(subject: V2[], clip: V2[]): V2[] {
  let out = subject
  const ccw = signedArea(clip) > 0
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length]
    const inside = (p: V2) => {
      const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
      return ccw ? c >= 0 : c <= 0
    }
    const input = out
    out = []
    for (let j = 0; j < input.length; j++) {
      const cur = input[j], prev = input[(j + input.length - 1) % input.length]
      const ci = inside(cur), pi = inside(prev)
      if (ci) {
        if (!pi) out.push(intersect(prev, cur, a, b))
        out.push(cur)
      } else if (pi) out.push(intersect(prev, cur, a, b))
    }
  }
  return out
}
function intersect(p1: V2, p2: V2, a: V2, b: V2): V2 {
  const A1 = p2[1] - p1[1], B1 = p1[0] - p2[0], C1 = A1 * p1[0] + B1 * p1[1]
  const A2 = b[1] - a[1], B2 = a[0] - b[0], C2 = A2 * a[0] + B2 * a[1]
  const det = A1 * B2 - A2 * B1
  if (Math.abs(det) < 1e-12) return p2
  return [(B2 * C1 - B1 * C2) / det, (A1 * C2 - A2 * C1) / det]
}
export function signedArea(poly: V2[]) {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]
    s += x1 * y2 - x2 * y1
  }
  return s / 2
}
/** Envolvente convexa (monotone chain) */
export function convexHull(points: V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: V2[] = []
  for (const pt of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop(); lower.push(pt) }
  const upper: V2[] = []
  for (const pt of [...p].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop(); upper.push(pt) }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}
