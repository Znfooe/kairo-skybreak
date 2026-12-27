import { type Art, cyan, dark, line, paper, red, ring, tau, type } from './chronicle'
import { cover } from './chronicle'

export const escapeArt: Art = (c, index, w, h, t, u, mx, my, pics) => {
  const s = Math.min(w, h),
    x = w * 0.5 + mx * s * 0.025,
    y = h * 0.46 + my * s * 0.027
  c.fillStyle = dark
  c.fillRect(0, 0, w, h)
  if (index === 1) {
    c.save()
    c.filter = 'contrast(1.22) saturate(1.5)'
    cover(c, pics[0], w, h, 3.7 + u * 0.72, 0.697 + mx * 0.015, 0.299 + my * 0.016)
    c.restore()
    c.fillStyle = 'rgba(5,20,32,.27)'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < h; i += 5) line(c, '#003e6244', 1, 0, i, w, i)
    const r = s * (0.244 + 0.034 * Math.sin(t))
    line(c, cyan, 1, 0, y, x - r, y)
    line(c, cyan, 1, x + r, y, w, y)
    c.setLineDash([5, 5])
    ring(c, x, y, r * 1.15, paper)
    c.setLineDash([])
    for (let j = 0; j < 4; j++) {
      const a = t * 0.56 + (tau * j) / 4 + u * 1.83
      ring(c, x, y, r, cyan, 5, a, a + 1.17)
      ring(c, x, y, r * 0.78, paper, 1, -a, -a + 1.3)
    }
    ring(c, x, y, r * 0.12, paper, 1.5)
    type(c, 'IRIS     /     LINK', x, y + r * 1.5, s * 0.039, paper)
    const scan = h * (0.5 + 0.34 * Math.sin(t * 1.6))
    line(c, red, 2, 0, scan, w, scan)
  } else if (index === 2) {
    c.translate(x, y)
    for (let i = -10; i <= 10; i++) line(c, '#173453', 1, -w, (s * i) / 18, w, (s * i) / 18)
    for (let i = -30; i <= 30; i++) line(c, '#173453', 1, (s * i) / 18, -h, (s * i) / 18, h)
    type(c, (104.7 + 3.7 * mx).toFixed(1), 0, -s * 0.18, s * 0.32, '#143655')
    for (let j = 0; j < 53; j++) {
      c.beginPath()
      for (let i = 0; i <= 240; i++) {
        const f = (i - 120) / 120
        const interference =
          Math.sin(11 * f + u * 8 + t * 0.65 + j * 0.05) + Math.sin(f * 25 - t * 2 - j * 0.08) * 0.4
        const dist = Math.exp(-f * f * 7)
        c.lineTo(
          f * w * 0.55,
          s * (0.15 - j * 0.002 + interference * dist * 0.158 * Math.sin(j * 0.075 + t * 0.55)),
        )
      }
      c.strokeStyle = j === 28 ? red : j > 32 ? '#70dcfcaa' : '#e3f8ff88'
      c.lineWidth = j === 28 ? 3 : 1
      c.stroke()
    }
    type(c, 'STEREO     /     FM      MHz', 0, -s * 0.379, s * 0.034, red)
    line(c, red, 1, mx * w * 0.38, -s * 0.37, mx * w * 0.38, s * 0.37)
  } else if (index === 3) {
    c.fillStyle = red
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(x, y)
    c.rotate(-0.1 + u * 0.175)
    const fs = Math.min(w * 0.238, h * 0.45)
    for (let i = -2; i <= 2; i++)
      type(c, 'OUTLAW', -0.07 * w * Math.sin(t + i), fs * i * 0.8, fs, dark, i % 2 !== 0)
    c.restore()
    const side = s * 0.62
    c.save()
    c.translate(x, y)
    c.rotate(0.123 + mx * 0.19 + my * 0.08)
    c.fillStyle = paper
    c.fillRect(-side * 0.52, -side * 0.53, 1.04 * side, side * 1.14)
    c.beginPath()
    c.rect(-side * 0.49, -side * 0.5, 0.98 * side, 0.98 * side)
    c.clip()
    c.translate(-side * 0.49, -side * 0.5)
    c.filter = 'grayscale(1) contrast(2)'
    cover(c, pics[0], side, side, 1.22, 0.677, 0.41)
    c.restore()
    c.translate(x, y)
    c.rotate(-0.22)
    for (let i = 0; i < 8; i++)
      line(
        c,
        i % 2 ? red : dark,
        side * 0.056,
        -side * 0.66,
        -side * 0.146 + i * 3,
        side * 0.58,
        -side * 0.23 + i * 4,
      )
    type(c, 'S I G N A L   L O S T', 0, -side * 0.137, side * 0.054, paper)
    for (const sign of [-1, 1])
      line(
        c,
        cyan,
        s * 0.013,
        side * 0.29,
        sign * s * 0.13 + side * 0.24,
        side * 0.55,
        -sign * s * 0.13 + side * 0.24,
      )
  } else if (index === 4) {
    const tall = w < h
    for (let i = 0; i < 3; i++) {
      const tx = tall ? 0 : (i * w) / 3,
        ty = tall ? (i * h) / 3 : 0
      const a = tall ? w : w / 3,
        b = tall ? h / 3 : h,
        cut = s * 0.074
      c.save()
      c.translate(tx, ty)
      c.beginPath()
      c.moveTo(cut, 0)
      c.lineTo(a + cut - 5, 0)
      c.lineTo(a - cut - 5, b)
      c.lineTo(-cut, b)
      c.clip()
      c.filter = [
        'invert(1) hue-rotate(160deg) contrast(1.2)',
        'saturate(1.6)',
        'grayscale(1) contrast(1.6)',
      ][i]
      c.translate(-cut, 0)
      cover(
        c,
        pics[0],
        a + cut * 2,
        b,
        1.73 + i * 0.41,
        0.625 + i * 0.036,
        0.37 + Math.sin(t * 0.6 + i) * 0.045 + u * 0.055,
      )
      c.restore()
    }
    type(c, 'E C H O', x, y, s * 0.174, paper, true)
    for (let i = 0; i < 9; i++) {
      const k = (i * 137.15) % h
      c.fillStyle = i % 2 ? '#77fffb99' : '#ff381579'
      c.fillRect(w * (0.2 + 0.39 * Math.sin(t * 0.92 + i)), k, w * 0.17, 2 + (i % 4))
    }
  } else {
    c.fillStyle = '#f5ead7'
    c.fillRect(0, 0, w, h)
    c.translate(x, y)
    c.rotate(-0.19)
    for (let j = 0; j < 140; j++) {
      const v = Math.sin(j * 943.4) * h * 0.72
      const at = (((j * 0.721 + t * 0.34 + u * 0.6) % 1) + 1) % 1
      line(
        c,
        j % 7 ? dark : red,
        1 + (j % 9) * 0.75,
        w * (at * 2.4 - 1.4),
        v,
        w * (at * 2.4 - 1) + j * 0.53,
        v,
      )
    }
    ring(c, 0, 0, s * (0.18 + 0.07 * Math.cos(t)), red, s * 0.146)
    type(c, 'MACH', 0, 0, s * 0.29, dark)
    type(c, 'MACH', 4, -3, s * 0.29, paper, true)
  }
}
