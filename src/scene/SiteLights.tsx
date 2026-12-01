import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { BBQ_PATIO, GATE, HOUSE_FFL, POOL, STEPPING_STONES } from '../data/site'
import { bbqLevel, floorY, frontPoint } from '../lib/collision'
import { GeoBuilder } from '../lib/builder'
import { useMats } from '../lib/materials'
import { groundY, toY } from '../lib/terrain'
import { useStore } from '../state/store'

/**
 * Iluminación exterior del jardín (atardecer y noche): foco subacuático de la piscina,
 * balizas en el camino, luz sobre la mesa de la barbacoa y apliques del portal.
 */
export function SiteLights() {
  const m = useMats()
  const lighting = useStore((s) => s.lighting)
  const on = lighting === 'noche' || lighting === 'tarde'
  const night = lighting === 'noche'
  const bollards = useMemo(() => {
    const b = new GeoBuilder(), cap = new GeoBuilder()
    const pts: [number, number][] = STEPPING_STONES.filter((_, i) => i % 3 === 1).map(([u, v]) => [u, v + 0.75])
    pts.push([55.0, 0.95], [52.0, 0.95], [49.0, 0.95], [58.9, 9.4], [43.8, 0.95])
    for (const [u, v] of pts) {
      const y = groundY(u, v)
      b.box(u - 0.05, y, v - 0.05, u + 0.05, y + 0.55, v + 0.05)
      cap.box(u - 0.045, y + 0.42, v - 0.051, u + 0.045, y + 0.5, v + 0.051)
    }
    return { posts: b.build(), caps: cap.build(), pts }
  }, [])
  const deckY = floorY((POOL.u0 + POOL.u1) / 2, (POOL.v0 + POOL.v1) / 2)
  const bx = (BBQ_PATIO.u0 + BBQ_PATIO.u1) / 2
  const g1 = frontPoint(GATE.v0 - 0.2), g2 = frontPoint(GATE.v1 + 0.2)
  return (
    <group name="iluminacion-exterior">
      <mesh geometry={bollards.posts} material={m.anthracite} castShadow />
      <mesh geometry={bollards.caps} material={on ? m.lampWarm : m.tintedGlass} />
      {/* conjunto fijo de luces (sin montar/desmontar): solo cambia la intensidad */}
      <pointLight position={[(POOL.u0 + POOL.u1) / 2, deckY - 0.7, (POOL.v0 + POOL.v1) / 2]} color="#6fd3ff" intensity={night ? 14 : on ? 4 : 0} distance={10} decay={2} />
      <pointLight position={[bx, bbqLevel() + 2.3, 5.6]} color="#ffcf91" intensity={night ? 9 : on ? 3 : 0} distance={8} decay={2} />
      <pointLight position={[(g1[0] + g2[0]) / 2 - 0.6, toY(HOUSE_FFL) + 1.4, (g1[1] + g2[1]) / 2]} color="#ffcf91" intensity={night ? 5 : on ? 1.5 : 0} distance={9} decay={2} />
    </group>
  )
}

/** Vista de planta 3D: recorta muros, fachada y carpinterías a 1,35 m sobre el suelo interior */
export function SectionClip() {
  const m = useMats()
  const { gl } = useThree()
  const section = useStore((s) => s.section)
  useEffect(() => {
    gl.localClippingEnabled = true
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), toY(HOUSE_FFL) + 1.35)
    const mats = [m.woodWall, m.facadeConcrete, m.woodWarm, m.membrane, m.anthracite, m.glass, m.whiteLacquer, m.timber, m.darkWindow, m.whitePaint]
    for (const mat of mats) { mat.clippingPlanes = section ? [plane] : null; mat.clipShadows = true; mat.needsUpdate = true }
  }, [section, gl, m])
  return null
}
