import * as THREE from 'three'
import { useMemo } from 'react'
import { H, TERRACES, WALLS, type Rect } from '../../data/house'
import { HOUSE_FFL, HOUSE_GRADE, HOUSE_ORIGIN } from '../../data/site'
import { GeoBuilder } from '../../lib/builder'
import { rng } from '../../lib/geo'
import { useMats } from '../../lib/materials'
import { toY } from '../../lib/terrain'
import { useStore } from '../../state/store'
import { CLAD, solidPieces, wallFrame } from './wallGeometry'
import { Openings } from './Openings'
import { Interior } from './Interior'

const GRADE = toY(HOUSE_GRADE) - toY(HOUSE_FFL) // cota del terreno relativa al FFL (≈ −0,35)

/** Muros de hormigón (paramentos interiores vistos) */
function buildWalls() {
  const b = new GeoBuilder()
  for (const w of WALLS) {
    const f = wallFrame(w)
    const d0 = w.exterior ? CLAD.concrete : 0
    for (const p of solidPieces(w.from, w.to, 0, H.ceiling, w.openings)) {
      // en esquinas exteriores se recorta el hormigón para no asomar entre las tablas
      const a = w.exterior && p.a === w.from ? p.a + CLAD.concrete : p.a
      const bb = w.exterior && p.b === w.to ? p.b - CLAD.concrete : p.b
      const [x0, z0, x1, z1] = f.rect(a, bb, d0, w.thickness)
      b.box(x0, p.y0, z0, x1, p.y1, z1)
    }
  }
  return b.build()
}

/** Revestimiento exterior: lámina oscura + tablas verticales de pino (fachada ventilada) */
/** Tramos de fachada revestidos de madera: paredes que dan a las terrazas (como en la casa de Casanova) */
const WOOD_FACES: Record<string, [number, number][]> = {
  W: [[0, H.depth]], // fondo de la terraza cubierta
  N: [[8.36, 10.2]], // recibidor del acceso descubierto
}
const PANEL = 2.6 // ancho de panel de hormigón (juntas verticales de 12 mm)

/** Fachada ventilada: paneles de hormigón pulido gris claro y, en las terrazas, tablas de pino */
function buildCladding() {
  const membrane = new GeoBuilder(), slats = new GeoBuilder(true), panels = new GeoBuilder()
  const r = rng(21)
  const top = H.parapetTop - 0.04, bottom = -0.06
  const W = 0.09, GAP = 0.016
  type Face = { id?: string; axis: 'x' | 'z'; from: number; to: number; at: number; thickness: number; exterior?: 'n' | 's' | 'e' | 'w'; openings?: typeof WALLS[number]['openings'] }
  const face = (w: Face, y0 = bottom, y1 = top) => {
    const f = wallFrame(w as typeof WALLS[number])
    // cámara / lámina oscura (se ve en las juntas)
    for (const p of solidPieces(w.from, w.to, y0, y1, w.openings)) {
      const [x0, z0, x1, z1] = f.rect(p.a, p.b, CLAD.slat + 0.004, CLAD.membrane)
      membrane.box(x0, p.y0, z0, x1, p.y1, z1)
    }
    const wood = (w.id && WOOD_FACES[w.id]) || []
    const ops = (a: number, b: number) => (w.openings ?? []).filter((o) => o.b > a && o.a < b).map((o) => ({ ...o, a: Math.max(o.a, a), b: Math.min(o.b, b) }))
    // tramos: madera o paneles de hormigón
    const cuts = new Set<number>([w.from, w.to])
    for (const [a, b] of wood) { cuts.add(Math.max(w.from, a)); cuts.add(Math.min(w.to, b)) }
    for (let x = w.from + PANEL; x < w.to - 0.3; x += PANEL) cuts.add(x)
    const xs = [...cuts].filter((x) => x >= w.from && x <= w.to).sort((p, q) => p - q)
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1]
      if (b - a < 0.01) continue
      const isWood = wood.some(([p, q]) => a >= p - 1e-6 && b <= q + 1e-6)
      if (isWood) {
        let k = 0
        for (let x = a; x < b - 0.02; x += W + GAP, k++) {
          const e = Math.min(x + W, b)
          const proud = k % 2 === 0 ? 0 : 0.012
          const tone = 0.82 + r() * 0.26
          const color = new THREE.Color(tone, tone * (0.97 + r() * 0.04), tone * (0.93 + r() * 0.05))
          const off: [number, number] = [r() * 4, r() * 4]
          for (const p of solidPieces(x, e, y0, y1, ops(x, e))) {
            const [x0, z0, x1, z1] = f.rect(x, e, -proud, CLAD.slat)
            slats.box(x0, p.y0, z0, x1, p.y1, z1, { color, uvOffset: off })
          }
        }
      } else {
        // panel de hormigón con junta de 12 mm a cada lado del corte
        const pa = a === w.from ? a : a + 0.006, pb = b === w.to ? b : b - 0.006
        for (const p of solidPieces(pa, pb, y0, y1, ops(pa, pb))) {
          const [x0, z0, x1, z1] = f.rect(p.a, p.b, 0, CLAD.slat)
          panels.box(x0, p.y0, z0, x1, p.y1, z1, { uvOffset: [a * 0.37, 0] })
        }
      }
    }
  }
  for (const w of WALLS) if (w.exterior) face(w)
  // frentes del voladizo de la terraza cubierta (franja superior)
  const t = TERRACES.covered
  face({ axis: 'z', from: t[1], to: t[3], at: t[0], thickness: 0.32, exterior: 'w' }, H.ceiling - 0.02, top)
  face({ axis: 'x', from: t[0], to: t[2], at: 0, thickness: 0.32, exterior: 'n' }, H.ceiling - 0.02, top)
  face({ axis: 'x', from: t[0], to: t[2], at: H.depth - 0.32, thickness: 0.32, exterior: 's' }, H.ceiling - 0.02, top)
  return { membrane: membrane.build(), slats: slats.build(), panels: panels.build() }
}

