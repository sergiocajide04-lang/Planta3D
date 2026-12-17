import type { Mode } from '../state/store'

/**
 * Cámaras predefinidas. Coordenadas de parcela (u, v); la altura del observador
 * se calcula sobre el suelo en modo caminar. En órbita/aérea: `h` es altura sobre el terreno.
 */
export interface ViewDef {
  id: string
  label: string
  group: 'exterior' | 'interior' | 'general'
  mode: Exclude<Mode, 'intro' | 'transition'>
  pos: [number, number] // u, v
  h?: number
  target: [number, number, number] // u, altura relativa al terreno, v
  /** no aparece en el panel (vistas de prueba) */
  hidden?: boolean
}

export const VIEWS: ViewDef[] = [
  { id: 'vial', label: 'Entrada de la finca', group: 'exterior', mode: 'walk', pos: [64.6, 2.4], target: [50, 1.6, 2.2] },
  { id: 'entrada', label: 'Zona de aparcamiento', group: 'exterior', mode: 'orbit', pos: [63.0, 14.0], h: 6, target: [54.5, 0.6, 5.0] },
  { id: 'fachada-principal', label: 'Fachada principal', group: 'exterior', mode: 'walk', pos: [57.8, 1.9], target: [44.0, 1.7, 3.2] },
  { id: 'fachada-norte', label: 'Puerta de entrada', group: 'exterior', mode: 'walk', pos: [41.86, 1.75], target: [41.86, 1.45, 6.5] },
  { id: 'jardin', label: 'Jardín', group: 'exterior', mode: 'walk', pos: [20.5, 9.6], target: [34, 1.9, 5.2] },
  { id: 'barbacoa', label: 'Barbacoa', group: 'exterior', mode: 'walk', pos: [30.4, 9.7], target: [26.6, 1.0, 3.4] },
  { id: 'terraza', label: 'Pérgola · terraza cubierta', group: 'exterior', mode: 'walk', pos: [29.0, 3.9], target: [33.0, 1.5, 5.8] },
  { id: 'piscina', label: 'Piscina', group: 'exterior', mode: 'walk', pos: [19.6, 8.6], target: [11.5, 0.3, 4.0] },
  { id: 'fachada-sur', label: 'Fachada sur', group: 'exterior', mode: 'orbit', pos: [42, 25], h: 4, target: [42.5, 1.8, 6.0] },
  { id: 'salon', label: 'Salón', group: 'interior', mode: 'walk', pos: [39.9, 7.55], target: [34.6, 1.2, 4.6] },
  { id: 'cocina', label: 'Cocina · comedor', group: 'interior', mode: 'walk', pos: [37.6, 6.4], target: [34.0, 1.0, 4.0] },
  { id: 'distribuidor', label: 'Vestíbulo y distribuidor', group: 'interior', mode: 'walk', pos: [41.9, 4.9], target: [49.0, 1.5, 5.6] },
  { id: 'lavanderia', label: 'Lavandería · instalaciones', group: 'interior', mode: 'walk', pos: [41.85, 6.38], target: [41.2, 1.0, 7.9] },
  { id: 'dormitorio', label: 'Dormitorio 1 · principal', group: 'interior', mode: 'walk', pos: [49.75, 5.75], target: [51.3, 0.8, 8.2] },
  { id: 'vestidor', label: 'Vestidor', group: 'interior', mode: 'walk', pos: [50.62, 5.9], target: [50.62, 1.3, 3.4] },
  { id: 'dormitorio2', label: 'Dormitorio 2', group: 'interior', mode: 'walk', pos: [45.6, 6.75], target: [43.9, 0.8, 8.7] },
  { id: 'dormitorio3', label: 'Dormitorio 3', group: 'interior', mode: 'walk', pos: [46.7, 6.75], target: [48.3, 0.8, 8.7] },
  { id: 'aerea', label: 'Vista aérea', group: 'general', mode: 'aerial', pos: [30, 8], h: 70, target: [31, 0, 7] },
  { id: 'orbita', label: 'Vista general', group: 'general', mode: 'orbit', pos: [10, 34], h: 19, target: [33, 1, 6] },
  { id: 'test-corredera', label: 'Prueba corredera', group: 'exterior', mode: 'walk', pos: [40.0, 10.1], target: [40.0, 1.6, 5.0], hidden: true },
  { id: 'planta', label: 'Planta 3D (sección)', group: 'general', mode: 'orbit', pos: [43.5, 20], h: 15, target: [42.6, 0, 6.4] },
]

/** Vistas que activan la sección (planta 3D) */
export const SECTION_VIEWS = new Set(['planta'])

export const START_VIEW = 'vial'
