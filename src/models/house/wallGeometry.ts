import { H, type Opening, type WallDef } from '../../data/house'

/** Profundidad del revestimiento exterior: tabla (0–0,022) · cámara · lámina (0,035) · hormigón desde 0,06 */
export const CLAD = { slat: 0.022, membrane: 0.035, concrete: 0.06 }

export interface Piece { a: number; b: number; y0: number; y1: number }

/** Trocea un paramento en piezas macizas alrededor de los huecos */
export function solidPieces(from: number, to: number, y0: number, y1: number, openings: Opening[] = []): Piece[] {
  const ops = [...openings].sort((p, q) => p.a - q.a)
  const out: Piece[] = []
  let cur = from
  for (const o of ops) {
    if (o.a > cur) out.push({ a: cur, b: o.a, y0, y1 })
    if (o.sill > y0) out.push({ a: o.a, b: o.b, y0, y1: Math.min(o.sill, y1) })
    if (o.head < y1) out.push({ a: o.a, b: o.b, y0: Math.max(o.head, y0), y1 })
    cur = o.b
  }
  if (cur < to) out.push({ a: cur, b: to, y0, y1 })
  return out.filter((p) => p.b - p.a > 0.001 && p.y1 - p.y0 > 0.001)
}

/**
 * Sistema local de un muro: `along` (a lo largo) y `depth` (desde la cara exterior hacia dentro,
 * o desde la cara menor para tabiques). Devuelve rectángulo en planta [x0,z0,x1,z1].
 */
export function wallFrame(w: WallDef) {
  const outer = w.exterior
  const t = w.thickness
  const rect = (a: number, b: number, d0: number, d1: number): [number, number, number, number] => {
    let x0: number, x1: number, z0: number, z1: number
    if (w.axis === 'x') {
      x0 = a; x1 = b
      if (outer === 's') { z0 = w.at + t - d1; z1 = w.at + t - d0 } else { z0 = w.at + d0; z1 = w.at + d1 }
    } else {
      z0 = a; z1 = b
      if (outer === 'e') { x0 = w.at + t - d1; x1 = w.at + t - d0 } else { x0 = w.at + d0; x1 = w.at + d1 }
    }
    return [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]
  }
  /** normal exterior en planta */
  const normal: [number, number] = outer === 'n' ? [0, -1] : outer === 's' ? [0, 1] : outer === 'w' ? [-1, 0] : outer === 'e' ? [1, 0] : [0, 0]
  return { rect, normal, t }
}

export const CEILING = H.ceiling
