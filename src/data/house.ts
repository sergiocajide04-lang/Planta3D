/**
 * VIVIENDA — datos del plano de cotas 1:50 (Addomo, anteproyecto nov. 2026)
 * ---------------------------------------------------------------
 * Coordenadas locales de la vivienda (metros):
 *   x → a lo largo de la casa, desde la cara exterior OESTE del cuerpo principal (0 … 17,52)
 *   z → hacia el sur, desde la cara exterior NORTE (0 … 5,40; ala de dormitorios hasta 7,23)
 *   y → altura sobre el suelo terminado interior (FFL)
 * Se convierten a la parcela con HOUSE_ORIGIN (data/site.ts).
 */

export const H = {
  length: 17.52,
  depth: 5.4,
  wingX0: 8.24,
  wingX1: 14.6,
  wingDepth: 7.23, // 5,40 + 1,83
  extWall: 0.32,
  partition: 0.12,
  /** Altura libre hasta el entablado de pino (supuesto: no hay sección) */
  ceiling: 2.7,
  /** Vigas de madera laminada vistas bajo el entablado de pino (como en la casa de Casanova) */
  beamDepth: 0.12,
  /** Altura de la cara superior de la cubierta (CLT + XPS 100 mm + EPDM + canto rodado) */
  roofTop: 3.05,
  /** Altura del remate perimetral (albardilla metálica) */
  parapetTop: 3.2,
  /** Altura de dintel de ventanas y puertas exteriores */
  doorHead: 2.45,
  /** Forjado sanitario visible por debajo del FFL */
  plinth: 0.45,
}

/** Rectángulo en planta: [x0, z0, x1, z1] */
export type Rect = [number, number, number, number]

export type OpeningKind = 'window' | 'door' | 'slider' | 'passage' | 'entrance'

export interface Opening {
  a: number // inicio a lo largo del muro
  b: number // fin a lo largo del muro
  sill: number
  head: number
  kind: OpeningKind
}

export interface WallDef {
  id: string
  /** 'x' → el muro corre a lo largo de x (z fijo); 'z' → corre a lo largo de z (x fijo) */
  axis: 'x' | 'z'
  from: number
  to: number
  /** posición de la cara menor del muro en el eje perpendicular */
  at: number
  thickness: number
  exterior?: 'n' | 's' | 'e' | 'w' // cara exterior (para el revestimiento de madera)
  openings?: Opening[]
}

const T = H.extWall
const P = H.partition
const WIN = { sill: 0.95, head: H.doorHead }
/** Puertas interiores de suelo a techo (memoria de calidades) */
const DOOR_HEAD = H.ceiling

