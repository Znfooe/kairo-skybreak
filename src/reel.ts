import { story, label, LAST, type Art } from './chronicle'
import { el } from './controls'
import { ramp, type Flight } from './motion'
import { escapeArt } from './escape'
import { reactor } from './reactor'
import { beyond } from './beyond'
import { drawShip } from './kestrel'
import { metropolis } from './metropolis'

const acts: Art[] = [escapeArt, metropolis, reactor, beyond]

// A shot is a floating coordinate, never a queued "next slide". The outgoing
// and incoming drawings share one continuous parameter even in reverse.
export function transport(pos: number) {
  if (Math.abs(pos - Math.round(pos)) < 0.0012) pos = Math.round(pos)
  const a = Math.floor(pos),
    b = Math.min(LAST, a + 1),
    f = pos - a
  const main = Math.min(3, Math.round(pos / 7))
  const near = Math.round(pos)
  return {
    a,
    b,
    near,
    main,
    offset: Math.abs(near - pos),
    lens: Math.min(3, pos / 7),
    hub: 1 - ramp(0.15, 0.74, Math.abs(pos - main * 7)),
    transition: ramp(0.075, 0.925, f),
    target: ramp(21.1, 21.9, pos) + ramp(22.1, 22.9, pos),
  }
}

function curtain(c: CanvasRenderingContext2D, w: number, h: number, amount: number, style: number) {
  c.beginPath()
  if (style === 0) {
    const slices = 22,
      height = h / slices
    for (let j = 0; j < slices; j++) {
      const k = ramp(0, 1, amount * 1.4 - 0.4 * (0.5 + 0.5 * Math.sin(j * 39)))
      c.rect(j % 2 ? w - w * k : 0, j * height, w * k, height + 1)
    }
  } else if (style === 1) {
    c.arc(w * 0.53, h * 0.44, Math.hypot(w, h) * amount * 0.77, 0, Math.PI * 2)
  } else if (style === 2) {
    const s = amount * (w + 0.64 * h)
    c.moveTo(0, 0)
    c.lineTo(s, 0)
    for (let j = 0; j <= 60; j++) c.lineTo(s - h * (0.17 + j / 151 + 0.045 * Math.sin(j * 751)), (h * j) / 60)
    c.lineTo(0, h)
  } else {
    for (let i = 0; i < 16; i++) {
      const k = ramp(0, 1, amount * 1.54 - (0.54 * i) / 15)
      c.rect((i * w) / 16, (1 - k) * h * 0.5, w / 16 + 1, k * h)
    }
  }
  c.clip()
}

export function reel(pics: HTMLImageElement[]) {
  const canvas = el<HTMLCanvasElement>('#reel')
  const context = canvas.getContext('2d')
  const root = el('#stage')
  const hero = el('.hero')
  const current = el('#current')
  const title = el('#subtitle b'),
    body = el('#subtitle p'),
    sub = el('#subtitle')
  const scroll = el('#scroll')
  const scrollLabel = el('#scroll span:last-child')
  let prev = -1,
    boostedAt = -1
  return (pos: number, w: number, h: number, t: number, lens: Flight, reduced: boolean, power = 0.5) => {
    const { a, b, near, offset, transition, hub } = transport(pos)
    if (prev !== near) {
      prev = near
      current.textContent = label(near)
      root.dataset.shot = String(near + 1)
      root.classList.toggle('insert', near % 7 !== 0)
      const last = near === LAST
      scrollLabel.textContent = last ? 'BACK TO TOP' : 'SCROLL TO EXPLORE'
      scroll.setAttribute('aria-label', last ? '返回首章' : '下一镜头')
      el('#scroll svg').classList.toggle('up', last)
      const [name, caption, storyline] = story[near]
      title.textContent = `${label(near)}   /   ${name}      ${caption}`
      body.textContent = storyline
    }
    hero.style.setProperty('--copy', String(hub))
    hero.inert = hub < 0.36
    sub.style.opacity = String(near % 7 === 0 ? 0 : 1 - ramp(0.24, 0.5, offset))
    if (!context) return
    if (!root.classList.contains('burn') || reduced) boostedAt = -1
    else if (boostedAt < 0) boostedAt = t
    const c = context
    const ratio = Math.min(1.65, devicePixelRatio, Math.sqrt(2000000 / (w * h)))
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, w, h)
    function draw(i: number, portion: number) {
      if (i % 7 === 0 || portion < 0.0001) return
      c.save()
      if (portion < 0.9999) {
        if (reduced || (i > 21 && i < 24)) c.globalAlpha = portion
        else curtain(c, w, h, portion, i % 4)
      }
      if (i === 5) {
        const boost = boostedAt < 0 ? 0 : ramp(0, 1, t - boostedAt)
        drawShip(
          c,
          w,
          h,
          t + Math.max(0, t - boostedAt) * boost * 1.38,
          reduced ? 0 : pos - i,
          power,
          lens.y,
          pics,
          boost,
        )
      } else acts[Math.floor(i / 7)](c, i, w, h, t, reduced ? 0 : pos - i, lens.x, lens.y, pics)
      c.restore()
    }
    if (a === b || transition < 0.9999 || b % 7 === 0 || b === 22 || b === 23)
      draw(a, b % 7 === 0 || (a >= 22 && a <= 23) ? 1 - transition : 1)
    if (a !== b) draw(b, transition)
  }
}
