import { useEffect, useRef, useState } from 'react'
import { SECTION_VIEWS, VIEWS } from '../data/views'
import { LIGHT_PRESETS } from '../scene/Lighting'
import { useShallow } from 'zustand/react/shallow'
import { useStore, walkInput, type Lighting } from '../state/store'
import { Minimap } from './Minimap'

export function Hud() {
  // todo el estado salvo la posición del observador (cambia 10 veces por segundo y no se muestra aquí)
  const s = useStore(useShallow(({ player: _p, ...rest }) => rest))
  const [panel, setPanel] = useState(true)
  const [touch] = useState(() => typeof window !== 'undefined' && 'ontouchstart' in window)
  if (!s.entered) return null
  /** Ir a una vista: la planta 3D activa la sección; las vistas a pie la desactivan */
  const go = (id: string) => {
    const v = VIEWS.find((x) => x.id === id)
    if (SECTION_VIEWS.has(id)) s.setSection(true)
    else if (v?.mode === 'walk') s.setSection(false)
    s.goTo(id)
  }
  const modeBtn = (id: 'walk' | 'orbit' | 'aerial', label: string, view: string) => (
    <button className={s.mode === id ? 'on' : ''} onClick={() => (id === 'walk' ? go(s.mode === 'walk' ? 'vial' : 'jardin') : go(view))}>{label}</button>
  )
  return (
    <div className="hud">
      <header className="brand">
        <strong>FINCA SADA</strong>
        <span>Recorrido 3D · versión 2</span>
      </header>

      <nav className="modes">
        {modeBtn('walk', 'Caminar', 'jardin')}
        {modeBtn('orbit', 'Órbita', 'orbita')}
        {modeBtn('aerial', 'Aérea', 'aerea')}
        <span className="sep" />
        <button className={s.section ? 'on' : ''} onClick={() => go('planta')}>Planta 3D</button>
        <span className="sep" />
        <button onClick={() => go('salon')}>Entrar en la vivienda</button>
        <button onClick={() => go('vial')} title="Volver a la posición inicial">⟲ Inicio</button>
      </nav>

      <aside className={`panel ${panel ? '' : 'closed'}`}>
        <button className="panel-toggle" onClick={() => setPanel(!panel)}>{panel ? '›' : '‹ Vistas'}</button>
        {panel && (
          <>
            {(['exterior', 'interior', 'general'] as const).map((g) => (
              <section key={g}>
                <h4>{g === 'exterior' ? 'Exterior' : g === 'interior' ? 'Interior' : 'General'}</h4>
                {VIEWS.filter((v) => v.group === g && !v.hidden).map((v) => (
                  <button key={v.id} onClick={() => go(v.id)}>{v.label}</button>
                ))}
              </section>
            ))}
            <section>
              <h4>Luz</h4>
              <div className="seg">
                {(Object.keys(LIGHT_PRESETS) as Lighting[]).map((k) => (
                  <button key={k} className={s.lighting === k ? 'on' : ''} onClick={() => s.setLighting(k)}>{LIGHT_PRESETS[k].label}</button>
                ))}
              </div>
            </section>
            <section className="toggles">
              <h4>Mostrar</h4>
              <label><input type="checkbox" checked={s.section} onChange={(e) => s.setSection(e.target.checked)} /> Planta 3D (sección)</label>
              <label><input type="checkbox" checked={s.showRoof} onChange={(e) => s.setShowRoof(e.target.checked)} /> Cubierta</label>
              <label><input type="checkbox" checked={s.showCars} onChange={(e) => s.setShowCars(e.target.checked)} /> Coches en las plazas</label>
              <label><input type="checkbox" checked={s.showContext} onChange={(e) => s.setShowContext(e.target.checked)} /> Entorno</label>
              <label><input type="checkbox" checked={s.interiorLights} onChange={(e) => s.setInteriorLights(e.target.checked)} /> Luces interiores</label>
              <label><input type="checkbox" checked={s.quality === 'alta'} onChange={(e) => s.setQuality(e.target.checked ? 'alta' : 'media')} /> Calidad alta</label>
            </section>
            <section className="speed">
              <h4>Velocidad al caminar · {s.walkSpeed.toFixed(1)} m/s</h4>
              <input type="range" min={1.2} max={5} step={0.1} value={s.walkSpeed} onChange={(e) => s.setWalkSpeed(+e.target.value)} />
            </section>
          </>
        )}
      </aside>

      <Minimap />

      {s.mode === 'walk' && (
        <div className="hint">
          {touch ? 'Arrastra para mirar · joystick para moverte'
            : s.pointerLocked ? 'Mueve el ratón para mirar · W A S D para moverte · Mayús para correr · Esc para soltar el ratón'
              : 'Haz clic para mirar con el ratón (Esc lo suelta) · o arrastra · W A S D para moverte · Mayús para correr'}
        </div>
      )}
      {(s.mode === 'orbit' || s.mode === 'aerial') && (
        <div className="hint">Arrastra para girar · rueda para acercar · botón derecho para desplazar</div>
      )}
      {s.mode === 'walk' && touch && <Joystick />}
      {s.mode === 'walk' && s.pointerLocked && <div className="crosshair" />}

      <button className="help-btn" onClick={() => s.setShowHelp(!s.showHelp)}>?</button>
      {s.showHelp && <Help onClose={() => s.setShowHelp(false)} />}
    </div>
  )
}

