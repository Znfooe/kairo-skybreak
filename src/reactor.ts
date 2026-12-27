import { cyan, line, paper, red, ring, tau, type } from './chronicle'
import material from './reactor.glsl?raw'

type Gesture = { yaw: number; pitch: number; hit: number; held: boolean }
const idle: Gesture = { yaw: 0, pitch: 0, hit: 0, held: false }

// High-resolution minting die, generated once. White means raised metal, not a
// decal: the renderer differentiates this height map under the moving light.
function emboss() {
  const die = document.createElement('canvas')
  die.width = die.height = 1024
  const c = die.getContext('2d')
  if (!c) return null
  c.fillStyle = '#151515'
  c.fillRect(0, 0, 1024, 1024)
  c.translate(512, 512)
  for (const [r, width] of [
    [491, 10],
    [468, 5],
    [451, 3],
    [337, 6],
    [325, 3],
    [282, 5],
  ]) {
    ring(c, 0, 0, r, '#ddd', width)
  }
  const text = 'K A I R O  •  N E X U S  •  A S T R A  •  0 1  •  '
  for (let j = 0; j < text.length; j++) {
    c.save()
    c.rotate((j * tau) / text.length - 0.42)
    type(c, text[j], 0, -395, 79, 'white')
    c.restore()
  }
  for (let j = 0; j < 144; j++) {
    c.rotate(tau / 144)
    c.fillStyle = 'white'
    c.fillRect(-3, 473, 6, 14)
    c.fillRect(-3, 297, 6, j % 6 ? 10 : 20)
  }
  c.save()
  c.scale(1.22, 1.22)
  type(c, '01', 0, 10, 294, 'white')
  c.restore()
  type(c, '2117', 0, 206, 57, 'white')
  type(c, '✦', 0, -204, 72, 'white')
  return die
}

function createMaterial() {
  const layer = document.createElement('canvas')
  const gl = layer.getContext('webgl2', { alpha: false, depth: false, antialias: false })
  if (!gl) return null
  const program = gl.createProgram()
  const die = emboss()
  if (!program || !die) return null
  const vertex = `#version 300 es
    void main() {
      vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(v*2.-1.,0.,1.);
    }`
  for (const [stage, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, material],
  ] as const) {
    const shader = gl.createShader(stage)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const shot = gl.getUniformLocation(program, 'shot')
  const screen = gl.getUniformLocation(program, 'screen')
  const pointer = gl.getUniformLocation(program, 'pointer')
  const gesture = gl.getUniformLocation(program, 'gesture')
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, die)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  layer.addEventListener('webglcontextlost', () => {
    renderer = null
  })
  return (
    c: CanvasRenderingContext2D,
    index: number,
    w: number,
    h: number,
    t: number,
    u: number,
    mx: number,
    my: number,
    action: Gesture,
  ) => {
    const dpr = Math.min(devicePixelRatio, 1.6, Math.sqrt(960000 / (w * h)))
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr)
    if (width !== layer.width || height !== layer.height) {
      layer.width = width
      layer.height = height
    }
    gl.viewport(0, 0, width, height)
    gl.uniform1i(shot, index)
    gl.uniform4f(screen, width, height, u, t)
    gl.uniform2f(pointer, mx, my)
    gl.uniform4f(gesture, action.yaw, action.pitch, action.hit, +action.held)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    c.drawImage(layer, 0, 0, w, h)
  }
}
let renderer: ReturnType<typeof createMaterial> | undefined

