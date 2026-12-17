/**
 * Prueba de navegación (modo desarrollo): portal, entrada a la vivienda y colisión con muros.
 * Uso: node tools/nav-test.mjs [url]
 */
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const b = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
await p.goto(url); await p.waitForSelector('.cta:not([disabled])', { timeout: 240000 })
await p.click('.cta'); await p.waitForTimeout(4500)
const pos = () => p.evaluate(() => { const s = window.__store.getState(); return { u: +s.player.u.toFixed(2), v: +s.player.v.toFixed(2), mode: s.mode, gate: s.gateOpen } })
const view = async (id) => { await p.evaluate((id) => window.__store.getState().goTo(id), id); await p.waitForTimeout(4000) }
const hold = async (key, ms) => { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key); await p.waitForTimeout(300) }
const results = []
const check = (name, ok, info) => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}  ${JSON.stringify(info)}`) }

// 1. Desde el vial, caminar hacia la finca: el portal se abre y se entra en la parcela
await view('vial'); let a = await pos()
await hold('KeyW', 4500); let c = await pos()
check('Portal: se entra en la parcela desde el vial', a.u > 60 && c.u < 59.0, { antes: a, despues: c })

// 2. Desde el acceso norte, caminar hasta la puerta y entrar en la vivienda
await view('fachada-norte'); a = await pos()
await hold('KeyW', 4000); c = await pos()
check('Puerta: se entra en la vivienda', c.v > 3.45 && c.u > 32.8 && c.u < 52.24, { antes: a, despues: c })

// 3. Colisión: desde el dormitorio principal, avanzar hacia el muro norte (cama y muro) no permite salir
await view('dormitorio'); a = await pos()
await hold('KeyW', 3500); c = await pos()
check('Colisión con muebles y muros (dormitorio principal)', c.v > 3.32 + 0.15 && c.v < 9.58 && c.u < 52.24 - 0.3, { antes: a, despues: c })

// 3b. Entrar desde la terraza descubierta por la hoja abierta de la corredera del salón
await view('test-corredera'); a = await pos()
await hold('KeyW', 2500); c = await pos()
check('Corredera: se entra al salón desde la terraza', c.v < 8.1 && c.v > 3.5, { antes: a, despues: c })

// 3c. Los tres dormitorios son accesibles (vista a pie dentro de cada uno)
for (const [id, u0, u1, v0, v1] of [['dormitorio', 49.32, 51.92, 5.1, 9.58], ['dormitorio2', 43.08, 46.08, 6.22, 9.58], ['dormitorio3', 46.2, 49.2, 6.22, 9.58], ['vestidor', 49.32, 51.92, 3.32, 6.0], ['lavanderia', 40.76, 42.96, 6.22, 8.08]]) {
  await view(id); c = await pos()
  check(`Estancia accesible: ${id}`, c.mode === 'walk' && c.u > u0 && c.u < u1 && c.v > v0 && c.v < v1, c)
}

// 4. Modos de cámara
for (const [id, mode] of [['aerea', 'aerial'], ['orbita', 'orbit'], ['jardin', 'walk']]) {
  await view(id); c = await pos(); check(`Modo ${mode}`, c.mode === mode, c)
}
console.log(results.join('\n'))
await b.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
