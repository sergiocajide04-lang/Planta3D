import type { Rect } from './house'
import { H } from './house'
import FURN_MODELS from './furniture-models.json'
import PROP_MODELS from './props-models.json'
import { BBQ_PATIO, PARKING_SPOTS, POOL_DECK } from './site'

/**
 * MOBILIARIO — piezas modeladas en Blender (blender/scripts/build_furniture.py) y modelos CC0 de
 * Poly Haven (build_props.py). La disposición sigue el mobiliario orientativo del plano de distribución.
 *
 * Coordenadas: centro de la pieza en planta. Interior y terrazas en coordenadas de la vivienda (x, z);
 * jardín en coordenadas de la parcela (u, v). rot (rad, eje vertical): 0 = el frente mira al sur (+z),
 * π/2 = al este, −π/2 = al oeste, π = al norte.
 */
export interface ModelInfo { w: number; d: number; h: number; z0: number }
export const MODELS: Record<string, ModelInfo & { lib: 'furniture' | 'props' }> = {
  ...Object.fromEntries(Object.entries(FURN_MODELS).map(([k, v]) => [k, { ...(v as ModelInfo), lib: 'furniture' as const }])),
  ...Object.fromEntries(Object.entries(PROP_MODELS).map(([k, v]) => [k, { ...(v as ModelInfo), lib: 'props' as const }])),
}

export interface Placement {
  model: string
  x: number
  z: number
  rot?: number
  /** altura de apoyo sobre el suelo (p. ej. objetos sobre un mueble) o, en colgantes, altura del techo */
  y?: number
  /** bloquea el paso en modo caminar */
  solid?: boolean
}

const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2

/** Rectángulo en planta (huella girada) de una pieza */
export function footprint(p: Placement): Rect {
  const m = MODELS[p.model]
  const q = Math.abs(Math.sin(p.rot ?? 0)) > 0.7
  const w = (q ? m.d : m.w) / 2, d = (q ? m.w : m.d) / 2
  return [p.x - w, p.z - d, p.x + w, p.z + d]
}

/** Pega una pieza a un paramento: devuelve el centro dado el borde (x o z) y el giro */
const wallX = (model: string, xWall: number, side: 1 | -1, rot: number) => {
  const m = MODELS[model]; const q = Math.abs(Math.sin(rot)) > 0.7
  return xWall + side * (q ? m.d : m.w) / 2
}
const wallZ = (model: string, zWall: number, side: 1 | -1, rot: number) => {
  const m = MODELS[model]; const q = Math.abs(Math.sin(rot)) > 0.7
  return zWall + side * (q ? m.w : m.d) / 2
}

const T = H.extWall // 0,32
const Pt = H.partition // 0,12

