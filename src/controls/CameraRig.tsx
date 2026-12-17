import * as THREE from 'three'
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitImpl } from 'three-stdlib'
import { SCENE_CENTER } from '../data/site'
import { VIEWS, type ViewDef } from '../data/views'
import { floorY, isIndoors, resolveCollisions } from '../lib/collision'
import { groundY } from '../lib/terrain'
import { useStore, walkInput, type Mode } from '../state/store'

const EYE = 1.62
/** Radio del observador: pasa holgado por puertas de 82 cm de paso */
const RADIUS = 0.22

/** Pose (posición y punto mirado) de una vista predefinida */
function viewPose(v: ViewDef) {
  const [u, w] = v.pos
  const pos = v.mode === 'walk'
    ? new THREE.Vector3(u, floorY(u, w) + EYE, w)
    : new THREE.Vector3(u, groundY(u, w) + (v.h ?? 20), w)
  const [tu, th, tv] = v.target
  const look = new THREE.Vector3(tu, (v.mode === 'walk' ? floorY(tu, tv) : groundY(tu, tv)) + th, tv)
  return { pos, look }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function CameraRig() {
  const { camera, gl } = useThree()
  const mode = useStore((s) => s.mode)
  const view = useStore((s) => s.view)
  const teleport = useStore((s) => s.teleport)
  const orbit = useRef<OrbitImpl>(null)
  const look = useRef(new THREE.Vector3(SCENE_CENTER[0], 1, SCENE_CENTER[1]))
  const walk = useRef({ u: 63, v: 13, y: 3, yaw: 0, pitch: 0 })
  const anim = useRef<null | { from: THREE.Vector3; fromLook: THREE.Vector3; to: THREE.Vector3; toLook: THREE.Vector3; t: number; dur: number; mode: Mode }>(null)
  const lastReport = useRef(0)
  const vel = useRef(new THREE.Vector3())

  /* ---------- petición de vista ---------- */
  useEffect(() => {
    if (!view) return
    const def = VIEWS.find((v) => v.id === view.id)
    if (!def) return
    const { pos, look: lk } = viewPose(def)
    const fromLook = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(12))
    const dist = camera.position.distanceTo(pos)
    anim.current = { from: camera.position.clone(), fromLook, to: pos, toLook: lk, t: 0, dur: Math.min(3.2, 1.1 + dist / 60), mode: def.mode }
    useStore.getState().setMode('transition')
  }, [view, camera])

  /* ---------- teletransporte desde el plano ---------- */
  useEffect(() => {
    if (!teleport) return
    const [u, v] = resolveCollisions([teleport.u, teleport.v], RADIUS, true, useStore.getState().showCars)
    const pos = new THREE.Vector3(u, floorY(u, v) + EYE, v)
    const dir = camera.getWorldDirection(new THREE.Vector3()); dir.y = 0
    if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0)
    dir.normalize()
    const toLook = pos.clone().add(dir.multiplyScalar(5))
    anim.current = { from: camera.position.clone(), fromLook: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(12)), to: pos, toLook, t: 0, dur: 1.4, mode: 'walk' }
    useStore.getState().setMode('transition')
  }, [teleport, camera])

  /* ---------- sincroniza el objetivo orbital al entrar en órbita/aérea ---------- */
  useEffect(() => {
    if ((mode === 'orbit' || mode === 'aerial') && orbit.current) {
      orbit.current.target.copy(look.current)
      orbit.current.update()
    }
  }, [mode])

  /* ---------- mirar: ratón capturado (clic) o arrastrando (táctil / sin captura) ---------- */
  useEffect(() => {
    const el = gl.domElement
    let drag = false, lx = 0, ly = 0, id = -1, moved = 0
    const locked = () => document.pointerLockElement === el
    const look = (dx: number, dy: number, k: number) => {
      walk.current.yaw -= dx * k
      walk.current.pitch = THREE.MathUtils.clamp(walk.current.pitch - dy * k, -1.35, 1.35)
    }
    const down = (e: PointerEvent) => {
      if (useStore.getState().mode !== 'walk' || locked()) return
      if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.4 && e.clientY > window.innerHeight * 0.5) return // zona del joystick
      drag = true; lx = e.clientX; ly = e.clientY; id = e.pointerId; moved = 0
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (locked()) { look(e.movementX, e.movementY, 0.0022); return }
      if (!drag || e.pointerId !== id) return
      moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly)
      look(e.clientX - lx, e.clientY - ly, e.pointerType === 'touch' ? 0.005 : 0.0034)
      lx = e.clientX; ly = e.clientY
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      drag = false; id = -1
      // un clic sin arrastre con ratón captura el puntero (Esc lo libera)
      if (e.pointerType === 'mouse' && moved < 4 && useStore.getState().mode === 'walk') {
        try { const r = el.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}) } catch { /* navegador sin soporte */ }
      }
    }
    const change = () => useStore.getState().setPointerLocked(locked())
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    document.addEventListener('pointerlockchange', change)
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      document.removeEventListener('pointerlockchange', change)
    }
  }, [gl])

  /* ---------- al salir del modo caminar se libera el ratón ---------- */
  useEffect(() => {
    if (mode !== 'walk' && document.pointerLockElement) document.exitPointerLock()
  }, [mode])

  /* ---------- teclado ---------- */
  useEffect(() => {
    const keys = new Set<string>()
    const sync = () => {
      walkInput.forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
      walkInput.right = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
      walkInput.run = keys.has('ShiftLeft') || keys.has('ShiftRight')
      turn = (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0)
    }
    const kd = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return; keys.add(e.code); sync() }
    const ku = (e: KeyboardEvent) => { keys.delete(e.code); sync() }
    const blur = () => { keys.clear(); sync() }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur) }
  }, [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const st = useStore.getState()
    const a = anim.current
    if (a) {
      a.t = Math.min(1, a.t + dt / a.dur)
      const e = ease(a.t)
      camera.position.lerpVectors(a.from, a.to, e)
      // arco suave en transiciones largas
      camera.position.y += Math.sin(Math.PI * e) * Math.min(25, a.from.distanceTo(a.to) * 0.25)
      look.current.lerpVectors(a.fromLook, a.toLook, e)
      camera.lookAt(look.current)
      if (a.t >= 1) {
        vel.current.set(0, 0, 0)
        anim.current = null
        if (a.mode === 'walk') {
          const d = a.toLook.clone().sub(a.to)
          walk.current = { u: a.to.x, v: a.to.z, y: a.to.y, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }
        }
        st.setMode(a.mode)
      }
    } else if (st.mode === 'walk') {
      const w = walk.current
      w.yaw -= turn * 1.8 * dt
      // velocidad objetivo según teclas; aceleración y frenado suaves
      const f = walkInput.forward, r = walkInput.right
      const speed = st.walkSpeed * (walkInput.run ? 2.2 : 1)
      let tx = 0, tz = 0
      if (f || r) {
        const mx = -Math.sin(w.yaw) * f + Math.cos(w.yaw) * r, mz = -Math.cos(w.yaw) * f - Math.sin(w.yaw) * r
        const l = Math.hypot(mx, mz) || 1
        tx = (mx / l) * speed; tz = (mz / l) * speed
      }
      const acc = f || r ? 9 : 12
      vel.current.x = THREE.MathUtils.damp(vel.current.x, tx, acc, dt)
      vel.current.z = THREE.MathUtils.damp(vel.current.z, tz, acc, dt)
      const dx = vel.current.x * dt, dz = vel.current.z * dt
      const dist = Math.hypot(dx, dz)
      if (dist > 1e-5) {
        // subpasos de 8 cm: no se atraviesan tabiques ni muebles a velocidad de carrera
        const steps = Math.max(1, Math.ceil(dist / 0.08))
        let p: [number, number] = [w.u, w.v]
        for (let i = 0; i < steps; i++) p = resolveCollisions([p[0] + dx / steps, p[1] + dz / steps], RADIUS, st.gateOpen, st.showCars)
        // si el muro frena el avance, se anula la componente bloqueada (deslizar sin vibrar)
        const realX = p[0] - w.u, realZ = p[1] - w.v
        if (Math.abs(realX) < Math.abs(dx) * 0.2) vel.current.x *= 0.5
        if (Math.abs(realZ) < Math.abs(dz) * 0.2) vel.current.z *= 0.5
        ;[w.u, w.v] = p
      }
      const targetY = floorY(w.u, w.v) + EYE
      w.y = Math.abs(targetY - w.y) > 1.5 ? targetY : THREE.MathUtils.damp(w.y, targetY, 12, dt)
      camera.position.set(w.u, w.y, w.v)
      camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ')
      look.current.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6))
    } else if (st.mode === 'intro') {
      const t = state.clock.elapsedTime * 0.035 + 2.2
      camera.position.set(SCENE_CENTER[0] + 10 + Math.cos(t) * 55, groundY(30, 8) + 24, SCENE_CENTER[1] + Math.sin(t) * 55)
      look.current.set(SCENE_CENTER[0] + 10, 1.5, SCENE_CENTER[1])
      camera.lookAt(look.current)
    } else if (orbit.current) {
      look.current.copy(orbit.current.target)
    }
    // campo de visión: más amplio dentro de casa (gran angular de fotografía de interiores) para que
    // pasillos y estancias pequeñas no resulten agobiantes; normal en exterior
    const cam = camera as THREE.PerspectiveCamera
    const wantFov = st.mode === 'walk' && isIndoors(camera.position.x, camera.position.z) ? 66 : 60
    if (Math.abs(cam.fov - wantFov) > 0.05) { cam.fov = THREE.MathUtils.damp(cam.fov, wantFov, 4, dt); cam.updateProjectionMatrix() }
    // informe de posición para el plano (10 Hz)
    if (state.clock.elapsedTime - lastReport.current > 0.1) {
      lastReport.current = state.clock.elapsedTime
      const d = camera.getWorldDirection(new THREE.Vector3())
      st.setPlayer({ u: camera.position.x, v: camera.position.z, yaw: Math.atan2(d.x, d.z) })
    }
  })

  return mode === 'orbit' || mode === 'aerial' ? (
    <OrbitControls
      ref={orbit as never}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={mode === 'aerial' ? 18 : 2.5}
      maxDistance={mode === 'aerial' ? 260 : 170}
      maxPolarAngle={mode === 'aerial' ? 0.95 : 1.48}
      screenSpacePanning
    />
  ) : null
}

let turn = 0
