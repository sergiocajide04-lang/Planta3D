/**
 * Mide las estancias en la escena 3D real (no en los datos): rayos horizontales desde el centro
 * de cada estancia hasta los paramentos, a 2,60 m (mediana de 5 rayos), contando solo paramentos de altura completa.
 * Uso (servidor de desarrollo en marcha): node tools/measure-rooms.mjs [url]
 */
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const b = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 800, height: 450 } })
await p.goto(url); await p.waitForSelector('.cta:not([disabled])', { timeout: 240000 })
await p.click('.cta'); await p.waitForTimeout(3000)
const out = await p.evaluate(async () => {
  const { scene } = window.__r3f
  const THREE = window.__THREE
  const rooms = window.__rooms
  const ray = new THREE.Raycaster()
  const meshes = []
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry) return
    o.geometry.computeBoundingBox()
    const bb = o.geometry.boundingBox
    if (bb.max.y - bb.min.y > 2.6) meshes.push(o) // solo paramentos de altura completa (no muebles)
  })
  const res = []
  // punto de muestreo desplazado del centro (el muro parcial del salón está en el centro de la estancia)
  const OFF = { cocina: [0.35, 1.2] }
  const median = (a) => { const v = a.filter((x) => x != null).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null }
  for (const r of rooms) {
    const [x0, z0, x1, z1] = r.rect
    const [ox, oz] = OFF[r.id] ?? [0.2, 0.2]
    const cu = r.origin[0] + (x0 + x1) / 2 + ox, cv = r.origin[1] + (z0 + z1) / 2 + oz
    // 2,60 m: por encima de los dinteles de ventanas (2,45) y del mobiliario; mediana de 5 rayos paralelos
    // (las puertas interiores son de suelo a techo: algún rayo puede atravesarlas)
    const y = r.ffl + 2.6
    const d = {}
    for (const [k, dir] of [['E', [1, 0]], ['O', [-1, 0]], ['S', [0, 1]], ['N', [0, -1]]]) {
      const hits = []
      for (const t of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const w = dir[0] ? (z1 - z0) * t : (x1 - x0) * t
        const o = new THREE.Vector3(cu + (dir[0] ? 0 : w), y, cv + (dir[0] ? w : 0))
        ray.set(o, new THREE.Vector3(dir[0], 0, dir[1])); ray.far = 20
        const h = ray.intersectObjects(meshes, false).filter((i) => i.distance > 0.01)
        hits.push(h.length ? h[0].distance : null)
      }
      d[k] = median(hits)
    }
    const L = d.E + d.O, A = d.N + d.S
    res.push({ estancia: r.name, largo: +L.toFixed(2), ancho: +A.toFixed(2), m2: +(L * A).toFixed(2), plano: { largo: +(x1 - x0).toFixed(2), ancho: +(z1 - z0).toFixed(2), m2: r.area } })
  }
  return res
})
console.table(out.map((r) => ({ estancia: r.estancia, 'medido (m)': `${r.largo} × ${r.ancho}`, 'medido m²': r.m2, 'plano (m)': `${r.plano.largo} × ${r.plano.ancho}`, 'plano m²': r.plano.m2 })))
await b.close()
