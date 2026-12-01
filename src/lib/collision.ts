import {
  BBQ_PATIO, FRONT, GATE, HEDGE_NORTH, HOUSE_FFL, IVY_PATH, LOW_WALL_PATH, NEIGHBOURS, NEIGHBOUR_WALL, OAK, POOL, POOL_DECK, SHED, type V2,
} from '../data/site'
import { H, TERRACES, WALLS, type Rect } from '../data/house'
import { FURNITURE, GARDEN_ITEMS, footprint, isCar } from '../data/furniture'
import { houseToSite, insidePolygon } from './geo'
import { groundY, toY } from './terrain'

/** Obstáculo lineal (segmento) en planta (u, v) */
type Seg = [V2, V2]

const rectSegs = (u0: number, v0: number, u1: number, v1: number): Seg[] => [
  [[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]],
]
const houseRectSegs = (r: Rect) => {
  const [a, b] = [houseToSite(r[0], r[1]), houseToSite(r[2], r[3])]
  return rectSegs(a[0], a[1], b[0], b[1])
}
const pathSegs = (p: V2[]): Seg[] => p.slice(1).map((q, i) => [p[i], q] as Seg)

/** Punto del frente (portal) a una coordenada v */
export const frontPoint = (v: number): V2 => {
  const t = (v - FRONT.a[1]) / (FRONT.b[1] - FRONT.a[1])
  return [FRONT.a[0] + (FRONT.b[0] - FRONT.a[0]) * t, v]
}

function buildStatic(): Seg[] {
  const segs: Seg[] = []
  // Muros de la vivienda (troceados por los huecos de paso)
  for (const w of WALLS) {
    // huecos de paso: en las correderas solo la mitad abierta (la hoja móvil está corrida sobre la fija)
    const passes = (w.openings ?? []).filter((o) => o.sill < 0.1)
      .map((o) => (o.kind === 'slider' ? { ...o, a: o.a + (o.b - o.a) / 2 + 0.11 } : o))
      .sort((a, b) => a.a - b.a)
    let cur = w.from
    const pieces: [number, number][] = []
    for (const o of passes) { if (o.a > cur) pieces.push([cur, o.a]); cur = o.b }
    if (cur < w.to) pieces.push([cur, w.to])
    for (const [a, b] of pieces) {
      const r: Rect = w.axis === 'x' ? [a, w.at, b, w.at + w.thickness] : [w.at, a, w.at + w.thickness, b]
      segs.push(...houseRectSegs(r))
    }
  }
  // Mobiliario sólido
  for (const f of FURNITURE) if (f.solid) segs.push(...houseRectSegs(shrink(footprint(f))))
  for (const f of GARDEN_ITEMS) if (f.solid && !isCar(f)) { const r = shrink(footprint(f)); segs.push(...rectSegs(r[0], r[1], r[2], r[3])) }
  // Pilares de la terraza cubierta
  segs.push(...houseRectSegs([-2.5, 0.0, -2.32, 0.18]), ...houseRectSegs([-2.5, 5.22, -2.32, 5.4]))
  // Vaso de la piscina
  segs.push(...rectSegs(POOL.u0, POOL.v0, POOL.u1, POOL.v1))
  // Caseto (girado, paralelo al lindero oeste)
  segs.push(...pathSegs([...shedCorners(), shedCorners()[0]]))
  // Seto norte (cara sur del seto)
  const hv = HEDGE_NORTH.vCenter + HEDGE_NORTH.thickness / 2
  segs.push([[HEDGE_NORTH.u0, hv], [HEDGE_NORTH.u1, hv]])
  segs.push([[HEDGE_NORTH.u0, hv - HEDGE_NORTH.thickness], [HEDGE_NORTH.u1, hv - HEDGE_NORTH.thickness]])
  // Murete oeste/sur y hiedra del chaflán
  segs.push(...pathSegs(LOW_WALL_PATH), ...pathSegs(IVY_PATH))
  // Frente: muro a ambos lados del portal
  segs.push([frontPoint(-0.07), frontPoint(GATE.v0)], [frontPoint(GATE.v1), frontPoint(6.69)])
  // Edificaciones vecinas
  for (const n of NEIGHBOURS) segs.push(...pathSegs([...n.corners, n.corners[0]]))
  segs.push(...pathSegs(NEIGHBOUR_WALL))
  return segs
}

/** Las piezas de mobiliario se reducen 4 cm por lado: se puede rozar sin atascarse */
const shrink = (r: Rect): Rect => [r[0] + 0.04, r[1] + 0.04, r[2] - 0.04, r[3] - 0.04]

