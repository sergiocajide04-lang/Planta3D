import * as THREE from 'three'
import { useMemo } from 'react'
import { SHED } from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { rng } from '../../lib/geo'
import { useMats } from '../../lib/materials'
import { groundY } from '../../lib/terrain'

/**
 * CASETO DE JARDÍN (nuevo) — 5,00 × 2,50 m, al fondo de la finca, transversal a la parcela
 * (girado 90° respecto al anexo del plano, por indicación del propietario) y paralelo al lindero oeste.
 * Se modela en un sistema local (largo en x, puerta en +z) y se gira para que la puerta mire a la casa.
 * Estructura ligera de madera (no de hormigón): lamas verticales de pino, cubierta a un agua
 * con remate metálico, doble puerta de lamas hacia el jardín y ventana alta.
 */
export function Shed() {
  const m = useMats()
  const geo = useMemo(() => {
    const { hFront, hBack } = SHED
    const L = SHED.v1 - SHED.v0, D = SHED.u1 - SHED.u0
    const u0 = -L / 2, u1 = L / 2, v0 = -D / 2, v1 = D / 2
    const y0 = 0
    const slats = new GeoBuilder(true), dark = new GeoBuilder(), metal = new GeoBuilder(), base = new GeoBuilder(), glass = new GeoBuilder()
    const r = rng(41)
    const hAt = (v: number) => hBack + ((v - v0) / (v1 - v0)) * (hFront - hBack) // cubierta: alta hacia el jardín (sur)
    base.box(u0 - 0.05, y0 - 0.3, v0 - 0.05, u1 + 0.05, y0 + 0.12, v1 + 0.05)
    const fy = y0 + 0.12
    // núcleo oscuro (cámara tras las lamas)
    dark.box(u0 + 0.03, fy, v0 + 0.03, u1 - 0.03, fy + hBack - 0.05, v1 - 0.03)
    const door = { a: (u0 + u1) / 2 - SHED.door / 2, b: (u0 + u1) / 2 + SHED.door / 2, h: 2.05 }
    const win = { a: v0 + 0.5, b: v1 - 0.5, y0: 1.5, y1: 1.95 }
    const slat = (x0: number, z0: number, x1: number, z1: number, ya: number, yb: number) => {
      const t = 0.82 + r() * 0.22
      slats.box(x0, ya, z0, x1, yb, z1, { color: new THREE.Color(t * 0.95, t * 0.92, t * 0.88), uvOffset: [r() * 4, r() * 4] })
    }
    const W = 0.095, G = 0.018
    // fachada sur (frente, con puerta doble)
    for (let u = u0; u < u1 - 0.01; u += W + G) {
      const ub = Math.min(u + W, u1)
      const top = fy + hFront - 0.06
      if (ub > door.a && u < door.b) slat(u, v1, ub, v1 + 0.022, fy + door.h, top)
      else slat(u, v1, ub, v1 + 0.022, fy, top)
    }
    // fachada norte
    for (let u = u0; u < u1 - 0.01; u += W + G) slat(u, v0 - 0.022, Math.min(u + W, u1), v0, fy, fy + hBack - 0.06)
    // laterales (con ventana alta en el oeste)
    for (const [x, west] of [[u0 - 0.022, true], [u1, false]] as [number, boolean][]) {
      for (let v = v0 - 0.022; v < v1 + 0.02; v += W + G) {
        const vb = Math.min(v + W, v1 + 0.022)
        const top = fy + hAt((v + vb) / 2) - 0.06
        if (west && vb > win.a && v < win.b) {
          slat(x, v, x + 0.022, vb, fy, fy + win.y0)
          slat(x, v, x + 0.022, vb, fy + win.y1, top)
        } else slat(x, v, x + 0.022, vb, fy, top)
      }
    }
    glass.box(u0 - 0.01, fy + win.y0, win.a, u0 + 0.01, fy + win.y1, win.b)
    metal.box(u0 - 0.04, fy + win.y0 - 0.03, win.a - 0.03, u0 + 0.0, fy + win.y0, win.b + 0.03)
    // puertas de lamas (cerradas) sobre bastidor
    for (let u = door.a; u < door.b - 0.01; u += W + G) {
      const ub = Math.min(u + W, door.b)
      slat(u, v1 + 0.025, ub, v1 + 0.047, fy + 0.03, fy + door.h - 0.02)
    }
    metal.box(door.a, fy, v1 + 0.02, door.b, fy + 0.03, v1 + 0.05)
    metal.box((door.a + door.b) / 2 - 0.004, fy + 0.03, v1 + 0.047, (door.a + door.b) / 2 + 0.004, fy + door.h - 0.02, v1 + 0.05)
    metal.box((door.a + door.b) / 2 - 0.1, fy + 1.0, v1 + 0.05, (door.a + door.b) / 2 - 0.08, fy + 1.3, v1 + 0.07)
    metal.box((door.a + door.b) / 2 + 0.08, fy + 1.0, v1 + 0.05, (door.a + door.b) / 2 + 0.1, fy + 1.3, v1 + 0.07)
    for (const yy of [0.25, 1.75]) for (const ux of [door.a + 0.02, door.b - 0.32])
      metal.box(ux, fy + yy, v1 + 0.047, ux + 0.3, fy + yy + 0.04, v1 + 0.052) // pernios
    // cubierta a un agua con vuelo y remate de chapa antracita
    const ov = 0.22
    const roof = new GeoBuilder()
    const ra = new THREE.Vector3(0, hFront - hBack, v1 - v0).normalize()
    const angle = Math.atan2(hFront - hBack, v1 - v0)
    const len = Math.hypot(v1 - v0 + 2 * ov, (hFront - hBack) * (1 + (2 * ov) / (v1 - v0)))
    void ra
    roof.orientedBox((u0 + u1) / 2, fy + (hFront + hBack) / 2 + 0.03, (v0 + v1) / 2, u1 - u0 + 2 * ov, 0.07, len, 0, {})
    const g = roof.build()
    // inclinar alrededor del eje u
    const mtx = new THREE.Matrix4().makeTranslation(-(u0 + u1) / 2, -(fy + (hFront + hBack) / 2 + 0.03), -(v0 + v1) / 2)
    mtx.premultiply(new THREE.Matrix4().makeRotationX(-angle))
    mtx.premultiply(new THREE.Matrix4().makeTranslation((u0 + u1) / 2, fy + (hFront + hBack) / 2 + 0.03, (v0 + v1) / 2))
    g.applyMatrix4(mtx)
    // grava/zahorra delante del caseto
    const apron = new GeoBuilder()
    apron.box(u0 + 0.6, y0 - 0.02, v1 + 0.08, u1 - 0.6, y0 + 0.025, v1 + 0.95, { skip: ['ny'] })
    return { slats: slats.build(), dark: dark.build(), metal: metal.build(), base: base.build(), glass: glass.build(), roof: g, apron: apron.build() }
  }, [])
  const slatMat = useMemo(() => { const c = m.cladding.clone(); c.color = new THREE.Color(2.3, 2.05, 1.75); return c }, [m])
  const cu = (SHED.u0 + SHED.u1) / 2, cv = (SHED.v0 + SHED.v1) / 2
  return (
    <group name="caseto-jardin" position={[cu, groundY(cu, cv), cv]} rotation-y={Math.PI / 2 - SHED.rot}>
      <mesh geometry={geo.slats} material={slatMat} castShadow receiveShadow />
      <mesh geometry={geo.dark} material={m.membrane} castShadow receiveShadow />
      <mesh geometry={geo.metal} material={m.anthracite} castShadow receiveShadow />
      <mesh geometry={geo.base} material={m.concrete} castShadow receiveShadow />
      <mesh geometry={geo.glass} material={m.darkWindow} />
      <mesh geometry={geo.roof} material={m.anthracite} castShadow receiveShadow />
      <mesh geometry={geo.apron} material={m.gravel} receiveShadow />
    </group>
  )
}
