import fragment from './emulsion.glsl?raw'
import { clamp, ramp } from './motion'
import { cutFor, matte, techniques, type Cut } from './cuts'
import { label, story } from './chronicle'

const ids = Object.entries(techniques)
  .map(([method, n]) => `#define CUT_${method.toUpperCase()} ${n}`)
  .join('\n')
const shader = fragment.replace('// CUT_IDS', ids)

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(v*2.-1.,0.,1.);
  uv=vec2(v.x,1.-v.y);
}`
const SIDE = 256
let stock: Uint8Array | undefined

// Tileable paired fields and a separate unfiltered grain channel. Keeping
// the octaves outside the render loop also makes reverse scrolling deterministic.
export function film() {
  if (stock) return stock
  const data = new Uint8Array(SIDE * SIDE * 4)
  const values = new Float32Array(SIDE * SIDE)
  let seed = 72819
  for (let i = 0; i < values.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    values[i] = seed / 4294967296 - 0.5
  }
  const smooth = (x: number) => x * x * (3 - 2 * x)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      let u = 0,
        v = 0
      for (let size = 64, k = 0.73; size > 0; size >>= 1, k *= 0.61) {
        const a = x & -size,
          b = y & -size
        const i = (a + size) & 255,
          j = (b + size) & 255
        const fx = smooth((x - a) / size),
          fy = smooth((y - b) / size)
        const octave = (d: number) => {
          const row = (r: number) =>
            values[(a + r * SIDE + d) & 65535] * (1 - fx) + values[(i + r * SIDE + d) & 65535] * fx
          return row(b) * (1 - fy) + row(j) * fy
        }
        u += k * octave(55 * size)
        v += k * octave(9369 + 73 * size)
      }
      const p = y * SIDE + x
      data[p * 4] = 255 * clamp(0.5 + u)
      data[p * 4 + 1] = 255 * clamp(0.5 + v)
      data[p * 4 + 2] = 255 * (0.5 + values[p])
      data[p * 4 + 3] = 255
    }
  }
  stock = data
  return data
}

function gpu(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  if (!program) return
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, shader],
  ] as const) {
    const unit = gl.createShader(kind)
    if (!unit) return
    gl.shaderSource(unit, src)
    gl.compileShader(unit)
    gl.attachShader(program, unit)
    gl.deleteShader(unit)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program))
    return
  }
  gl.useProgram(program)
  const loc = (s: string) => gl.getUniformLocation(program, s)
  const clock = loc('timeline'),
    edit = loc('edit'),
    pointer = loc('eye')
  const frames = ['source', 'target', 'stock'].map((name, i) => {
    const tx = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, tx)
    gl.uniform1i(loc(name), i)
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, i === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    if (i === 2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, film())
    return tx
  })
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1)
  return (
    front: HTMLCanvasElement,
    back: HTMLCanvasElement,
    f: number,
    index: number,
    t: number,
    x: number,
    y: number,
    cue: Cut,
  ) => {
    for (const [i, layer] of [front, back].entries()) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, frames[i])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer)
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.uniform4f(edit, cue.mode, cue.dx, cue.dy, cue.softness)
    gl.uniform4f(clock, f, index, front.width / front.height, t)
    gl.uniform2f(pointer, x, y)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

export function mixer(canvas: HTMLCanvasElement, out: HTMLCanvasElement) {
  const incoming = document.createElement('canvas'),
    ctx = incoming.getContext('2d')
  let blend: ReturnType<typeof gpu>
  const gl = out.getContext('webgl2', { depth: false, antialias: false, alpha: true })
  if (gl) blend = gpu(gl)
  out.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    blend = undefined
  })
  out.addEventListener('webglcontextrestored', () => {
    if (gl) blend = gpu(gl)
  })
  const mask = document.createElement('canvas')
  mask.width = mask.height = SIDE
  const ink = mask.getContext('2d')
  const dots = ink?.createImageData(SIDE, SIDE)
  let last: Cut | undefined
  const field = new Float32Array(SIDE * SIDE)
  function visible(on: boolean) {
    out.hidden = !on
    canvas.style.visibility = on ? 'hidden' : ''
  }
  return (
    c: CanvasRenderingContext2D,
    f: number,
    index: number,
    t: number,
    x: number,
    y: number,
    reduced: boolean,
    draw: (a: CanvasRenderingContext2D) => void,
  ) => {
    if (!ctx || f <= 0.0001 || f >= 0.9999) {
      visible(false)
      return
    }
    const w = canvas.width,
      h = canvas.height
    if (incoming.width !== w || incoming.height !== h) {
      incoming.width = w
      incoming.height = h
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    draw(ctx)
    const cue = cutFor(index)
    const simple = reduced || cue.mode === techniques.fade
    if (blend && !simple) {
      const ratio = Math.min(1, Math.sqrt(1080000 / (w * h)))
      if (out.width !== Math.round(w * ratio) || out.height !== Math.round(h * ratio)) {
        out.width = Math.round(w * ratio)
        out.height = Math.round(h * ratio)
      }
      blend(canvas, incoming, f, index, t, x, y, cue)
      visible(true)
      return
    }
    visible(false)
    // Composite premultiplied plates so transparent regions reveal the live world.
    // Only re-evaluate the shape on a change of shot or stock.
    const textured = !simple && ink && dots?.data
    if (textured) {
      if (last !== cue) {
        last = cue
        const grain = film()
        for (let i = 0; i < field.length; i++) {
          const u = (i & 255) / 255 - 0.5,
            v = (i >> 8) / 255 - 0.5
          field[i] = matte(cue, u, v, grain[4 * i] / 255 - 0.5, grain[4 * i + 2] / 255 - 0.5)
        }
      }
      const w = cue.softness
      const edge = (1 + 2 * w) * f - w
      for (let i = 0; i < field.length; i++)
        textured[4 * i + 3] = Math.round(255 * ramp(-w, w, edge - field[i]))
      ink.putImageData(dots, 0, 0)
    }
    for (const layer of [c, ctx]) {
      layer.save()
      layer.setTransform(1, 0, 0, 1, 0, 0)
      if (textured) {
        layer.globalCompositeOperation = layer === c ? 'destination-out' : 'destination-in'
        layer.drawImage(mask, 0, 0, w, h)
      } else {
        layer.globalCompositeOperation = 'destination-in'
        layer.globalAlpha = layer === c ? 1 - f : f
        layer.fillStyle = '#fff'
        layer.fillRect(0, 0, w, h)
      }
      layer.restore()
    }
    c.save()
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'lighter'
    c.drawImage(incoming, 0, 0)
    c.restore()
  }
}

// A distant jump hides unloaded intermediate plates under a contact print of
// the destination. The four corners stay opaque while the route is changing.
export function drift(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')
  if (!c) return () => {}
  const strip = document.createElement('canvas')
  strip.width = 940
  strip.height = 132
  const print = strip.getContext('2d')
  let last = -1
  return (p: number, index = 0, direction = 1) => {
    const style = document.documentElement.dataset.cutStyle
    if (canvas.width !== 810 || canvas.height !== 486) {
      canvas.width = 810
      canvas.height = 486
    }
    c.fillStyle = '#0b1016'
    c.fillRect(0, 0, 810, 486)
    if (style === 'fade' || !print) return
    if (last !== index) {
      last = index
      print.fillStyle = '#e6e5dd'
      print.fillRect(0, 0, 940, 132)
      print.fillStyle = '#101419'
      print.textAlign = 'center'
      print.textBaseline = 'middle'
      print.font = '850 88px Saira, sans-serif'
      print.fillText(`${label(index)}  /  ${story[index][0]}`, 470, 65, canvas.width * 0.79)
      for (let x = 8; x < 940; x += 33) {
        print.fillRect(x, 5, 18, 6)
        print.fillRect(x, 121, 18, 6)
      }
    }
    const slide = (p - 0.5) * direction
    c.save()
    c.translate(405, 243)
    if (style !== 'cinema') c.rotate(style === 'print' ? -0.18 : -0.06)
    for (let i = -3; i <= 3; i++) {
      const y = i * 140 - slide * 57
      const x = slide * (i === 0 ? 85 : 540) * (i % 2 ? -1 : 1)
      c.globalAlpha = i === 0 ? 1 : 0.08
      c.drawImage(strip, x - 470, y - 66)
      c.drawImage(strip, x + (x > 0 ? -1410 : 470), y - 66)
    }
    c.restore()
  }
}
