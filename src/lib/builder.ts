import * as THREE from 'three'

/**
 * Constructor de geometría fusionada con UV en METROS.
 * Permite generar cientos de piezas (tablas, muros, losas) en una sola malla
 * (una llamada de dibujo por material) manteniendo la escala real de las texturas.
 */
export class GeoBuilder {
  pos: number[] = []
  nor: number[] = []
  uv: number[] = []
  col: number[] = []
  idx: number[] = []
  useColor = false

  constructor(useColor = false) { this.useColor = useColor }

  /** Cuadrilátero p0-p1-p2-p3 (antihorario visto desde la cara visible) */
  quad(p: THREE.Vector3Tuple[], n: THREE.Vector3Tuple, uvs: [number, number][], color?: THREE.Color) {
    const base = this.pos.length / 3
    for (let i = 0; i < 4; i++) {
      this.pos.push(...p[i]); this.nor.push(...n); this.uv.push(...uvs[i])
      if (this.useColor) { const c = color ?? WHITE; this.col.push(c.r, c.g, c.b) }
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  /**
   * Caja alineada a ejes [x0,y0,z0]-[x1,y1,z1].
   * uvScale: metros por unidad de UV; uvOffset desplaza la textura (variación entre piezas)
   * skip: caras a omitir ('px','nx','py','ny','pz','nz')
   */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
    opts: { uvOffset?: [number, number]; color?: THREE.Color; skip?: string[]; grain?: 'y' | 'x' | 'z' } = {}) {
    const [ou, ov] = opts.uvOffset ?? [0, 0]
    const s = new Set(opts.skip ?? [])
    const c = opts.color
    const g = opts.grain
    // cada cara: UV a partir de las coordenadas del plano de la cara
    const f = (a: number, b: number): [number, number] => [a + ou, b + ov]
    // +X
    if (!s.has('px')) this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0],
      g === 'y' ? [f(y0, -z1), f(y0, -z0), f(y1, -z0), f(y1, -z1)] : [f(-z1, y0), f(-z0, y0), f(-z0, y1), f(-z1, y1)], c)
    // −X
    if (!s.has('nx')) this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0],
      g === 'y' ? [f(y0, z0), f(y0, z1), f(y1, z1), f(y1, z0)] : [f(z0, y0), f(z1, y0), f(z1, y1), f(z0, y1)], c)
    // +Y
    if (!s.has('py')) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0],
      g === 'z' ? [f(z1, x0), f(z1, x1), f(z0, x1), f(z0, x0)] : [f(x0, -z1), f(x1, -z1), f(x1, -z0), f(x0, -z0)], c)
    // −Y
    if (!s.has('ny')) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0],
      g === 'z' ? [f(z0, x0), f(z0, x1), f(z1, x1), f(z1, x0)] : [f(x0, z0), f(x1, z0), f(x1, z1), f(x0, z1)], c)
    // +Z
    if (!s.has('pz')) this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1],
      g === 'y' ? [f(y0, x0), f(y0, x1), f(y1, x1), f(y1, x0)] : [f(x0, y0), f(x1, y0), f(x1, y1), f(x0, y1)], c)
    // −Z
    if (!s.has('nz')) this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1],
      g === 'y' ? [f(y0, -x1), f(y0, -x0), f(y1, -x0), f(y1, -x1)] : [f(-x1, y0), f(-x0, y0), f(-x0, y1), f(-x1, y1)], c)
  }

  /** Caja orientada: centro, tamaño (largo en dirección `dir` sobre XZ), giro */
  orientedBox(cx: number, cy: number, cz: number, len: number, h: number, w: number, angle: number,
    opts: { uvOffset?: [number, number]; color?: THREE.Color; grain?: 'y' | 'x' | 'z' } = {}) {
    const start = this.pos.length / 3
    this.box(-len / 2, -h / 2, -w / 2, len / 2, h / 2, w / 2, opts)
    const cos = Math.cos(angle), sin = Math.sin(angle)
    for (let i = start; i < this.pos.length / 3; i++) {
      const x = this.pos[i * 3], z = this.pos[i * 3 + 2]
      this.pos[i * 3] = cx + x * cos - z * sin
      this.pos[i * 3 + 1] += cy
      this.pos[i * 3 + 2] = cz + x * sin + z * cos
      const nx = this.nor[i * 3], nz = this.nor[i * 3 + 2]
      this.nor[i * 3] = nx * cos - nz * sin
      this.nor[i * 3 + 2] = nx * sin + nz * cos
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    if (this.useColor) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    g.computeBoundingBox()
    return g
  }
}
const WHITE = new THREE.Color(1, 1, 1)

/** Malla de rejilla sobre XZ con alturas de una función (UV en metros) */
export function heightGrid(
  x0: number, z0: number, x1: number, z1: number, step: number,
  heightFn: (x: number, z: number) => number,
  keep?: (x: number, z: number) => boolean,
) {
  const nx = Math.max(1, Math.round((x1 - x0) / step))
  const nz = Math.max(1, Math.round((z1 - z0) / step))
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz
    pos.push(x, heightFn(x, z), z); uv.push(x, -z)
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1
    if (keep) {
      const cx = x0 + ((x1 - x0) * (i + 0.5)) / nx, cz = z0 + ((z1 - z0) * (j + 0.5)) / nz
      if (!keep(cx, cz)) continue
    }
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
