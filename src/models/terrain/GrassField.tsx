import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { FOOTPRINT, TERRACES } from '../../data/house'
import {
  BBQ_PATIO, HEDGE_NORTH, LOW_WALL_PATH, NEIGHBOURS, NEIGHBOUR_WALL, ROAD_WIDTH, OAK, PARCEL, PAVING_RECTS, POOL_DECK, SHED, STEPPING_STONES,
} from '../../data/site'
import { distToSegment, houseToSite, insidePolygon, rng } from '../../lib/geo'
import { groundY, roadInfo } from '../../lib/terrain'
import { useStore } from '../../state/store'

/**
 * Mata de césped: 5 hojas curvadas y afiladas (3 tramos), de 0 a 1 en altura (se escala en la GPU).
 * El color va de la raíz (oscura, en sombra) a la punta (más clara y amarillenta).
 */
function bladeClump() {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = []
  const r = rng(3)
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.05
    const x = Math.cos(a) * d, z = Math.sin(a) * d
    const w = 0.0035 + r() * 0.0025, h = 0.75 + r() * 0.5
    const ry = r() * Math.PI * 2, bend = 0.18 + r() * 0.3
    const c = Math.cos(ry), s = Math.sin(ry)
    const base = pos.length / 3
    const segs = [0, 0.4, 0.75, 1]
    for (const t of segs) {
      const ww = w * (1 - t * 0.92), y = h * t, f = bend * t * t * h
      for (const side of [-1, 1]) {
        if (t === 1 && side === 1) continue
        const lx = side * ww, lz = f
        pos.push(x + lx * c - lz * s, y, z + lx * s + lz * c)
        uv.push(side < 0 ? 0 : 1, t)
        const k = t
        col.push(0.03 + 0.19 * k * k, 0.065 + 0.27 * k, 0.018 + 0.06 * k)
      }
    }
    // tiras: (0,1) (2,3) (4,5) (6) → triángulos
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4, base + 3, base + 5, base + 4, base + 4, base + 5, base + 6)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  const n = new Float32Array(pos.length)
  for (let i = 0; i < n.length; i += 3) n[i + 1] = 1
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
  g.setIndex(idx)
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

/** Rejilla de alturas del terreno y máscara de césped (1 = crece césped) sobre la parcela */
const HM = { u0: -12, v0: -24, su: 90, sv: 58, res: 0.25 }
function heightMask() {
  const nx = Math.round(HM.su / HM.res), ny = Math.round(HM.sv / HM.res)
  const data = new Float32Array(nx * ny * 4)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u = HM.u0 + (i + 0.5) * HM.res, v = HM.v0 + (j + 0.5) * HM.res
    const k = (j * nx + i) * 4
    data[k] = groundY(u, v) - 0.004
    const inP = insidePolygon([u, v], PARCEL)
    data[k + 1] = inP && !excluded(u, v) ? 1 : 0
    data[k + 2] = !inP && meadowOK(u, v) ? 1 : 0
    data[k + 3] = 1
  }
  const t = new THREE.DataTexture(data, nx, ny, THREE.RGBAFormat, THREE.FloatType)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

/**
 * CÉSPED EN LA GPU: un mosaico de matas que acompaña al observador (posiciones fijas en el mundo, sin
 * "nadar"), apoyadas en el terreno (textura de alturas), solo donde hay césped (máscara) y que se
 * desvanecen con la distancia hasta fundirse con la textura del suelo.
 */
/** Prado fuera de la parcela: no en el vial, edificios vecinos, muro ni seto */
function meadowOK(u: number, v: number) {
  if (roadInfo(u, v).d < ROAD_WIDTH / 2 + 0.35) return false
  if (Math.abs(v) < 1.0 && u > -1 && u < 60) return false // seto norte
  for (const n of NEIGHBOURS) if (insidePolygon([u, v], n.corners)) return false
  for (let i = 0; i < NEIGHBOUR_WALL.length - 1; i++) if (distToSegment([u, v], NEIGHBOUR_WALL[i], NEIGHBOUR_WALL[i + 1]).d < 0.3) return false
  for (let i = 0; i < LOW_WALL_PATH.length - 1; i++) if (distToSegment([u, v], LOW_WALL_PATH[i], LOW_WALL_PATH[i + 1]).d < 0.3) return false
  return true
}

