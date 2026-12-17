import * as THREE from 'three'
import { useMemo } from 'react'
import { FURNITURE } from '../../data/furniture'
import { H } from '../../data/house'
import { GeoBuilder } from '../../lib/builder'
import { rng } from '../../lib/geo'
import { useMats } from '../../lib/materials'
import { Furnishings } from './Furnishings'

/** Lienzo abstracto (paisaje atlántico en tonos tierra) generado por código */
function paintingTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 512)
  grd.addColorStop(0, '#d9d2c3'); grd.addColorStop(0.55, '#c9b79a'); grd.addColorStop(1, '#8d7a5c')
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512)
  const r = rng(5)
  for (let i = 0; i < 7; i++) {
    g.fillStyle = ['#6f7d6a', '#a4876a', '#3f4d47', '#c4a77d', '#e6dfd0', '#7d8f93', '#5a5040'][i]
    g.globalAlpha = 0.55 + r() * 0.3
    g.beginPath(); g.ellipse(80 + r() * 360, 180 + r() * 260, 60 + r() * 140, 20 + r() * 60, r() * 0.4 - 0.2, 0, Math.PI * 2); g.fill()
  }
  g.globalAlpha = 1
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 1.22, 1 / 0.82)
  return t
}

/** Cuadros y detalles de paredes */
function buildDecor() {
  const frame = new GeoBuilder(), art = new GeoBuilder(true)
  const pic = (x0: number, y0: number, z: number, w: number, h: number, dir: 1 | -1, c: THREE.Color) => {
    frame.box(x0, y0, Math.min(z, z + dir * 0.03), x0 + w, y0 + h, Math.max(z, z + dir * 0.03))
    art.box(x0 + 0.04, y0 + 0.04, Math.min(z + dir * 0.03, z + dir * 0.031), x0 + w - 0.04, y0 + h - 0.04, Math.max(z + dir * 0.03, z + dir * 0.031), { color: c })
  }
  pic(5.05, 1.2, H.extWall, 1.3, 0.9, 1, new THREE.Color(1, 1, 1)) // salón, sobre el sofá
  return { frame: frame.build(), art: art.build() }
}

/** Acabados de acento: lamas de roble tras el televisor y pared del cabecero en verde salvia */
function buildAccents() {
  const slats = new GeoBuilder(), sage = new GeoBuilder()
  // panel de lamas verticales de roble (cara oeste del tabique del vestíbulo, x = 8,44)
  for (let z = 0.42; z < 2.02; z += 0.065) slats.box(8.44 - 0.035, 0.12, z, 8.44 - 0.002, H.ceiling - 0.02, z + 0.04, { grain: 'y' })
  slats.box(8.44 - 0.012, 0.12, 0.4, 8.44 - 0.002, H.ceiling - 0.02, 2.04)
  // dormitorio principal: muro este interior (x = 19,12), detrás del cabecero
  sage.box(H.length - H.extWall - 0.004, 0, 3.24, H.length - H.extWall - 0.001, H.ceiling, H.wingDepth - H.extWall - 0.02, { skip: ['px'] })
  return { slats: slats.build(), sage: sage.build() }
}

export function Interior() {
  const m = useMats()
  const decor = useMemo(buildDecor, [])
  const accents = useMemo(buildAccents, [])
  const artMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: paintingTexture() }), [])
  return (
    <group name="interior">
      <Furnishings items={FURNITURE} />
      <mesh geometry={decor.frame} material={m.oakFurniture} />
      <mesh geometry={accents.slats} material={m.oakFurniture} castShadow receiveShadow name="lamas-roble-tv" />
      <mesh geometry={accents.sage} material={m.paintSage} receiveShadow name="pared-cabecero" />
      <mesh geometry={decor.art} material={artMat} />
    </group>
  )
}
