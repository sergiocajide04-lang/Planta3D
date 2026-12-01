import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import App from './App'
import { useStore } from './state/store'
import { ROOMS } from './data/house'
import { HOUSE_FFL, HOUSE_ORIGIN, BASE_ELEVATION } from './data/site'

if (import.meta.env.DEV) {
  // ganchos de prueba (solo en desarrollo): tools/*.mjs
  const w = window as unknown as Record<string, unknown>
  w.__store = useStore
  w.__THREE = THREE
  w.__rooms = ROOMS.map((r) => ({ ...r, origin: HOUSE_ORIGIN, ffl: HOUSE_FFL - BASE_ELEVATION }))
}
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
