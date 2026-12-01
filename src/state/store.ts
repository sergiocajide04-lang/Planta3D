import { create } from 'zustand'

export type Mode = 'intro' | 'walk' | 'orbit' | 'aerial' | 'transition'
export type Lighting = 'manana' | 'mediodia' | 'tarde' | 'noche'
export type Quality = 'alta' | 'media'

interface State {
  entered: boolean
  enter: () => void
  mode: Mode
  setMode: (m: Mode) => void
  /** Petición de vista predefinida (nonce para repetir la misma) */
  view: { id: string; nonce: number } | null
  goTo: (id: string) => void
  lighting: Lighting
  setLighting: (l: Lighting) => void
  showRoof: boolean
  setShowRoof: (b: boolean) => void
  showContext: boolean
  setShowContext: (b: boolean) => void
  interiorLights: boolean
  setInteriorLights: (b: boolean) => void
  quality: Quality
  setQuality: (q: Quality) => void
  gateOpen: boolean
  setGateOpen: (b: boolean) => void
  /** Posición del observador en la parcela (para el plano de situación) */
  player: { u: number; v: number; yaw: number }
  setPlayer: (p: { u: number; v: number; yaw: number }) => void
  /** Teletransporte en modo caminar desde el plano */
  teleport: { u: number; v: number; nonce: number } | null
  requestTeleport: (u: number, v: number) => void
  showHelp: boolean
  setShowHelp: (b: boolean) => void
  /** Coches de comprobación en las plazas de aparcamiento */
  showCars: boolean
  setShowCars: (b: boolean) => void
  /** Vista de planta 3D / sección: oculta cubierta y techos y recorta los muros a media altura */
  section: boolean
  setSection: (b: boolean) => void
  /** Velocidad de paseo (m/s) */
  walkSpeed: number
  setWalkSpeed: (n: number) => void
  /** Ratón capturado (modo caminar con puntero bloqueado) */
  pointerLocked: boolean
  setPointerLocked: (b: boolean) => void
}

const isMobile = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)

export const useStore = create<State>((set) => ({
  entered: false,
  enter: () => set({ entered: true }),
  mode: 'intro',
  setMode: (mode) => set({ mode }),
  view: null,
  goTo: (id) => set({ view: { id, nonce: Math.random() } }),
  lighting: 'mediodia',
  setLighting: (lighting) => set({ lighting }),
  showRoof: true,
  setShowRoof: (showRoof) => set({ showRoof }),
  showContext: true,
  setShowContext: (showContext) => set({ showContext }),
  interiorLights: true,
  setInteriorLights: (interiorLights) => set({ interiorLights }),
  quality: isMobile ? 'media' : 'alta',
  setQuality: (quality) => set({ quality }),
  gateOpen: false,
  setGateOpen: (gateOpen) => set({ gateOpen }),
  player: { u: 70, v: 5, yaw: 0 },
  setPlayer: (player) => set({ player }),
  teleport: null,
  requestTeleport: (u, v) => set({ teleport: { u, v, nonce: Math.random() } }),
  showHelp: false,
  setShowHelp: (showHelp) => set({ showHelp }),
  showCars: true,
  setShowCars: (showCars) => set({ showCars }),
  section: false,
  setSection: (section) => set({ section }),
  walkSpeed: 2.6,
  setWalkSpeed: (walkSpeed) => set({ walkSpeed }),
  pointerLocked: false,
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
}))

/** Entrada de movimiento compartida (teclado + joystick táctil) */
export const walkInput = { forward: 0, right: 0, run: false }
