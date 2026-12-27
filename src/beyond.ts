import { type Art, cyan, dark, line, paper, red, ring, type } from './chronicle'

export const beyond: Art = (c, index, w, h, t, u, mx, my, pics) => {
  const s = Math.min(w, h),
    x = w * 0.5 + mx * s * 0.03,
    y = h * 0.456 + my * s * 0.025
  if (index === 22 || index === 23) {
    // The actual body is ray-lit by the planet shader underneath.
    const ice = index === 22
    const size = Math.min(w * 0.17, h * 0.216)
    const pos = w < h ? w * 0.5 : w * 0.223
    type(c, ice ? 'ICE' : 'Ø', pos, h * (w < h ? 0.612 : 0.394), size, ice ? cyan : '#ffbf82', ice)
    type(c, ice ? '− 2 1 8 ° C' : 'R S    /    0 0', pos, h * (w < h ? 0.68 : 0.54), s * 0.03, paper)
    c.translate(w * (w / h <= 1.2 ? 0.5 : 0.713), h * (w / h <= 1.2 ? 0.3 : 0.475))
    const fade = c.globalAlpha
    for (let i = 0; i < 112; i++) {
      const a = i * 2.395 + t * (ice ? 0.063 : 0.16) + u * 0.52
      const r = s * (0.31 + (i % 23) / 49)
      const col = ice ? cyan : '#ff932b'
      c.globalAlpha = fade * (0.2 + (i % 7) / 12)
      if (ice) {
        const q = r * Math.sin(a),
          e = r * Math.cos(a)
        line(c, col, 1, q, e, q + 5, e - 8, q + 5, e + 3, q, e)
      } else ring(c, 0, 0, r, col, 1, a, a + 0.085)
    }
  } else if (index === 24) {
    c.fillStyle = '#071128'
    c.fillRect(0, 0, w, h)
    c.translate(x, y)
    c.rotate(u * 0.23 + mx * 0.19)
    for (let i = 0; i < 1700; i++) {
      c.fillStyle = i % 13 ? '#5687ba' : 'white'
      c.fillRect(w * Math.sin(i * 913) - mx * 12, h * Math.sin(i * 124.2), 1, 1)
    }
    for (let i = 0; i < 9; i++) ring(c, 0, 0, s * (0.12 + i * 0.053), '#5a8ac351')
    let a = 0,
      b = 0
    for (let i = 0; i < 14; i++) {
      const r = (0.085 + i * 0.022) * s
      const v = r * Math.cos(i * 0.74 + t * 0.045),
        k = r * Math.sin(i * 0.74 + t * 0.045)
      line(c, i % 4 ? paper : red, 1, a, b, v, k)
      ring(c, v, k, 4, paper, 3)
      line(c, paper, 1, v - 9, k, v + 9, k)
      line(c, paper, 1, v, k - 9, v, k + 9)
      if (i % 2 === 0) type(c, `A-${310 + i}`, v + 20, k - 13, 11, cyan)
      a = v
      b = k
    }
  } else if (index === 25) {
    c.fillStyle = '#dfecda'
    c.fillRect(0, 0, w, h)
    c.translate(x, y)
    c.rotate(-0.4 + u)
    for (let i = 105; i > 0; i--) {
      const wave = i * 0.062 + t * 0.6
      const k = i * s * 0.0035
      c.save()
      c.translate(Math.sin(wave) * k * 0.48, Math.cos(wave) * k * 0.36)
      c.rotate(wave)
      c.fillStyle = i % 5 === 0 ? red : i % 2 ? '#07141f' : '#e7f7f4'
      c.fillRect(-k, -k, k * 2, k * 2)
      c.restore()
    }
  } else if (index === 26) {
    c.fillStyle = '#a1230b'
    c.fillRect(0, 0, w, h)
    c.translate(x, y)
    for (let i = -24; i < 24; i++) {
      const k = (i * h) / 43
      line(c, '#fa6739', 2, -w, k, w, k)
    }
    const k = 0.23 * s * Math.sin(t * 0.43 + u * 2 + 0.4)
    ring(c, -k, -k * 0.2, s * 0.168, '#ffffcc', s * 0.335)
    ring(c, k, k * 0.2, s * 0.16, dark, s * 0.32)
    ring(c, k, k * 0.2, s * 0.32, '#ffbd90', 1)
    type(c, 'TWIN', 0, 0, s * 0.23, '#f8eed8', true)
  } else {
    c.fillStyle = '#080d19'
    c.fillRect(0, 0, w, h)
    const q = Math.min(w * 0.67, h * 0.7)
    c.save()
    c.translate(x + Math.sin(t * 0.8) * s * 0.036, y + Math.sin(t * 0.7) * s * 0.021)
    c.rotate(-0.105 + u * 0.18 + Math.sin(t) * 0.036)
    c.beginPath()
    c.rect(-q * 0.53, -q * 0.46, q * 1.06, q * 0.75)
    c.clip()
    if (pics[0].naturalWidth) c.drawImage(pics[0], -q * 1.47 + mx * q * 0.05, -q * 0.65, q * 2.21, q * 1.244)
    c.restore()
    type(c, '06:17:25', x, y + q * 0.255, s * 0.19, paper)
    type(c, 'A  S  T  R  A    /    E  N  D', x, y - q * 0.5, s * 0.029, red)
    for (let i = 0; i < 3; i++)
      line(c, red, 3, x + q * 0.14, y + q * 0.44 + i * 7, x + q * 0.61, y + q * 0.2 + i * 7)
  }
}
