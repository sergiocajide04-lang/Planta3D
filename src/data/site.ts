/**
 * DATOS DE LA PARCELA Y SU ENTORNO
 * ---------------------------------------------------------------
 * Sistema de coordenadas local (metros):
 *   u  → a lo largo del lindero norte, desde la esquina NO hacia el vial (rumbo 99,9°)
 *   v  → perpendicular, hacia el sur
 *   En la escena 3D:  x = u,  z = v,  y = cota − BASE_ELEVATION
 *
 * Fuentes: ver docs/dimensions.md y docs/modeling-decisions.md
 */

export type V2 = [number, number]

/** Cota de referencia (y = 0 en la escena) */
export const BASE_ELEVATION = 43.0

/** Rumbo geográfico del eje u (grados desde el norte, sentido horario) */
export const AXIS_U_AZIMUTH = 99.9

/** Polígono de la parcela (Catastro INSPIRE transformado a u/v). 657,5 m² */
export const PARCEL: V2[] = [
  [0.0, 0.0],
  [36.85, -0.02],
  [59.18, -0.07],
  [59.42, 6.69],
  [59.29, 8.08],
  [58.88, 8.9],
  [57.95, 10.01],
  [55.69, 12.31],
  [54.13, 14.31],
  [52.01, 14.06],
  [0.58, 7.93],
]

/**
 * Curvas de nivel interpretadas del plano topográfico (1:150).
 * Cada curva se describe como u = a + b·v
 */
export const CONTOURS = {
  c43: { a: 0.3, b: 0.035 }, // lindero oeste
  c44: { a: 30.0, b: 0.569 }, // diagonal: u≈30 en el lindero N, u≈37 en el S
  c45: { a: 59.3, b: -0.304 }, // frente al vial
}

/** Nivel del terreno explanado alrededor de la vivienda y suelo terminado (FFL) */
export const HOUSE_GRADE = 44.55
export const HOUSE_FFL = 45.0 // forjado sanitario visto 0,45 m (supuesto, proporción de las casas Addomo)

/** Origen de la vivienda: esquina NO exterior del cuerpo principal (u, v) */
export const HOUSE_ORIGIN: V2 = [37.8, 3.0]

/** Zonas explanadas: el terreno se lleva suavemente a la cota indicada */
export interface Platform {
  u0: number; u1: number; v0: number; v1: number
  level: number; falloff: number
}
export const PLATFORMS: Platform[] = [
  { u0: 34.4, u1: 59.4, v0: 0.6, v1: 11.8, level: HOUSE_GRADE, falloff: 3.0 }, // vivienda + zona delantera
  { u0: 27.4, u1: 34.2, v0: 1.6, v1: 9.0, level: 44.2, falloff: 2.4 }, // patio de la barbacoa
  { u0: 6.6, u1: 17.8, v0: 0.9, v1: 7.9, level: 43.45, falloff: 2.2 }, // piscina
  { u0: 0.5, u1: 4.2, v0: 1.2, v1: 7.1, level: 43.15, falloff: 1.4 }, // caseto
]

/* ---------------- Jardín ---------------- */

/** Único árbol que se conserva: el carballo (roble) */
export const OAK = { u: 21.7, v: 8.4, height: 11.5 }

/** Piscina (propuesta) 8 × 4 m, más allá del carballo (hacia el fondo), y su tarima perimetral */
export const POOL = { u0: 8.4, u1: 16.4, v0: 2.0, v1: 6.0, depth: 1.45, waterDrop: 0.12 }
export const POOL_DECK = { u0: 7.2, u1: 17.4, v0: 1.25, v1: 7.7, height: 0.16 }

/** Patio de la barbacoa (losas de granito) entre la terraza cubierta y el carballo */
export const BBQ_PATIO = { u0: 27.6, u1: 34.0, v0: 1.6, v1: 8.6, height: 0.06 }

/**
 * Caseto de jardín de madera (no de hormigón). Indicación del propietario: girado 90° respecto al
 * anexo del plano, al fondo de la parcela y transversal a ella. 2,50 × 5,00 m, paralelo al lindero oeste.
 * u0..u1 / v0..v1 en el sistema del propio caseto (antes de girar `rot` alrededor de su centro).
 */
export const SHED = { u0: 0.95, u1: 3.45, v0: 1.6, v1: 6.6, hFront: 2.55, hBack: 2.25, rot: -Math.atan2(0.58, 7.93) }

/** Pavimento de adoquín gris (acceso rodado + aparcamientos + camino a la puerta) */
export const PAVING_RECTS = [
  { u0: 49.0, u1: 59.5, v0: 0.78, v1: 3.0 }, // franja norte: acceso rodado y aparcamiento 1
  { u0: 55.3, u1: 59.5, v0: 0.78, v1: 9.7 }, // explanada delantera: aparcamiento 2 y maniobra
  { u0: 43.6, u1: 49.1, v0: 0.95, v1: 3.0 }, // camino hasta el acceso (puerta norte)
  { u0: 52.4, u1: 55.4, v0: 8.38, v1: 9.7 }, // remate junto al dormitorio principal
]

/** Plazas de aparcamiento (posición del plano) para marcar con llagas y comprobar con coches */
export const PARKING_SPOTS = [
  { u0: 50.4, u1: 55.2, v0: 0.85, v1: 2.85, car: { u: 52.8, v: 1.86, rot: Math.PI / 2 } },
  { u0: 56.3, u1: 58.9, v0: 4.3, v1: 9.2, car: { u: 57.55, v: 6.75, rot: Math.PI } },
]

