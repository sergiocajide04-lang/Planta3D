/**
 * Prueba de estabilidad: cambia de hora de luz y de vista repetidamente y mide los tirones
 * (fotograma más largo) y los errores o pérdidas del contexto gráfico.
 * Uso (servidor en marcha): node tools/stress-test.mjs [url]
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const VIEWS = [...readFileSync(new URL('../src/data/views.ts', import.meta.url), 'utf8').matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1]).filter((id) => !id.startsWith('test-'))
const b = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await p.goto(url); await p.waitForSelector('.cta:not([disabled])', { timeout: 240000 })
await p.click('.cta'); await p.waitForTimeout(9000) // carga + precarga de cielos
await p.evaluate(() => {
  const c = document.querySelector('canvas'); window.__lost = 0; c.addEventListener('webglcontextlost', () => window.__lost++)
  window.__gaps = []; let last = performance.now()
  const f = () => { const t = performance.now(); window.__gaps.push(t - last); last = t; requestAnimationFrame(f) }; requestAnimationFrame(f)
})
const measure = async (label, fn, wait) => {
  await p.evaluate(() => { window.__gaps = [] })
  await fn(); await p.waitForTimeout(wait)
  const g = await p.evaluate(() => window.__gaps.slice(1))
  const max = Math.max(...g), avg = g.reduce((a, c) => a + c, 0) / g.length
  console.log(`${label.padEnd(28)} fotograma máx. ${max.toFixed(0).padStart(5)} ms · media ${(1000 / avg).toFixed(0)} fps`)
  return max
}
let worst = 0
for (let round = 0; round < 2; round++) for (const l of ['noche', 'tarde', 'manana', 'mediodia'])
  worst = Math.max(worst, await measure(`luz ${l} (vuelta ${round + 1})`, () => p.evaluate((l) => window.__store.getState().setLighting(l), l), 2500))
for (const v of VIEWS) worst = Math.max(worst, await measure(`vista ${v}`, () => p.evaluate((v) => window.__store.getState().goTo(v), v), 3500))
const lost = await p.evaluate(() => window.__lost)
console.log(`\nPeor tirón: ${worst.toFixed(0)} ms · pérdidas de contexto: ${lost} · errores: ${errors.length ? errors.join(' | ') : 'ninguno'}`)
await b.close()
process.exit(lost || errors.length ? 1 : 0)
