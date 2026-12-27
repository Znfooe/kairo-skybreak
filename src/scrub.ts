import { el } from './controls'
import { clamp, Rotor } from './motion'
import { LAST, story } from './chronicle'

// An indicator only. No scroll/seek API is available to pointer gestures.
export function readout(position: number) {
  const fraction = position / LAST
  const display = el('#scrub')
  el('.track span').style.transform = `scaleX(${fraction})`
  display.style.setProperty('--playhead', `${fraction * 100}%`)
  display.setAttribute('aria-valuenow', String(Math.round(fraction * 100)))
  display.setAttribute('aria-valuetext', story[Math.round(position)][1])
}

export type Grip = { yaw: number; pitch: number; held: boolean; hit: number }
export const rest: Grip = { yaw: 0, pitch: 0, held: false, hit: 0 }

export function objectInput(
  stage: HTMLElement,
  current: () => number,
  quiet: () => boolean,
  invalidate: () => void,
  stopTour: () => void,
) {
  // Both sides of a blend must sample the same pose before and after the midpoint.
  const objects = story.map(() => {
    const rotor = new Rotor()
    rotor.yaw = rotor.pitch = 0
    return { rotor, until: 0 }
  })
  stage.dataset.grabbed = 'false'
  let shot = Math.round(current()),
    rotor = objects[shot].rotor,
    pointer = -1,
    travel = 0,
    x = 0,
    y = 0,
    time = 0,
    clock = 0
  function release() {
    const id = pointer
    pointer = -1
    if (id >= 0 && stage.hasPointerCapture?.(id)) stage.releasePointerCapture(id)
    stage.dataset.grabbed = 'false'
  }
  function at(index: number): Grip {
    const { rotor: pose, until } = objects[index]
    return {
      yaw: pose.yaw,
      pitch: pose.pitch,
      held: index === shot && pointer !== -1,
      hit: quiet() ? 0 : Math.max(0, (until - clock) / 1000),
    }
  }
  function tap() {
    rotor.stop()
    rotor.yaw += shot === 18 ? 0.37 : 1.07
    objects[shot].until = quiet() ? 0 : clock + 1000
    if (!quiet() && shot !== 18) rotor.vx = 0.0025
    invalidate()
  }
  stage.addEventListener('pointerdown', (e) => {
    if (pointer !== -1 || e.button !== 0 || !(e.target instanceof Element)) return
    if (e.target.closest('button,.topbar,.bottom,#ink,#forge,#mission,#cinema')) return
    if (stage.classList.contains('inking')) return
    stopTour()
    rotor.stop()
    time = e.timeStamp
    pointer = e.pointerId
    travel = 0
    x = e.clientX
    y = e.clientY
    stage.setPointerCapture(pointer)
    stage.dataset.grabbed = 'true'
    invalidate()
  })
  stage.addEventListener('pointermove', (e) => {
    if (pointer !== e.pointerId) return
    const dx = e.clientX - x,
      dy = e.clientY - y
    travel += Math.hypot(dx, dy)
    if (travel < 3) return
    const sensitivity =
      (shot === 18 ? 8.3 : 5.35) / Math.max(1, Math.min(stage.offsetWidth, stage.offsetHeight))
    rotor.drag(dx * sensitivity, dy * sensitivity, Math.max(9, e.timeStamp - time))
    rotor.pitch = clamp(rotor.pitch, -1.45, 1.45)
    x = e.clientX
    y = e.clientY
    time = e.timeStamp
    invalidate()
  })
  function end(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    release()
    if (quiet() || e.type !== 'pointerup' || e.timeStamp - time > 145) rotor.stop()
    if (travel < 3 && e.type === 'pointerup') tap()
    invalidate()
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(name, end)
  window.addEventListener('blur', () => {
    release()
    rotor.stop()
    invalidate()
  })
  el('#beacon').onclick = () => {
    stopTour()
    tap()
  }
  function update(ms: number): Grip {
    clock += ms
    const index = Math.round(current())
    if (index !== shot) {
      release()
      rotor.stop()
      shot = index
      rotor = objects[index].rotor
      invalidate()
    }
    if (pointer === -1 && !quiet()) rotor.tick(ms)
    rotor.pitch = clamp(rotor.pitch, -1.45, 1.45)
    const a = rotor.yaw.toFixed(3)
    if (stage.dataset.angle !== a) stage.dataset.angle = a
    return at(shot)
  }
  return Object.assign(update, { at })
}
