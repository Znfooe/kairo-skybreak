import { line, ring, tau, type } from './chronicle'
import { ramp, clamp } from './motion'
import { el } from './controls'

type C = CanvasRenderingContext2D
type Paint = CanvasGradient | string
const silver = ['#45546a', '#f3feff', '#9eb6c8', '#ecf9ff', '#b9c9d3', '#667788', '#1b2c41']
const metal = ['#020d1b', '#364a60', '#9ab0bc', '#1d3144', '#091528', '#687888', '#172534', '#020816']
const ceramic = ['#8699a9', '#e3eef5', '#fff', '#deeaf2', '#a4b9cf', '#627991']
const copper = ['#341612', '#a84a1d', '#ffde96', '#ff7628', '#5b1f0c', '#e65925', '#310c05']
const safety = ['#b72305', '#ff7e31', '#ff4808', '#ee3607', '#690802']
const ice = '#97f8ff'
const dark = '#061323'
function shade(c: C, x: number, y: number, w: number, h: number, colors: string[]) {
  const paint = c.createLinearGradient(x, y, x + w, y + h)
  colors.forEach((v, i) => {
    paint.addColorStop(i / (colors.length - 1), v)
  })
  return paint
}

// Two paint passes, identical tooling coordinates. Skin, pipes, turbines,
// intake slats and countersunk bolts register exactly under the moving cut.
function airframe(c: C, blue: boolean) {
  const trace = blue ? '#a4e8ff' : dark
  function panel(fill: Paint, ...xy: number[]) {
    c.beginPath()
    c.moveTo(xy[0], xy[1])
    for (let j = 2; j < xy.length; j += 2) c.lineTo(xy[j], xy[j + 1])
    c.closePath()
    c.fillStyle = blue ? '#0a2944' : fill
    c.fill()
    c.strokeStyle = trace
    c.lineWidth = blue ? 1.15 : 1.65
    c.stroke()
  }
  function bolt(x: number, y: number, r = 3) {
    ring(c, x, y, r, trace, 1.4)
    if (!blue) ring(c, x, y, r + 0.66, '#f4ffff', 1.3, 0, 3)
    line(c, trace, 1, x - r * 0.7, y, x + r * 0.7, y)
  }
  function tube(x: number, y: number, w: number, h: number, palette: string[]) {
    panel(shade(c, x, y, w, 0, palette), x, y, x + w, y, x + w, y + h, x, y + h)
  }
  c.lineJoin = 'round'
  for (const dir of [-1, 1]) {
    c.save()
    c.scale(dir, 1)
    const lit = dir === 1
    const wing = shade(c, 175, 25, lit ? 102 : 160, lit ? 139 : 215, lit ? silver : ceramic)
    panel(
      shade(c, 70, 42, 288, 100, metal),
      39,
      -202,
      414,
      189,
      404,
      264,
      215,
      218,
      157,
      264,
      120,
      328,
      65,
      378,
      9,
      260,
    )
    panel(wing, 90, -130, 401, 194, 385, 249, 319, 225, 127, 166, 64, 87)
    panel(shade(c, 240, 25, 29, 42, ceramic), 125, -99, 410, 191, 406, 201, 319, 121, 292, 117, 104, -46)
    panel(shade(c, 260, 90, 88, 101, safety), 248, 27, 271, 51, 299, 221, 278, 213)
    panel(wing, 205, 10, 243, 40, 269, 182, 215, 166)
    panel(shade(c, 170, 135, 231, 141, metal), 186, 156, 386, 218, 391, 243, 235, 204, 213, 188, 185, 185)
    panel(shade(c, 225, 153, 0, 47, silver), 216, 163, 342, 202, 345, 220, 228, 189)
    panel(wing, 282, 69, 383, 170, 389, 201, 302, 173)
    panel(wing, 316, 188, 345, 196, 371, 194, 388, 211, 387, 215)
    for (let j = 0; j < 13; j++) bolt(236 + 7.4 * j, 177 + 2.15 * j, 1.55)
    for (let j = 0; j < 3; j++)
      line(c, blue ? '#81bdde' : '#182737', 5, 313 + 7 * j, 131 + 3 * j, 317 + 7 * j, 155 + 3 * j)
    for (let j = 0; j < 4; j++)
      panel(blue ? dark : '#243951', 172, 29 + j * 17, 208, 67 + j * 17, 209, 75 + j * 17, 171, 40 + j * 17)
    line(c, ice, 2.1, 265, 50, 399, 188)
    // Wingtip rail and navigation light.
    tube(395, 137, 12, 121, metal)
    tube(400, 108, 3, 121, silver)
    tube(395, 169, 11, 46, safety)
    panel(shade(c, 138, 224, 120, 119, metal), 105, 127, 263, 331, 255, 385, 117, 329)
    panel(shade(c, 160, 246, 89, 59, ceramic), 131, 206, 251, 331, 251, 364, 146, 317)
    panel(shade(c, 204, 312, 60, 2, safety), 213, 294, 251, 330, 249, 351, 212, 327)
    for (let j = 0; j < 5; j++) line(c, trace, 2, 172 + 6 * j, 281 + 7 * j, 174 + 6 * j, 306 + 4 * j)
    // Swept foreplanes, intake shoulders and exposed plumbing.
    panel(shade(c, 70, -163, 18, 57, silver), 23, -215, 227, -100, 224, -84, 60, -104, 27, -157)
    panel(shade(c, 110, -150, 78, 54, metal), 48, -197, 222, -100, 207, -97, 135, -116, 45, -149)
    line(c, blue ? ice : '#ff5318', 5, 142, -143, 217, -101)
    tube(130, 93, 29, 223, metal)
    for (let j = 0; j < 5; j++) tube(57 + j * 18, -105 + 6 * j, 14, 398 - 6 * j, j % 3 ? metal : copper)
    for (let j = 0; j < 8; j++) tube(42, 83 + j * 28, 103, 9, j % 4 ? metal : silver)
    // Nozzle with articulated petals.
    panel(shade(c, 65, 289, 86, 0, metal), 56, 254, 153, 267, 132, 400, 78, 400)
    for (let j = 0; j < 10; j++) tube(71 + j * 7, 332, 7, 56, metal)
    for (const j of [0, 13, 29, 59, 72])
      tube(60 + j * 0.16, 303 + j, 90 - j * 0.32, 10, j === 59 ? copper : silver)
    tube(77, 393, 56, 8, [dark, ice, '#fff', ice, dark])
    const body = shade(c, 47, 0, 112, 0, lit ? silver : ceramic)
    panel(body, 39, -140, 117, -195, 158, -74, 154, 152, 140, 266, 126, 302, 55, 312, 39, 71)
    panel(shade(c, 76, -181, 29, 96, metal), 65, -135, 117, -185, 144, -75, 81, -29)
    panel(dark, 86, -124, 114, -154, 135, -86, 96, -54)
    for (let j = 0; j < 6; j++)
      line(c, blue ? ice : '#607689', 2.3, 91 + j * 2, -111 + j * 9, 117 + j * 2, -137 + j * 9)
    panel(shade(c, 86, 54, 64, 0, metal), 100, -24, 152, -68, 144, 104, 126, 172, 94, 152)
    for (let j = 0; j < 10; j++) tube(107 - j * 0.45, 5 + j * 12, 32, 5, j % 3 ? metal : copper)
    panel(body, 45, -107, 96, -17, 94, 143, 62, 188, 41, 104)
    panel(shade(c, 57, 216, 83, 15, safety), 53, 181, 92, 134, 140, 164, 138, 212, 126, 187, 93, 160, 60, 208)
    panel(wing, 94, 165, 138, 195, 125, 290, 67, 301, 65, 232)
    for (const [a, b] of [
      [84, 4],
      [82, 131],
      [117, 268],
      [86, 278],
      [69, 219],
      [138, 132],
      [139, -44],
      [113, -173],
    ])
      bolt(a, b)
    line(c, blue ? ice : '#461807', 6, 69, 7, 73, 92)
    line(c, blue ? ice : '#ff8144', 3.8, 69, 10, 73, 89)
    // Split rudders.
    panel(shade(c, 119, 115, 41, 12, metal), 121, 200, 174, 59, 180, 107, 167, 206, 124, 332, 108, 328)
    panel(shade(c, 134, 160, 32, 33, silver), 119, 249, 175, 83, 166, 180, 125, 287)
    panel(shade(c, 147, 186, 28, 10, safety), 145, 174, 166, 125, 162, 166, 140, 219)
    line(c, ice, 2, 126, 265, 156, 185)
    c.restore()
  }
  const pearl = shade(c, -60, 0, 120, 0, ceramic)
  tube(-3, -505, 6, 108, metal)
  panel(
    pearl,
    0,
    -482,
    32,
    -321,
    60,
    -165,
    65,
    144,
    48,
    290,
    0,
    353,
    -48,
    290,
    -65,
    144,
    -60,
    -165,
    -32,
    -321,
  )
  panel(shade(c, -22, -438, 41, 0, metal), 0, -480, 16, -398, 0, -349, -16, -398)
  panel(
    shade(c, -50, 0, 99, 0, metal),
    0,
    -347,
    33,
    -297,
    46,
    -105,
    23,
    7,
    0,
    31,
    -23,
    7,
    -46,
    -105,
    -33,
    -297,
  )
  // One curved canopy with cold sky and a narrow copper horizon reflected in it.
  c.beginPath()
  c.moveTo(0, -315)
  c.bezierCurveTo(-38, -312, -58, -70, 0, -29)
  c.bezierCurveTo(57, -70, 40, -312, 0, -315)
  c.fillStyle = blue
    ? '#155177'
    : shade(c, -50, -205, 89, -16, [
        '#06101c',
        '#0070a1',
        '#c4ffff',
        '#296486',
        '#0d2034',
        '#061222',
        '#020a17',
        '#da703a',
        '#2c516e',
        '#031327',
      ])
  c.fill()
  c.strokeStyle = trace
  c.lineWidth = 3
  c.stroke()
  line(c, ice, 1.3, -33, -175, -20, -268, -6, -302)
  line(c, trace, 5, -33, -169, 0, -178, 33, -169)
  line(c, trace, 7, -29, -89, 0, -105, 29, -89)
  panel(shade(c, -47, 0, 95, 0, metal), 0, 1, 52, 51, 33, 237, 0, 422, -33, 237, -52, 51)
  for (let i = 0; i < 12; i++) tube(-32 + i, 78 + 13 * i, 64 - i * 2, 10, i % 4 ? metal : copper)
  panel(shade(c, -26, 0, 52, 0, silver), 0, -39, 28, 69, 14, 284, 0, 401, -14, 284, -28, 69)
  panel(shade(c, -13, 0, 26, 0, safety), 0, 20, 12, 74, 5, 195, 0, 238, -5, 195, -12, 74)
  type(c, '7', 0, 82, 22, '#fff')
}

