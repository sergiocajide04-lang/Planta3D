/**
 * VIVIENDA — plano de cotas 1:50 "Plano II modificado" (Addomo, anteproyecto dic. 2026)
 * ---------------------------------------------------------------
 * Coordenadas locales de la vivienda (metros):
 *   x → a lo largo de la casa, desde la cara exterior OESTE del cuerpo principal (0 … 19,44)
 *   z → hacia el sur, desde la cara exterior NORTE (0 … 5,40; ala de dormitorios hasta 6,90)
 * Muros y huecos medidos sobre el PDF vectorial (tools/plan/walls.py) y contrastados con las cotas.
 *   y → altura sobre el suelo terminado interior (FFL)
 * Se convierten a la parcela con HOUSE_ORIGIN (data/site.ts).
 */

export const H = {
  length: 19.44,
  depth: 5.4,
  wingX0: 9.96,
  wingX1: 19.44,
  wingDepth: 6.9, // dormitorios: 3,36 libres + muros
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
      { a: 8.56, b: 9.56, sill: 0, head: H.doorHead, kind: 'entrance' }, // acceso 1,00 m (8,56 + 1,00)
      { a: 11.18, b: 11.78, sill: 1.55, head: 2.25, kind: 'window' }, // baño 1 (0,60)
      { a: 14.3, b: 14.9, sill: 1.55, head: 2.25, kind: 'window' }, // baño 2 (0,60)
    ],
  },
  {
    id: 'S-oeste', axis: 'x', from: 0, to: H.wingX0, at: H.depth - T, thickness: T, exterior: 's',
    openings: [
      { a: 0.92, b: 4.32, sill: 0.9, head: WIN.head, kind: 'window' }, // cocina-comedor 3,40
      { a: 5.04, b: 7.84, sill: 0, head: H.doorHead, kind: 'slider' }, // salida al jardín 2,80
      { a: 8.6, b: 9.5, sill: 1.1, head: 2.2, kind: 'window' }, // lavandería
    ],
  },
  {
    id: 'W', axis: 'z', from: 0, to: H.depth, at: 0, thickness: T, exterior: 'w',
    openings: [
      { a: 0.92, b: 1.92, sill: 0.95, head: WIN.head, kind: 'window' }, // 1,00
      { a: 2.68, b: 4.46, sill: 0, head: H.doorHead, kind: 'slider' }, // 1,78 a la terraza cubierta
    ],
  },
  {
    id: 'E', axis: 'z', from: 0, to: H.wingDepth, at: H.length - T, thickness: T, exterior: 'e',
    openings: [{ a: 2.1, b: 3.1, sill: 0.85, head: WIN.head, kind: 'window' }], // paso del dormitorio principal 1,00
  },
  /* ---------- Ala de dormitorios (sale 1,50 m al sur) ---------- */
  { id: 'ala-W', axis: 'z', from: H.depth - T, to: H.wingDepth, at: H.wingX0, thickness: T, exterior: 'w' },
  {
    id: 'ala-S', axis: 'x', from: H.wingX0, to: H.length, at: H.wingDepth - T, thickness: T, exterior: 's',
    openings: [
      { a: 12.26, b: 13.24, sill: 0.9, head: WIN.head, kind: 'window' }, // dormitorio 2
      { a: 13.44, b: 14.36, sill: 0.9, head: WIN.head, kind: 'window' }, // dormitorio 3
      { a: 17.3, b: 18.3, sill: 0.9, head: WIN.head, kind: 'window' }, // dormitorio principal 1,00
    ],
  },
  /* ---------- Tabiques interiores (hormigón 12 cm) ---------- */
  { id: 'cocina-estar', axis: 'z', from: T, to: 2.68, at: 4.32, thickness: P }, // muro parcial
  { id: 'estar-acceso', axis: 'z', from: T, to: 2.1, at: 8.44, thickness: P }, // paso libre de 1,00 al sur
  { id: 'acceso-bano1', axis: 'z', from: T, to: 2.1, at: 10.16, thickness: P },
  { id: 'banos', axis: 'z', from: T, to: 1.98, at: 13.28, thickness: P },
  { id: 'bano2-vestidor', axis: 'z', from: T, to: 1.98, at: 16.4, thickness: P },
  {
    id: 'banos-S', axis: 'x', from: 10.16, to: H.length - T, at: 1.98, thickness: P,
    openings: [
      { a: 12.38, b: 13.2, sill: 0, head: DOOR_HEAD, kind: 'door' }, // baño 1
      { a: 15.5, b: 16.32, sill: 0, head: DOOR_HEAD, kind: 'door' }, // baño 2
      { a: 17.41, b: 18.19, sill: 0, head: DOOR_HEAD, kind: 'passage' }, // vestidor: entrada sin puerta
    ],
  },
  {
    id: 'distrib-S', axis: 'x', from: 7.84, to: 16.52, at: 3.1, thickness: P,
    openings: [
      { a: 8.64, b: 9.46, sill: 0, head: DOOR_HEAD, kind: 'door' }, // lavandería / instalaciones
      { a: 12.38, b: 13.2, sill: 0, head: DOOR_HEAD, kind: 'door' }, // dormitorio 2
      { a: 13.48, b: 14.3, sill: 0, head: DOOR_HEAD, kind: 'door' }, // dormitorio 3
    ],
  },
  // puerta del dormitorio principal al final del distribuidor (plano: fin de los 4,12 m del distribuidor)
  {
    id: 'ppal-puerta', axis: 'z', from: 2.1, to: 3.1, at: 14.4, thickness: P,
    openings: [{ a: 2.19, b: 3.01, sill: 0, head: DOOR_HEAD, kind: 'door' }],
  },
  { id: 'lav-W', axis: 'z', from: 3.22, to: H.depth - T, at: 7.84, thickness: P },
  { id: 'lav-E', axis: 'z', from: 3.22, to: H.depth - T, at: 10.16, thickness: P },
  { id: 'dorm-2-3', axis: 'z', from: 3.22, to: H.wingDepth - T, at: 13.28, thickness: P },
  { id: 'dorm3-ppal', axis: 'z', from: 3.22, to: H.wingDepth - T, at: 16.4, thickness: P },
]