// If a GPU is unavailable keep the optical silhouette and moving highlights.
function fallback(
  c: CanvasRenderingContext2D,
  index: number,
  s: number,
  w: number,
  h: number,
  t: number,
  u: number,
  { yaw, pitch, hit, held }: Gesture,
) {
  const lit = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.68)
  lit.addColorStop(0, index === 20 ? '#fff' : index === 19 ? '#1674af' : '#183d54')
  lit.addColorStop(0.17, index === 20 ? '#f15212' : '#0a273b')
  lit.addColorStop(1, '#030b19')
  c.fillStyle = lit
  c.fillRect(-w, -h, w * 2, h * 2)
  c.save()
  if (index === 17) {
    c.rotate(0.35 + 0.13 * Math.sin(t * 0.63) + u + yaw)
    c.scale(1, 0.85 + 0.15 * Math.cos(pitch))
    for (let i = 0; i < 8; i++) {
      const a = s * (0.291 - 0.02 * i)
      const shine = c.createLinearGradient(-a, -a, a, a)
      const stops = ['#042047', '#1188ed', '#e9fffe', '#074763', '#0b253d', '#ffb531', '#12364d']
      for (let j = 0; j < stops.length; j++) shine.addColorStop(j / 6, stops[(j + i) % 7])
      c.strokeStyle = shine
      c.lineWidth = s * 0.024
      c.beginPath()
      c.roundRect(-a, -a * 1.28, a * 2, a * 2.56, s * 0.086)
      c.stroke()
    }
    line(c, paper, 2, -s * 0.75, s * 0.32, s * 0.75, -s * 0.32)
  } else if (index === 18) {
    c.save()
    c.translate(0, s * 0.18)
    c.scale(1, 0.24)
    for (let i = 0; i < 35; i++) ring(c, 0, 0, s * ((t * 0.15 + i * 0.036) % 1.26), '#76cde973', 1 + (i % 3))
    if (hit > 0) ring(c, 0, 0, s * (1 - hit) * 0.94, `rgba(253,190,82,${hit})`, 4)
    c.restore()
    const spin = yaw - 0.74 + 0.24 * Math.sin(t * 0.57) - tau * hit * hit
    const faceWidth = Math.abs(Math.cos(spin))
    const thickness = 0.071 * Math.sin(spin) * Math.sign(Math.cos(spin))
    const bounce = 4 * hit * (1 - hit)
    c.translate(0, -s * (0.087 + 0.053 * Math.sin(pitch) + 0.126 * bounce))
    c.rotate(0.29 + u - 0.21 * Math.sin(pitch))
    c.scale(s * 0.22, s * 0.22)
    // Orthographic silhouette: reeded edge between two projected ellipses.
    for (let i = 0; i < 128; i++) {
      const a = (i * Math.PI) / 128
      const x = -Math.sign(thickness) * Math.sin(a) * faceWidth
      c.fillStyle = i % 2 ? '#f2b35a' : '#7d421c'
      c.fillRect(x - thickness, Math.cos(a), thickness * 2, -0.029)
    }
    c.translate(thickness, 0)
    c.scale(Math.max(0.001, faceWidth), 1)
    const gold = c.createLinearGradient(0, -1, 0, 1)
    gold.addColorStop(0, '#7c4018')
    gold.addColorStop(0.32, '#ffdf80')
    gold.addColorStop(0.78, '#be6113')
    gold.addColorStop(1, '#eecb65')
    c.beginPath()
    c.arc(0, 0, 1, 0, tau)
    c.fillStyle = gold
    c.fill()
    ring(c, 0, 0, 0.946, held ? paper : '#ffe7a7', 0.018)
    type(c, '01', 0.012, 0.018, 0.87, '#7b3a10')
    type(c, '01', 0, 0, 0.87, '#ffe199')
  } else if (index === 15 || index === 20) {
    c.rotate(0.21 * t + u + yaw)
    c.scale(1, 0.84 + 0.16 * Math.cos(pitch))
    for (let i = 0; i < 12; i++) {
      const r = index === 15 ? s * (0.369 + 0.016 * Math.sin(t + i)) : s * (0.073 + i * 0.046)
      const start = (i * tau) / 12
      const end = index === 15 ? start + 0.46 : start + tau
      const thickness = index === 15 ? s * 0.104 : r * 0.043
      ring(c, 0, 0, r, '#526779', thickness, start, end)
      ring(c, 0, 0, r - thickness * 0.35, index === 15 ? paper : red, thickness * 0.14, start, end)
      ring(c, 0, 0, r + thickness * 0.25, cyan, 1, start, end)
    }
  }
  c.restore()
}