/** Cubierta plana: forjado, canto rodado y albardilla perimetral */
function buildRoof() {
  const slab = new GeoBuilder(), gravel = new GeoBuilder(), coping = new GeoBuilder()
  const t = TERRACES.covered
  const y0 = H.ceiling + 0.02, y1 = H.roofTop
  slab.box(t[0] + 0.03, y0, 0.03, H.length - 0.03, y1 - 0.02, H.depth - 0.03)
  slab.box(H.wingX0 + 0.03, y0, H.depth - 0.03, H.wingX1 - 0.03, y1 - 0.02, H.wingDepth - 0.03)
  const i = 0.14
  gravel.box(t[0] + i, y1 - 0.03, i, H.length - i, y1, H.depth - i, { skip: ['ny'] })
  gravel.box(H.wingX0 + i, y1 - 0.03, H.depth - i - 0.01, H.wingX1 - i, y1, H.wingDepth - i, { skip: ['ny'] })
  const ct = H.parapetTop, cw = 0.15
  const edge = (x0: number, z0: number, x1: number, z1: number) => coping.box(x0, ct - 0.09, z0, x1, ct, z1)
  edge(t[0] - 0.01, -0.01, H.length + 0.01, cw)
  edge(t[0] - 0.01, H.depth - cw, H.wingX0 + cw, H.depth + 0.01)
  edge(H.wingX1 - cw, H.depth - cw, H.length + 0.01, H.depth + 0.01)
  edge(t[0] - 0.01, -0.01, t[0] + cw, H.depth + 0.01)
  edge(H.length - cw, -0.01, H.length + 0.01, H.depth + 0.01)
  edge(H.wingX0 - 0.01, H.depth, H.wingX0 + cw, H.wingDepth + 0.01)
  edge(H.wingX1 - cw, H.depth, H.wingX1 + 0.01, H.wingDepth + 0.01)
  edge(H.wingX0 - 0.01, H.wingDepth - cw, H.wingX1 + 0.01, H.wingDepth + 0.01)
  // peto interior bajo la albardilla (para que el canto rodado quede contenido)
  return { slab: slab.build(), gravel: gravel.build(), coping: coping.build() }
}

