import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { FOOTPRINT, TERRACES } from '../../data/house'
import {
  BBQ_PATIO, HEDGE_NORTH, LOW_WALL_PATH, OAK, PARCEL, PAVING_RECTS, POOL_DECK, SHED, STEPPING_STONES,
} from '../../data/site'
import { distToSegment, houseToSite, insidePolygon, rng } from '../../lib/geo'
import { groundY } from '../../lib/terrain'
import { useStore } from '../../state/store'

/** Matojo de hojas de césped (corte reciente: 4–9 cm) */
function bladeClump() {
  const pos: number[] = [], uv: number[] = [], col: number[] = []
  const r = rng(3)
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.06
    const x = Math.cos(a) * d, z = Math.sin(a) * d
    const w = 0.006 + r() * 0.005, h = 0.6 + r() * 0.4
    const ry = r() * Math.PI, lean = (r() - 0.5) * 0.35
    const c = Math.cos(ry), s = Math.sin(ry)
    const pts: [number, number, number, number][] = [
      [-w, 0, 0, 0], [w, 0, 0, 0], [lean * 0.4, h, lean * 0.2, 1],
    ]
    for (const [px, py, pz, t] of pts) {
      pos.push(x + px * c - pz * s, py, z + px * s + pz * c); uv.push(0.5, t)
      const g = 0.45 + t * 0.55
      col.push(0.07 * g, 0.16 * g, 0.035 * g)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  const n = new Float32Array(pos.length)
  for (let i = 0; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0 }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
  return g
}

const excluded = (u: number, v: number) => {
  if (!insidePolygon([u, v], PARCEL)) return true
  for (const r of [...FOOTPRINT, TERRACES.covered, TERRACES.uncovered, TERRACES.entrance]) {
    const a = houseToSite(r[0] - 0.05, r[1] - 0.05), b = houseToSite(r[2] + 0.05, r[3] + 0.05)
    if (u > a[0] && u < b[0] && v > a[1] && v < b[1]) return true
  }
  for (const r of PAVING_RECTS) if (u > r.u0 - 0.05 && u < r.u1 && v > r.v0 - 0.05 && v < r.v1 + 0.05) return true
  if (u > POOL_DECK.u0 - 0.05 && u < POOL_DECK.u1 + 0.05 && v > POOL_DECK.v0 - 0.05 && v < POOL_DECK.v1 + 0.05) return true
  if (u > SHED.u0 - 0.5 && u < SHED.u1 + 0.6 && v > SHED.v0 - 0.4 && v < SHED.v1 + 0.4) return true
  if (u > BBQ_PATIO.u0 - 0.05 && u < BBQ_PATIO.u1 + 0.05 && v > BBQ_PATIO.v0 - 0.05 && v < BBQ_PATIO.v1 + 0.05) return true
  if (v < HEDGE_NORTH.vCenter + HEDGE_NORTH.thickness / 2 - 0.05) return true
  if (Math.hypot(u - OAK.u, v - OAK.v) < 0.5) return true
  for (const [su, sv] of STEPPING_STONES) if (Math.abs(u - su) < 0.3 && Math.abs(v - sv) < 0.48) return true
  for (let i = 0; i < LOW_WALL_PATH.length - 1; i++) if (distToSegment([u, v], LOW_WALL_PATH[i], LOW_WALL_PATH[i + 1]).d < 0.14) return true
  return false
}

export function GrassField() {
  const quality = useStore((s) => s.quality)
  const ref = useRef<THREE.InstancedMesh>(null)
  const { geometry, material, count, matrices, colors } = useMemo(() => {
    const density = quality === 'alta' ? 90 : 35
    const r = rng(11)
    const xs = PARCEL.map((p) => p[0]), zs = PARCEL.map((p) => p[1])
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
    const target = Math.round((x1 - x0) * (z1 - z0) * density)
    const mats: number[] = [], cols: number[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3()
    for (let i = 0; i < target; i++) {
      const u = x0 + r() * (x1 - x0), v = z0 + r() * (z1 - z0)
      if (excluded(u, v)) continue
      const h = 0.045 + r() * 0.05
      e.set(0, r() * Math.PI * 2, 0); q.setFromEuler(e)
      s.set(1, h, 1); p.set(u, groundY(u, v) - 0.004, v)
      m4.compose(p, q, s); mats.push(...m4.elements)
      const t = 0.85 + r() * 0.3
      cols.push(t * (0.95 + r() * 0.1), t, t * (0.9 + r() * 0.15))
    }
    const geometry = bladeClump()
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })
    material.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 }
      material.userData.shader = sh
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.6 + ip.x * 0.7 + ip.z * 0.9) * 0.12 + sin(uTime * 3.1 + ip.x * 2.3) * 0.04;
        transformed.x += sway * uv.y * uv.y;`)
    }
    return { geometry, material, count: mats.length / 16, matrices: mats, colors: cols }
  }, [quality])

  const inst = useMemo(() => {
    const im = new THREE.InstancedMesh(geometry, material, count)
    im.instanceMatrix.array.set(matrices)
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors), 3)
    im.receiveShadow = true
    im.frustumCulled = false
    return im
  }, [geometry, material, count, matrices, colors])

  useFrame(({ clock }) => {
    const sh = material.userData.shader
    if (sh) sh.uniforms.uTime.value = clock.elapsedTime
  })
  return <primitive object={inst} ref={ref} name="cesped-hojas" />
}