/** Esquinas del caseto en la parcela (rectángulo girado alrededor de su centro) */
export function shedCorners(): V2[] {
  const cu = (SHED.u0 + SHED.u1) / 2, cv = (SHED.v0 + SHED.v1) / 2, c = Math.cos(SHED.rot), s = Math.sin(SHED.rot)
  return ([[SHED.u0, SHED.v0], [SHED.u1, SHED.v0], [SHED.u1, SHED.v1], [SHED.u0, SHED.v1]] as V2[])
    .map(([u, v]) => [cu + (u - cu) * c - (v - cv) * s, cv + (u - cu) * s + (v - cv) * c] as V2)
}

let CAR_SEGS: Seg[] | null = null
const carSegs = () => (CAR_SEGS ??= GARDEN_ITEMS.filter(isCar).flatMap((f) => { const r = footprint(f); return rectSegs(r[0], r[1], r[2], r[3]) }))

let STATIC: Seg[] | null = null
const CIRCLES: { c: V2; r: number }[] = [{ c: [OAK.u, OAK.v], r: 0.45 }]

/**
 * Resuelve la colisión de un círculo (radio r) contra todos los obstáculos.
 * Modifica y devuelve la posición.
 */
export function resolveCollisions(p: V2, r: number, gateOpen: boolean, cars = false): V2 {
  if (!STATIC) STATIC = buildStatic()
  let segs = gateOpen ? STATIC : [...STATIC, [frontPoint(GATE.v0), frontPoint(GATE.v1)] as Seg]
  if (cars) segs = [...segs, ...carSegs()]
  let [x, y] = p
  for (let iter = 0; iter < 4; iter++) {
    for (const [a, b] of segs) {
      const minX = Math.min(a[0], b[0]) - r, maxX = Math.max(a[0], b[0]) + r
      const minY = Math.min(a[1], b[1]) - r, maxY = Math.max(a[1], b[1]) + r
      if (x < minX || x > maxX || y < minY || y > maxY) continue
      const dx = b[0] - a[0], dy = b[1] - a[1]
      const l2 = dx * dx + dy * dy || 1e-9
      let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2
      t = Math.max(0, Math.min(1, t))
      const cx = a[0] + t * dx, cy = a[1] + t * dy
      const ox = x - cx, oy = y - cy
      const d = Math.hypot(ox, oy)
      if (d < r && d > 1e-6) { x = cx + (ox / d) * r; y = cy + (oy / d) * r }
    }
    for (const c of CIRCLES) {
      const ox = x - c.c[0], oy = y - c.c[1], d = Math.hypot(ox, oy), R = c.r + r
      if (d < R && d > 1e-6) { x = c.c[0] + (ox / d) * R; y = c.c[1] + (oy / d) * R }
    }
  }
  // límites del recorrido
  x = Math.max(-40, Math.min(110, x)); y = Math.max(-45, Math.min(60, y))
  return [x, y]
}

const inHouseRect = (u: number, v: number, r: Rect) => {
  const a = houseToSite(r[0], r[1]), b = houseToSite(r[2], r[3])
  return u >= a[0] && u <= b[0] && v >= a[1] && v <= b[1]
}

/** Altura (y de escena) de la superficie pisable en (u, v) */
export function floorY(u: number, v: number): number {
  const ffl = toY(HOUSE_FFL)
  if (inHouseRect(u, v, [0, 0, H.length, H.depth]) || inHouseRect(u, v, [H.wingX0, H.depth, H.wingX1, H.wingDepth])) return ffl
  if (inHouseRect(u, v, TERRACES.covered) || inHouseRect(u, v, TERRACES.uncovered) || inHouseRect(u, v, TERRACES.entrance))
    return ffl + TERRACES.level
  if (u >= POOL_DECK.u0 && u <= POOL_DECK.u1 && v >= POOL_DECK.v0 && v <= POOL_DECK.v1)
    return groundY((POOL_DECK.u0 + POOL_DECK.u1) / 2, (POOL_DECK.v0 + POOL_DECK.v1) / 2) + POOL_DECK.height
  if (u >= BBQ_PATIO.u0 && u <= BBQ_PATIO.u1 && v >= BBQ_PATIO.v0 && v <= BBQ_PATIO.v1)
    return bbqLevel()
  return groundY(u, v)
}

export const isIndoors = (u: number, v: number) =>
  inHouseRect(u, v, [0.3, 0.3, H.length - 0.3, H.depth - 0.3]) || inHouseRect(u, v, [H.wingX0 + 0.3, H.depth - 0.3, H.wingX1 - 0.3, H.wingDepth - 0.3])

export { insidePolygon }

/** Cota (y de escena) del patio de la barbacoa: plano, a la altura del terreno en su centro */
export const bbqLevel = () => groundY((BBQ_PATIO.u0 + BBQ_PATIO.u1) / 2, (BBQ_PATIO.v0 + BBQ_PATIO.v1) / 2) + BBQ_PATIO.height
