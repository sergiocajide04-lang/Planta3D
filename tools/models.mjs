// Cadena de modelos: Blender (.blend) → GLB → GLB optimizado para la web.
//
//   node tools/models.mjs export     blender/scenes/*.blend → blender/out/*.glb  (necesita Blender)
//   node tools/models.mjs optimize   blender/out/*.glb      → public/models/*.glb (meshopt + WebP)
//   node tools/models.mjs validate   public/models/*.glb    → informe del validador oficial de Khronos
//   node tools/models.mjs all        las tres cosas seguidas
//   node tools/models.mjs skies      cielos: HDR 1k (iluminación) + JPEG (fondo) desde blender/sky-src
//
// Blender se busca en la variable BLENDER, en el PATH y en las rutas de instalación habituales.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, mkdirSync, readFileSync, statSync, copyFileSync } from 'node:fs'
import { join, basename, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const SCENES = join(ROOT, 'blender', 'scenes')
const RAW = join(ROOT, 'blender', 'out')
const OUT = join(ROOT, 'public', 'models')
const EXPORT_PY = join(ROOT, 'blender', 'scripts', 'export_glb.py')
const isWin = process.platform === 'win32'

const list = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.toLowerCase().endsWith(ext)) : [])
const mb = (f) => (statSync(f).size / 1048576).toFixed(2) + ' MB'

export function findBlender() {
  const candidates = []
  if (process.env.BLENDER) candidates.push(process.env.BLENDER)
  try {
    const where = execFileSync(isWin ? 'where' : 'which', ['blender'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    candidates.push(...where.split(/\r?\n/).filter(Boolean))
  } catch {}
  if (isWin) {
    for (const base of ['C:\\Program Files\\Blender Foundation', `${process.env.LOCALAPPDATA}\\Programs\\Blender Foundation`]) {
      if (!existsSync(base)) continue
      for (const d of readdirSync(base).sort().reverse()) candidates.push(join(base, d, 'blender.exe'))
    }
  } else {
    candidates.push('/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/snap/bin/blender')
  }
  return candidates.find((c) => existsSync(c)) ?? null
}

function exportScenes() {
  const blender = findBlender()
  const scenes = list(SCENES, '.blend')
  if (!blender) {
    console.error('Blender no encontrado. Instálalo (ver docs/tools.md) o define la variable BLENDER con la ruta a blender.exe.')
    process.exitCode = 1
    return
  }
  console.log('Blender:', blender)
  mkdirSync(RAW, { recursive: true })
  // Modelos generados por script (build_<nombre>.py → blender/out/<nombre>.glb + src/data/<nombre>-models.json)
  for (const py of list(join(ROOT, 'blender', 'scripts'), '.py').filter((f) => f.startsWith('build_'))) {
    const name = py.slice(6, -3)
    execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(ROOT, 'blender', 'scripts', py), '--', join(RAW, name + '.glb'), join(ROOT, 'src', 'data', name + '-models.json')], { stdio: ['ignore', 'ignore', 'inherit'] })
    console.log('generado', name + '.glb')
  }
  for (const s of scenes) {
    const out = join(RAW, basename(s, '.blend') + '.glb')
    execFileSync(blender, ['-b', join(SCENES, s), '--python', EXPORT_PY, '--', out], { stdio: 'inherit' })
  }
}

async function optimize() {
  const files = list(RAW, '.glb')
  if (!files.length) return console.log('No hay GLB en blender/out/.')
  mkdirSync(OUT, { recursive: true })
  const cli = join(ROOT, 'node_modules', '@gltf-transform', 'cli', 'bin', 'cli.js')
  for (const f of files) {
    const src = join(RAW, f)
    const dst = join(OUT, f)
    // sin cambios desde la última optimización: se conserva
    if (existsSync(dst) && statSync(dst).mtimeMs > statSync(src).mtimeMs) { console.log(`${f}: sin cambios`); continue }
    // ¿lleva texturas? (la compresión WebP necesita "sharp", que no existe para todas las plataformas)
    const buf = readFileSync(src), jsonLen = buf.readUInt32LE(12)
    const hasImages = (JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')).images ?? []).length > 0
    const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
    if (!hasImages && (json.extensionsUsed ?? []).includes('KHR_draco_mesh_compression')) {
      // ya comprimido con Draco en Blender y sin texturas: se publica tal cual
      copyFileSync(src, dst)
      console.log(`${f}: Draco desde Blender · ${mb(dst)}`)
      continue
    }
    const tex = ['--texture-compress', 'webp', '--texture-size', '1024']
    // meshopt: el decodificador va incluido en three (sin CDN, funciona en GitHub Pages).
    try { execFileSync(process.execPath, [cli, 'optimize', src, dst,
      '--compress', 'meshopt', ...tex, '--simplify', 'false',
      // conservar piezas y materiales con nombre (la web los sustituye por nombre)
      '--join', 'false', '--palette', 'false', '--instance', 'false', '--flatten', 'false'], { stdio: ['ignore', 'ignore', 'pipe'] }) } catch {
      // la compresión de texturas necesita el módulo nativo "sharp" (bloqueado en algunos equipos): se conserva la versión anterior
      console.warn(`${f}: no se pudo optimizar en este equipo; se conserva public/models/${f}`)
      continue
    }
    console.log(`${f}: ${mb(src)} → ${mb(dst)}`)
  }
}

async function validate() {
  const files = list(OUT, '.glb')
  if (!files.length) return console.log('No hay GLB en public/models/.')
  const validator = (await import('gltf-validator')).default
  let bad = 0
  for (const f of files) {
    const report = await validator.validateBytes(new Uint8Array(readFileSync(join(OUT, f))), {
      externalResourceFunction: () => Promise.reject(new Error('recurso externo no permitido')),
    })
    const { numErrors, numWarnings } = report.issues
    console.log(`${f}: ${numErrors} errores, ${numWarnings} avisos`)
    for (const m of report.issues.messages.filter((m) => m.severity === 0).slice(0, 10)) console.log('  ', m.code, m.message, m.pointer ?? '')
    if (numErrors) bad++
  }
  if (bad) process.exitCode = 1
}

const cmd = process.argv[2] ?? 'all'
if (cmd === 'export' || cmd === 'all') exportScenes()
if (cmd === 'optimize' || cmd === 'all') await optimize()
if (cmd === 'validate' || cmd === 'all') await validate()
if (cmd === 'which') console.log(findBlender() ?? 'Blender no encontrado')
if (cmd === 'skies') {
  // cielos: HDR de 1k para la iluminación + JPEG para el fondo (blender/sky-src/*.hdr, Poly Haven CC0)
  const blender = findBlender()
  if (!blender) { console.error('Blender no encontrado'); process.exit(1) }
  execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(ROOT, 'blender', 'scripts', 'make_skies.py'), '--', join(ROOT, 'blender', 'sky-src'), join(ROOT, 'public')], { stdio: ['ignore', 'ignore', 'inherit'] })
  execFileSync(isWin ? 'python' : 'python3', [join(ROOT, 'tools', 'skies-jpg.py')], { stdio: 'inherit' })
}
