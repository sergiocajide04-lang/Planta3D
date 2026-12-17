import * as THREE from 'three'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useTexture } from '@react-three/drei'
import { PARCEL } from '../data/site'

const base = import.meta.env.BASE_URL

/** Conjuntos PBR (CC0, ambientCG) — ver public/textures/CREDITS.md */
const SETS = {
  lawn: ['color', 'normal', 'rough'],
  meadow: ['color', 'normal', 'rough'],
  dirt: ['color', 'normal'],
  paving: ['color', 'normal', 'rough'],
  concrete: ['color', 'normal', 'rough'],
  wood: ['color', 'normal', 'rough'],
  /* fase 2 (Poly Haven, CC0) */
  facade: ['color', 'normal', 'rough'], // tabla de pino envejecida gris (fachada Addomo)
  oakfloor: ['color', 'normal', 'rough'], // tarima laminada roble claro (Quick-Step Creo)
  concwall: ['color', 'normal', 'rough'], // hormigón visto liso (paramentos interiores)
  clt: ['color', 'normal', 'rough'], // panel CLT de pino barnizado (techo)
  asphalt2: ['color', 'normal', 'rough'], // asfalto rural gastado
  granite: ['color', 'normal', 'rough'], // mampostería de granito (barbacoa, zócalos)
  clayroof: ['color', 'normal', 'rough'], // teja curva (vecinos)
  stucco: ['color', 'normal', 'rough'], // revoco blanco (vecinos)
  pebbles: ['color', 'normal', 'rough'], // canto rodado (cubierta)
  granitetile: ['color', 'normal', 'rough'], // losa de granito (patio de la barbacoa)
  tiles: ['color', 'normal'],
  fabric: ['color', 'normal'],
  moss: ['color', 'normal'],
  ivy: ['color', 'alpha', 'normal'],
  fence: ['color', 'alpha'],
} as const
type SetKey = keyof typeof SETS

function texturePaths() {
  const out: Record<string, string> = {}
  for (const [k, maps] of Object.entries(SETS)) for (const m of maps) out[`${k}_${m}`] = `${base}textures/${k}/${m}.jpg`
  out.pine = `${base}textures/foliage/pine.png`
  out.water = `${base}textures/waternormals.jpg`
  return out
}

/** Tamaño real (m) que cubre una repetición de cada textura */
const TILE: Record<SetKey, number> = {
  lawn: 2.2, meadow: 4.5, dirt: 3, paving: 1.0, concrete: 2.4, wood: 1.4,
  facade: 2.4, oakfloor: 2.6, concwall: 3.0, clt: 2.4, asphalt2: 3.5, granite: 2.2, clayroof: 2.2, stucco: 2.5, pebbles: 1.4, granitetile: 2.4,
  tiles: 1.2, fabric: 0.7, moss: 1.6, ivy: 0.6, fence: 0.55,
}

export type Mats = ReturnType<typeof createMaterials>

