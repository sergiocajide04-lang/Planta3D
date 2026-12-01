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
  { id: 'entrada', label: 'Zona de aparcamiento', group: 'exterior', mode: 'orbit', pos: [62.5, 13.5], h: 5.5, target: [54.5, 0.6, 4.0] },
  { id: 'fachada-principal', label: 'Fachada principal', group: 'exterior', mode: 'walk', pos: [57.6, 2.3], target: [46.0, 1.7, 3.4] },
  { id: 'fachada-norte', label: 'Puerta de entrada', group: 'exterior', mode: 'walk', pos: [45.14, 1.75], target: [45.0, 1.45, 6.5] },
  { id: 'jardin', label: 'Jardín', group: 'exterior', mode: 'walk', pos: [24.0, 9.4], target: [38, 1.9, 5.2] },
  { id: 'barbacoa', label: 'Barbacoa', group: 'exterior', mode: 'walk', pos: [34.4, 9.6], target: [30.8, 1.0, 3.4] },
  { id: 'terraza', label: 'Pérgola · terraza cubierta', group: 'exterior', mode: 'walk', pos: [32.6, 4.4], target: [37.5, 1.5, 5.6] },
  { id: 'piscina', label: 'Piscina', group: 'exterior', mode: 'walk', pos: [19.6, 8.6], target: [11.5, 0.3, 4.0] },
  { id: 'fachada-sur', label: 'Fachada sur', group: 'exterior', mode: 'orbit', pos: [44, 25], h: 4, target: [46.5, 1.8, 6.0] },
  { id: 'salon', label: 'Salón', group: 'interior', mode: 'walk', pos: [44.95, 7.75], target: [41.4, 1.2, 4.2] },
  { id: 'cocina', label: 'Cocina · comedor', group: 'interior', mode: 'walk', pos: [42.6, 6.4], target: [39.0, 1.0, 4.0] },
  { id: 'distribuidor', label: 'Distribuidor', group: 'interior', mode: 'walk', pos: [46.7, 6.0], target: [52, 1.5, 6.0] },
  { id: 'dormitorio', label: 'Dormitorio 1 · principal', group: 'interior', mode: 'walk', pos: [54.6, 7.2], target: [53.4, 0.9, 3.6] },
  { id: 'dormitorio2', label: 'Dormitorio 2', group: 'interior', mode: 'walk', pos: [49.0, 9.55], target: [46.6, 0.8, 7.6] },
  { id: 'dormitorio3', label: 'Dormitorio 3', group: 'interior', mode: 'walk', pos: [49.55, 9.55], target: [52.0, 0.8, 7.6] },
  { id: 'aerea', label: 'Vista aérea', group: 'general', mode: 'aerial', pos: [30, 8], h: 70, target: [31, 0, 7] },
  { id: 'orbita', label: 'Vista general', group: 'general', mode: 'orbit', pos: [14, 34], h: 19, target: [36, 1, 6] },
  { id: 'test-corredera', label: 'Prueba corredera', group: 'exterior', mode: 'walk', pos: [45.2, 9.9], target: [45.2, 1.6, 5.0], hidden: true },
  { id: 'planta', label: 'Planta 3D (sección)', group: 'general', mode: 'orbit', pos: [47.5, 19.5], h: 15, target: [46.6, 0, 6.4] },
]

/** Vistas que activan la sección (planta 3D) */
export const SECTION_VIEWS = new Set(['planta'])

export const START_VIEW = 'vial'
