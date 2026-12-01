import {
  BASE_ELEVATION, CONTOURS, PARCEL, PLATFORMS, ROAD_CENTER, ROAD_WIDTH, SCENE_CENTER, type V2,
} from '../data/site'
import { clamp, distToSegment, fbm, insidePolygon, lerp, noise2, smoothPolyline, smoothstep } from './geo'

/**
 * Cota natural interpolada entre las curvas 43 / 44 / 45 del plano topográfico.
 * Devuelve cota absoluta (m).
 */
function naturalElevation(u: number, v: number) {
  const vv = clamp(v, -8, 18)
  const a = CONTOURS.c43.a + CONTOURS.c43.b * vv
  const b = CONTOURS.c44.a + CONTOURS.c44.b * vv
  const c = CONTOURS.c45.a + CONTOURS.c45.b * vv
  let h: number
  if (u <= b) h = 43 + (u - a) / (b - a)
  else if (u <= c) h = 44 + (u - b) / (c - b)
  else h = 45 + (u - c) * 0.025
  return h
}

/** Relieve lejano: lomas suaves que crecen con la distancia (contexto paisajístico) */
function hills(u: number, v: number) {
  const d = Math.hypot(u - SCENE_CENTER[0], v - SCENE_CENTER[1])
  const k = smoothstep(70, 420, d)
  if (k <= 0) return 0
  return k * (fbm(u * 0.0045 + 3.1, v * 0.0045 - 1.7, 4) * 34 + 9) + smoothstep(250, 700, d) * 25
}

/* ---------- Vial ---------- */
const ROAD_PTS: V2[] = smoothPolyline(ROAD_CENTER, 1)
const ROAD_H: number[] = (() => {
  const raw = ROAD_PTS.map(([u, v]) => naturalElevation(u, v) + hills(u, v) + 0.12)
  // suavizado longitudinal
  return raw.map((_, i) => {
    let s = 0, n = 0
    for (let k = -6; k <= 6; k++) { const j = i + k; if (j >= 0 && j < raw.length) { s += raw[j]; n++ } }
    return s / n
  })
})()

export function roadInfo(u: number, v: number) {
  let best = { d: Infinity, h: 0, i: 0 }
  for (let i = 0; i < ROAD_PTS.length - 1; i++) {
    const a = ROAD_PTS[i], b = ROAD_PTS[i + 1]
    if (Math.abs(a[1] - v) > 40 && Math.abs(b[1] - v) > 40) continue
    const r = distToSegment([u, v], a, b)
    if (r.d < best.d) best = { d: r.d, h: lerp(ROAD_H[i], ROAD_H[i + 1], r.t), i }
  }
  return best
}
export const roadPolyline = () => ROAD_PTS
export const roadHeights = () => ROAD_H

/**
 * COTA DEL TERRENO TERMINADO (m absolutos).
 * Incluye: curvas del topográfico + explanaciones (vivienda, piscina, caseto) + vial + lomas lejanas.
 */
export function elevation(u: number, v: number) {
  let h = naturalElevation(u, v)
  // microrrelieve muy suave (césped nuevo, terreno nivelado)
  h += noise2(u * 0.35, v * 0.35) * 0.025
  for (const p of PLATFORMS) {
    const dx = Math.max(p.u0 - u, 0, u - p.u1)
    const dz = Math.max(p.v0 - v, 0, v - p.v1)
    const w = 1 - smoothstep(0, p.falloff, Math.hypot(dx, dz))
    if (w > 0) h = lerp(h, p.level, w)
  }
  h += hills(u, v)
  if (!insidePolygon([u, v], PARCEL)) {
    const r = roadInfo(u, v)
    const half = ROAD_WIDTH / 2 + 0.5
    if (r.d < half + 4) h = lerp(h, r.h - 0.02, 1 - smoothstep(half, half + 4, r.d))
  }
  return h
}

/** Altura de escena (y) del terreno */
export const groundY = (u: number, v: number) => elevation(u, v) - BASE_ELEVATION
export const toY = (absElevation: number) => absElevation - BASE_ELEVATION
