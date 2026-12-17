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
  { model: 'plant_ficus', x: 7.5, z: 4.72, solid: true },
  
  // armario de entrada contra el tabique del vestíbulo
  { model: 'closet_163', x: wallX('closet_163', 8.44, -1, W), z: T + 0.815 + 0.02, rot: W, solid: true },
  /* ---- Vestíbulo de acceso: armario poco profundo contra el tabique de los baños ---- */
  { model: 'storage_182', x: wallX('storage_182', 10.16, -1, W), z: T + 0.93, rot: W, solid: true },
  /* ---- Baño 1 (3,00 × 1,66): ducha 160 × 80 contra el muro oeste, inodoro y lavabo ---- */
  { model: 'shower', x: wallX('shower', 10.28, 1, E), z: T + 0.83, rot: E },
  { model: 'wc', x: 11.6, z: wallZ('wc', 1.98, -1, N), rot: N, solid: true },
  { model: 'vanity', x: 12.62, z: wallZ('vanity', T, 1, 0), solid: true },
  { model: 'towel_rail', x: 13.25, z: 1.0, rot: W },
  /* ---- Baño 2 (3,00 × 1,66): bañera 160 × 80, inodoro, bidé y lavabo ---- */
  { model: 'bathtub', x: wallX('bathtub', 13.4, 1, E), z: T + 0.8, rot: E, solid: true },
  { model: 'wc', x: 14.55, z: wallZ('wc', 1.98, -1, N), rot: N, solid: true },
  { model: 'bidet', x: 15.05, z: wallZ('bidet', 1.98, -1, N), rot: N, solid: true },
  { model: 'vanity', x: 15.78, z: wallZ('vanity', T, 1, 0), solid: true },
  /* ---- Vestidor (2,60 × 1,66): mueble en U, entrada sin puerta ---- */
  { model: 'walkin_closet', x: 17.82, z: (T + 1.98) / 2, solid: false },
  /* ---- Lavandería e instalaciones (2,20 × 1,86) ---- */
  // pared técnica (módulo hidráulico, colector de suelo radiante, bombas, vaso de expansión) en el muro oeste
  { model: 'install_wall', x: wallX('install_wall', 7.96, 1, E), z: 3.95, rot: E, solid: true },
  // torre de aerotermia con depósito de ACS en la esquina suroeste
  { model: 'heat_pump_tower', x: wallX('heat_pump_tower', 7.96, 1, E), z: H.depth - T - 0.32, rot: E, solid: true },
  // secadora y lavadora contra el muro este
  { model: 'dryer', x: wallX('dryer', 10.16, -1, W), z: 3.62, rot: W, solid: true },
  { model: 'washer', x: wallX('washer', 10.16, -1, W), z: 4.25, rot: W, solid: true },
  { model: 'basket', x: 9.7, z: 4.85 },
  /* ---- Dormitorio 2 (3,00 × 3,36): armario en el muro norte, cabecero al sur ---- */
  { model: 'wardrobe_180', x: 10.28 + 0.92, z: wallZ('wardrobe_180', 3.22, 1, 0), solid: true },
  { model: 'bed_135', x: 11.1, z: wallZ('bed_135', H.wingDepth - T, -1, N), rot: N, solid: true },
  { model: 'nightstand', x: 12.1, z: wallZ('nightstand', H.wingDepth - T, -1, N), rot: N, solid: true },
  /* ---- Dormitorio 3 (3,00 × 3,36): simétrico; mesa de estudio bajo la ventana ---- */
  { model: 'wardrobe_180', x: 16.4 - 0.92, z: wallZ('wardrobe_180', 3.22, 1, 0), solid: true },
  { model: 'bed_135', x: 15.3, z: wallZ('bed_135', H.wingDepth - T, -1, N), rot: N, solid: true },
  { model: 'nightstand', x: 16.15, z: wallZ('nightstand', H.wingDepth - T, -1, N), rot: N, solid: true },
  { model: 'desk', x: 13.97, z: wallZ('desk', H.wingDepth - T, -1, N), rot: N, solid: true },
  /* ---- Dormitorio principal (2,60 × 4,48 + paso): cama con cabecero al este; sin armario (vestidor) ---- */
  { model: 'rug_bed', x: 17.7, z: 5.05, rot: E },
  { model: 'bed_160', x: wallX('bed_160', H.length - T, -1, W), z: 4.95, rot: W, solid: true },
  { model: 'nightstand', x: wallX('nightstand', H.length - T, -1, W), z: 3.82, rot: W, solid: true },
  { model: 'nightstand', x: wallX('nightstand', H.length - T, -1, W), z: 6.08, rot: W, solid: true },
  { model: 'plant_monstera', x: 16.9, z: 6.2, solid: true },
  /* ---- Terraza cubierta: mesa exterior para 4 ---- */
  { model: 'outdoor_table', x: -1.25, z: 2.7, rot: E, solid: true },
  { model: 'outdoor_chair', x: -2.05, z: 2.2, rot: E, solid: true },
  { model: 'outdoor_chair', x: -2.05, z: 3.2, rot: E, solid: true },
  { model: 'outdoor_chair', x: -0.45, z: 2.2, rot: W, solid: true },
  { model: 'outdoor_chair', x: -0.45, z: 3.2, rot: W, solid: true },
  { model: 'planter_cube', x: -2.15, z: 4.95, solid: true },
  { model: 'plant_monstera', x: -2.15, z: 4.95, y: 0.45 },
  /* ---- Rellano de salida al jardín ---- */
  { model: 'planter_long', x: 4.94 - 0.65, z: H.depth + 0.25, solid: true },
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
