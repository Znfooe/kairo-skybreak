// The sky, exhaust and city all run on the director's clock (zero in reduced
// motion). Only the wingmen carry state: a damped copy of the pilot's inputs.
const hot = '#ff4515',
  sky = '#7deeff',
  paper = '#f4fbff',
  ink = '#070e1d'
const tau = Math.PI * 2
const fract = (v: number) => v - Math.floor(v)
const noise = (v: number) => fract(Math.sin(v * 44.7 + 1.73) * 2784.24)
const wake = new WeakMap<CanvasRenderingContext2D, { x: number; y: number; t: number }>()

export function metropolis(
  c: CanvasRenderingContext2D,
  index: number,
  w: number,
  h: number,
  t: number,
  u: number,
  mx: number,
  my: number,
  pictures: HTMLImageElement[],
) {
  c.save()
  if (!t) mx = my = 0
  const s = Math.min(w, h),
    tall = w < h,
    focus = tall ? 0.5 : 0.62
  const x = w * (focus + 0.018 * mx),
    y = h * (0.435 + 0.02 * my)
  const unit = Math.max(1, s / 800)
  const box = (color: string | CanvasGradient, a: number, b: number, width: number, height: number) => {
    c.fillStyle = color
    c.fillRect(a, b, width, height)
  }
  const line = (color: string, width: number, ...p: number[]) => {
    c.beginPath()
    c.moveTo(p[0], p[1])
    for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1])
    if (width) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  const disc = (color: string, a: number, b: number, r: number, width = 0) => {
    c.beginPath()
    c.arc(a, b, r, 0, tau)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  const label = (value: string, color: string, a: number, b: number, size: number, max = w, weight = 700) => {
    c.fillStyle = color
    c.font = `${weight} ${size}px Saira, sans-serif`
    c.fillText(value, a, b, max)
  }
  const light = (a: number, b: number, r: number, tint: string) => {
    const glow = c.createRadialGradient(a, b, 0, a, b, r)
    glow.addColorStop(0, tint)
    glow.addColorStop(1, `${tint.slice(0, 7)}00`)
    box(glow, a - r, b - r, r * 2, r * 2)
  }
  const city = () => {
    const art = pictures[1]
    if (!art?.naturalWidth) return
    const scale = Math.max(w / art.naturalWidth, h / art.naturalHeight) * (1.13 + 0.08 * u)
    const a = art.naturalWidth * scale,
      b = art.naturalHeight * scale
    c.drawImage(
      art,
      (w - a) * (0.61 + 0.06 * mx + 0.037 * Math.sin(0.45 * t)),
      (h - b) * (0.53 + 0.1 * my),
      a,
      b,
    )
  }
  const jet = pictures[2]
  const aircraft = (px: number, py: number, size: number, angle: number, bank: number, plume = true) => {
    c.save()
    c.translate(px, py)
    c.rotate(angle)
    c.scale(size * Math.cos(bank), size)
    // A rolling aircraft foreshortens across its span, not along its fuselage.
    light(0.05, 0.14, 0.55, '#00153193')
    if (plume) {
      for (const side of [-0.083, 0.063]) {
        const bend = 0.083 * Math.sin(1.36 * t + px * 0.005) + bank * 0.22
        const length = 1.91 + 0.27 * Math.sin(t * 2.1)
        const vapor = c.createLinearGradient(side, 0.45, side, length)
        vapor.addColorStop(0, '#e9ffffdb')
        vapor.addColorStop(0.095, '#499dffa4')
        vapor.addColorStop(0.39, '#dbf4ff66')
        vapor.addColorStop(1, '#ddf8ff00')
        c.beginPath()
        c.moveTo(side - 0.022, 0.45)
        c.bezierCurveTo(side - 0.037, 0.91, side - bend - 0.06, 1.27, side + bend - 0.126, length)
        c.lineTo(side + bend + 0.126, length)
        c.bezierCurveTo(side - bend + 0.06, 1.27, side + 0.037, 0.91, side + 0.022, 0.45)
        c.fillStyle = vapor
        c.fill()
      }
    }
    c.drawImage(jet, -0.5, -0.5, 1, 1)
    if (plume) {
      c.globalCompositeOperation = 'lighter'
      for (const side of [-0.083, 0.063]) {
        const blaze = 0.17 + 0.017 * Math.sin(t * 14 + side)
        light(side, 0.466, 0.081, '#1383ff')
        c.save()
        c.translate(side, 0.478)
        c.scale(0.21, 1)
        light(0, 0.04, blaze, '#259fff')
        light(0, 0.004, 0.091, '#ffffff')
        c.restore()
      }
    }
    c.restore()
  }
  box(ink, 0, 0, w, h)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.lineJoin = 'round'

  if (index === 8) {
    // Schematic: a tilted engineering grid behind a continuous express loop.
    city()
    box('#001930ed', 0, 0, w, h)
    c.save()
    c.translate(x, y)
    c.rotate(-0.19 + u * 0.12 + 0.024 * Math.sin(t * 0.4))
    const k = Math.min(w * 0.69, h * 0.75) * (1 + 0.14 * u + 0.019 * Math.cos(t * 0.72))
    for (let i = -24; i <= 24; i++) {
      line('#77cad424', 1, (i * k) / 10, -2 * h, (i * k) / 10, 2 * h)
      line('#77cad424', 1, -2 * w, (i * k) / 10, 2 * w, (i * k) / 10)
    }
    for (let j = 0; j < 9; j++) {
      const v = (j - 4) * 0.115 * k
      line(
        j === 5 ? '#29dcce' : '#25607d',
        k * (j === 5 ? 0.014 : 0.005),
        -2 * w,
        v,
        v - 0.5 * k,
        v,
        v - 0.26 * k,
        v + 0.24 * k,
        v + 0.2 * k,
        v + 0.24 * k,
        v + 0.62 * k,
        v - 0.18 * k,
        2 * w,
        v - 0.18 * k,
      )
      for (let i = -5; i < 5; i++) disc('#75bcce', v + i * 0.07 * k, v + 0.24 * k, unit * 2)
    }
    const route = Array.from({ length: 10 }, (_, j) => [
      Math.cos((j * tau) / 10) * 0.54 * k,
      Math.sin((j * tau) / 10) * 0.35 * k,
    ])
    const path = [...route, route[0]].flat()
    line(ink, k * 0.063, ...path)
    line(hot, k * 0.038, ...path)
    line('#ffe695', k * 0.003, ...path)
    for (let j = 0; j < route.length; j++) {
      const [a, b] = route[j]
      disc(ink, a, b, k * 0.023)
      disc(paper, a, b, k * 0.015)
      label(`N${String(j + 1).padStart(2, '0')}`, paper, a * 1.13, b * 1.2, Math.max(10, k * 0.022))
    }
    for (let i = 0; i < 5; i++) {
      const f = fract(t * 0.09 + 0.18 * u + 0.28 - i * 0.006) * 10,
        j = Math.floor(f)
      const a = route[j],
        b = route[(j + 1) % 10]
      const tx = a[0] + (b[0] - a[0]) * (f - j),
        ty = a[1] + (b[1] - a[1]) * (f - j)
      if (i === 0) {
        light(tx, ty, k * 0.09, '#ff8d1b')
        const phase = fract(t * 1.17)
        disc(`rgba(255,159,86,${1 - phase})`, tx, ty, k * (0.022 + 0.12 * phase), 1.5 * unit)
      }
      disc(i === 0 ? paper : ink, tx, ty, k * (i === 0 ? 0.017 : 0.009))
    }
    box('#001932', -0.218 * k, -0.19 * k, 0.436 * k, 0.39 * k)
    label('09', paper, 0, -k * 0.034, k * 0.307, k * 0.39, 900)
    label('環 状 線   /   LOOP', sky, 0, k * 0.138, Math.max(10, k * 0.032), k * 0.35)
    c.restore()
    if (!tall) {
      c.textAlign = 'left'
      label('NEXUS', '#cfebff', 0.067 * w, 0.235 * h, 0.052 * h, 0.21 * w, 800)
      label('EXPRESS   /   09', hot, 0.068 * w, 0.292 * h, 0.024 * h, 0.21 * w)
      for (let i = 0; i < 3; i++)
        box([hot, sky, '#4886b2'][i], 0.068 * w, h * (0.342 + i * 0.018), w * (0.12 - i * 0.03), 4 * unit)
    } else label('N E X U S     /     E X P R E S S', paper, 0.5 * w, 0.174 * h, 12, w * 0.84)
  } else if (index === 9) {
    // A burnt-orange print of the skyline seen through a banking viaduct.
    city()
    box('#ff641ee0', 0, 0, w, h)
    disc('#fff6cc', x, h * 0.397, s * 0.22)
    c.translate(x, y)
    c.rotate(-0.14 + u * 0.18 + mx * 0.055 + 0.076 * Math.sin(t * 0.86))
    const far = Math.hypot(w, h) * 1.6
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      line('#121624', 0, 0, 0, far, -far * 0.39, far, -far * 0.72)
      line('#121624', 0, 0, 0, far, far * 0.23, far, far)
      line('#121624', 0, 0, 0, far, -far * 2, far * 0.55, -far * 2)
      line('#edf8ff', 0, 0, 0, far, far * 0.75, far, far * 0.85)
      line('#9e240c', 0, 0, 0, far, far * 0.29, far, far * 0.41)
      line('#1e202e', 0, 0, 0, far * 0.58, far, far * 0.15, far)
      line('#ffeed5', 0, 0, 0, far * 0.49, far, far * 0.44, far)
      for (let i = 0; i < 18; i++) {
        const z = s * 0.019 * 1.332 ** (i + fract(t * 1.69 + u * 3))
        line('#10101b', 0, z, -z * 0.48, z, z * 0.4, z * 0.91, z * 0.36, z * 0.91, -z * 0.48)
        line('#262434', z * 0.035, z, -z * 0.38, z * 1.32, z * 0.36)
        line('#10101b', z * 0.052, 0, -z * 0.47, z, -z * 0.47, z * 1.19, -z * 0.83)
        line('#442833', z * 0.012, 0, -z * 0.445, z, -z * 0.445)
        line('#5d3332', z * 0.009, z * 0.925, -z * 0.38, z * 0.925, z * 0.14)
        line('#15151f', z * 0.056, z * 0.753, -z * 0.47, z, -z * 0.27)
        line('#ffab61', z * 0.012, z * 0.75, -z * 0.441, z * 0.952, -z * 0.441)
        line('#14182a', z * 0.058, 0, z * 0.55, z, z * 0.55)
        box('#ffe9cd', z * 0.935, -z * 0.31, z * 0.022, z * 0.085)
        disc('#8e3829', z * 0.95, z * 0.16, z * 0.019)
        disc('#16121a', z * 0.949, z * 0.157, z * 0.011)
        line('#9e3520', z * 0.01, z * 0.27, z * 0.521, z * 0.78, z * 0.521)
        line('#ffb754', z * 0.013, z * 0.73, z * 0.19, z, z * 0.26)
      }
      c.restore()
    }
    light(0, 0, s * 0.19, '#fff3ac')
    disc('#fff9ea', 0, 0, s * 0.025)
  } else if (index === 10) {
    // A frozen timecode, dragged sideways in a handful of displaced strips.
    city()
    box('#080914ea', 0, 0, w, h)
    c.translate(w * 0.5, h * 0.444)
    const r = s * 0.284
    disc('#ff451521', 0, 0, r * 1.04)
    disc('#ff5c2c', 0, 0, r, 1)
    for (let i = 0; i < 120; i++) {
      c.rotate(tau / 120)
      box(i % 10 ? '#b6f3ff75' : hot, -unit, -r, unit * 2, i % 10 ? r * 0.042 : r * 0.139)
    }
    c.save()
    c.rotate(2.51 + 0.057 * Math.sin(t * 1.6) + u * 0.52)
    line(hot, unit * 3, 0, r * 0.33, 0, -r * 1.07)
    disc(hot, 0, -r * 1.07, unit * 5)
    c.restore()
    const size = Math.min(w * 0.245, h * 0.285)
    for (let i = 0; i < 11; i++) {
      c.save()
      c.beginPath()
      c.rect(-w / 2, (i - 5.5) * size * 0.1, w, size * 0.1 + 0.6)
      c.clip()
      const dx = i === 3 || i === 8 ? size * (0.068 * Math.cos(t * 1.92 + i) + 0.19 * u) : 0
      for (const [n, color] of [sky, hot, paper].entries()) {
        label('06:17:24', color, dx + [0.02, -0.02, 0][n] * size, 0, size, w * 0.91, 850)
      }
      c.restore()
    }
    for (let i = 0; i < 27; i++) {
      const a = (noise(i) - 0.5) * w + Math.sin(i + t * 1.1) * s * 0.026,
        b = (noise(i + 38) - 0.5) * size
      box(i % 4 === 0 ? hot : '#050a15b3', a, b, noise(i + 1) * size * 0.41, unit * (1 + (i % 3)))
    }
    label(
      'S I G N A L     /     L O S T',
      sky,
      0,
      -Math.max(r * 1.1, size * 0.61),
      Math.max(s * 0.023, 10),
      w * 0.68,
    )
    label('T I M E C O D E     :     H O L D', paper, 0, size * 0.55, Math.max(s * 0.019, 10), w * 0.65)
  } else if (index === 11) {
    // Airfield lights, stacked parallax silhouettes, a distant orbital terminal.
    const night = c.createLinearGradient(0, 0, 0, h)
    night.addColorStop(0, '#010616')
    night.addColorStop(0.46, '#035886')
    night.addColorStop(0.64, '#ff7e37')
    night.addColorStop(0.83, '#03112c')
    box(night, 0, 0, w, h)
    for (let i = 0; i < 180; i++) box('#adebffaf', noise(i) * w, noise(i + 18) * h * 0.47, unit, unit)
    const moon = w * (tall ? 0.275 : 0.42) + mx * 6 + s * 0.019 * Math.sin(0.24 * t)
    const moonY = h * 0.333 + s * 0.016 * Math.cos(0.37 * t)
    light(moon, moonY, s * 0.4, '#88ecff9c')
    disc('#cef7ff', moon, moonY, s * 0.119)
    for (let i = 0; i < 25; i++) {
      const f = fract(noise(i) + t * 0.0025)
      box(
        '#061e3677',
        w * f - 0.18 * w,
        h * (0.325 + noise(i + 4) * 0.23),
        w * (0.08 + noise(i + 3) * 0.17),
        s * 0.003,
      )
    }
    for (let j = 0; j < 3; j++) {
      const breadth = s * (0.033 + j * 0.039)
      for (let i = -3; i < w / breadth + 4; i++) {
        const seed = i + j * 143
        const a = i * breadth - (mx + u) * s * 0.022 * j
        const b = h * (0.55 + j * 0.09) - noise(seed) * s * 0.18
        box(['#11476a', '#092440', '#030c20'][j], a, b, breadth + 1, h)
        box('#02223d88', a + breadth * 0.82, b, breadth * 0.18, h)
        box('#55c9ea61', a, b, breadth, unit)
        box('#062142', a + breadth * 0.55, b - s * 0.032, unit, s * 0.032)
        box(hot, a + breadth * 0.55, b - s * 0.032, unit * 2, unit * 2)
        for (let k = 0; k < 16; k++) {
          if (noise(seed * 13 + k) < 0.23) continue
          const col = noise(seed + k) > 0.68 ? '#ff9652' : '#30bada'
          box(
            col,
            a + breadth * (0.15 + (k % 2) * 0.41),
            b + (2 + Math.floor(k / 2) * 2.3) * s * 0.006,
            breadth * 0.19,
            unit,
          )
        }
      }
    }
    // Aerodrome approach vectors and suspended guide lights over the rooftops.
    const beaconX = w * (tall ? 0.68 : 0.735) - mx * 18
    for (let k = 0; k < 3; k++) {
      const a = fract(t * 0.053 + k * 0.41)
      const b = h * (0.174 + 0.047 * k)
      line('#e1faff84', unit, w * a, b, w * a - s * 0.12, b + s * 0.02)
      disc('#fafefb', w * a, b, unit * 1.5)
    }
    for (let i = 0; i < 3; i++) {
      const b = h * (0.62 + i * 0.066)
      const a = fract(t * 0.14 + u * 0.13 + i * 0.46) * 1.6 - 0.3
      line('#172e44', 4 * unit, -1, b + h * 0.056, w, b)
      line('#04cddd', unit, -1, b + h * 0.056 + 4 * unit, w, b + 4 * unit)
      line('#fc7e23', 2 * unit, w * a, b + (1 - a) * h * 0.056, w * (a + 0.19), b + (0.81 - a) * h * 0.056)
    }
    c.translate(beaconX, h * 0.333)
    line('#3693b361', 0, -s * 0.066, 0, -s * 0.61, -s * 0.111, -s * 0.29, -s * 0.124)
    line('#63bcf536', 0, s * 0.066, s * 0.03, s * 0.6, -s * 0.19, s * 0.61, -s * 0.084)
    const base = h * 0.403
    line('#031129', 0, -s * 0.048, base, -s * 0.022, 0, s * 0.022, 0, s * 0.078, base)
    line('#185381', 0, -s * 0.048, base, -s * 0.022, 0, -s * 0.006, 0, -s * 0.029, base)
    for (let i = 0; i < base / (s * 0.018) - 5; i++) {
      box(i % 3 === 0 ? '#fb5531' : '#1e9fbe', -0.018 * s, s * (0.094 + i * 0.018), s * 0.014, unit)
    }
    box(ink, -2, -s * 0.19, 4, s * 0.23)
    for (let i = 0; i < 7; i++) box('#6cdcea', -s * 0.009, s * (-0.15 + i * 0.012), s * 0.018, unit)
    light(0, -s * 0.19, s * 0.05, '#ff5e1e')
    disc(hot, 0, -s * 0.19, unit * 3)
    for (let i = 0; i < 3; i++) {
      const radius = s * (0.055 + i * 0.022)
      box('#021427', -radius, (i - 1) * s * 0.034, radius * 2, s * 0.032)
      box(i === 1 ? hot : sky, -radius, (i - 1) * s * 0.034, radius * 2, unit * 3)
    }
    c.rotate(-0.12 + u * 0.11)
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.ellipse(0, 0, s * 0.231, s * 0.05 + i * s * 0.004, 0, 0, tau)
      c.strokeStyle = [ink, sky, '#143c54', '#ff7416'][i]
      c.lineWidth = unit * [14, 2, 2, 1][i]
      c.stroke()
    }
    for (let i = 0; i < 35; i++) {
      const a = (i * tau) / 35
      box('#fdfffa', Math.sin(a) * s * 0.231, Math.cos(a) * s * 0.052, 2 * unit, unit)
    }
    const a = Math.sin(t * 0.46) * s * 0.234,
      b = Math.cos(t * 0.46) * s * 0.056
    light(a, b, s * 0.062, '#ff5517')
    disc(paper, a, b, unit * 3)
  } else if (index === 12 && jet?.naturalWidth) {
    const prior = wake.get(c)
    const dt = t - (prior?.t ?? t)
    const keep = dt > 0 && dt < 0.5 ? Math.exp(-dt / 0.29) : 0
    const followX = mx + ((prior?.x ?? mx) - mx) * keep
    const followY = my + ((prior?.y ?? my) - my) * keep
    wake.set(c, { x: followX, y: followY, t })
    const roll = 0.26 + 0.095 * Math.sin(t * 0.55) + followX * 0.13
    // One atmospheric pass instead of scrolling multiple screen-size textures.
    const haze = c.createLinearGradient(w * 0.07, 0, w * 0.31, h)
    haze.addColorStop(0, '#397fa3')
    haze.addColorStop(0.33, '#194771')
    haze.addColorStop(0.73, '#0a2242')
    haze.addColorStop(1, '#020c1b')
    box(haze, 0, 0, w, h)
    c.beginPath()
    for (let i = 0; i < 34; i++) {
      const b = fract(noise(i) * 0.98 + t * (0.26 + 0.28 * noise(i + 41))) * (h + s * 0.14)
      const a = fract(noise(i + 17) - (b * 0.26) / w) * w
      c.moveTo(a, b)
      c.lineTo(a + Math.tan(roll) * s * 0.103, b - s * 0.103)
    }
    c.strokeStyle = '#c6e8ff31'
    c.lineWidth = unit
    c.stroke()
    // The last aircraft has silent engines: the visual clue in the next shot.
    const flight = tall
      ? [
          [0.36, 0.567, 0.18],
          [0.18, 0.45, 0.263],
          [0.808, 0.469, 0.264],
          [0.54, 0.319, 0.522],
        ]
      : [
          [0.397, 0.67, 0.224],
          [0.26, 0.456, 0.328],
          [0.768, 0.515, 0.297],
          [0.532, 0.37, 0.515],
        ]
    for (const i of [1, 2, 3, 0]) {
      const [a, b, size] = flight[i]
      const lead = i === 3
      const steer = lead ? mx : followX * 0.73 + mx * 0.27
      const pitch = lead ? my : followY * 0.73 + my * 0.27
      const trim = t * 0.87 - 0.64 * i
      const px = w * (a + steer * (tall ? 0.074 : 0.099)) + s * 0.033 * Math.sin(trim)
      const py = h * (b + pitch * 0.069) + s * (0.029 * Math.cos(trim * 0.87) - u * 0.245)
      const span = s * size * (1 + 0.044 * Math.sin(trim * 0.79) + u * 0.12)
      const bank = 0.24 * Math.cos(trim) + 0.5 * (mx - followX) + steer * 0.19
      aircraft(px, py, span, roll + 0.076 * Math.sin(trim) + steer * 0.08, bank, i !== 0)
    }
  } else if (index === 12) {
    // Four swept-wing silhouettes in echelon. Twin contrails are continuous
    // Béziers, anchored to the exhausts rather than detached speed lines.
    const skybox = c.createLinearGradient(0, 0, w, h)
    skybox.addColorStop(0, '#021232')
    skybox.addColorStop(0.67, '#0959aa')
    skybox.addColorStop(1, '#49c3e5')
    box(skybox, 0, 0, w, h)
    label('Δ 04', '#edfaff23', w * 0.49, h * 0.43, h * 0.66, w * 0.96, 900)
    for (let i = 0; i < 38; i++) {
      const a = fract(noise(i) + t * 0.047) * w,
        b = noise(i + 44) * h
      line('#d9faff44', unit, a, b, a + w * 0.046, b - h * 0.062)
    }
    const planes = [
      [-0.34, -0.045, 0.53],
      [0.31, 0.055, 0.43],
      [-0.17, -0.2, 0.62],
      [0.053, 0.01, 1],
    ]
    for (const [ax, ay, scale] of planes) {
      c.save()
      const v = scale * s * 0.24 * (1 + 0.14 * u)
      c.translate(
        x + (ax - 0.09) * s + Math.sin(t + ax * 5) * v * 0.08,
        y + ay * s - u * s * 0.22 + Math.cos(0.73 * t + ax * 5) * v * 0.075,
      )
      c.rotate(0.48 + mx * 0.08 + Math.sin(t * 0.58 + ay) * 0.116)
      for (const sign of [-1, 1]) {
        c.save()
        c.scale(sign, 1)
        c.beginPath()
        c.moveTo(0.044 * v, 0.33 * v)
        c.bezierCurveTo(0.06 * v, s * 0.43, sign * s * 0.55, h, sign * s * 0.2, 2 * h)
        c.lineTo(sign * s * 0.2 + v * 0.35, 2 * h)
        c.bezierCurveTo(sign * s * 0.55 + v * 0.23, h, 0.103 * v, s * 0.43, 0.095 * v, 0.33 * v)
        c.fillStyle = scale === 1 ? hot : '#defcffaa'
        c.fill()
        c.scale(v, v)
        line(
          ink,
          0,
          0,
          -0.78,
          0.075,
          -0.29,
          0.14,
          -0.25,
          0.14,
          -0.12,
          0.55,
          0.25,
          0.55,
          0.32,
          0.14,
          0.22,
          0.2,
          0.46,
          0.035,
          0.39,
          0,
          0.38,
        )
        line(
          paper,
          0,
          0,
          -0.74,
          0.063,
          -0.275,
          0.127,
          -0.24,
          0.127,
          -0.11,
          0.53,
          0.25,
          0.53,
          0.293,
          0.115,
          0.18,
          0.054,
          0.29,
          0,
          0.27,
        )
        line('#95aec5', 0, 0.03, -0.2, 0.49, 0.26, 0.09, 0.14)
        line(hot, 0, 0.32, 0.065, 0.42, 0.15, 0.438, 0.27, 0.36, 0.25)
        line(ink, 0, 0, -0.47, 0.041, -0.354, 0.036, -0.16, 0, -0.11)
        line('#38516f', 0, 0.03, 0.08, 0.199, 0.423, 0.02, 0.307)
        line('#527395', 0.006, 0.072, -0.17, 0.072, 0.13, 0.5, 0.278)
        line('#9fe9ff', 0, 0.012, -0.425, 0.033, -0.347, 0.029, -0.305)
        box(ink, 0.139, 0.071, 0.041, 0.012)
        box(ink, 0.151, 0.094, 0.046, 0.009)
        box('#ff7837', 0.038, 0.336, 0.063, 0.042)
        light(0.067, 0.38, 0.084, '#ffa236')
        c.restore()
      }
      c.restore()
    }
  } else {
    // Falling through progressively wider octagonal pressure gates.
    c.translate(x, y)
    c.rotate(0.21 + 0.4 * u + mx * 0.063 + 0.24 * Math.sin(0.78 * t))
    const wall = (radius: number, color: string, width: number) => {
      const p: number[] = []
      for (let j = 0; j <= 8; j++) p.push(Math.cos((j * tau) / 8) * radius, Math.sin((j * tau) / 8) * radius)
      line(color, width, ...p)
    }
    for (let i = 0; i < 14; i++) {
      const phase = fract(t * 1.48 + u * 2.6)
      const r = s * 0.044 * 1.361 ** (i + phase)
      const hotSide = (i - Math.floor(t * 1.48 + u * 2.6)) % 3 === 0
      wall(r, '#28384a', r * 0.211)
      wall(r, '#030b15', r * 0.162)
      wall(r * 0.915, hotSide ? hot : '#65dbef', r * 0.009)
      for (let j = 0; j < 8; j++) {
        c.rotate(tau / 8)
        line('#5c7081', r * 0.033, r * 0.8, 0, r * 1.38, 0)
        line('#111e2c', r * 0.079, r * 0.87, 0, r * 1.28, 0)
        box(hotSide ? '#ffbc4b' : '#e5faff', r, -r * 0.013, r * 0.16, r * 0.024)
        line(hotSide ? hot : '#476d80', r * 0.028, r * 0.924, r * 0.18, r * 0.854, r * 0.35)
        for (let a = 0; a < 4; a++) box('#70869b', r * (1.19 + a * 0.026), -0.016 * r, r * 0.012, 0.032 * r)
      }
    }
    light(0, 0, s * 0.46, '#ff471abd')
    light(0, 0, s * 0.21, '#ff9518')
    disc('#ffedb0', 0, 0, s * 0.059)
    disc(paper, 0, 0, s * 0.047)
    line('#ffedb0ae', unit * 2, -s * 0.31, 0, s * 0.31, 0)
  }
  c.restore()
  if ((index === 9 || index === 13) && jet?.naturalWidth) {
    const sweep = t * (index === 9 ? 0.76 : 0.98) + u
    const px = x + s * (0.124 * Math.sin(sweep) + 0.085 * mx)
    const py = y + h * 0.23 + s * (0.03 * Math.cos(sweep * 1.28) + 0.065 * my)
    const bearing = Math.atan2(x - px, py - y)
    aircraft(px, py, s * (0.248 + 0.021 * Math.sin(t * 1.4)), bearing, 0.35 * Math.sin(sweep))
  }
  // Preserve white navigation and caption contrast on every plate.
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#010919df')
  shade.addColorStop(0.21, '#01091900')
  shade.addColorStop(0.56, '#01091900')
  shade.addColorStop(0.84, '#010919bd')
  shade.addColorStop(1, '#010919f0')
  c.save()
  box(shade, 0, 0, w, h)
  c.restore()
}
