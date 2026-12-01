import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { MaterialsProvider } from './lib/materials'
import { Lighting } from './scene/Lighting'
import { Effects } from './scene/Effects'
import { CameraRig } from './controls/CameraRig'
import { Terrain } from './models/terrain/Terrain'
import { GrassField } from './models/terrain/GrassField'
import { Boundaries } from './models/site/Boundaries'
import { House } from './models/house/House'
import { Pool } from './models/garden/Pool'
import { Shed } from './models/garden/Shed'
import { Forest, Oak } from './models/garden/Trees'
import { Surroundings } from './models/environment/Environment'
import { Landing } from './ui/Landing'
import { SectionClip, SiteLights } from './scene/SiteLights'
import { Furnishings } from './models/house/Furnishings'
import { GARDEN_ITEMS, isCar } from './data/furniture'
import { floorY } from './lib/collision'
import { useStore } from './state/store'

const GARDEN = GARDEN_ITEMS.filter((p) => !isCar(p))
const CARS = GARDEN_ITEMS.filter(isCar)

function GardenFurniture() {
  const cars = useStore((s) => s.showCars)
  return (
    <>
      <Furnishings items={GARDEN} floor={floorY} />
      <Furnishings items={CARS} floor={floorY} visible={cars} />
    </>
  )
}
import { Hud } from './ui/Hud'

/** Aviso y recuperación si el navegador pierde el contexto gráfico (falta de memoria de vídeo) */
function useContextLossGuard(canvas: HTMLCanvasElement | null) {
  useEffect(() => {
    if (!canvas) return
    const lost = (e: Event) => { e.preventDefault(); document.body.classList.add('gl-lost') }
    const restored = () => { document.body.classList.remove('gl-lost'); useStore.getState().setQuality('media') }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored) }
  }, [canvas])
}

export default function App() {
  const quality = useStore((s) => s.quality)
  const [dpr, setDpr] = useState(1.5)
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  useContextLossGuard(canvas)
  return (
    <>
      <Canvas
        shadows
        dpr={quality === 'alta' ? dpr : 1}
        camera={{ fov: 60, near: 0.05, far: 4000, position: [90, 30, 60] }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false }}
        onCreated={(state) => {
          state.gl.toneMapping = THREE.NoToneMapping
          setCanvas(state.gl.domElement)
          if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        }}
      >
        {/* resolución adaptativa: baja si el equipo no mantiene la fluidez y sube si sobra potencia */}
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} flipflops={3} onFallback={() => setDpr(1)} />
        <Suspense fallback={null}>
          <Lighting />
          <MaterialsProvider>
            <Terrain />
            <GrassField />
            <Boundaries />
            <House />
            <Pool />
            <Shed />
            <Oak />
            <Forest />
            <Surroundings />
            <GardenFurniture />
            <SiteLights />
            <SectionClip />
          </MaterialsProvider>
          <Effects />
        </Suspense>
        <CameraRig />
      </Canvas>
      <Landing />
      <Hud />
    </>
  )
}