// Fibre-optic windings and relay trajectories remain vector-sharp at any DPR.
function field(
  c: CanvasRenderingContext2D,
  index: number,
  s: number,
  t: number,
  u: number,
  mx: number,
  { yaw, pitch, hit }: Gesture,
) {
  if (index === 15 && renderer) {
    // Follow the same polar projection and lift as each moving armour plate.
    c.rotate(-0.19)
    c.scale(1, 1 / 1.09)
    for (let i = 0; i < 12; i++) {
      c.save()
      const a = (i * tau) / 12
      c.rotate(-a - 0.28 * Math.sin(t * 0.38) - 0.18 * mx - u * 0.6 + yaw)
      c.translate(
        s *
          0.44 *
          (0.796 + 0.049 * Math.sin(t * 1.18 - a) + 0.086 * u + 0.057 * Math.sin(pitch) + 0.048 * hit),
        0,
      )
      c.rotate(Math.PI * 0.5)
      const serial = `21 / ${String(i + 1).padStart(2, '0')}`
      type(c, serial, 0, 0.7, s * 0.019, '#ddf3ff6b')
      type(c, serial, 0, 0, s * 0.019, '#061323de')
      c.restore()
    }
  } else if (index === 16) {
    c.globalCompositeOperation = 'lighter'
    // Batch the filaments by alloy; additive composition is a full-canvas
    // operation in some 2D implementations, not a cheap per-stroke change.
    for (let group = 0; group < 4; group++) {
      c.beginPath()
      for (let k = group; k < 24; k += 4) {
        const phase = t * 0.48 + u + k * 0.021 + yaw,
          shift = k * 0.03 + mx + pitch + hit
        const rx = s * (0.32 + k * 0.001),
          ry = s * (0.34 - k * 0.0013)
        c.moveTo(Math.sin(phase) * rx, Math.sin(shift) * ry)
        for (let i = 1; i <= 168; i++) {
          const a = (i * tau) / 168
          c.lineTo(Math.sin(a * 3 + phase) * rx, Math.sin(a * 4 + shift) * ry)
        }
      }
      c.lineWidth = group === 0 ? 1.15 : 0.75
      c.strokeStyle = group ? '#19fec98a' : '#ff9e4078'
      c.stroke()
    }
  } else if (index === 19) {
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11 + t * 0.022 + u * 0.055 + yaw * 0.68
      const b = a + (tau * 3) / 11
      const x = s * (0.106 + Math.cos(a) * 0.383),
        y = s * (0.127 + 0.168 * Math.sin(a - 0.22))
      const bx = s * (0.106 + Math.cos(b) * 0.383),
        by = s * (0.127 + 0.168 * Math.sin(b - 0.22))
      const k = (t * 0.125 + i * 0.16) % 1
      const h = s * (0.38 + 0.037 * (i % 4) + 0.11 * Math.sin(pitch))
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo((x + bx) / 2, -h, bx, by)
      c.lineWidth = 0.95
      c.strokeStyle = i % 4 ? '#8df5ff80' : '#ff8d31ec'
      c.stroke()
      const px = x + (bx - x) * k,
        py = y * (1 - k) ** 2 - 2 * k * (1 - k) * h + by * k * k
      ring(c, px, py, 1.15, paper, 2.3)
      ring(c, x, y, 7, '#ffac4233', 6)
      ring(c, x, y, 5, '#ffad58', 1)
      ring(c, x, y, 2, paper, 3)
    }
  }
}

export function reactor(
  c: CanvasRenderingContext2D,
  index: number,
  w: number,
  h: number,
  t: number,
  u: number,
  mx: number,
  my: number,
  _pics: HTMLImageElement[],
  gesture: Gesture = idle,
) {
  const s = Math.min(w, h)
  const action = t === 0 ? { ...gesture, hit: 0 } : gesture
  c.save()
  if (renderer === undefined) renderer = createMaterial()
  if (renderer) renderer(c, index, w, h, t, u, mx, my, action)
  c.translate(w * 0.5 + mx * s * 0.028, h * 0.45 + my * s * 0.0295)
  if (!renderer) fallback(c, index, s, w, h, t, u, action)
  field(c, index, s, t, u, mx, action)
  c.restore()
}