function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="help" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <h3>Cómo moverse</h3>
        <ul>
          <li><b>Caminar</b>: haz clic en la escena para mirar con el ratón (<kbd>Esc</kbd> lo suelta) o arrastra; <kbd>W</kbd> avanzar, <kbd>S</kbd> retroceder, <kbd>A</kbd>/<kbd>D</kbd> desplazarse, <kbd>Q</kbd>/<kbd>E</kbd> o flechas para girar, <kbd>Mayús</kbd> para correr. La velocidad se ajusta en el panel. El portal y las puertas se abren al acercarte.</li>
          <li><b>Órbita</b>: arrastra para girar alrededor, rueda para acercar, botón derecho para desplazar.</li>
          <li><b>Aérea</b>: vista desde arriba de toda la parcela.</li>
          <li><b>Planta 3D</b>: quita la cubierta y corta los muros a media altura para ver la distribución de todas las estancias.</li>
          <li><b>Plano</b> (abajo a la izquierda): haz clic en cualquier punto para ir caminando hasta allí.</li>
        </ul>
        <h3>Qué es real y qué es propuesta</h3>
        <ul>
          <li><b>Real</b>: forma y superficie de la parcela (Catastro, 657 m²), relieve (topográfico), seto, muretes, carballo, vial y edificaciones vecinas.</li>
          <li><b>Proyecto Addomo</b> (anteproyecto nov. 2026): vivienda, terrazas, aparcamientos y posición del anexo.</li>
          <li><b>Propuesta</b>: piscina, zona de barbacoa, pavimentos, portal, caseto de madera, jardín, mobiliario y coches de comprobación.</li>
        </ul>
        <button onClick={onClose}>Cerrar</button>
      </div>
    </div>
  )
}

function Joystick() {
  const ref = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  useEffect(() => () => { walkInput.forward = 0; walkInput.right = 0 }, [])
  const handle = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2)
    const l = Math.hypot(x, y), max = r.width / 2
    if (l > max) { x = (x / l) * max; y = (y / l) * max }
    setKnob({ x, y })
    walkInput.forward = -y / max
    walkInput.right = x / max
    walkInput.run = l > max * 0.95
  }
  const end = () => { setKnob({ x: 0, y: 0 }); walkInput.forward = 0; walkInput.right = 0; walkInput.run = false }
  return (
    <div className="joystick" ref={ref}
      onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); handle(e) }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') handle(e) }}
      onPointerUp={end} onPointerCancel={end}>
      <div className="knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  )
}