function createMaterials(tex: Record<string, THREE.Texture>, maxAniso: number) {
  // configuración común de texturas
  for (const [k, t] of Object.entries(tex)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = maxAniso
    t.colorSpace = k.endsWith('_color') || k === 'pine' ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.generateMipmaps = true
    const set = k.split('_')[0] as SetKey
    if (TILE[set]) t.repeat.set(1 / TILE[set], 1 / TILE[set])
    t.needsUpdate = true
  }
  const pbr = (k: SetKey, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      map: tex[`${k}_color`],
      normalMap: tex[`${k}_normal`] ?? null,
      roughnessMap: tex[`${k}_rough`] ?? null,
      roughness: 1,
      ...extra,
    })

  const lawn = pbr('lawn', { color: new THREE.Color(0.6, 0.76, 0.46), normalScale: new THREE.Vector2(0.8, 0.8) })
  antiTile(lawn, { stripes: true })
  const meadow = pbr('meadow', { color: new THREE.Color(0.95, 1.05, 0.8) })
  antiTile(meadow, { clipParcel: true, macro: 0.03, fields: true })
  const meadowFar = pbr('meadow', { color: new THREE.Color(0.95, 1.05, 0.8) })
  antiTile(meadowFar, { macro: 0.012, hole: [32, 6, 129], fields: true })

  // fachada: tabla de pino tratado envejecida a gris plata (casas Addomo); variación por tabla con color de vértice
  const cladding = pbr('facade', { color: new THREE.Color(2.15, 2.1, 2.0), vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) })
  // techo: entablado de pino barnizado color miel (casa de Casanova, Addomo)
  const ceilingWood = pbr('clt', { color: new THREE.Color(1.95, 1.72, 1.42), roughness: 0.7, normalScale: new THREE.Vector2(0.3, 0.3) })
  // paredes interiores: enlucido pintado en blanco cálido (textura muy suave, mate)
  const woodWall = pbr('stucco', { color: new THREE.Color(1.0, 0.975, 0.93), roughness: 0.95, normalScale: new THREE.Vector2(0.12, 0.12) })
  // pintura de acento (pared del cabecero del dormitorio principal)
  const paintSage = pbr('stucco', { color: new THREE.Color(0.66, 0.71, 0.62), roughness: 0.95, normalScale: new THREE.Vector2(0.12, 0.12) })
  // madera exterior de las terrazas (pino tratado natural, tablas verticales)
  const woodWarm = pbr('clt', { color: new THREE.Color(1.8, 1.52, 1.18), vertexColors: true, roughness: 0.85, normalScale: new THREE.Vector2(0.5, 0.5) })
  // fachada: panel de hormigón pulido gris claro; zócalo de hormigón visto
  const facadeConcrete = pbr('concwall', { color: new THREE.Color(1.36, 1.48, 1.86), roughness: 0.55, normalScale: new THREE.Vector2(0.22, 0.22) })
  const plinthConcrete = pbr('concrete', { color: new THREE.Color(0.86, 0.86, 0.84), roughness: 0.95, normalScale: new THREE.Vector2(0.6, 0.6) })
  const deck = pbr('facade', { color: new THREE.Color(1.95, 1.9, 1.82), vertexColors: true, roughness: 1 })
  const timber = pbr('facade', { color: new THREE.Color(2.1, 2.02, 1.9), roughness: 1 })
  const granite = pbr('granite', { color: new THREE.Color(1.22, 1.52, 1.98), roughness: 1 })

  const mats = {
    lawn, meadow, meadowFar, cladding, ceilingWood, deck, timber, woodWall, paintSage, woodWarm, facadeConcrete, plinthConcrete,
    paving: pbr('paving', { color: new THREE.Color(0.95, 0.95, 0.97) }),
    pavingDark: pbr('paving', { color: new THREE.Color(0.45, 0.46, 0.48) }),
    asphalt: pbr('asphalt2', { color: new THREE.Color(0.95, 0.95, 0.95) }),
    concrete: pbr('concrete', { color: new THREE.Color(0.9, 0.88, 0.84), roughness: 0.85, normalScale: new THREE.Vector2(0.12, 0.12) }),
    concreteWall: pbr('concwall', { color: new THREE.Color(1.08, 1.1, 1.24), normalScale: new THREE.Vector2(0.35, 0.35) }),
    plinthWhite: pbr('concwall', { color: new THREE.Color(1.25, 1.24, 1.2), normalScale: new THREE.Vector2(0.4, 0.4) }),
    concreteSlab: pbr('concrete', { color: new THREE.Color(0.82, 0.8, 0.76), roughness: 1, normalScale: new THREE.Vector2(0.35, 0.35) }),
    floor: pbr('oakfloor', { color: new THREE.Color(1.18, 1.16, 1.14), normalScale: new THREE.Vector2(0.5, 0.5) }),
    gravel: pbr('pebbles', { color: new THREE.Color(0.95, 1.1, 1.4) }),
    plaster: pbr('stucco', { color: new THREE.Color(1.0, 1.0, 0.98) }),
    plasterWarm: pbr('stucco', { color: new THREE.Color(0.95, 0.91, 0.84) }),
    stone: granite,
    granite,
    graniteSlab: pbr('granitetile', { color: new THREE.Color(1.75, 1.75, 1.72), vertexColors: true, roughness: 1 }),
    granitePolished: pbr('granite', { color: new THREE.Color(0.95, 1.1, 1.32), roughness: 0.35, normalScale: new THREE.Vector2(0.1, 0.1) }),
    roofTiles: pbr('clayroof', { color: new THREE.Color(0.92, 0.85, 0.8) }),
    tiles: pbr('tiles', { color: new THREE.Color(0.82, 0.95, 0.98), roughness: 0.25 }),
    fabric: pbr('fabric', { color: new THREE.Color(1.6, 1.55, 1.48), roughness: 1 }),
    fabricDark: pbr('fabric', { color: new THREE.Color(1.9, 1.35, 0.7), roughness: 1 }),
    moss: pbr('moss', { color: new THREE.Color(0.32, 0.42, 0.26), roughness: 1 }),
    fence: new THREE.MeshStandardMaterial({
      map: tex.fence_color, alphaMap: tex.fence_alpha, alphaTest: 0.45, side: THREE.DoubleSide,
      color: new THREE.Color(0.55, 0.58, 0.55), metalness: 0.6, roughness: 0.5,
    }),
    ivyLeaf: new THREE.MeshStandardMaterial({
      map: tex.ivy_color, alphaMap: tex.ivy_alpha, normalMap: tex.ivy_normal, alphaTest: 0.62,
      side: THREE.DoubleSide, color: new THREE.Color(0.34, 0.46, 0.27), roughness: 0.6,
    }),
    pineLeaf: new THREE.MeshStandardMaterial({
      map: tex.pine, alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(0.38, 0.52, 0.34), roughness: 0.85,
    }),
    waterNormals: tex.water,
    /* colores lisos */
    membrane: new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 1 }),
    anthracite: new THREE.MeshStandardMaterial({ color: '#33373a', metalness: 0.55, roughness: 0.42 }),
    galvanised: new THREE.MeshStandardMaterial({ color: '#8d9296', metalness: 0.8, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#b9c9cf', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.22,
      envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1,
    }),
    tintedGlass: new THREE.MeshPhysicalMaterial({ color: '#4b5052', roughness: 0.08, metalness: 0.1, clearcoat: 1 }),
    mirror: new THREE.MeshStandardMaterial({ color: '#dfe3e5', metalness: 1, roughness: 0.03 }),
    steel: new THREE.MeshStandardMaterial({ color: '#c8cbcd', metalness: 1, roughness: 0.28 }),
    blackMetal: new THREE.MeshStandardMaterial({ color: '#1e1f20', metalness: 0.6, roughness: 0.5 }),
    whiteLacquer: new THREE.MeshStandardMaterial({ color: '#f1efea', roughness: 0.38 }),
    whiteMatte: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.9 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#f7f7f5', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    quartz: new THREE.MeshPhysicalMaterial({ color: '#e9e7e2', roughness: 0.22, clearcoat: 0.5 }),
    oakFurniture: pbr('oakfloor', { color: new THREE.Color(1.05, 0.95, 0.82), roughness: 0.6, normalScale: new THREE.Vector2(0.3, 0.3) }),
    teak: pbr('wood', { color: new THREE.Color(0.95, 0.85, 0.72), roughness: 0.8 }),
    sling: pbr('fabric', { color: new THREE.Color(1.55, 1.52, 1.45), roughness: 1 }),
    aluminium: new THREE.MeshStandardMaterial({ color: '#b8bbbd', metalness: 0.85, roughness: 0.38 }),
    soil: new THREE.MeshStandardMaterial({ color: '#2a2118', roughness: 1 }),
    charcoal: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 }),
    linen: new THREE.MeshStandardMaterial({ color: '#ecebe6', roughness: 0.95 }),
    linenGrey: new THREE.MeshStandardMaterial({ color: '#a9adab', roughness: 0.95 }),
    rug: new THREE.MeshStandardMaterial({ color: '#cfc6b6', roughness: 1 }),
    plantGreen: new THREE.MeshStandardMaterial({ color: '#3f6b35', roughness: 0.8, side: THREE.DoubleSide }),
    pot: new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.9 }),
    lampWarm: new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffd9a0', emissiveIntensity: 2 }),
    tv: new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.15, metalness: 0.3 }),
    darkWindow: new THREE.MeshStandardMaterial({ color: '#2a3236', roughness: 0.15, metalness: 0.4 }),
    greenFrame: new THREE.MeshStandardMaterial({ color: '#2f5a3d', roughness: 0.5 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: '#f2f2ef', roughness: 0.8 }),
    privacyScreen: new THREE.MeshStandardMaterial({ color: '#2a3a29', roughness: 1, side: THREE.DoubleSide }),
    lineWhite: new THREE.MeshStandardMaterial({ color: '#e8e8e2', roughness: 0.7 }),
    poleWood: new THREE.MeshStandardMaterial({ color: '#5a4a3a', roughness: 0.95 }),
    cable: new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.8 }),
    car: new THREE.MeshPhysicalMaterial({ color: '#46525c', metalness: 0.7, roughness: 0.32, clearcoat: 1 }),
  }
  return mats
}

