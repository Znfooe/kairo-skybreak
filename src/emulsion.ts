import fragment from './emulsion.glsl?raw'
import { clamp, ramp } from './motion'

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
    [gl.FRAGMENT_SHADER, fragment],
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
  ) => {
    for (const [i, layer] of [front, back].entries()) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, frames[i])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer)
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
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
    if (blend && !reduced) {
      const ratio = Math.min(1, Math.sqrt(1080000 / (w * h)))
      if (out.width !== Math.round(w * ratio) || out.height !== Math.round(h * ratio)) {
        out.width = Math.round(w * ratio)
        out.height = Math.round(h * ratio)
      }
      blend(canvas, incoming, f, index, t, x, y)
      visible(true)
      return
    }
    visible(false)
    // Software path: a soft dye front, never a geometric clip. Composite
    // premultiplied plates so that transparent shots reveal the live GL base.
    const textured = !reduced && ink && dots?.data
    if (textured) {
      const grain = film()
      const dir = index % 2 === 0 ? 1 : -1
      for (let i = 0; i < textured.length; i += 4) {
        const a = ((i >> 2) & 255) / 255 - 0.5,
          b = (i >> 10) / 255 - 0.5
        const flow =
          (grain[i] / 255 - 0.5) * 0.72 + (grain[i + 1] / 255 - 0.5) * 0.38 + dir * (a * 0.33 + b * 0.25)
        textured[i + 3] = Math.round(255 * (0.16 * f + 0.84 * ramp(0.16, 0.84, f + flow * f * (1 - f) * 3.4)))
      }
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

// Fast navigation goes through a river of stretched, silvered fibres rather
// than flashing through the hidden intermediate frames.
export function drift(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')
  const tile = document.createElement('canvas')
  tile.width = tile.height = SIDE
  const brush = tile.getContext('2d')
  if (!brush || !c) return () => {}
  const image = brush.createImageData(SIDE, SIDE)
  const tex = film()
  for (let i = 0; i < tex.length; i += 4) {
    const k = tex[i] / 255,
      hot = k ** 5
    image.data[i] = 9 + 200 * hot
    image.data[i + 1] = 18 + 55 * k + 93 * hot
    image.data[i + 2] = 30 + 84 * k + 87 * hot
    image.data[i + 3] = 255
  }
  brush.putImageData(image, 0, 0)
  return (p: number) => {
    if (canvas.width !== 810) {
      canvas.width = 810
      canvas.height = 486
    }
    c.save()
    c.translate(405, 243)
    c.rotate(-0.53 + p * 0.39)
    c.drawImage(tile, -720, -740, 1440, 1480)
    c.globalCompositeOperation = 'lighter'
    for (let n = 1; n < 9; n++) {
      const f = (p + n / 8) % 1
      c.globalAlpha = 0.68 * Math.sin(f * Math.PI) ** 2
      c.drawImage(tile, 0, n * 26, 256, 22, -1620 + f * 1100, (n - 5) * 107 + 91 * Math.cos(f * 4), 2200, 122)
    }
    c.restore()
  }
}
