import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { POOL, POOL_DECK } from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { rng } from '../../lib/geo'
import { useMats } from '../../lib/materials'
import { groundY } from '../../lib/terrain'

/**
 * PISCINA (propuesta) 8 × 4 m con tarima de madera perimetral a nivel,
 * en la línea de las piscinas de las casas Addomo.
 */
export function Pool() {
  const m = useMats()
  const deckY = useMemo(() => groundY((POOL_DECK.u0 + POOL_DECK.u1) / 2, (POOL_DECK.v0 + POOL_DECK.v1) / 2) + POOL_DECK.height, [])
  const geo = useMemo(() => {
    const deck = new GeoBuilder(true), shell = new GeoBuilder(), skirt = new GeoBuilder(true), coping = new GeoBuilder()
    const r = rng(17)
    const { u0, u1, v0, v1 } = POOL_DECK
    const bw = 0.14, gap = 0.006
    // tablas de tarima en dirección u, recortadas por el vaso
    for (let v = v0; v < v1 - 0.01; v += bw + gap) {
      const vb = Math.min(v + bw, v1)
      const tone = 0.85 + r() * 0.25
      const c = new THREE.Color(tone, tone * 0.98, tone * 0.95)
      const segs: [number, number][] = v + bw > POOL.v0 && v < POOL.v1 ? [[u0, POOL.u0 - 0.0], [POOL.u1, u1]] : [[u0, u1]]
      for (const [a, b] of segs) {
        // tablas de 2,4 m con juntas al tresbolillo
        let s = a - r() * 1.2
        while (s < b) {
          const e = Math.min(s + 2.4, b), ss = Math.max(s, a)
          if (e - ss > 0.05) deck.box(ss + 0.003, deckY - 0.03, v, e - 0.003, deckY, vb, { color: c, uvOffset: [r() * 5, r() * 5] })
          s += 2.4
        }
      }
    }
    // faldón perimetral de la tarima
    const gy = deckY - POOL_DECK.height - 0.1
    skirt.box(u0, gy, v0 - 0.02, u1, deckY - 0.03, v0, { color: new THREE.Color(0.8, 0.8, 0.8) })
    skirt.box(u0, gy, v1, u1, deckY - 0.03, v1 + 0.02, { color: new THREE.Color(0.8, 0.8, 0.8) })
    skirt.box(u0 - 0.02, gy, v0, u0, deckY - 0.03, v1, { color: new THREE.Color(0.8, 0.8, 0.8) })
    skirt.box(u1, gy, v0, u1 + 0.02, deckY - 0.03, v1, { color: new THREE.Color(0.8, 0.8, 0.8) })
    // vaso (paredes y fondo vistos desde dentro)
    const { u0: a0, u1: a1, v0: b0, v1: b1, depth } = POOL
    const yb = deckY - depth
    shell.box(a0, yb - 0.1, b0, a1, yb, b1, { skip: ['ny'] })
    shell.box(a0 - 0.1, yb, b0, a0, deckY - 0.03, b1)
    shell.box(a1, yb, b0, a1 + 0.1, deckY - 0.03, b1)
    shell.box(a0, yb, b0 - 0.1, a1, deckY - 0.03, b0)
    shell.box(a0, yb, b1, a1, deckY - 0.03, b1 + 0.1)
    // escalera interior (peldaños de obra en una esquina)
    for (let i = 0; i < 3; i++) shell.box(a1 - 1.2, yb, b0, a1, deckY - 0.03 - 0.3 * (i + 1), b0 + 0.35 * (3 - i))
    // borde de coronación en piedra clara
    const k = 0.3
    coping.box(a0 - k, deckY - 0.04, b0 - k, a1 + k, deckY + 0.004, b0)
    coping.box(a0 - k, deckY - 0.04, b1, a1 + k, deckY + 0.004, b1 + k)
    coping.box(a0 - k, deckY - 0.04, b0, a0, deckY + 0.004, b1)
    coping.box(a1, deckY - 0.04, b0, a1 + k, deckY + 0.004, b1)
    return { deck: deck.build(), shell: shell.build(), skirt: skirt.build(), coping: coping.build() }
  }, [deckY])

  const water = useMemo(() => {
    const n = m.waterNormals.clone()
    n.wrapS = n.wrapT = THREE.RepeatWrapping
    n.repeat.set(0.35, 0.35)
    n.needsUpdate = true
    return new THREE.MeshPhysicalMaterial({
      color: '#2d9fbf', transparent: true, opacity: 0.62, roughness: 0.03, metalness: 0,
      normalMap: n, normalScale: new THREE.Vector2(0.18, 0.18), envMapIntensity: 1.2,
      clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false,
    })
  }, [m])
  const shellMat = useMemo(() => { const t = m.tiles.clone(); t.color = new THREE.Color(0.7, 0.92, 0.98); return t }, [m])
  const copingMat = useMemo(() => { const t = m.concrete.clone(); t.color = new THREE.Color(1.05, 1.02, 0.96); return t }, [m])
  useFrame((_, dt) => {
    const t = water.normalMap!
    t.offset.x += dt * 0.012; t.offset.y += dt * 0.007
  })
  const W = POOL.u1 - POOL.u0, D = POOL.v1 - POOL.v0
  return (
    <group name="piscina">
      <mesh geometry={geo.deck} material={m.deck} castShadow receiveShadow name="tarima-piscina" />
      <mesh geometry={geo.skirt} material={m.deck} castShadow receiveShadow />
      <mesh geometry={geo.shell} material={shellMat} receiveShadow name="vaso" />
      <mesh geometry={geo.coping} material={copingMat} castShadow receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position={[(POOL.u0 + POOL.u1) / 2, deckY - POOL.waterDrop, (POOL.v0 + POOL.v1) / 2]} material={water} renderOrder={3} name="agua">
        <planeGeometry args={[W, D, 1, 1]} />
      </mesh>
      {/* mobiliario de la piscina: data/furniture.ts (GARDEN_ITEMS) */}
    </group>
  )
}
