import fragment from './flight.glsl?raw'
import planet from './planet.glsl?raw'
import { rest } from './scrub'
import type { Composition, Flight } from './motion'

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2. - 1.,0.,1.);
  uv = vec2(corner.x, 1. - corner.y);
}`

function shader(gl: WebGL2RenderingContext, type: number, source: string) {
  const unit = gl.createShader(type)
  if (!unit) throw Error('GPU unavailable')
  gl.shaderSource(unit, source)
  gl.compileShader(unit)
  return unit
}

function createScene(canvas: HTMLCanvasElement, assets: HTMLImageElement[]) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl || assets.some((asset) => !asset.naturalWidth)) return null
  const pipeline = gl.createProgram()
  if (!pipeline) return null
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment.replace('// PLANET', planet)],
  ] as const) {
    const unit = shader(gl, type, source)
    gl.attachShader(pipeline, unit)
    gl.deleteShader(unit)
  }
  gl.linkProgram(pipeline)
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(pipeline) ?? 'Shader link failure')
  gl.useProgram(pipeline)
  const loc = (name: string) => gl.getUniformLocation(pipeline, name)
  assets.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.uniform1i(loc(image.id), i)
  })
  const u = {
    a: loc('frameA'),
    b: loc('frameB'),
    pointer: loc('pointer'),
    split: loc('dispersion'),
    mix: loc('blend'),
    mist: loc('mist'),
    tall: loc('portrait'),
    time: loc('clockTime'),
    edition: loc('edition'),
    handling: loc('handling'),
    orbit: loc('orbit'),
    optics: loc('optics'),
    focal: loc('focal'),
  }
  return (
    c: Composition,
    mouse: Flight,
    time: number,
    scan = 0,
    extra: readonly [number, number, number, number] = [0, 0, 0, 0],
    grip = rest,
  ) => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform4fv(u.a, c.pilot)
    gl.uniform4fv(u.b, c.city)
    gl.uniform2f(u.pointer, mouse.x, mouse.y)
    gl.uniform1f(u.split, mouse.split)
    gl.uniform1f(u.mix, c.mix)
    gl.uniform1f(u.mist, c.mist)
    gl.uniform1f(u.tall, +c.tall)
    gl.uniform1f(u.time, time)
    gl.uniform4f(u.edition, ...extra)
    gl.uniform4f(u.handling, grip.yaw, grip.pitch, grip.hit, grip.held ? 1 : 0)
    gl.uniform4f(u.orbit, c.space, c.approach, scan, c.warp)
    gl.uniform4f(u.optics, c.pulse, c.roll, c.aspect, c.reveal)
    gl.uniform2f(u.focal, c.focalX, c.focalY)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

export function makeScene(
  canvas: HTMLCanvasElement,
  poster: HTMLElement,
  assets: HTMLImageElement[],
  invalidate: () => void,
) {
  let render: ReturnType<typeof createScene> = null
  function update() {
    canvas.hidden = !render
    poster.hidden = !!render
    invalidate()
  }
  function start() {
    try {
      render = createScene(canvas, assets)
    } catch (error) {
      console.warn('Using illustrated fallback', error)
    }
    update()
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    render = null
    update()
  })
  canvas.addEventListener('webglcontextrestored', start)
  start()
  return (
    c: Composition,
    mouse: Flight,
    time: number,
    scan = 0,
    extra: readonly [number, number, number, number] = [0, 0, 0, 0],
    grip = rest,
  ) => {
    if (render) return render(c, mouse, time, scan, extra, grip)
    const factor = 1 + 0.048 * Math.abs(Math.sin(grip.yaw)) + 0.028 * Math.abs(grip.pitch)
    poster.style.transform = `scale(${factor}) rotate(${Math.sin(grip.yaw) * 1.5}deg)`
    poster.classList.toggle('orbit-preview', c.space >= 0.5)
    poster.classList.toggle('lab-preview', c.mist > 0.5 && c.space < 0.5)
    poster.style.filter = scan > 0.5 && c.space < 0.5 ? 'invert(1) hue-rotate(150deg)' : ''
    // Use the same projection even when WebGL is unavailable or the GPU resets.
    assets.forEach((image, i) => {
      const [x, y, w, h] = i ? c.city : c.pilot
      image.hidden = !image.naturalWidth
      image.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${100 * w}%;height:${100 * h}%`
    })
    assets[1].style.opacity = String(assets[0].naturalWidth ? c.mix : 1)
    poster.style.setProperty('--mist', String(c.mist * 0.94))
  }
}
