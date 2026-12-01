import { readFileSync } from 'node:fs'
/**
 * Captura automática de pantallas y errores de consola (pruebas y documentación).
 * Uso:  node tools/capture.mjs [url] [carpeta-salida] [vistas separadas por coma]
 * Requiere Microsoft Edge o Google Chrome instalado (usa playwright-core, sin descargar navegadores).
 */
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const out = process.argv[3] ?? 'docs/screenshots'
const only = process.argv[4]?.split(',')
const lighting = process.env.LIGHT // Mañana | Mediodía | Atardecer | Noche
mkdirSync(out, { recursive: true })

// vistas leídas de src/data/views.ts (id y etiqueta del panel)
const VIEWS = [...readFileSync(new URL('../src/data/views.ts', import.meta.url), 'utf8').matchAll(/\{ id: '([^']+)', label: '([^']+)'/g)].map((m) => [m[1], m[2]]).filter(([id]) => !id.startsWith('test-'))

const browser = await chromium.launch({
  channel: process.env.BROWSER ?? 'msedge',
  headless: process.env.HEADED ? false : true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
const errors = []
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`) })
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))

const t0 = Date.now()
await page.goto(url, { waitUntil: 'load' })
await page.waitForSelector('.cta:not([disabled])', { timeout: 240000 })
console.log(`cargado en ${((Date.now() - t0) / 1000).toFixed(1)} s`)
await page.waitForTimeout(2500)
await page.screenshot({ path: `${out}/00-portada.jpg`, quality: 82 })
await page.click('.cta')
await page.waitForTimeout(4500)
if (lighting) { await page.click(`.seg button:has-text("${lighting}")`); await page.waitForTimeout(4000) }

for (const [k, [id, label]] of VIEWS.entries()) {
  if (only && !only.includes(id)) continue
  await page.click(`.panel section button:text-is("${label}")`)
  await page.waitForTimeout(4200)
  const fps = await page.evaluate(() => new Promise((res) => {
    let n = 0; const s = performance.now()
    const f = () => { n++; if (performance.now() - s < 1500) requestAnimationFrame(f); else res(Math.round((n * 1000) / (performance.now() - s))) }
    requestAnimationFrame(f)
  }))
  const name = `${String(k + 1).padStart(2, '0')}-${id}.jpg`
  await page.screenshot({ path: `${out}/${name}`, quality: 82 })
  console.log(`${name}  ~${fps} fps`)
}
console.log(errors.length ? `\nERRORES/AVISOS (${errors.length}):\n` + [...new Set(errors)].slice(0, 40).join('\n') : '\nSin errores de consola')
await browser.close()
