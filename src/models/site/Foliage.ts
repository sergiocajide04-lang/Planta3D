import * as THREE from 'three'
import { fbm, rng } from '../../lib/geo'

/**
 * Masa vegetal recortada (seto o hiedra) a lo largo de una polilínea:
 * núcleo deformado con ruido + tarjetas de hojas instanciadas sobre la superficie.
 */
export interface MassOptions {
  path: [number, number][] // (u, v)
  baseY: (u: number, v: number) => number
  height: number
  thickness: number
  /** desplazamiento lateral del eje (positivo = hacia +normal izquierda) */
  seed: number
  cardsPerM2: number
  cardSize: [number, number]
  roundTop?: number
}

export function buildMass(o: MassOptions) {
  const r = rng(o.seed)
  // ---------- núcleo ----------
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const surf: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
  const ringN = 10 // perfil: lateral izq. (4) + techo (2) + lateral der. (4)
  let base = 0
  const segs: { a: [number, number]; b: [number, number]; len: number }[] = []
  for (let i = 0; i < o.path.length - 1; i++) {
    const a = o.path[i], b = o.path[i + 1]
    segs.push({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) })
  }
  const total = segs.reduce((s, x) => s + x.len, 0)
  const step = 0.35
  const n = Math.max(2, Math.ceil(total / step))
  const profile = (t: number) => {
    // t 0..1 recorre la sección: base izq → techo → base der.
    const H = o.height, T = o.thickness / 2, R = o.roundTop ?? 0.25
    const pts: [number, number][] = [
      [-T, 0], [-T * 1.02, H * 0.3], [-T * 0.98, H * 0.6], [-T * 0.92, H - R],
      [-T * 0.6, H], [T * 0.6, H], [T * 0.92, H - R], [T * 0.98, H * 0.6], [T * 1.02, H * 0.3], [T, 0],
    ]
    const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k] as [number, number]
  }
  let acc = 0, si = 0
  for (let k = 0; k <= n; k++) {
    const d = (k / n) * total
    while (si < segs.length - 1 && d > acc + segs[si].len) { acc += segs[si].len; si++ }
    const sg = segs[si]
    const t = Math.min(1, (d - acc) / sg.len)
    const u = sg.a[0] + (sg.b[0] - sg.a[0]) * t, v = sg.a[1] + (sg.b[1] - sg.a[1]) * t
    const dirx = (sg.b[0] - sg.a[0]) / sg.len, dirz = (sg.b[1] - sg.a[1]) / sg.len
    const nx = -dirz, nz = dirx
    const y0 = o.baseY(u, v)
    for (let j = 0; j < ringN; j++) {
      const [lat, hy] = profile(j / (ringN - 1))
      const bump = fbm(d * 0.6 + j * 0.37, hy * 0.8 + o.seed, 3) * 0.12
      const off = lat + Math.sign(lat || 1) * bump
      pos.push(u + nx * off, y0 + hy + (j > 2 && j < 7 ? bump * 0.8 : 0), v + nz * off)
      uv.push(d, hy + Math.abs(lat))
    }
    if (k > 0) for (let j = 0; j < ringN - 1; j++) {
      const a = base - ringN + j, b = a + 1, c = base + j, e = c + 1
      idx.push(a, c, b, b, c, e)
    }
    base += ringN
  }
  const core = new THREE.BufferGeometry()
  core.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  core.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  core.setIndex(idx)
  core.computeVertexNormals()
  // muestras de superficie para las tarjetas
  const P = core.attributes.position as THREE.BufferAttribute, N = core.attributes.normal as THREE.BufferAttribute
  for (let i = 0; i < idx.length; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(P, idx[i]), b = new THREE.Vector3().fromBufferAttribute(P, idx[i + 1]), c = new THREE.Vector3().fromBufferAttribute(P, idx[i + 2])
    const area = new THREE.Triangle(a, b, c).getArea()
    const cnt = area * o.cardsPerM2
    let m = Math.floor(cnt) + (r() < cnt % 1 ? 1 : 0)
    while (m-- > 0) {
      let s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t }
      const p = a.clone().add(b.clone().sub(a).multiplyScalar(s)).add(c.clone().sub(a).multiplyScalar(t))
      const nn = new THREE.Vector3().fromBufferAttribute(N, idx[i]).normalize()
      surf.push({ p, n: nn })
    }
  }
  // ---------- tarjetas ----------
  const mats = new Float32Array(surf.length * 16), cols = new Float32Array(surf.length * 3)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  surf.forEach(({ p, n: nn }, i) => {
    const out = nn.clone().add(new THREE.Vector3((r() - 0.5) * 0.9, (r() - 0.3) * 0.9, (r() - 0.5) * 0.9)).normalize()
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out)
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * Math.PI * 2))
    const k = 0.75 + r() * 0.5
    sc.set(o.cardSize[0] * k, o.cardSize[1] * k, 1)
    m4.compose(p.clone().addScaledVector(nn, 0.02 + r() * 0.06), q, sc)
    mats.set(m4.elements, i * 16)
    const t = 0.75 + r() * 0.4
    cols.set([t, t * (0.95 + r() * 0.1), t * (0.85 + r() * 0.2)], i * 3)
  })
  void up
  return { core, cards: { matrices: mats, colors: cols, count: surf.length } }
}

export function cardInstances(cards: { matrices: Float32Array; colors: Float32Array; count: number }, material: THREE.Material) {
  const g = new THREE.PlaneGeometry(1, 1)
  const im = new THREE.InstancedMesh(g, material, cards.count)
  im.instanceMatrix.array.set(cards.matrices)
  im.instanceColor = new THREE.InstancedBufferAttribute(cards.colors, 3)
  im.castShadow = true
  im.receiveShadow = true
  im.computeBoundingSphere()
  return im
}
