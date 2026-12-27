import { afterEach, expect, test, vi } from 'vitest'
import { createCore } from '../src/core'
import { type Composition, Flight, Rotor } from '../src/motion'
import { makeScene } from '../src/stage'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const frame: Composition = {
  pilot: [-0.25, 0, 1.5, 1],
  city: [0, -0.5, 1, 2],
  mix: 0.4,
  mist: 0.5,
  tall: true,
  aspect: 0.75,
  roll: -0.15,
  pulse: 0.6,
  reveal: 0.8,
  focalX: 0.5,
  focalY: 0.3,
  space: 0.7,
  approach: 0.3,
  warp: 0.2,
  size: 200,
  chapter: 3,
  modelX: 150,
  modelY: 140,
  opacity: 1,
}

function surface(context: unknown) {
  const canvas = document.createElement('canvas')
  Object.defineProperty(canvas, 'getContext', { value: () => context })
  return canvas
}

function gpu() {
  return {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    LINK_STATUS: 35714,
    TRIANGLES: 4,
    TEXTURE0: 33984,
    TEXTURE_2D: 3553,
    TEXTURE_MIN_FILTER: 10241,
    LINEAR: 9729,
    TEXTURE_WRAP_S: 10242,
    TEXTURE_WRAP_T: 10243,
    CLAMP_TO_EDGE: 33071,
    RGBA: 6408,
    UNSIGNED_BYTE: 5121,
    createShader: vi.fn<() => object | null>(() => ({})),
    createProgram: vi.fn<() => object | null>(() => ({})),
    getProgramParameter: vi.fn(() => true),
    getProgramInfoLog: vi.fn<() => string | null>(() => null),
    getUniformLocation: (_program: object, name: string) => name,
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    attachShader: vi.fn(),
    deleteShader: vi.fn(),
    linkProgram: vi.fn(),
    useProgram: vi.fn(),
    createTexture: vi.fn(() => ({})),
    activeTexture: vi.fn(),
    bindTexture: vi.fn(),
    texParameteri: vi.fn(),
    texImage2D: vi.fn(),
    viewport: vi.fn(),
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform4fv: vi.fn(),
    uniform4f: vi.fn(),
    drawArrays: vi.fn(),
  }
}

function scene(context: ReturnType<typeof gpu> | null, missing = '') {
  const canvas = surface(context)
  const poster = document.createElement('div')
  const assets = ['pilot', 'city'].map((id) => {
    const image = new Image()
    image.id = id
    Object.defineProperty(image, 'naturalWidth', { value: id === missing ? 0 : 1024 })
    return image
  })
  const invalidate = vi.fn()
  const draw = makeScene(canvas, poster, assets, invalidate)
  return { canvas, poster, assets, invalidate, draw }
}

test('R01: bind both art layers and pass camera, orbit and pointer to a full-screen draw', () => {
  const gl = gpu()
  const { canvas, poster, assets, draw } = scene(gl)
  expect(canvas.hidden).toBe(false)
  expect(poster.hidden).toBe(true)
  expect(gl.shaderSource).toHaveBeenCalledWith(
    expect.anything(),
    expect.stringContaining('vec3 orbitalView('),
  )
  expect(gl.uniform1i.mock.calls).toEqual([
    ['pilot', 0],
    ['city', 1],
  ])
  expect(gl.texImage2D.mock.calls.map((args) => args.at(-1))).toEqual(assets)
  canvas.width = 600
  canvas.height = 800
  const mouse = Object.assign(new Flight(), { x: -0.3, y: 0.4, split: 0.12 })
  draw(frame, mouse, 12, 0.9)
  expect(gl.viewport).toHaveBeenCalledWith(0, 0, 600, 800)
  expect(gl.uniform4fv).toHaveBeenCalledWith('frameA', frame.pilot)
  expect(gl.uniform4fv).toHaveBeenCalledWith('frameB', frame.city)
  expect(gl.uniform2f).toHaveBeenCalledWith('pointer', -0.3, 0.4)
  expect(gl.uniform2f).toHaveBeenCalledWith('focal', 0.5, 0.3)
  expect(Object.fromEntries(gl.uniform1f.mock.calls)).toMatchObject({
    dispersion: 0.12,
    blend: 0.4,
    mist: 0.5,
    portrait: 1,
    clockTime: 12,
  })
  expect(gl.uniform4f).toHaveBeenCalledWith('orbit', 0.7, 0.3, 0.9, 0.2)
  expect(gl.uniform4f).toHaveBeenCalledWith('optics', 0.6, -0.15, 0.75, 0.8)
  expect(gl.drawArrays.mock.calls).toEqual([[gl.TRIANGLES, 0, 3]])
})