/* =================== INTERIOR (coordenadas de la vivienda) =================== */
export const FURNITURE: Placement[] = [
  /* ---- Cocina: frente en el muro norte (0,32–4,32) y península desde el muro oeste ---- */
  { model: 'kitchen_run', x: 2.32, z: wallZ('kitchen_run', T, 1, 0), solid: true },
  { model: 'peninsula', x: wallX('peninsula', T, 1, 0), z: 2.35, solid: true },
  { model: 'plant_aloe', x: 3.0, z: 2.25, y: 0.91 },
  /* ---- Comedor: mesa de 6 (plano: junto al ventanal sur) ---- */
  { model: 'dining_table', x: 2.25, z: 4.0, solid: true },
  ...[1.6, 2.25, 2.9].map((x) => ({ model: 'dining_chair', x, z: 3.36, rot: 0, solid: true })),
  ...[1.6, 2.25, 2.9].map((x) => ({ model: 'dining_chair', x, z: 4.66, rot: N, solid: true })),
  { model: 'pendant', x: 1.75, z: 4.0, y: H.ceiling },
  { model: 'pendant', x: 2.75, z: 4.0, y: H.ceiling },
  { model: 'pendant', x: 1.2, z: 2.35, y: H.ceiling },
  { model: 'pendant', x: 2.4, z: 2.35, y: H.ceiling },
  /* ---- Estar: sofá rinconera contra el muro norte, chaise junto al muro parcial ---- */
  { model: 'rug_living', x: 6.05, z: 2.05 },
  { model: 'sofa_l', x: 4.44 + Pt + MODELS.sofa_l.w / 2, z: wallZ('sofa_l', T + 0.02, 1, 0), solid: true },
  { model: 'coffee_table', x: 6.15, z: 2.2, solid: true },
  { model: 'armchair', x: 5.0, z: 4.45, rot: N + 0.55, solid: true },
  { model: 'plant_ficus', x: 7.62, z: 4.72, solid: true },
  { model: 'basket', x: 7.3, z: 4.86 },
  // armario de entrada e instalaciones (aerotermia, ACS 200 l) contra el tabique este del estar
  { model: 'closet_163', x: wallX('closet_163', 8.44, -1, W), z: T + 0.815 + 0.02, rot: W, solid: true },
  { model: 'closet_116', x: wallX('closet_116', 8.44, -1, W), z: 4.5, rot: W, solid: true },
  /* ---- Distribuidor: armarios poco profundos contra los baños ---- */
  { model: 'storage_182', x: 9.47, z: wallZ('storage_182', 2.07 + Pt, 1, 0), solid: true },
  { model: 'storage_182', x: 12.39, z: wallZ('storage_182', 2.07 + Pt, 1, 0), solid: true },
  /* ---- Baño 1 (ducha 175 × 80 + inodoro + lavabo) ---- */
  { model: 'shower', x: wallX('shower', 8.56, 1, E), z: T + 0.875, rot: E },
  { model: 'wc', x: 9.95, z: wallZ('wc', 2.07, -1, N), rot: N, solid: true },
  { model: 'vanity', x: 10.8, z: wallZ('vanity', T, 1, 0), solid: true },
  { model: 'towel_rail', x: 11.33, z: 1.2, rot: W },
  /* ---- Baño 2 (bañera 160 × 80 + bidé + inodoro + lavabo) ---- */
  { model: 'bathtub', x: wallX('bathtub', 11.48, 1, E), z: T + 0.8, rot: E, solid: true },
  { model: 'wc', x: 12.72, z: wallZ('wc', 2.07, -1, N), rot: N, solid: true },
  { model: 'bidet', x: 13.2, z: wallZ('bidet', 2.07, -1, N), rot: N, solid: true },
  { model: 'vanity', x: 13.85, z: wallZ('vanity', T, 1, 0), solid: true },
  /* ---- Dormitorio 2 (2,80 × 3,00): armario contra el distribuidor, cama con cabecero al oeste ---- */
  { model: 'wardrobe_180', x: 8.56 + 0.92, z: wallZ('wardrobe_180', 3.91, 1, 0), solid: true },
  { model: 'bed_135', x: wallX('bed_135', 8.56, 1, E), z: 5.72, rot: E, solid: true },
  { model: 'nightstand', x: wallX('nightstand', 8.56, 1, E), z: 6.66, rot: E, solid: true },
  /* ---- Dormitorio 3 (2,80 × 3,00): simétrico, cabecero al este ---- */
  { model: 'wardrobe_180', x: 14.28 - 0.92, z: wallZ('wardrobe_180', 3.91, 1, 0), solid: true },
  { model: 'bed_135', x: wallX('bed_135', 14.28, -1, W), z: 5.72, rot: W, solid: true },
  { model: 'nightstand', x: wallX('nightstand', 14.28, -1, W), z: 6.66, rot: W, solid: true },
  { model: 'desk', x: 12.1, z: wallZ('desk', H.wingDepth - T, -1, N), rot: N, solid: true },
  /* ---- Dormitorio principal (2,80 × 4,76): cama contra el muro norte, armario en el sur ---- */
  { model: 'rug_bed', x: 15.8, z: 2.55 },
  { model: 'bed_160', x: 15.8, z: wallZ('bed_160', T, 1, 0), solid: true },
  { model: 'nightstand', x: 14.4 + 0.26, z: wallZ('nightstand', T, 1, 0), solid: true },
  { model: 'nightstand', x: 17.2 - 0.26, z: wallZ('nightstand', T, 1, 0), solid: true },
  { model: 'wardrobe_280', x: 15.8, z: wallZ('wardrobe_280', H.depth - T, -1, N), rot: N, solid: true },
  /* ---- Terraza cubierta: mesa exterior para 4 ---- */
  { model: 'outdoor_table', x: -1.25, z: 2.7, rot: E, solid: true },
  { model: 'outdoor_chair', x: -2.05, z: 2.2, rot: E, solid: true },
  { model: 'outdoor_chair', x: -2.05, z: 3.2, rot: E, solid: true },
  { model: 'outdoor_chair', x: -0.45, z: 2.2, rot: W, solid: true },
  { model: 'outdoor_chair', x: -0.45, z: 3.2, rot: W, solid: true },
  { model: 'planter_cube', x: -2.15, z: 4.95, solid: true },
  { model: 'plant_monstera', x: -2.15, z: 4.95, y: 0.45 },
  /* ---- Terraza descubierta (3,92 × 1,83) ---- */
  { model: 'lounger', x: 6.0, z: 6.32, rot: W, solid: true },
  { model: 'planter_long', x: 4.32 + 0.65, z: 7.0, solid: true },
]

/* =================== JARDÍN (coordenadas de la parcela) =================== */
const bx = (BBQ_PATIO.u0 + BBQ_PATIO.u1) / 2
export const GARDEN_ITEMS: Placement[] = [
  /* zona de barbacoa: parrilla de obra contra el seto, mesa para 6 */
  { model: 'bbq', x: bx, z: BBQ_PATIO.v0 + 0.42, rot: 0, solid: true },
  { model: 'outdoor_table', x: bx, z: 5.6, solid: true },
  ...[-0.62, 0.62].flatMap((dx) => [
    { model: 'outdoor_chair', x: bx + dx, z: 4.82, rot: 0, solid: true },
    { model: 'outdoor_chair', x: bx + dx, z: 6.38, rot: N, solid: true },
  ]),
  { model: 'outdoor_chair', x: bx - 1.3, z: 5.6, rot: E, solid: true },
  { model: 'outdoor_chair', x: bx + 1.3, z: 5.6, rot: W, solid: true },
  { model: 'planter_long', x: BBQ_PATIO.u1 - 0.7, z: BBQ_PATIO.v1 - 0.3, solid: true },
  /* piscina: tumbonas y sombrilla en la tarima sur */
  { model: 'lounger', x: 10.2, z: 6.9, rot: E, solid: true },
  { model: 'lounger', x: 12.6, z: 6.9, rot: E, solid: true },
  { model: 'parasol', x: 14.9, z: 6.95 },
  { model: 'planter_cube', x: POOL_DECK.u1 - 0.4, z: POOL_DECK.v0 + 0.4, solid: true },
  /* coches de comprobación en las dos plazas del plano */
  ...PARKING_SPOTS.map((p) => ({ model: 'car', x: p.car.u, z: p.car.v, rot: p.car.rot, solid: true })),
]
export const isCar = (p: Placement) => p.model === 'car'
