import { useRef } from 'react'
import { FOOTPRINT, TERRACES, type Rect } from '../data/house'
import { OAK, PARCEL, PAVING_RECTS, POOL, POOL_DECK, ROAD_CENTER, SHED } from '../data/site'
import { houseToSite } from '../lib/geo'
import { useStore } from '../state/store'

/** Plano de situación: posición del observador y teletransporte con un clic (modo caminar) */
const U0 = -3, U1 = 68, V0 = -4, V1 = 17
const S = 4.2
const W = (U1 - U0) * S, Hh = (V1 - V0) * S
const X = (u: number) => (u - U0) * S
const Y = (v: number) => (v - V0) * S
const rect = (u0: number, v0: number, u1: number, v1: number) => ({ x: X(u0), y: Y(v0), width: (u1 - u0) * S, height: (v1 - v0) * S })
const hrect = (r: Rect) => { const a = houseToSite(r[0], r[1]), b = houseToSite(r[2], r[3]); return rect(a[0], a[1], b[0], b[1]) }

export function Minimap() {
  const player = useStore((s) => s.player)
  const requestTeleport = useStore((s) => s.requestTeleport)
  const ref = useRef<SVGSVGElement>(null)
  const onClick = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const u = U0 + ((e.clientX - r.left) / r.width) * (U1 - U0)
    const v = V0 + ((e.clientY - r.top) / r.height) * (V1 - V0)
    requestTeleport(u, v)
  }
  const inside = player.u > U0 && player.u < U1 && player.v > V0 && player.v < V1
  const ang = (Math.atan2(player.yaw ? Math.sin(player.yaw) : 0, Math.cos(player.yaw)) * 180) / Math.PI
  return (
    <div className="minimap" title="Haz clic en el plano para ir a ese punto">
      <svg ref={ref} viewBox={`0 0 ${W} ${Hh}`} onClick={onClick}>
        <polyline points={ROAD_CENTER.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')} className="mm-road" />
        <polygon points={PARCEL.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')} className="mm-parcel" />
        {PAVING_RECTS.map((r, i) => <rect key={i} {...rect(r.u0, r.v0, r.u1, r.v1)} className="mm-paving" />)}
        <rect {...rect(POOL_DECK.u0, POOL_DECK.v0, POOL_DECK.u1, POOL_DECK.v1)} className="mm-deck" />
        <rect {...rect(POOL.u0, POOL.v0, POOL.u1, POOL.v1)} className="mm-pool" />
        <rect {...rect(SHED.u0, SHED.v0, SHED.u1, SHED.v1)} className="mm-shed" />
        {[TERRACES.covered, TERRACES.uncovered, TERRACES.entrance].map((t, i) => <rect key={i} {...hrect(t)} className="mm-terrace" />)}
        {FOOTPRINT.map((f, i) => <rect key={i} {...hrect(f)} className="mm-house" />)}
        <circle cx={X(OAK.u)} cy={Y(OAK.v)} r={5 * S} className="mm-tree" />
        {inside && (
          <g transform={`translate(${X(player.u)},${Y(player.v)}) rotate(${-ang + 90})`}>
            <path d="M0,0 L26,-12 L26,12 Z" className="mm-cone" />
            <circle r={5} className="mm-me" />
          </g>
        )}
      </svg>
      <span className="mm-n">N ↑</span>
    </div>
  )
}