/** Techo de madera: entablado + vigas laminadas vistas */
function buildCeiling() {
  const boards = new GeoBuilder(), beams = new GeoBuilder()
  const t = TERRACES.covered
  const y = H.ceiling
  boards.box(t[0], y, 0, H.length, y + 0.02, H.depth, { skip: ['py', 'px', 'nx', 'pz', 'nz'] })
  boards.box(H.wingX0, y, H.depth, H.wingX1, y + 0.02, H.wingDepth, { skip: ['py', 'px', 'nx', 'pz', 'nz'] })
  const bw = 0.09, bd = H.beamDepth
  for (let x = t[0] + 0.35; bd > 0 && x < H.length - 0.3; x += 0.62) {
    const inWing = x > H.wingX0 + 0.32 && x < H.wingX1 - 0.32
    const z0 = x < 0 ? 0.05 : H.extWall, z1 = x < 0 ? H.depth - 0.05 : inWing ? H.wingDepth - H.extWall : H.depth - H.extWall
    beams.box(x - bw / 2, y - bd, z0, x + bw / 2, y, z1, { grain: 'z' })
  }
  return { boards: boards.build(), beams: beams.build() }
}

/** Forjado sanitario visto, suelo interior y losas de terrazas */
function buildBase() {
  const plinth = new GeoBuilder(), floor = new GeoBuilder(), slabs = new GeoBuilder()
  const inset = 0.02
  plinth.box(inset, GRADE - 0.4, inset, H.length - inset, -0.04, H.depth - inset)
  plinth.box(H.wingX0 + inset, GRADE - 0.4, H.depth - 0.1, H.wingX1 - inset, -0.04, H.wingDepth - inset)
  floor.box(H.extWall - 0.01, -0.02, H.extWall - 0.01, H.length - H.extWall + 0.01, 0, H.depth - H.extWall + 0.01, { skip: ['ny'] })
  floor.box(H.wingX0 + H.extWall - 0.01, -0.02, H.depth - H.extWall, H.wingX1 - H.extWall + 0.01, 0, H.wingDepth - H.extWall + 0.01, { skip: ['ny'] })
  // umbrales de los huecos de paso exteriores
  floor.box(TERRACES.entrance[0] + 0.2, -0.02, -0.01, TERRACES.entrance[2] - 0.64, 0.0, H.extWall)
  const lvl = TERRACES.level
  const slab = (r: Rect) => slabs.box(r[0], GRADE - 0.3, r[1], r[2], lvl, r[3])
  slab(TERRACES.covered); slab(TERRACES.uncovered); slab(TERRACES.entrance)
  return { plinth: plinth.build(), floor: floor.build(), slabs: slabs.build() }
}

/** Terraza cubierta: pilares de madera y celosía de lamas verticales al norte (estilo Addomo) */
function buildTerraceStructure() {
  const posts = new GeoBuilder(), screen = new GeoBuilder(true)
  const t = TERRACES.covered, lvl = TERRACES.level
  // pilares de madera laminada 16 × 16 y jácena de borde 16 × 30 bajo el vuelo de la cubierta
  posts.box(t[0], lvl, 0.0, t[0] + 0.16, H.ceiling - 0.3, 0.16)
  posts.box(t[0], lvl, H.depth - 0.16, t[0] + 0.16, H.ceiling - 0.3, H.depth)
  posts.box(t[0], H.ceiling - 0.3, 0.0, t[0] + 0.16, H.ceiling, H.depth, { grain: 'z' })
  const r = rng(4)
  for (let x = t[0] + 0.2; x < -0.06; x += 0.085) {
    const tone = 0.9 + r() * 0.2
    screen.box(x, lvl, 0.02, x + 0.045, H.ceiling - 0.16, 0.085, { color: new THREE.Color(tone, tone, tone), uvOffset: [r() * 3, 0] })
  }
  // rastreles de la celosía
  posts.box(t[0] + 0.16, H.ceiling - 0.16, 0.02, -0.02, H.ceiling - 0.08, 0.09)
  posts.box(t[0] + 0.16, lvl, 0.02, -0.02, lvl + 0.08, 0.09)
  return { posts: posts.build(), screen: screen.build() }
}

/** Unidad exterior de aerotermia junto a la fachada norte */
function buildHeatPump() {
  const b = new GeoBuilder(), g = new GeoBuilder()
  // junto a la cocina, fuera de la franja de aparcamiento
  b.box(1.2, GRADE + 0.08, -0.52, 2.2, GRADE + 0.85, -0.14)
  g.box(1.32, GRADE + 0.2, -0.535, 1.95, GRADE + 0.78, -0.52)
  b.box(1.15, GRADE, -0.58, 2.25, GRADE + 0.08, -0.08)
  return { body: b.build(), grille: g.build() }
}

