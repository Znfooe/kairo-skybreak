import './ink.css'
import { el } from './controls'

const colors = ['#ff4514', '#090d18', '#ffffff']
type Stamp = { x: number; y: number; size: number; finish: boolean }
type Stroke = { color: string; dots: Stamp[] }

export function inkMode(onStart: () => void) {
  const stage = el('#stage'),
    toggle = el<HTMLButtonElement>('#inkMode')
  const canvas = el<HTMLCanvasElement>('#ink')
  const modal = el<HTMLDialogElement>('#overlay')
  const ctx = canvas.getContext('2d')
  canvas.hidden = true
  toggle.setAttribute('aria-pressed', 'false')
  if (!ctx) {
    toggle.disabled = true
    return () => {}
  }
  const abort = new AbortController()
  const options = { signal: abort.signal }
  const tools = document.createElement('div')
  tools.className = 'ink-tools'
  tools.hidden = true
  tools.innerHTML = `<span>按住涂鸦</span>
    ${['橙', '黑', '白'].map((name, i) => `<button type="button" data-color="${i}" style="--paint:${colors[i]}" aria-label="${name}色画笔" aria-pressed="${i === 0}"></button>`).join('')}
    <button type="button" data-ink="undo">撤销</button><button type="button" data-ink="clear">清空</button>
    <button type="button" data-ink="exit">退出</button>`
  stage.append(tools)
  const undo = el<HTMLButtonElement>('[data-ink="undo"]'),
    clear = el<HTMLButtonElement>('[data-ink="clear"]')
  const strokes: Stroke[] = []
  let color = colors[0],
    width = 1,
    height = 1,
    radius = 1
  let pointer = -1,
    x = 0,
    y = 0,
    size = 1,
    last = 0,
    left = 0,
    top = 0

  // Slanted broad nib. Index-seeded broken bristles and registration errors
  // replay identically after undo/resize, without a full-frame bitmap per stroke.
  const paint = (stroke: Stroke, stamp: Stamp, index: number) => {
    const px = stamp.x * width,
      py = stamp.y * height,
      r = stamp.size * radius
    const fleck = Math.sin(index * 74.21 + 3.6)
    const oval = (u: number, v: number, a: number, b: number, angle = -0.69) => {
      ctx.beginPath()
      ctx.ellipse(px + u * r, py + v * r, a * r, b * r, angle, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.fillStyle = stroke.color
    oval(0, 0, 1.1 + 0.12 * fleck, 0.57)
    if (index % 4) oval(0.99, -0.83 + fleck * 0.1, 0.18, 0.075)
    if (index % 7 === 0) oval(-1.4 + 0.5 * fleck, 0.9 - fleck, 0.14, 0.09)
    if (stamp.finish) {
      oval(0, 0.92, 0.1, 1.33, 0)
      oval(0, 2.1, 0.16, 0.29, 0)
      oval(0.65, 1.17, 0.11, 0.14)
    } else if (index % 19 === 8) {
      ctx.fillStyle = stroke.color === colors[1] ? colors[2] : colors[1]
      ctx.fillRect(px - r * 1.55, py + r * 0.51, r * 1.6, r * 0.15)
      ctx.fillStyle = stroke.color === colors[2] ? colors[0] : colors[2]
      ctx.fillRect(px - r * 0.95, py + r * 0.31, r * 0.95, r * 0.09)
    }
  }
  const redraw = () => {
    ctx.clearRect(0, 0, width, height)
    for (const stroke of strokes)
      stroke.dots.forEach((s, i) => {
        paint(stroke, s, i)
      })
    undo.disabled = clear.disabled = !strokes.length
  }
  const resize = () => {
    if (canvas.hidden) return
    const box = canvas.getBoundingClientRect()
    left = box.left
    top = box.top
    width = Math.max(1, box.width)
    height = Math.max(1, box.height)
    radius = Math.max(8, Math.min(23, width * 0.018, height * 0.025))
    const dpr = Math.min(devicePixelRatio, 2, 3200 / Math.max(width, height))
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    redraw()
  }
  const dot = (finish = false) => {
    const stroke = strokes[strokes.length - 1]
    const stamp = { x: x / width, y: y / height, size, finish }
    paint(stroke, stamp, stroke.dots.length)
    stroke.dots.push(stamp)
  }
  const release = () => {
    const id = pointer
    pointer = -1
    if (id >= 0 && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  const activate = (active: boolean) => {
    release()
    stage.classList.toggle('inking', active)
    toggle.setAttribute('aria-pressed', String(active))
    tools.hidden = canvas.hidden = !active
    if (active) {
      onStart()
      resize()
    } else {
      strokes.length = 0
      redraw()
      canvas.width = canvas.height = 1
    }
  }
  toggle.addEventListener('click', () => activate(canvas.hidden), options)
  window.addEventListener('resize', resize, options)
  window.addEventListener('blur', release, options)
  window.addEventListener(
    'keydown',
    (e) => {
      if (modal.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (e.key.toLowerCase() === 'g') activate(canvas.hidden)
      if (e.key === 'Escape' && !canvas.hidden) activate(false)
    },
    options,
  )
  tools.addEventListener('pointerdown', (e) => e.stopPropagation())
  tools.addEventListener('click', (e) => {
    if (!(e.target instanceof HTMLButtonElement)) return
    release()
    const action = e.target.dataset.ink
    if (action === 'exit') return activate(false)
    if (action === 'undo') strokes.pop()
    else if (action === 'clear') strokes.length = 0
    else {
      color = colors[Number(e.target.dataset.color)]
      for (const b of tools.querySelectorAll('[data-color]'))
        b.setAttribute('aria-pressed', String(b === e.target))
      return
    }
    redraw()
  })
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (canvas.hidden) return
      e.stopPropagation()
      if (pointer !== -1 || e.button !== 0) return
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)
      pointer = e.pointerId
      x = e.clientX - left
      y = e.clientY - top
      size = 0.84
      last = e.timeStamp
      strokes.push({ color, dots: [] })
      undo.disabled = clear.disabled = false
      dot()
    },
    options,
  )
  const draw = (e: PointerEvent) => {
    const dx = e.clientX - left - x,
      dy = e.clientY - top - y
    const distance = Math.hypot(dx, dy)
    if (distance < 1) return
    const speed = distance / Math.max(1, e.timeStamp - last)
    const pressure = e.pointerType === 'pen' ? 0.32 + e.pressure * 1.35 : 1
    const target = pressure * (0.33 + 0.92 / (1 + speed * 0.55))
    const steps = Math.ceil(distance / (radius * 0.18))
    for (let n = 0; n < steps; n++) {
      x += dx / steps
      y += dy / steps
      size += (target - size) * 0.22
      dot()
    }
    last = e.timeStamp
  }
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== pointer) return
      const points = e.getCoalescedEvents?.()
      if (points?.length) points.forEach(draw)
      else draw(e)
    },
    options,
  )
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(
      event,
      (e) => {
        if (e.pointerId !== pointer) return
        if (event === 'pointerup') {
          draw(e)
          dot(true)
        }
        release()
      },
      options,
    )
  }
  return () => {
    activate(false)
    abort.abort()
    tools.remove()
  }
}