test('R02: a lost GPU stops drawing until both textures have been restored', () => {
  const gl = gpu()
  const { canvas, poster, invalidate, draw } = scene(gl)
  const lost = new Event('webglcontextlost', { cancelable: true })
  canvas.dispatchEvent(lost)
  expect(lost.defaultPrevented).toBe(true)
  expect(canvas.hidden).toBe(true)
  expect(poster.hidden).toBe(false)
  draw(frame, new Flight(), 5)
  expect(gl.drawArrays).not.toHaveBeenCalled()
  expect(poster.classList.contains('orbit-preview')).toBe(true)
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  expect(invalidate).toHaveBeenCalledTimes(3)
  expect(canvas.hidden).toBe(false)
  expect(poster.hidden).toBe(true)
  expect(gl.texImage2D).toHaveBeenCalledTimes(4)
  draw(frame, new Flight(), 8)
  expect(gl.uniform4f).toHaveBeenCalledWith('orbit', 0.7, 0.3, 0, 0.2)
  expect(gl.drawArrays).toHaveBeenCalledOnce()
})

test('R03: the poster preserves crops, haze and scan mode, clearing scan upon orbital entry', () => {
  const { canvas, poster, assets, draw } = scene(null)
  expect(canvas.hidden).toBe(true)
  expect(poster.hidden).toBe(false)
  draw({ ...frame, space: 0.49 }, new Flight(), 0, 1)
  expect(poster.classList.contains('orbit-preview')).toBe(false)
  expect(poster.style.filter).toContain('invert(1)')
  expect(assets[0].style.left).toBe('-25%')
  expect(assets[0].style.width).toBe('150%')
  expect(assets[1].style.top).toBe('-50%')
  expect(assets[1].style.height).toBe('200%')
  expect(assets[1].style.opacity).toBe('0.4')
  expect(poster.style.getPropertyValue('--mist')).toBe('0.47')
  draw({ ...frame, space: 0.5 }, new Flight(), 0, 1)
  expect(poster.classList.contains('orbit-preview')).toBe(true)
  expect(poster.style.filter).toBe('')
})

test('R04: a missing pilot leaves the city visible without uploading invalid assets', () => {
  const gl = gpu()
  const { assets, draw } = scene(gl, 'pilot')
  draw(frame, new Flight(), 0)
  expect(gl.texImage2D).not.toHaveBeenCalled()
  expect(assets[0].hidden).toBe(true)
  expect(assets[1].hidden).toBe(false)
  expect(assets[1].style.opacity).toBe('1')
})

test.each(['program', 'shader', 'link', 'log'])('R05: fall back on %s failure', (failure) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const gl = gpu()
  if (failure === 'program') gl.createProgram.mockReturnValue(null)
  if (failure === 'shader') gl.createShader.mockReturnValue(null)
  if (failure === 'link' || failure === 'log') gl.getProgramParameter.mockReturnValue(false)
  if (failure === 'log') gl.getProgramInfoLog.mockReturnValue('invalid fragment')
  const { canvas, poster, draw } = scene(gl)
  draw(frame, new Flight(), 0)
  expect(canvas.hidden).toBe(true)
  expect(poster.hidden).toBe(false)
  expect(gl.drawArrays).not.toHaveBeenCalled()
  if (failure !== 'program')
    expect(warn).toHaveBeenCalledWith('Using illustrated fallback', expect.any(Error))
  if (failure === 'log') expect(warn.mock.calls[0][1].message).toBe('invalid fragment')
})