/**
 * Parche de shader: anti-repetición (dos escalas + variación macro), franjas de corte de césped
 * y recorte exacto del polígono de la parcela (para el terreno exterior).
 */
function antiTile(mat: THREE.MeshStandardMaterial, opts: { stripes?: boolean; clipParcel?: boolean; macro?: number; hole?: [number, number, number]; fields?: boolean }) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uParcel = { value: PARCEL.map(([u, v]) => new THREE.Vector2(u, v)) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    const N = PARCEL.length
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos;
uniform vec2 uParcel[${N}];
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
bool inParcel(vec2 p){ bool c=false; for(int i=0,j=${N - 1}; i<${N}; j=i++){ vec2 a=uParcel[i], b=uParcel[j];
  if(((a.y>p.y)!=(b.y>p.y)) && (p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)) c=!c; } return c; }`)
      .replace('#include <map_fragment>', `
${opts.clipParcel ? 'if (inParcel(vWPos.xz)) discard;' : ''}
${opts.hole ? `if (abs(vWPos.x - ${opts.hole[0].toFixed(1)}) < ${opts.hole[2].toFixed(1)} && abs(vWPos.z - ${opts.hole[1].toFixed(1)}) < ${opts.hole[2].toFixed(1)}) discard;` : ''}
#ifdef USE_MAP
  vec4 t1 = texture2D(map, vMapUv);
  vec4 t2 = texture2D(map, vMapUv * 0.37 + vec2(0.31, 0.77));
  float n1 = vnoise(vWPos.xz * 0.11);
  vec4 sampledDiffuseColor = mix(t1, t2, smoothstep(0.25, 0.75, n1));
  float m = vnoise(vWPos.xz * ${(opts.macro ?? 0.05).toFixed(3)}) * 0.6 + vnoise(vWPos.xz * 0.21) * 0.4;
  sampledDiffuseColor.rgb *= mix(vec3(0.86, 0.9, 0.78), vec3(1.08, 1.06, 1.0), m);
  ${opts.fields ? 'float fp = vnoise(vWPos.xz * 0.0065 + 7.0); sampledDiffuseColor.rgb *= mix(vec3(0.72, 0.8, 0.55), vec3(1.12, 1.06, 0.78), smoothstep(0.2, 0.8, fp)) * mix(0.85, 1.05, vnoise(vWPos.xz * 0.02));' : ''}
  ${opts.stripes ? 'sampledDiffuseColor.rgb *= 1.0 + 0.045 * smoothstep(-0.25, 0.25, sin(vWPos.z * 3.14159 / 0.95));' : ''}
  diffuseColor *= sampledDiffuseColor;
#endif`)
  }
  mat.customProgramCacheKey = () => `antitile-${!!opts.stripes}-${!!opts.clipParcel}-${opts.macro ?? 0.05}-${opts.hole?.join('_') ?? ''}-${!!opts.fields}`
}

const Ctx = createContext<Mats | null>(null)

export function MaterialsProvider({ children }: { children: ReactNode }) {
  const paths = useMemo(texturePaths, [])
  const tex = useTexture(paths) as unknown as Record<string, THREE.Texture>
  const mats = useMemo(() => createMaterials(tex, 8), [tex])
  return <Ctx.Provider value={mats}>{children}</Ctx.Provider>
}

export function useMats(): Mats {
  const m = useContext(Ctx)
  if (!m) throw new Error('MaterialsProvider ausente')
  return m
}
