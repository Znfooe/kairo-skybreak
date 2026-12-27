import type { Flight, Rotor } from './motion'

export const el = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const node = document.querySelector<T>(selector)
  if (!node) throw new Error(`Missing element: ${selector}`)
  return node
}

export function setupInput(flight: Flight, rotor: Rotor, reduce: MediaQueryList, repaint: () => void) {
  const cursor = el('#cursor')
  const drag = el('#drag')
  const fine = matchMedia('(hover:hover) and (pointer:fine)')
  let id = -1,
    lastX = 0,
    lastY = 0,
    lastAt = 0,
    moved = false
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    at = 0
  const reset = () => {
    flight.reset()
    rotor.stop()
    cursor.style.opacity = '0'
    document.documentElement.classList.remove('custom')
    at = 0
    id = -1
    repaint()
  }
  window.addEventListener('blur', reset)
  // A touchscreen dispatches pointerleave as soon as the finger lifts. That
  // is a release, not a loss of window focus: keep its angular momentum.
  document.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') reset()
  })
  reduce.addEventListener('change', reset)
  fine.addEventListener('change', reset)
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !fine.matches || reduce.matches) return
    const dx = e.clientX - targetX,
      dy = e.clientY - targetY
    targetX = e.clientX
    targetY = e.clientY
    if (!at) {
      x = targetX
      y = targetY
      document.documentElement.classList.add('custom')
      cursor.style.opacity = '1'
    }
    flight.point(
      (2 * targetX) / innerWidth - 1,
      (2 * targetY) / innerHeight - 1,
      at ? Math.hypot(dx, dy) : 0,
      e.timeStamp - at,
    )
    at = e.timeStamp
    const button = e.target instanceof Element && e.target.closest('button')
    cursor.classList.toggle('hover', !!button && button !== drag)
    cursor.classList.toggle('drag', button === drag)
    repaint()
  })

  drag.addEventListener('pointerdown', (e) => {
    if (id !== -1 || e.button !== 0) return
    drag.setPointerCapture(e.pointerId)
    id = e.pointerId
    moved = false
    lastX = e.clientX
    lastY = e.clientY
    lastAt = e.timeStamp
    rotor.stop()
  })
  drag.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return
    const k = 4.5 / drag.offsetWidth
    const dx = e.clientX - lastX,
      dy = e.clientY - lastY
    if (!dx && !dy) return
    moved = true
    rotor.drag(dx * k, dy * k, Math.max(8, e.timeStamp - lastAt))
    lastX = e.clientX
    lastY = e.clientY
    lastAt = e.timeStamp
    repaint()
  })
  const endDrag = (e: PointerEvent) => {
    if (id !== e.pointerId) return
    if (reduce.matches || e.timeStamp - lastAt > 95 || e.type !== 'pointerup') rotor.stop()
    id = -1
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    drag.addEventListener(type, endDrag)

  function nudge(dx: number, dy: number) {
    rotor.drag(dx, dy, 85)
    if (reduce.matches) rotor.stop()
    repaint()
  }
  drag.addEventListener('click', (e) => {
    if (!moved || !e.detail) nudge(0.36, 0.15)
  })
  drag.addEventListener('keydown', (e) => {
    const directions: Record<string, [number, number]> = {
      ArrowUp: [0, -0.25],
      ArrowDown: [0, 0.25],
      ArrowLeft: [-0.25, 0],
      ArrowRight: [0.25, 0],
    }
    if (directions[e.key]) {
      e.preventDefault()
      e.stopPropagation()
      nudge(...directions[e.key])
    }
  })

  return (ms: number) => {
    if (at) {
      const damp = 1 - Math.exp(-ms / 51)
      x += (targetX - x) * damp
      y += (targetY - y) * damp
      cursor.style.transform = `translate3d(${x}px,${y}px,0)`
      flight.tick(ms)
    }
    if (id === -1 && !reduce.matches) rotor.tick(ms)
  }
}

export function setupAudio() {
  const music = el<HTMLAudioElement>('#track')
  const toggle = el('#sound')
  const status = el('#sound b')
  const show = (on: boolean) => {
    toggle.setAttribute('aria-label', '背景音乐')
    toggle.setAttribute('aria-pressed', String(on))
    status.textContent = on ? 'ON' : 'OFF'
  }
  music.volume = 0.48
  music.onplaying = () => show(true)
  music.onpause = () => show(false)
  toggle.onclick = async () => {
    if (!music.paused) {
      music.pause()
      return
    }
    try {
      await music.play()
    } catch {
      show(false)
      toggle.setAttribute('aria-label', '音乐加载失败，点击重试')
      music.load()
    }
  }
}