export function House() {
  const m = useMats()
  const showRoof = useStore((s) => s.showRoof && !s.section)
  const walls = useMemo(buildWalls, [])
  const clad = useMemo(buildCladding, [])
  const roof = useMemo(buildRoof, [])
  const ceiling = useMemo(buildCeiling, [])
  const base = useMemo(buildBase, [])
  const terrace = useMemo(buildTerraceStructure, [])
  const hp = useMemo(buildHeatPump, [])
  const screenMat = m.woodWarm
  return (
    <group position={[HOUSE_ORIGIN[0], toY(HOUSE_FFL), HOUSE_ORIGIN[1]]} name="vivienda">
      <mesh geometry={walls} material={m.woodWall} castShadow receiveShadow name="paredes-interiores-enlucidas" />
      <mesh geometry={clad.membrane} material={m.membrane} castShadow receiveShadow />
      <mesh geometry={clad.panels} material={m.facadeConcrete} castShadow receiveShadow name="fachada-hormigon" />
      <mesh geometry={clad.slats} material={m.woodWarm} castShadow receiveShadow name="fachada-madera-terrazas" />
      <mesh geometry={base.plinth} material={m.plinthConcrete} castShadow receiveShadow name="forjado-sanitario" />
      <mesh geometry={base.floor} material={m.floor} receiveShadow name="tarima" />
      <mesh geometry={base.slabs} material={m.concreteSlab} castShadow receiveShadow name="terrazas" />
      <mesh geometry={terrace.posts} material={m.ceilingWood} castShadow receiveShadow />
      <mesh geometry={terrace.screen} material={screenMat} castShadow receiveShadow name="celosia" />
      <group visible={showRoof} name="cubierta">
        <mesh geometry={roof.slab} material={m.concrete} castShadow receiveShadow />
        <mesh geometry={roof.gravel} material={m.gravel} receiveShadow />
        <mesh geometry={roof.coping} material={m.galvanised} castShadow receiveShadow name="remate-chapa" />
        <mesh geometry={ceiling.boards} material={m.ceilingWood} receiveShadow name="techo-madera" />
        <mesh geometry={ceiling.beams} material={m.ceilingWood} castShadow receiveShadow />
      </group>
      <mesh geometry={hp.body} material={m.whiteMatte} castShadow receiveShadow name="aerotermia" />
      <mesh geometry={hp.grille} material={m.blackMetal} />
      <Openings />
      <Interior />
      <RoomLights />
    </group>
  )
}

/** Luz interior cálida por estancia (y apliques exteriores al atardecer) */
function RoomLights() {
  // Conjunto FIJO de luces: encender/apagar o cambiar de ambiente solo cambia intensidades
  // (cambiar el número de luces obliga a recompilar todos los shaders y congela la página)
  const on = useStore((s) => s.interiorLights)
  const lighting = useStore((s) => s.lighting)
  const k = !on ? 0 : lighting === 'noche' ? 2.6 : lighting === 'tarde' ? 2.0 : 1.45
  const e = lighting === 'noche' ? 1 : lighting === 'tarde' ? 0.5 : 0
  // una luz por zona (x, z, intensidad base): salón-comedor, cocina, acceso, distribuidor, dormitorios 2 y 3, principal
  const pts: [number, number, number][] = [
    [2.2, 3.8, 4], [6.0, 2.2, 4], [9.36, 1.6, 2], [12.3, 2.6, 2.4], [11.78, 4.9, 2.6], [14.9, 4.9, 2.6], [17.8, 4.4, 3.2],
  ]
  return (
    <group name="iluminacion">
      {pts.map(([x, z, i], n) => (
        <pointLight key={n} position={[x, H.ceiling - 0.45, z]} intensity={i * k} distance={n < 2 ? 8 : 5} decay={2} color="#ffd6a3" />
      ))}
      {/* apliques de fachada: terraza cubierta, acceso norte y terraza descubierta */}
      <pointLight position={[-1.25, H.ceiling - 0.25, 2.7]} intensity={6 * e} distance={7} decay={2} color="#ffcf91" />
      <pointLight position={[9.06, 2.2, -0.6]} intensity={4 * e} distance={6} decay={2} color="#ffcf91" />
      <pointLight position={[6.44, 2.2, 5.9]} intensity={4 * e} distance={6} decay={2} color="#ffcf91" />
    </group>
  )
}
