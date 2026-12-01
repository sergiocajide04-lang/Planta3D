import { useProgress } from '@react-three/drei'
import { START_VIEW } from '../data/views'
import { useStore } from '../state/store'

/** Portada: título, descripción y botón de entrada (la escena gira de fondo mientras carga) */
export function Landing() {
  const entered = useStore((s) => s.entered)
  const enter = useStore((s) => s.enter)
  const goTo = useStore((s) => s.goTo)
  const { progress, active } = useProgress()
  const ready = !active && progress >= 100
  if (entered) return null
  return (
    <div className="landing">
      <div className="landing-card">
        <p className="eyebrow">Sada · A Coruña</p>
        <h1>FINCA SADA</h1>
        <p className="lead">
          Recreación tridimensional de nuestra finca y de la futura vivienda modular de hormigón y madera,
          sobre la geometría real de la parcela y el anteproyecto de la casa.
        </p>
        <ul className="facts">
          <li><b>657 m²</b> de parcela</li>
          <li><b>106 m²</b> construidos</li>
          <li><b>3</b> dormitorios · <b>2</b> baños</li>
          <li>Piscina y jardín propuestos</li>
        </ul>
        <button className="cta" disabled={!ready} onClick={() => { enter(); goTo(START_VIEW) }}>
          {ready ? 'ENTRAR EN LA FINCA' : `Cargando… ${Math.round(progress)} %`}
        </button>
        <p className="fine">Primera versión. La vivienda está en fase de anteproyecto: las alturas, el mobiliario y el paisajismo son propuestas provisionales.</p>
      </div>
    </div>
  )
}