export function GrassField() {
  const quality = useStore((s) => s.quality)
  const { mesh, material } = useMemo(() => {
    const TILE = quality === 'alta' ? 34 : 26
    const count = quality === 'alta' ? 72000 : 26000
    const r = rng(11)
    const clump = bladeClump()
    const geo = new THREE.InstancedBufferGeometry()
    geo.index = clump.index
    for (const k of ['position', 'uv', 'color', 'normal']) geo.setAttribute(k, clump.getAttribute(k))
    const off = new Float32Array(count * 2), rnd = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      off[i * 2] = r() * TILE; off[i * 2 + 1] = r() * TILE
      for (let c = 0; c < 4; c++) rnd[i * 4 + c] = r()
    }
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 2))
    geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rnd, 4))
    geo.instanceCount = count
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(30, 0, 6), 1e4)
    const hm = heightMask()
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })
    const uniforms = {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uTile: { value: TILE }, uHM: { value: hm },
      uHMRect: { value: new THREE.Vector4(HM.u0, HM.v0, HM.su, HM.sv) }, uFade: { value: new THREE.Vector2(TILE * 0.28, TILE * 0.48) },
    }
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uTime; uniform vec3 uCam; uniform float uTile; uniform sampler2D uHM; uniform vec4 uHMRect; uniform vec2 uFade;
attribute vec2 aOffset; attribute vec4 aRand;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `
vec2 base = uCam.xz + mod(aOffset - uCam.xz + 0.5 * uTile, uTile) - 0.5 * uTile;
vec2 tuv = (base - uHMRect.xy) / uHMRect.zw;
vec4 hm = textureLod(uHM, tuv, 0.0);
float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
float dcam = distance(base, uCam.xz);
float fade = 1.0 - smoothstep(uFade.x, uFade.y, dcam);
// césped segado (g) o prado sin segar fuera de la parcela (b): más alto, más ralo y más amarillento
float meadow = hm.b * step(0.45, aRand.z);
float hs = ((0.075 + 0.055 * aRand.x) * hm.g + (0.16 + 0.2 * aRand.x) * meadow) * inside * fade;
float ang = aRand.y * 6.2831853;
vec3 p = position;
p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
p.y *= hs;
p.xz *= (0.85 + 0.4 * aRand.w);
float wind = sin(uTime * 1.7 + base.x * 0.55 + base.y * 0.8) * 0.6 + sin(uTime * 3.4 + base.x * 2.3 + base.y * 1.7) * 0.25;
p.x += wind * 0.018 * uv.y * uv.y * step(0.0001, hs);
vec3 transformed = vec3(base.x, hm.r, base.y) + p;
// color por mata (vColor ya está asignado por <color_vertex>, que va antes)
vColor.rgb *= (0.82 + 0.36 * aRand.w) * mix(vec3(1.0), vec3(1.9, 1.45, 0.75), step(0.955, aRand.z));
vColor.rgb *= mix(vec3(1.0), vec3(1.25, 1.12, 0.8), hm.b);`)

      material.userData.shader = sh
    }
    material.customProgramCacheKey = () => 'grass-gpu-v3'
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.name = 'cesped-hojas'
    material.userData.uniforms = uniforms
    return { mesh, material }
  }, [quality])

  useFrame(({ clock, camera }) => {
    const u = material.userData.uniforms
    u.uTime.value = clock.elapsedTime
    u.uCam.value.copy(camera.position)
  })
  return <primitive object={mesh} />
}