/** Estancias (interior libre) con superficie del cuadro del plano */
export interface Room { id: string; name: string; rect: Rect; area: number; light: [number, number] }
export const ROOMS: Room[] = [
  { id: 'cocina', name: 'Cocina · Comedor · Estar', rect: [T, T, 7.84, H.depth - T], area: 37.25, light: [2.6, 3.0] },
  { id: 'acceso', name: 'Acceso', rect: [8.56, T, 10.16, 3.1], area: 4.45, light: [9.36, 1.6] },
  { id: 'bano1', name: 'Baño 1', rect: [10.28, T, 13.28, 1.98], area: 4.98, light: [11.8, 1.15] },
  { id: 'bano2', name: 'Baño 2', rect: [13.4, T, 16.4, 1.98], area: 4.98, light: [14.9, 1.15] },
  { id: 'vestidor', name: 'Vestidor', rect: [16.52, T, 19.12, 1.98], area: 4.31, light: [17.8, 1.15] },
  { id: 'distribuidor', name: 'Distribuidor', rect: [10.28, 2.1, 14.4, 3.1], area: 4.12, light: [12.3, 2.6] },
  { id: 'lavanderia', name: 'Lavandería · Instalaciones', rect: [7.96, 3.22, 10.16, H.depth - T], area: 4.1, light: [9.06, 4.15] },
  { id: 'dorm2', name: 'Dormitorio 2', rect: [10.28, 3.22, 13.28, H.wingDepth - T], area: 10.08, light: [11.78, 4.9] },
  { id: 'dorm3', name: 'Dormitorio 3', rect: [13.4, 3.22, 16.4, H.wingDepth - T], area: 10.08, light: [14.9, 4.9] },
  { id: 'ppal', name: 'Dormitorio principal', rect: [16.52, 2.1, H.length - T, H.wingDepth - T], area: 13.65, light: [17.8, 4.6] },
]

/** Terrazas y acceso (losas de hormigón visto) */
export const TERRACES = {
  covered: [-2.5, 0, 0, H.depth] as Rect, // 13,50 m²
  // el plano II no tiene terraza descubierta: rellano de salida al jardín delante de la corredera del salón
  uncovered: [4.94, H.depth, 7.94, H.depth + 1.0] as Rect,
  entrance: [8.36, -1.0, 10.2, 0] as Rect, // acceso descubierto 1,84 m²
  level: -0.17, // media altura entre FFL y terreno (un peldaño a cada lado)
}

/** Huella cerrada de la vivienda (para colisiones del terreno / césped) */
export const FOOTPRINT: Rect[] = [
  [0, 0, H.length, H.depth],
  [H.wingX0, H.depth - 0.01, H.wingX1, H.wingDepth],
]
