import { PerspectiveCamera, Vector2 } from 'three'

export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export function ramp(lo: number, hi: number, x: number) {
  const t = clamp((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}

// Keep every edit reversible and traversable even after a slow GPU frame.
export function advanceShot(position: number, goal: number, ms: number) {
  const diff = goal - position
  if (Math.abs(diff) < 0.0005) return goal
  return position + clamp(diff * (1 - Math.exp(-ms / 85)), -0.11, 0.11)
}

export class RenderBudget {
  private level = 0
  private slow = 0
  private quick = 0

  density(w: number, h: number, ratio: number) {
    const full = Math.min(ratio, 2, Math.sqrt(3600000 / (w * h)))
    return Math.min(full, Math.max(full * 0.76 ** this.level, Math.sqrt(380000 / (w * h))))
  }

  observe(ms: number) {
    this.slow = ms > 38 ? this.slow + 1 : 0
    this.quick = ms < 20 ? this.quick + 1 : 0
    if (this.slow >= 8 && this.level < 3) this.level++
    else if (this.quick >= 120 && this.level > 0) this.level--
    else return false
    this.slow = this.quick = 0
    return true
  }
}

export class Flight {
  x = 0
  y = 0
  split = 0
  private targetX = 0
  private targetY = 0
  private velocity = 0

  point(x: number, y: number, distance: number, elapsed: number) {
    this.targetX = x
    this.targetY = y
    this.velocity = Math.max(this.velocity, clamp(distance / Math.max(elapsed, 6) / 2.5))
  }

  tick(ms: number) {
    const n = 1 - Math.exp(-ms / 100)
    this.x += n * (this.targetX - this.x)
    this.y += n * (this.targetY - this.y)
    this.split += (this.velocity - this.split) * (1 - Math.exp(-ms / 42))
    this.velocity *= Math.exp(-ms / 82)
    if (this.split < 0.001 && this.velocity < 0.001) this.split = 0
  }

  reset() {
    this.targetX = this.targetY = this.x = this.y = this.split = this.velocity = 0
  }
}

export class Rotor {
  pitch = -0.65
  yaw = 0.08
  vx = 0
  vy = 0

  drag(dx: number, dy: number, ms: number) {
    this.yaw += dx
    this.pitch -= dy
    this.vx = clamp(dx / ms, -0.009, 0.009)
    this.vy = clamp(-dy / ms, -0.009, 0.009)
  }

  tick(ms: number) {
    // Integrate angular velocity over the whole frame, not one sample per frame.
    const keep = Math.exp(-ms / 395)
    this.yaw += this.vx * 395 * (1 - keep)
    this.pitch += this.vy * 395 * (1 - keep)
    this.vx = Math.abs(this.vx) < 0.00001 ? 0 : this.vx * keep
    this.vy = Math.abs(this.vy) < 0.00001 ? 0 : this.vy * keep
  }

  stop() {
    this.vx = this.vy = 0
  }
}

export function chapterStep(index: number, step: number) {
  return (index + step + 4) % 4
}

const camera = new PerspectiveCamera(50, 1, 0.1, 100)
const view = new Vector2()
type Rect = [number, number, number, number]

// Compute a texture plane's screen rectangle relative to its optical anchor.
// Both views travel towards the subject; reset depth only while fully occluded.
function project(width: number, x: number, y: number, eyeX: number, eyeY: number, travel: number): Rect {
  camera.position.z = 4 - travel
  camera.getViewSize(camera.position.z, view)
  const w = (width * (8 * Math.tan((Math.PI * 50) / 360))) / view.y
  const h = (w * camera.aspect * 941) / 1672
  return [x - eyeX * w, y - eyeY * h, w, h]
}

export function composition(w: number, h: number, p: number, reduced: boolean) {
  const aspect = w / h
  camera.aspect = aspect
  camera.updateProjectionMatrix()
  const tall = aspect <= 1.2
  // Match the iris to the city sun. The second shot turns off the aircraft
  // and follows its trail back to the vanishing point.
  const advance = reduced ? 0 : ramp(0.025, 0.62, p)
  const dive = reduced ? 0 : ramp(1.03, 1.78, p)
  const arrival = reduced ? 0 : 1 - ramp(0.35, 0.95, p)
  const bank = Math.sin(Math.PI * dive)
  const iris = reduced ? 0 : Math.sin(Math.PI * ramp(0.04, 0.94, p))
  const warp = reduced ? 0 : Math.sin(Math.PI * ramp(2.04, 2.96, p))
  const pulse = reduced ? 0 : Math.max(iris, warp, Math.sin(Math.PI * ramp(1.06, 1.88, p)))
  const focalX = tall ? 0.5 : 0.58
  const focalY = tall ? 0.315 : 0.435
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const pilot = project(
    tall ? Math.max(1.13, 1.355 / aspect) : Math.max(0.94, 1.956 / aspect),
    lerp(tall ? 0.563 : 0.728, focalX, advance),
    lerp(tall ? 0.248 : 0.361, focalY, advance),
    lerp(0.662, 0.697, advance),
    lerp(0.35, 0.298, advance),
    advance * 3.27,
  )
  const city = project(
    tall ? Math.max(1.08, 1.265 / aspect) : Math.max(0.985, 1.87 / aspect),
    lerp(tall ? 0.405 : 0.646, focalX, arrival + dive) - bank * 0.082,
    lerp(tall ? 0.275 : 0.42, focalY, arrival + dive) + bank * 0.085,
    0.54 + 0.065 * bank,
    0.425,
    arrival * 2.08 + dive * 3.16,
  )
  const mix = ramp(0.355, 0.645, p)
  const mist = ramp(1.4, 1.84, p)
  const size = tall ? Math.min(w * 0.94, h * 0.405) : Math.min(w * 0.46, h * 0.695)
  return {
    tall,
    pilot,
    city,
    mix,
    mist,
    size,
    pulse,
    aspect,
    focalX,
    focalY,
    roll: 0.135 * iris - 0.19 * bank,
    modelX: w * (tall ? 0.5 : 0.73),
    modelY: h * (tall ? 0.302 : 0.465),
    chapter: Math.round(p),
    opacity: 1 - ramp(0.19, 0.49, Math.abs(p - Math.round(p))),
    reveal: ramp(1.43, 1.92, p) * (1 - ramp(2.12, 2.61, p)),
    space: ramp(2.28, 2.73, p),
    approach: reduced ? 1 : ramp(2.33, 3, p),
    warp,
  }
}
export type Composition = ReturnType<typeof composition>