export const WALLS: WallDef[] = [
  /* ---------- Fachadas ---------- */
  {
    id: 'N', axis: 'x', from: 0, to: H.length, at: 0, thickness: T, exterior: 'n',
    openings: [
      { a: 6.84, b: 7.84, sill: 0, head: H.doorHead, kind: 'entrance' }, // acceso 1,00 m
      { a: 9.46, b: 10.06, sill: 1.55, head: 2.25, kind: 'window' }, // baño 1 (0,60)
      { a: 12.38, b: 12.98, sill: 1.55, head: 2.25, kind: 'window' }, // baño 2 (0,60)
    ],
  },
  {
    id: 'S-oeste', axis: 'x', from: 0, to: H.wingX0, at: H.depth - T, thickness: T, exterior: 's',
    openings: [
      { a: 0.92, b: 4.32, sill: 0.9, head: WIN.head, kind: 'window' }, // cocina-comedor 3,40
      { a: 5.16, b: 7.96, sill: 0, head: H.doorHead, kind: 'slider' }, // salida terraza 2,80
    ],
  },
  { id: 'S-este', axis: 'x', from: H.wingX1, to: H.length, at: H.depth - T, thickness: T, exterior: 's' },
  {
    id: 'W', axis: 'z', from: 0, to: H.depth, at: 0, thickness: T, exterior: 'w',
    openings: [
      { a: 1.32, b: 2.19, sill: 0.95, head: WIN.head, kind: 'window' }, // 0,87
      { a: 3.39, b: 5.08, sill: 0, head: H.doorHead, kind: 'slider' }, // 1,69 a terraza cubierta
    ],
  },
  {
    id: 'E', axis: 'z', from: 0, to: H.depth, at: H.length - T, thickness: T, exterior: 'e',
    openings: [{ a: 2.51, b: 4.11, sill: 0.85, head: WIN.head, kind: 'window' }], // dormitorio ppal 1,60
  },
  /* ---------- Ala de dormitorios ---------- */
  { id: 'ala-W', axis: 'z', from: H.depth - T, to: H.wingDepth, at: H.wingX0, thickness: T, exterior: 'w' },
  { id: 'ala-E', axis: 'z', from: H.depth - T, to: H.wingDepth, at: H.wingX1 - T, thickness: T, exterior: 'e' },
  {
    id: 'ala-S', axis: 'x', from: H.wingX0, to: H.wingX1, at: H.wingDepth - T, thickness: T, exterior: 's',
    openings: [
      { a: 9.36, b: 10.56, sill: 0.9, head: WIN.head, kind: 'window' }, // dormitorio 2
      { a: 12.28, b: 13.48, sill: 0.9, head: WIN.head, kind: 'window' }, // dormitorio 3
    ],
  },
  /* ---------- Tabiques interiores (hormigón 12 cm) ---------- */
  { id: 'cocina-estar', axis: 'z', from: T, to: T + 2.47, at: 4.32, thickness: P }, // muro parcial
  {
    id: 'estar-este', axis: 'z', from: T, to: H.depth - T, at: 8.44, thickness: P,
    openings: [{ a: 2.19, b: 3.79, sill: 0, head: DOOR_HEAD, kind: 'passage' }], // paso al distribuidor
  },
  { id: 'banos', axis: 'z', from: T, to: 2.07, at: 11.36, thickness: P },
  {
    id: 'banos-S', axis: 'x', from: 8.56, to: 14.28, at: 2.07, thickness: P,
    openings: [
      { a: 10.48, b: 11.3, sill: 0, head: DOOR_HEAD, kind: 'door' },
      { a: 13.4, b: 14.22, sill: 0, head: DOOR_HEAD, kind: 'door' },
    ],
  },
  {
    id: 'distrib-S', axis: 'x', from: 8.56, to: 14.28, at: 3.79, thickness: P,
    openings: [
      { a: 10.46, b: 11.28, sill: 0, head: DOOR_HEAD, kind: 'door' },
      { a: 11.56, b: 12.38, sill: 0, head: DOOR_HEAD, kind: 'door' },
    ],
  },
  { id: 'dorm-2-3', axis: 'z', from: 3.91, to: H.wingDepth - T, at: 11.36, thickness: P },
  {
    id: 'ppal-W', axis: 'z', from: T, to: H.depth - T, at: 14.28, thickness: P,
    openings: [{ a: 2.58, b: 3.4, sill: 0, head: DOOR_HEAD, kind: 'door' }],
  },
]

/** Estancias (interior libre) con superficie del cuadro del plano */
export interface Room { id: string; name: string; rect: Rect; area: number; light: [number, number] }
export const ROOMS: Room[] = [
  { id: 'cocina', name: 'Cocina · Comedor · Estar', rect: [T, T, 8.44, H.depth - T], area: 38.35, light: [2.3, 2.6] },
  { id: 'distribuidor', name: 'Distribuidor', rect: [8.56, 2.19, 14.28, 3.79], area: 9.15, light: [11.4, 3.0] },
  { id: 'bano1', name: 'Baño 1', rect: [8.56, T, 11.36, 2.07], area: 5.02, light: [9.95, 1.2] },
  { id: 'bano2', name: 'Baño 2', rect: [11.48, T, 14.28, 2.07], area: 5.02, light: [12.9, 1.2] },
  { id: 'dorm2', name: 'Dormitorio 2', rect: [8.56, 3.91, 11.36, H.wingDepth - T], area: 8.4, light: [9.95, 5.4] },
  { id: 'dorm3', name: 'Dormitorio 3', rect: [11.48, 3.91, 14.28, H.wingDepth - T], area: 8.4, light: [12.9, 5.4] },
  { id: 'ppal', name: 'Dormitorio principal', rect: [14.4, T, H.length - T, H.depth - T], area: 13.32, light: [15.8, 2.7] },
]

/** Terrazas y acceso (losas de hormigón visto) */
export const TERRACES = {
  covered: [-2.5, 0, 0, H.depth] as Rect, // 13,50 m²
  uncovered: [4.32, H.depth, H.wingX0, H.wingDepth] as Rect, // 3,92 × 1,83 = 7,17 m² (cotas 4,32 + 3,92)
  entrance: [6.48, -1.0, 8.2, 0] as Rect, // 1,72 m²
  level: -0.17, // media altura entre FFL y terreno (un peldaño a cada lado)
}

/** Huella cerrada de la vivienda (para colisiones del terreno / césped) */
export const FOOTPRINT: Rect[] = [
  [0, 0, H.length, H.depth],
  [H.wingX0, H.depth - 0.01, H.wingX1, H.wingDepth],
]
