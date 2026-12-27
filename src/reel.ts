import { story, label, LAST, type Art } from './chronicle'
import { el } from './controls'
import { ramp, type Flight } from './motion'
import { escapeArt } from './escape'
import { reactor } from './reactor'
import { beyond } from './beyond'
import { drawShip } from './kestrel'
import { rest, type Grip } from './scrub'
import { mixer } from './emulsion'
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

const hints = [
  '拖动视角',
  '旋转光圈',
  '拖动调频',
  '转动相纸',
  '拖动重影',
  '横滑组装飞舰',
  '拖出音爆',
  '拖动俯瞰',
  '拖动环线',
  '控制航向',
  '拨动时钟',
  '点亮引航灯',
  '操控编队',
  '拖动俯冲',
  '拖动旋转核心',
  '旋转外甲',
  '调节共振',
  '转动晶体',
  '拖动旋转 · 点击抛币',
  '旋转星网',
  '旋动加速环',
  '拖动星环',
  '拖动冰海',
  '扭转引力',
  '连接星标',
  '扭动空间',
  '调节日食',
  '倾转相片',
]

export function reel(pics: HTMLImageElement[]) {
  const canvas = el<HTMLCanvasElement>('#reel')
  const context = canvas.getContext('2d')
  const root = el('#stage')
  const hero = el('.hero')
  const current = el('#current')
  const title = el('#subtitle b'),
    body = el('#subtitle p'),
    sub = el('#subtitle')
  const scrollLabel = el('#direction')
  const hint = el('#action-hint')
  const mix = mixer(canvas, el<HTMLCanvasElement>('#develop'))
  const state: Grip[] = story.map(() => rest)
  let prev = -1,
    boostedAt = -1
  return (
    pos: number,
    w: number,
    h: number,
    t: number,
    lens: Flight,
    reduced: boolean,
    power = 0.5,
    grip: Grip = rest,
  ) => {
    const { a, b, near, offset, transition, hub } = transport(pos)
    if (prev !== near) {
      prev = near
      current.textContent = label(near)
      root.dataset.shot = String(near + 1)
      root.classList.toggle('insert', near % 7 !== 0)
      const last = near === LAST
      scrollLabel.textContent = last ? '滚轮回溯' : '滚轮推进'
      hint.textContent = hints[near]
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
    state[near] = grip
    function draw(layer: CanvasRenderingContext2D, i: number) {
      if (i % 7 === 0) return
      layer.save()
      layer.setTransform(ratio, 0, 0, ratio, 0, 0)
      const u = reduced ? 0 : pos - i
      const amount = 1 - ramp(0.48, 0.92, Math.abs(pos - i))
      const input = state[i]
      const g = {
        yaw: input.yaw * amount,
        pitch: input.pitch * amount,
        held: i === near && input.held,
        hit: i === near ? input.hit : 0,
      }
      const turn = Math.sin(g.yaw) * 0.8,
        dip = Math.sin(g.pitch)
      const impulse = g.hit ** 2
      if (!reduced && Math.abs(u) > 0.001) {
        // Lock the two camera axes to the same feature while the surfaces exchange depth.
        const energy = ramp(0.05, 0.92, Math.abs(u))
        const fx = w * (i === 1 ? 0.62 : 0.5),
          fy = h * 0.46
        layer.translate(fx, fy)
        layer.scale(1 + energy * (u < 0 ? 0.23 : 0.4), 1 + energy * (u < 0 ? 0.23 : 0.4))
        layer.rotate(energy * (u < 0 ? -0.06 : 0.053) * Math.sin(i * 7))
        layer.translate(-fx, -fy)
      }
      if (i === 5) {
        const boost = boostedAt < 0 ? 0 : ramp(0, 1, t - boostedAt)
        drawShip(layer, w, h, t + Math.max(0, t - boostedAt) * boost * 1.38, u, power, lens.y, pics, boost)
      } else {
        const local = i >= 15 && i <= 20
        const phase = local ? t : t + g.yaw * 0.76
        const mx = local ? lens.x : lens.x + turn
        const my = local ? lens.y : lens.y - dip
        acts[Math.floor(i / 7)](
          layer,
          i,
          w,
          h,
          phase,
          local ? u : u + turn * 0.23 + impulse * 0.11,
          mx,
          my,
          pics,
          g,
        )
      }
      layer.restore()
    }
    draw(c, transition >= 0.9999 ? b : a)
    mix(c, transition, a, t, lens.x, lens.y, reduced, (layer) => draw(layer, b))
  }
}
