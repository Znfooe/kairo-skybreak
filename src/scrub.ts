import { el } from './controls'
import { clamp } from './motion'

// Free transport: no snap points. Dragging and the track write to the same
// document scroll position as the wheel, including intermediate frames.
export function manualCamera(
  stage: HTMLElement,
  current: () => number,
  seek: (p: number) => void,
  handoff: () => void,
) {
  const slider = el('#scrub')
  const line = el('.track span')
  let capture: DOMRect
  let id = -1,
    x = 0,
    y = 0,
    origin = 0,
    axis = 0,
    track = false
  function move(e: PointerEvent) {
    if (e.pointerId !== id) return
    if (track) {
      seek(27 * clamp((e.clientX - capture.left) / Math.max(1, capture.width)))
      return
    }
    const dx = x - e.clientX,
      dy = y - e.clientY
    if (axis === 0 && Math.hypot(dx, dy) > 3) axis = Math.abs(dx) > Math.abs(dy) ? 1 : 2
    if (axis)
      seek(
        clamp(
          origin + (axis === 1 ? dx / (stage.offsetWidth * 0.6) : dy / (stage.offsetHeight * 0.72)),
          0,
          27,
        ),
      )
  }
  stage.addEventListener('pointerdown', (e) => {
    if (id !== -1 || e.button !== 0 || !(e.target instanceof Element) || e.target.closest('button')) return
    track = slider.contains(e.target)
    if (!track && e.pointerType === 'touch') return
    if (track) capture = slider.getBoundingClientRect()
    handoff()
    id = e.pointerId
    stage.setPointerCapture(id)
    x = e.clientX
    y = e.clientY
    origin = current()
    axis = 0
    stage.classList.add('scrubbing')
    if (track) move(e)
  })
  stage.addEventListener('pointermove', move)
  function end(e: PointerEvent) {
    if (id !== e.pointerId) return
    id = -1
    stage.classList.remove('scrubbing')
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(type, end)
  slider.addEventListener('keydown', (e) => {
    const p = current()
    const positions: Record<string, number> = {
      Home: 0,
      End: 27,
      ArrowRight: p + 0.25,
      ArrowLeft: p - 0.25,
      ArrowUp: p + 0.25,
      ArrowDown: p - 0.25,
    }
    if (positions[e.key] === undefined) return
    e.preventDefault()
    e.stopPropagation()
    handoff()
    seek(clamp(positions[e.key], 0, 27))
  })
  return (position: number) => {
    const fraction = position / 27
    line.style.transform = `scaleX(${fraction})`
    slider.style.setProperty('--playhead', `${fraction * 100}%`)
    slider.setAttribute('aria-valuenow', String(Math.round(fraction * 100)))
  }
}