/** Losas pasaderas (camino de jardín): patio de la barbacoa → piscina → caseto */
export const STEPPING_STONES: V2[] = (() => {
  const pts: V2[] = []
  for (let u = 26.9; u >= 18.0; u -= 0.78) pts.push([u, 3.5 + Math.sin(u * 0.4) * 0.3])
  for (let u = 6.5; u >= 4.0; u -= 0.78) pts.push([u, 4.1])
  return pts
})()

/* ---------------- Linderos ---------------- */

/** Portal corredero en el frente este (tramo recto entre (59.18,-0.07) y (59.42,6.69)) */
export const FRONT = { a: [59.18, -0.07] as V2, b: [59.42, 6.69] as V2 }
export const GATE = { v0: 0.32, v1: 3.92, height: 1.6 } // hueco 3,60 m alineado con la franja norte; la hoja corre hacia el sur
export const FRONT_WALL_HEIGHT = 1.55

/** Seto de cipreses (lindero norte) */
export const HEDGE_NORTH = { u0: 0.3, u1: 58.5, vCenter: 0.05, thickness: 1.15, height: 3.6 }

/** Murete de bloque + malla: lindero oeste y sur */
export const LOW_WALL_PATH: V2[] = [[0.0, 0.25], [0.58, 7.93], [52.01, 14.06], [54.13, 14.31]]
export const LOW_WALL = { height: 0.72, thickness: 0.2, fenceHeight: 1.2 }
/** Tramo del lindero sur con malla de ocultación verde (renovada) — en u */
export const PRIVACY_SCREEN = { u0: 24.0, u1: 54.2 }

/** Chaflán SE: masa de hiedra sobre murete */
export const IVY_PATH: V2[] = [[54.13, 14.31], [55.69, 12.31], [57.95, 10.01], [58.88, 8.9], [59.29, 8.08], [59.42, 6.69]]

/* ---------------- Entorno ---------------- */

/** Eje del vial de acceso (trazado sobre la cartografía catastral) */
export const ROAD_CENTER: V2[] = [
  [24.0, -75.0], [32.2, -60.8], [37.0, -54.5], [45.1, -41.5], [52.0, -29.7], [56.5, -19.0],
  [59.9, -9.5], [62.1, 0.9], [63.3, 11.5], [64.3, 25.8], [65.1, 40.1], [65.7, 53.0], [65.5, 75.0], [64.0, 100.0],
]
export const ROAD_WIDTH = 3.8

/**
 * Edificaciones vecinas (huella de la cartografía catastral; volumen, cubierta y acabados según
 * Street View y la vista aérea). roof: 'gable' = dos aguas con cumbrera según el lado largo; 'hip' = cuatro aguas.
 */
export interface Neighbour {
  id: string
  corners: V2[] // 4 esquinas en u/v
  floors: number
  open?: boolean
  style: 'white-green' | 'render' | 'stone' | 'shed'
  roof?: 'gable' | 'hip'
  chimney?: boolean
  oculus?: boolean
}
export const NEIGHBOURS: Neighbour[] = [
  // Vivienda colindante al norte: dos plantas, blanca, carpintería verde, cubierta a dos aguas con piñón al vial, óculo y chimenea
  { id: 'vivienda-n', corners: [[42.4, -9.9], [52.7, -10.9], [53.0, -4.3], [43.4, -4.7]], floors: 2, style: 'white-green', roof: 'gable', chimney: true, oculus: true },
  { id: 'edif-oeste', corners: [[0.3, -17.4], [13.0, -20.3], [13.8, -16.4], [0.6, -15.4]], floors: 1, style: 'render', roof: 'gable' },
  { id: 'porche-1', corners: [[19.9, -22.3], [30.6, -24.4], [30.2, -16.5], [21.6, -14.4]], floors: 1, open: true, style: 'shed' },
  { id: 'edif-centro', corners: [[30.7, -24.6], [38.5, -26.4], [39.3, -24.0], [31.2, -21.6]], floors: 1, style: 'stone', roof: 'gable' },
  { id: 'vivienda-2p', corners: [[31.2, -21.6], [47.4, -25.4], [48.2, -21.1], [32.0, -17.3]], floors: 2, style: 'render', roof: 'hip', chimney: true },
  { id: 'porche-2', corners: [[32.0, -17.3], [48.2, -21.1], [48.9, -16.9], [32.9, -13.6]], floors: 1, open: true, style: 'shed' },
  { id: 'edif-este', corners: [[47.3, -25.6], [50.5, -26.2], [51.8, -20.1], [48.6, -19.4]], floors: 1, style: 'stone', roof: 'gable' },
  { id: 'vivienda-norte', corners: [[9.2, -48.3], [19.5, -51.6], [26.2, -40.6], [15.6, -35.4]], floors: 2, style: 'render', roof: 'hip', chimney: true },
]

/** Muro blanco con pilares de la vivienda colindante, junto al vial (Street View) */
export const NEIGHBOUR_WALL: V2[] = [[59.25, -0.35], [59.0, -6.0], [58.3, -11.8]]

/** Centro de interés de la escena (para cámaras orbitales) */
export const SCENE_CENTER: V2 = [32, 6]