function dial() {
  let path: number[][] = []
  const faces: { points: number[][]; alpha: number }[] = []
  const ctx = {
    globalAlpha: 1,
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    arc: vi.fn(),
    setLineDash: vi.fn(),
    beginPath() {
      path = []
    },
    moveTo(x: number, y: number) {
      path.push([x, y])
    },
    lineTo(x: number, y: number) {
      path.push([x, y])
    },
    closePath() {},
    stroke() {},
    fill() {
      faces.push({ points: path, alpha: this.globalAlpha })
    },
  }
  const canvas = surface(ctx)
  const draw = createCore(canvas)
  return { canvas, draw, ctx, faces }
}

test('R06: cap the backing store, clear the full dial, and turn the projected rotor', () => {
  expect(() => createCore(surface(null))).toThrow('2D renderer unavailable')
  vi.stubGlobal('devicePixelRatio', 1)
  const { canvas, draw, ctx, faces } = dial()
  const rotor = new Rotor()
  draw(rotor, 200)
  expect([canvas.width, canvas.height]).toEqual([300, 300])
  expect(ctx.setTransform).toHaveBeenCalledWith(150, 0, 0, -150, 150, 150)
  expect(ctx.clearRect).toHaveBeenCalledWith(-1, -1, 2, 2)
  expect(ctx.arc).toHaveBeenCalledWith(0, 0, expect.any(Number), 0, 2 * Math.PI)
  expect(ctx.setLineDash).not.toHaveBeenCalled()
  const original = faces.splice(0)
  draw(rotor, 200, 0.8)
  expect(faces.length).toBeGreaterThan(0)
  expect(faces).toHaveLength(original.length)
  expect(faces[0].points).not.toEqual(original[0].points)
  vi.stubGlobal('devicePixelRatio', 3)
  draw(rotor, 900)
  expect([canvas.width, canvas.height]).toEqual([1500, 1500])
})

test('R07: exploding the core offsets the cell; selecting it centers and enlarges the triangles', () => {
  const { draw, ctx, faces } = dial()
  const rotor = new Rotor()
  function cell(focus: number) {
    faces.length = 0
    draw(rotor, 400, 0, { spread: 1, focus: [0, 0, focus] })
    const vertices = faces.filter((f) => f.points.length === 3).flatMap((f) => f.points)
    const xs = vertices.map((p) => p[0])
    return { center: (Math.max(...xs) + Math.min(...xs)) / 2, span: Math.max(...xs) - Math.min(...xs) }
  }
  const exploded = cell(0)
  expect(ctx.setLineDash.mock.calls).toEqual([[[expect.any(Number), expect.any(Number)]], [[]]])
  expect(exploded.center).toBeLessThan(-0.3)
  cell(0.75)
  expect(new Set(faces.map((f) => f.alpha))).toEqual(new Set([0.25, 1]))
  expect(ctx.globalAlpha).toBe(1)
  const selected = cell(1)
  expect(Math.abs(selected.center)).toBeLessThan(0.05)
  expect(selected.span).toBeGreaterThan(exploded.span * 2)
  expect(faces.every((f) => f.points.length === 3 && f.alpha === 1)).toBe(true)
})

test('R08: armour and gimbal focus isolate distinct sets of finite quadrilaterals', () => {
  const { draw, faces } = dial()
  function isolate(focus: number[]) {
    faces.length = 0
    draw(new Rotor(), 400, 0.45, { spread: 1, focus })
    expect(faces.length).toBeGreaterThan(0)
    expect(faces.every((f) => f.points.length === 4 && f.points.flat().every(Number.isFinite))).toBe(true)
    return faces.length
  }
  expect(isolate([1, 0, 0])).toBeLessThan(isolate([0, 1, 0]))
})
