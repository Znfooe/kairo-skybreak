import { clamp } from './motion'

// Shared by the two canvas plates, the compositor and the no-WebGL fallback.
export const techniques = {
  fade: 0,
  match: 1,
  whip: 2,
  rack: 3,
  plunge: 4,
  track: 5,
  roll: 6,
  eclipse: 7,
  tear: 8,
  screen: 9,
  brush: 10,
  panels: 11,
  facets: 12,
  fold: 13,
  signal: 14,
  rain: 15,
  ripple: 16,
  beam: 17,
  orbit: 18,
  iris: 19,
  exposure: 20,
  frost: 21,
} as const

type Method = keyof typeof techniques
function cut(method: Method, bearing: number, zoom: number, softness: number) {
  const angle = (bearing * Math.PI) / 180
  return { mode: techniques[method], dx: Math.cos(angle), dy: Math.sin(angle), zoom, softness }
}
export type Cut = ReturnType<typeof cut>

// Each row is an edit, not a look applied on top of every shot. The other
// two columns are the optical and print interpretations of the same action.
const board: [Method, number, number, number, Method, Method][] = [
  // A face, a transmission, a wanted poster, the launch.
  ['match', -8, 0.46, 0.31, 'match', 'brush'],
  ['signal', 90, 0.08, 0.11, 'rack', 'signal'],
  ['screen', 151, 0.1, 0.17, 'track', 'screen'],
  ['tear', 16, 0.02, 0.025, 'roll', 'tear'],
  ['panels', -49, 0.16, 0.036, 'plunge', 'panels'],
  ['whip', -37, 0.1, 0.26, 'whip', 'brush'],
  ['track', -88, 0.14, 0.19, 'track', 'fold'],
  // Rail, bridge supports, clock stopped in the rain, windows at night.
  ['roll', 34, 0.19, 0.35, 'roll', 'facets'],
  ['beam', 172, 0.035, 0.073, 'track', 'panels'],
  ['rack', 89, 0.07, 0.39, 'rack', 'screen'],
  ['rain', 90, 0.03, 0.17, 'match', 'brush'],
  ['exposure', -21, 0.047, 0.16, 'track', 'tear'],
  ['whip', 85, 0.22, 0.24, 'whip', 'signal'],
  ['plunge', 90, 0.62, 0.25, 'plunge', 'facets'],
  // Mechanical shell, a tuning fork, crystal, coin, the water surface.
  ['panels', 5, 0.24, 0.065, 'roll', 'panels'],
  ['signal', -11, 0.04, 0.16, 'rack', 'signal'],
  ['facets', 117, 0.13, 0.055, 'track', 'facets'],
  ['rack', -68, 0.29, 0.28, 'match', 'screen'],
  ['ripple', 72, 0.09, 0.136, 'rack', 'brush'],
  ['orbit', -42, 0.23, 0.19, 'roll', 'fold'],
  ['iris', 12, 0.48, 0.32, 'plunge', 'screen'],
  // These first two also share a continuous planet behind the matte.
  ['frost', -125, 0.02, 0.14, 'rack', 'tear'],
  ['orbit', 148, 0.08, 0.32, 'roll', 'facets'],
  ['brush', 147, 0.06, 0.049, 'whip', 'brush'],
  ['fold', -17, 0.025, 0.08, 'track', 'fold'],
  ['eclipse', 9, 0.16, 0.09, 'match', 'signal'],
  ['match', 182, 0.057, 0.46, 'rack', 'screen'],
]

const dissolve = cut('fade', 0, 0, 0.5)
const edits = board.map(([kind, bearing, size, width, cinema, print]) => ({
  director: cut(kind, bearing, size, width),
  cinema: cut(cinema, bearing, 0.07 + size * 0.72, 0.27 + width * 0.38),
  print: cut(print, bearing, 0.025 + size * 0.26, print === 'screen' ? 0.13 : 0.04),
}))
export function cutFor(index: number, style = document.documentElement.dataset.cutStyle): Cut {
  if (style === 'fade') return dissolve
  const edit = edits[index]
  if (!edit) return dissolve
  return edit[style === 'print' || style === 'cinema' ? style : 'director']
}

// Directional edits have counter-travelling cameras. Overscan the film gate
// so that a translated plate never exposes an unrelated layer at its edge.
export function composePlate(
  c: CanvasRenderingContext2D,
  cue: Cut,
  phase: number,
  incoming: boolean,
  w: number,
  h: number,
) {
  const k = incoming ? 1 - phase : phase
  const { mode, dx, dy, zoom } = cue
  if (k <= 0 || mode === techniques.fade) return
  const sign = incoming ? -1 : 1
  const travel =
    mode === techniques.whip
      ? 0.32
      : mode === techniques.track || mode === techniques.beam
        ? 0.15
        : mode === techniques.match
          ? 0.058
          : 0.012
  const roll = mode === techniques.roll ? 0.285 : mode === techniques.orbit ? 0.115 : 0
  const theta = sign * k * roll * dx
  const pad = Math.max(w / h, h / w) * Math.abs(Math.sin(theta))
  const size = 1 + k * (zoom * (incoming ? 0.56 : 1) + 2 * travel) + pad
  const distance = sign * k * travel * Math.min(w, h)
  const x = w * 0.5,
    y = h * 0.46
  c.translate(x - distance * dx, y - distance * dy)
  c.rotate(theta)
  c.scale(size, size)
  c.translate(-x, -y)
}

// CPU fallback samples this scalar field once per edit, not per animation frame.
export function matte(cue: Cut, x: number, y: number, noise: number, fleck: number) {
  const { mode, dx, dy } = cue,
    m = techniques
  const u = x * dx + y * dy,
    v = y * dx - x * dy
  const r = Math.hypot(x, y)
  let a = u * 0.72
  if (mode === m.screen) a += Math.sin(u * 109) * Math.sin(v * 109) * 0.25
  else if (mode === m.brush) a += 0.19 * Math.sin(v * 31) + fleck * 0.42 + noise * 0.18
  else if (mode === m.tear || mode === m.frost) a += noise * 0.43 + fleck * 0.108
  else if (mode === m.signal) a += 0.13 * Math.sin(v * 26) + 0.05 * Math.cos(v * 48)
  else if (mode === m.rain) a += Math.sin(x * 124) * 0.085 + noise * 0.3
  else if (mode === m.panels) a = Math.abs(u) * 1.33 - 0.29 + v * 0.18
  else if (mode === m.orbit || mode === m.roll) a = 0.16 * Math.sin(2 * Math.atan2(y, x) + r * 8)
  else if (mode === m.ripple) a = 1.27 * r - 0.45 + 0.058 * Math.cos(r * 62)
  else if (mode === m.facets || mode === m.fold) a += Math.abs((((u + 1) * 6) % 1) - 0.5) * 0.33 - 0.08
  else if (mode === m.iris || mode === m.plunge) a = 0.36 - r
  else if (mode === m.eclipse) a += v * v * 0.59 - 0.065
  else if (mode === m.exposure) a = noise * 0.65 + x * 0.33
  else if (mode === m.rack) a = 0.34 * u
  else if (mode === m.match || mode === m.fade) a *= 0.16
  return clamp(0.5 + a)
}