function cache(blue: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1260
  const c = canvas.getContext('2d')
  if (c) {
    c.translate(540, 630)
    c.scale(1.2, 1.2)
    if (blue) {
      c.setLineDash([4, 8])
      ring(c, 0, 0, 426, ice)
      c.setLineDash([])
      for (let k = 0; k < 120; k++)
        line(
          c,
          k % 5 ? '#75c9e589' : ice,
          2,
          432 * Math.cos((tau * k) / 120),
          432 * Math.sin((tau * k) / 120),
          (k % 5 ? 438 : 452) * Math.cos((tau * k) / 120),
          (k % 5 ? 438 : 452) * Math.sin((tau * k) / 120),
        )
      line(c, '#75c9e5', 1, 0, -720, 0, 770)
    }
    airframe(c, blue)
  }
  return canvas
}

let hull: HTMLCanvasElement, plan: HTMLCanvasElement
let blueprint: HTMLCanvasElement | undefined
let gridWidth = 0,
  gridHeight = 0
// The grid, type and markings are independent of the scanner. Rasterize once
// per viewport, not once per pointer sample.
function blueprintGrid(w: number, h: number) {
  blueprint ??= document.createElement('canvas')
  if (gridWidth === w && gridHeight === h) return blueprint
  gridWidth = w
  gridHeight = h
  const f = Math.min(1.2, Math.sqrt(1350000 / (w * h)))
  blueprint.width = Math.round(w * f)
  blueprint.height = Math.round(h * f)
  const c = blueprint.getContext('2d')
  if (!c) return blueprint
  c.scale(f, f)
  const s = Math.min(w, h),
    x = w * 0.5,
    y = h * 0.46
  c.fillStyle = shade(c, 0, 0, w * 0.65, h, ['#031224', '#0b3451', '#082d53', '#03152b'])
  c.fillRect(0, 0, w + 1, h + 1)
  const spacing = s / 22
  for (let n = -44; n < 45; n++) {
    const color = n % 5 ? '#6aa7fa21' : '#6aa7fa49'
    line(c, color, 1, 0, y + n * spacing, w, y + n * spacing)
    line(c, color, 1, x + n * spacing, 0, x + n * spacing, h)
  }
  type(c, 'KX-7', x, y, s * 0.438, '#085381')
  return blueprint
}
function flight(c: C, t: number, power: number, pics: HTMLImageElement[]) {
  const jet = pics[2]
  const real = jet?.naturalWidth ? ramp(0.6, 0.78, power) : 0
  c.save()
  c.globalAlpha = 0.47
  for (let j = 0; j < 48; j++) {
    const x = 1225 * Math.sin(j * 901)
    const y = 2000 * ((j * 0.167 + t * (0.57 + (j % 4) * 0.16)) % 1) - 1150
    line(c, j % 8 ? '#9bdeff66' : '#ffefa0ac', (j % 3) * 0.6 + 0.5, x, y, x, y + 50 + (j % 9) * 17)
  }
  for (const sign of [-1, 1]) {
    const x = 385 * sign
    c.fillStyle = shade(c, 0, 225, 0, 587, ['#fff', '#81d6ff91', '#afe4ff00'])
    c.beginPath()
    c.moveTo(x, 218)
    c.lineTo(x + 12 * sign, 912)
    c.lineTo(x + 39 * sign, 912)
    c.fill()
    line(c, '#dbf7ff', 1.2, x, 240, x + 9 * sign, 711)
  }
  c.restore()
  c.save()
  if (real < 1) {
    c.globalAlpha = 1 - real
    c.drawImage(hull, -450, -525, 900, 1050)
  }
  if (real > 0) {
    c.globalAlpha = real
    c.drawImage(jet, -478, -512, 956, 956)
    // The sun glints only as the canopy banks into its path.
    c.globalCompositeOperation = 'lighter'
    const glint = Math.max(0, Math.sin(t * 1.47)) ** 8
    const sun = c.createRadialGradient(-27, -279, 0, -27, -279, 116)
    sun.addColorStop(0, '#fff3ab')
    sun.addColorStop(0.16, '#ff95296c')
    sun.addColorStop(1, '#ffa53700')
    c.fillStyle = sun
    c.globalAlpha = 0.28 + glint * 0.69
    c.fillRect(-146, -399, 240, 240)
    c.globalAlpha = 0.41 * glint
    line(c, '#ffdb97', 2, -192, -63, 163, -563)
  }
  c.restore()
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const dir of [-1, 1]) {
    const x = (105 - 33 * real) * dir
    c.globalAlpha = 0.6
    const g = c.createRadialGradient(x, 410, 0, x, 410, 71 + Math.sin(t * 15) * 5)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.19, '#77eaff')
    g.addColorStop(0.42, '#0b92ffa6')
    g.addColorStop(1, '#075aff00')
    c.fillStyle = g
    c.fillRect(x - 80, 330, 160, 160)
    c.fillStyle = shade(c, 0, 408, 0, 392, ['#dffaff', '#00acff95', '#0d6bff00'])
    c.beginPath()
    c.moveTo(x - 19, 412)
    c.lineTo(x + 19, 412)
    c.lineTo(x + 26, 842)
    c.lineTo(x - 36, 842)
    c.fill()
    for (let j = 0; j < 6; j++) {
      const f = Math.sin(j * 2.74 + t * 17)
      line(c, j % 4 ? '#7eeaff74' : '#fff', j % 4 ? 2 : 4, x + f * 17, 411, x + f * 13, 488 + j * 14)
    }
    line(c, '#82deff97', 1, x - 98, 407, x + 98, 407)
    c.globalAlpha = 1
  }
  c.restore()
}

