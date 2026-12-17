import * as THREE from 'three'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Environment, useEnvironment } from '@react-three/drei'
import { SCENE_CENTER } from '../data/site'
import { sunDirection } from '../lib/geo'
import { useStore, type Lighting as L } from '../state/store'

/**
 * Iluminación natural: cielo HDRI (Poly Haven, CC0) + sol direccional con sombras.
 * El HDRI se gira para que su sol coincida con el sol calculado para Sada (≈43,4° N)
 * en cada momento del día (azimut/elevación aproximados de un día de primavera-verano).
 */
export const LIGHT_PRESETS: Record<L, {
  label: string; file: string; hdrU: number; az: number; el: number
  sun: number; sunColor: string; env: number; bg: number; fog: string
}> = {
  manana: { label: 'Mañana', file: 'manana.hdr', hdrU: 0.5999, az: 108, el: 37.9, sun: 3.2, sunColor: '#fff0dc', env: 0.9, bg: 1.0, fog: '#cfdbe4' },
  mediodia: { label: 'Mediodía', file: 'mediodia.hdr', hdrU: 0.595, az: 182, el: 47.9, sun: 3.6, sunColor: '#fff6ea', env: 0.95, bg: 1.0, fog: '#d3dee6' },
  tarde: { label: 'Atardecer', file: 'tarde.hdr', hdrU: 0.6003, az: 262, el: 19.1, sun: 3.0, sunColor: '#ffc98f', env: 0.8, bg: 1.0, fog: '#e3d6c8' },
  noche: { label: 'Noche', file: 'noche.hdr', hdrU: 0.5, az: 140, el: 38, sun: 0.12, sunColor: '#9fb4d8', env: 0.35, bg: 0.6, fog: '#0d1118' },
}

/** Signo de la convención de giro del fondo en three.js (comprobado visualmente) */
const ROT_SIGN = -1

export function Lighting() {
  const lighting = useStore((s) => s.lighting)
  const quality = useStore((s) => s.quality)
  const p = LIGHT_PRESETS[lighting]
  const { scene } = useThree()
  const sun = useRef<THREE.DirectionalLight>(null)
  const dir = useMemo(() => sunDirection(p.az, p.el), [p])
  const rotY = useMemo(() => {
    const phi0 = (p.hdrU - 0.5) * Math.PI * 2
    const phiT = Math.atan2(dir.z, dir.x)
    return ROT_SIGN * (phiT - phi0)
  }, [p, dir])
  const target = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => {
    target.position.set(SCENE_CENTER[0], 1, SCENE_CENTER[1])
    scene.add(target)
    if (sun.current) sun.current.target = target
    return () => { scene.remove(target) }
  }, [scene, target])
  const { gl } = useThree()
  // Sombras estáticas: el sol no se mueve, así que el mapa de sombras solo se recalcula cuando cambia algo
  const showRoof = useStore((s) => s.showRoof)
  const section = useStore((s) => s.section)
  const showCars = useStore((s) => s.showCars)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    // también tras la carga progresiva de modelos y texturas
    const ids = [400, 1500, 4000, 9000].map((t) => window.setTimeout(() => { gl.shadowMap.needsUpdate = true }, t))
    return () => ids.forEach((i) => window.clearTimeout(i))
  }, [gl, lighting, quality, showRoof, section, showCars])
  useEffect(() => {
    // perspectiva atmosférica: la bruma da profundidad al paisaje lejano
    scene.fog = new THREE.Fog(p.fog, lighting === 'noche' ? 90 : 110, lighting === 'noche' ? 650 : 1100)
    gl.shadowMap.type = THREE.PCFShadowMap
  }, [scene, p, gl, lighting])
  const size = quality === 'alta' ? 4096 : 2048
  const D = 48
  return (
    <>
      {/* iluminación ambiental: HDR reducido (1k) en su propio Suspense; el fondo visible es un JPEG */}
      <Suspense fallback={null}>
        <Environment
          files={`${import.meta.env.BASE_URL}hdri/${p.file}`}
          environmentRotation={[0, rotY, 0]}
          environmentIntensity={p.env}
        />
      </Suspense>
      <SkyBackground file={p.file.replace('.hdr', '.jpg')} rotY={rotY} intensity={p.bg * (lighting === 'noche' ? 0.55 : 1.45)} />
      <PreloadSkies />
      <directionalLight
        ref={sun}
        key={size}
        position={[SCENE_CENTER[0] + dir.x * 150, 1 + dir.y * 150, SCENE_CENTER[1] + dir.z * 150]}
        intensity={p.sun}
        color={p.sunColor}
        castShadow
        shadow-mapSize={[size, size]}
        shadow-bias={-0.00025}
        shadow-normalBias={0.035}
        shadow-camera-left={-D}
        shadow-camera-right={D}
        shadow-camera-top={D}
        shadow-camera-bottom={-D}
        shadow-camera-near={10}
        shadow-camera-far={330}
        shadow-radius={lighting === 'noche' ? 2 : 3.5}
        shadow-blurSamples={12}
      />
      <hemisphereLight args={lighting === 'noche' ? ['#2a3550', '#0a0c08', 0.05] : ['#dfe8f0', '#4a5a3a', 0.12]} />
    </>
  )
}

/** Precarga en segundo plano los cielos de las demás horas (tras entrar en la finca) */
function PreloadSkies() {
  const entered = useStore((s) => s.entered)
  useEffect(() => {
    if (!entered) return
    const id = window.setTimeout(() => {
      for (const k of Object.keys(LIGHT_PRESETS) as L[]) {
        useEnvironment.preload({ files: `${import.meta.env.BASE_URL}hdri/${LIGHT_PRESETS[k].file}` })
        void loadSky(LIGHT_PRESETS[k].file.replace('.hdr', '.jpg'))
      }
    }, 6000)
    return () => window.clearTimeout(id)
  }, [entered])
  return null
}

/** Fondo del cielo: JPEG equirectangular decodificado por el navegador (no bloquea la página).
 *  Se mantiene el cielo anterior hasta que el nuevo está listo (sin parpadeos). */
const skyCache = new Map<string, Promise<THREE.Texture>>()
function loadSky(file: string) {
  if (!skyCache.has(file)) {
    skyCache.set(file, new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}sky/${file}`).then((t) => {
      t.mapping = THREE.EquirectangularReflectionMapping
      t.colorSpace = THREE.SRGBColorSpace
      return t
    }))
  }
  return skyCache.get(file)!
}
function SkyBackground({ file, rotY, intensity }: { file: string; rotY: number; intensity: number }) {
  const { scene } = useThree()
  useEffect(() => {
    let alive = true
    loadSky(file).then((t) => {
      if (!alive) return
      scene.background = t
      scene.backgroundRotation.set(0, rotY, 0)
      scene.backgroundIntensity = intensity
    })
    return () => { alive = false }
  }, [file, rotY, intensity, scene])
  return null
}
