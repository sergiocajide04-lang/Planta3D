import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore } from '../state/store'

/** Postproceso: oclusión ambiental (calidad alta), antialiasing, mapeo tonal fílmico y viñeteado suave */
export function Effects() {
  const quality = useStore((s) => s.quality)
  const night = useStore((s) => s.lighting === 'noche')
  if (quality === 'alta') {
    return (
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={1.2} distanceFalloff={0.6} intensity={2.8} quality="medium" halfRes />
        <Bloom luminanceThreshold={night ? 0.8 : 1.15} intensity={night ? 0.9 : 0.2} mipmapBlur radius={0.7} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        {/* gradación suave tras AgX: algo más de contraste y saturación (aspecto fotográfico) */}
        <BrightnessContrast brightness={0.0} contrast={0.07} />
        <HueSaturation saturation={0.1} />
        <SMAA />
        <Vignette offset={0.3} darkness={0.32} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={0}>
      <ToneMapping mode={ToneMappingMode.AGX} />
      <SMAA />
      <Vignette offset={0.3} darkness={0.32} />
    </EffectComposer>
  )
}