export function drawShip(
  c: C,
  w: number,
  h: number,
  t: number,
  u: number,
  power: number,
  my: number,
  pics: HTMLImageElement[],
  boost = 0,
) {
  hull ??= cache(false)
  plan ??= cache(true)
  const small = w < h * 1.1
  const s = Math.min(w, h)
  const size =
    (small ? Math.min(w * 1.01, h * 0.78) : Math.min(h * 1.01, w * 0.75)) *
    (0.985 - boost * 0.23 + 0.043 * Math.sin(t * 1.73))
  const x = w * (small ? 0.5 : 0.53) + 0.043 * s * Math.sin(t * 0.9),
    y = h * (small ? 0.444 : 0.46) + my * s * 0.051 + s * 0.022 * Math.cos(t * 2.15)
  const cut = w * (power * 1.4 - 0.17)
  const angle =
    boost * 0.17 +
    (small ? 0.18 : 0.62) +
    power * (small ? 0.19 : 0.27) +
    u * 0.21 +
    0.098 * Math.sin(t * 1.12)
  if (power < 0.99) {
    c.drawImage(blueprintGrid(w, h), 0, 0, w, h)
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(size / 1000, size / 1000)
    c.drawImage(plan, -450, -525, 900, 1050)
    c.restore()
  }
  if (power > 0.001) {
    c.save()
    c.beginPath()
    c.rect(0, 0, Math.max(0, Math.round(cut)), h)
    c.clip()
    const horizon = shade(c, 0, -0.79 * h, -0.08 * w, 1.43 * h, [
      '#020715',
      '#012e63',
      '#2475a9',
      '#7abecc',
      '#ffdeab',
      '#bf693f',
      '#295979',
      '#0d2945',
      '#051224',
    ])
    c.save()
    c.translate(w * 0.5, h * 0.5)
    c.rotate(-0.2 + 0.08 * Math.cos(t * 0.46))
    c.fillStyle = horizon
    c.fillRect(-w - h, -w - h, (w + h) * 2, (w + h) * 2)
    c.restore()
    c.fillStyle = shade(c, 0, 0, w, h, ['#248ac142', '#02123030', '#001c368c'])
    c.fillRect(0, 0, w, h)
    c.translate(x, y)
    c.rotate(angle)
    c.scale(size / 1000, size / 1000)
    flight(c, t, power, pics)
    c.restore()
    if (power < 0.999) {
      c.save()
      line(c, '#80faff', 4, cut, 0, cut, h)
      line(c, '#fff', 1.5, cut, 0, cut, h)
      c.restore()
    }
  }
}

