import * as THREE from 'three'
import { useEffect, useMemo, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Tree } from '@dgreenheck/ez-tree'
import { OAK, PARCEL, ROAD_CENTER, SCENE_CENTER, type V2 } from '../../data/site'
import { distToSegment, insidePolygon, rng, smoothPolyline } from '../../lib/geo'
import { groundY } from '../../lib/terrain'
import { useStore } from '../../state/store'

/**
 * Árbol procedimental (ez-tree, MIT) convertido a materiales PBR (para recibir la luz del HDRI)
 * con balanceo de hojas por viento.
 */
const windUniform = { value: 0 }

function pbrTree(preset: string, seed: number, tweak?: (o: Tree['options']) => void) {
  const t = new Tree()
  t.loadPreset(preset)
  t.options.seed = seed
  tweak?.(t.options)
  t.generate()
  const bm = t.branchesMesh.material as THREE.MeshPhongMaterial
  const lm = t.leavesMesh.material as THREE.MeshPhongMaterial
  const bark = new THREE.MeshStandardMaterial({ map: bm.map, normalMap: bm.normalMap, aoMap: bm.aoMap, roughnessMap: (bm as unknown as { roughnessMap?: THREE.Texture }).roughnessMap ?? null, color: bm.color, roughness: 1 })
  const leaves = new THREE.MeshStandardMaterial({
    map: lm.map, color: lm.color, side: THREE.DoubleSide, alphaTest: Math.max(0.45, lm.alphaTest), roughness: 0.75,
  })
  leaves.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = position.x * 0.13 + position.z * 0.11 + position.y * 0.05;
      transformed.x += sin(uWind * 1.3 + ph) * 0.25 * smoothstep(0.0, 40.0, position.y);
      transformed.z += cos(uWind * 1.1 + ph * 1.3) * 0.2 * smoothstep(0.0, 40.0, position.y);`)
  }
  leaves.customProgramCacheKey = () => 'ezleaves'
  t.branchesMesh.material = bark
  t.leavesMesh.material = leaves
  bm.dispose(); lm.dispose()
  const box = new THREE.Box3().setFromObject(t)
  return { tree: t as THREE.Object3D, height: box.max.y - box.min.y, branches: t.branchesMesh, leaves: t.leavesMesh }
}

/** El carballo (roble) de la finca — único árbol que se conserva */
export function Oak() {
  const tree = useMemo(() => {
    const r = pbrTree('Oak Large', 23399, (o) => { o.leaves.count = Math.round(o.leaves.count * 1.1); o.leaves.tint = 0xd8e8c0 })
    const s = OAK.height / r.height
    r.tree.scale.setScalar(s)
    r.tree.position.set(OAK.u, groundY(OAK.u, OAK.v) - 0.05, OAK.v)
    r.tree.rotation.y = 0.7
    r.tree.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    return r.tree
  }, [])
  useFrame(({ clock }) => { windUniform.value = clock.elapsedTime })
  useEffect(() => () => { tree.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose() }) }, [tree])
  return <primitive object={tree} name="carballo" />
}

/** Arbolado del entorno (bosque mixto gallego, setos de fondo): instancias de 4 variantes */
interface Spot { u: number; v: number; s: number; r: number; kind: number }

function forestSpots(): Spot[] {
  const r = rng(77)
  const out: Spot[] = []
  const road = smoothPolyline(ROAD_CENTER, 4)
  const nearRoad = (p: V2) => { for (let i = 0; i < road.length - 1; i++) if (distToSegment(p, road[i], road[i + 1]).d < 6) return true; return false }
  const ok = (u: number, v: number) => !insidePolygon([u, v], PARCEL) && !nearRoad([u, v]) && !(u > -5 && u < 62 && v > -30 && v < -2)
  // masas de bosque: oeste, sur lejano, este (al otro lado del vial), norte
  const belts: { c: V2; rx: number; rz: number; n: number; kinds: number[] }[] = [
    { c: [-60, 20], rx: 45, rz: 55, n: 95, kinds: [0, 0, 1, 2] },
    { c: [-20, 95], rx: 70, rz: 30, n: 80, kinds: [0, 1, 2, 2] },
    { c: [40, 120], rx: 70, rz: 25, n: 60, kinds: [0, 2, 1] },
    { c: [125, 40], rx: 30, rz: 70, n: 70, kinds: [0, 1, 2] },
    { c: [110, -70], rx: 50, rz: 35, n: 55, kinds: [0, 2, 1] },
    { c: [-40, -75], rx: 55, rz: 30, n: 60, kinds: [0, 1, 2] },
    { c: [-16, 12], rx: 9, rz: 13, n: 14, kinds: [0, 1] }, // linde oeste (visible en las fotos)
  ]
  for (const b of belts) for (let i = 0; i < Math.round(b.n * 1.8); i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r())
    const u = b.c[0] + Math.cos(a) * b.rx * d, v = b.c[1] + Math.sin(a) * b.rz * d
    if (!ok(u, v)) continue
    out.push({ u, v, s: 0.75 + r() * 0.5, r: r() * Math.PI * 2, kind: b.kinds[Math.floor(r() * b.kinds.length)] })
  }
  // hileras de árboles en lindes de prados
  const rows: [V2, V2, number][] = [[[-10, 58], [75, 66], 14], [[72, -20], [96, 60], 9], [[-30, -5], [-25, 60], 10]]
  for (const [a, b, n] of rows) for (let i = 0; i < n; i++) {
    const t = (i + r() * 0.5) / n
    const u = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 3, v = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 3
    if (ok(u, v)) out.push({ u, v, s: 0.7 + r() * 0.4, r: r() * 6.28, kind: Math.floor(r() * 2) })
  }
  return out
}

/** Espera a que las texturas (data-URI de ez-tree) estén decodificadas */
function texturesReady(mats: THREE.Material[]) {
  return mats.every((m) => {
    const map = (m as THREE.MeshStandardMaterial).map
    const img = map?.image as HTMLImageElement | undefined
    return !map || (img && (img.complete ?? true) && (img.width ?? 1) > 0)
  })
}

/**
 * Impostor: se fotografía el árbol una vez (vista lateral ortográfica) y se usa como
 * billboard cruzado. Para el arbolado lejano: ~4 triángulos por árbol en lugar de ~12.000.
 */
function bakeImpostor(gl: THREE.WebGLRenderer, tree: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(tree)
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
  const w = Math.max(size.x, size.z), h = size.y
  const res = 512
  const rt = new THREE.WebGLRenderTarget(res, Math.round((res * h) / w), { samples: 4 })
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, w * 4)
  cam.position.set(c.x, c.y, c.z + w * 2)
  cam.lookAt(c)
  const scene = new THREE.Scene()
  scene.add(new THREE.AmbientLight(0xffffff, 1.6))
  const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(0.5, 1, 1); scene.add(d)
  const holder = new THREE.Group(); holder.add(tree.clone()); scene.add(holder)
  const prevTarget = gl.getRenderTarget(), prevClear = gl.getClearColor(new THREE.Color()), prevAlpha = gl.getClearAlpha()
  gl.setRenderTarget(rt); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(scene, cam)
  gl.setRenderTarget(prevTarget); gl.setClearColor(prevClear, prevAlpha)
  return { texture: rt.texture, width: w, height: h, baseOffset: c.y - h / 2 }
}

function crossGeometry(w: number, h: number, y0: number) {
  const g1 = new THREE.PlaneGeometry(w, h); g1.translate(0, h / 2 + y0, 0)
  const g2 = g1.clone(); g2.rotateY(Math.PI / 2)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (const g of [g1, g2]) {
    const o = pos.length / 3
    pos.push(...(g.attributes.position.array as Float32Array)); uv.push(...(g.attributes.uv.array as Float32Array))
    idx.push(...Array.from(g.index!.array as Uint16Array).map((i) => i + o))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(idx)
  return g
}

const NEAR_RADIUS = 75

export function Forest() {
  const quality = useStore((s) => s.quality)
  const gl = useThree((s) => s.gl)
  const data = useMemo(() => {
    const variants = [
      { preset: 'Oak Medium', seed: 101, h: 14, tweak: (o: Tree['options']) => { o.leaves.count = Math.round(o.leaves.count * 0.8) } },
      { preset: 'Ash Medium', seed: 202, h: 16, tweak: (o: Tree['options']) => { o.leaves.count = Math.round(o.leaves.count * 0.8) } },
      { preset: 'Oak Medium', seed: 303, h: 12, tweak: (o: Tree['options']) => { o.leaves.count = Math.round(o.leaves.count * 0.8); o.leaves.tint = 0xc8dcb0 } },
    ].map((v) => ({ ...v, ...pbrTree(v.preset, v.seed, v.tweak) }))
    const all = forestSpots().filter((s) => s.kind < 3)
    const near = all.filter((s) => Math.hypot(s.u - SCENE_CENTER[0], s.v - SCENE_CENTER[1]) < NEAR_RADIUS)
    const far = all.filter((s) => Math.hypot(s.u - SCENE_CENTER[0], s.v - SCENE_CENTER[1]) >= NEAR_RADIUS).filter((_, i) => quality === 'alta' || i % 2 === 0)
    // árboles cercanos: geometría real instanciada
    const meshes: THREE.InstancedMesh[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    variants.forEach((vr, k) => {
      const list = near.filter((s) => s.kind === k)
      if (!list.length) return
      const base = vr.h / vr.height
      for (const src of [vr.branches, vr.leaves]) {
        const im = new THREE.InstancedMesh(src.geometry, src.material as THREE.Material, list.length)
        list.forEach((s, i) => {
          e.set(0, s.r, 0); q.setFromEuler(e)
          const sc = base * s.s
          m4.compose(new THREE.Vector3(s.u, groundY(s.u, s.v) - 0.2, s.v), q, new THREE.Vector3(sc, sc, sc))
          im.setMatrixAt(i, m4)
        })
        im.computeBoundingSphere()
        im.castShadow = quality === 'alta' && list.length < 40
        meshes.push(im)
      }
    })
    return { variants, far, meshes }
  }, [quality])

  // arbolado lejano: impostores (cuando las texturas de hojas estén listas)
  const [impostors, setImpostors] = useState<THREE.InstancedMesh[]>([])
  useEffect(() => {
    let raf = 0, cancelled = false
    const tryBake = () => {
      if (cancelled) return
      const mats = data.variants.flatMap((v) => [v.branches.material as THREE.Material, v.leaves.material as THREE.Material])
      if (!texturesReady(mats)) { raf = requestAnimationFrame(tryBake); return }
      const out: THREE.InstancedMesh[] = []
      data.variants.forEach((vr, k) => {
        const list = data.far.filter((s) => s.kind === k)
        if (!list.length) return
        const scale = vr.h / vr.height
        const t = vr.tree.clone(); t.scale.setScalar(scale); t.updateMatrixWorld(true)
        const imp = bakeImpostor(gl, t)
        const mat = new THREE.MeshStandardMaterial({ map: imp.texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, color: new THREE.Color(0.95, 1, 0.9) })
        const geo = crossGeometry(imp.width, imp.height, imp.baseOffset)
        const im = new THREE.InstancedMesh(geo, mat, list.length)
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
        list.forEach((s, i) => {
          e.set(0, s.r, 0); q.setFromEuler(e)
          m4.compose(new THREE.Vector3(s.u, groundY(s.u, s.v) - 0.2, s.v), q, new THREE.Vector3(s.s, s.s, s.s))
          im.setMatrixAt(i, m4)
        })
        im.computeBoundingSphere()
        out.push(im)
      })
      setImpostors(out)
    }
    raf = requestAnimationFrame(tryBake)
    return () => { cancelled = true; cancelAnimationFrame(raf) }
  }, [data, gl])

  return (
    <group name="arbolado-entorno">
      {data.meshes.map((m, i) => <primitive key={`n${i}`} object={m} />)}
      {impostors.map((m, i) => <primitive key={`f${i}`} object={m} />)}
    </group>
  )
}