export function forge(invalidate: () => void) {
  const pad = el('#forge')
  const stage = el('#stage')
  el('#launch').addEventListener('click', () => {
    target = 1
    invalidate()
  })
  let target = 0.49,
    value = 0.49
  function slide(event: PointerEvent) {
    if (pad.hidden || !(event.target instanceof Element) || event.target.closest('button,#scrub,#ink')) return
    if (stage.classList.contains('burn')) return
    target = clamp((event.clientX / innerWidth - 0.13) / 0.74)
    invalidate()
  }
  pad.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    slide(e)
  })
  window.addEventListener('pointermove', slide)
  pad.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.stopPropagation()
    e.preventDefault()
    target =
      e.key === 'Home' ? 0 : e.key === 'End' ? 1 : clamp(target + (e.key === 'ArrowRight' ? 0.1 : -0.1))
    invalidate()
  })
  return (pos: number, dt: number, auto: boolean, reduced: boolean) => {
    pad.hidden = Math.abs(pos - 5) > 0.47
    value =
      reduced || Math.abs(target - value) < 0.001
        ? target
        : value + (target - value) * (1 - Math.exp(-dt / 44))
    const power = auto
      ? ramp(4.63, 5.1, pos)
      : value * ramp(4.2, 4.75, pos) + (1 - value) * ramp(5.17, 5.8, pos)
    if (pad.hidden && Math.abs(pos - 5) > 1) target = 0.49
    if (!pad.hidden) {
      const percent = String(Math.round(power * 100))
      if (pad.dataset.power === percent) return power
      pad.dataset.power = percent
      pad.setAttribute('aria-valuenow', percent)
      pad.style.setProperty('--assembly', `${percent}%`)
      el('#forge b').textContent = `${percent}%`
    }
    return power
  }
}
