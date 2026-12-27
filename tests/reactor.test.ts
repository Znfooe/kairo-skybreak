import { afterEach, expect, test, vi } from 'vitest'
import { reactor } from '../src/reactor'

afterEach(() => vi.restoreAllMocks())

function surface() {
  let depth = 0
  const drawImage = vi.fn()
  const gradient = { addColorStop: vi.fn() }
  const context = new Proxy(
    {
      drawImage,
      save() {
        depth++
      },
      restore() {
        depth--
      },
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
    },
    {
      get(target, key) {
        if (key in target) return Reflect.get(target, key)
        return (...args: unknown[]) => {
          if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) throw Error(String(key))
        }
      },
    },
  ) as unknown as CanvasRenderingContext2D
  return { context, drawImage, gradient, depth: () => depth }
}

test('R15–20: independent optics passes restore the 2D layer even without a GPU', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const { context, depth, gradient } = surface()
  for (let n = 15; n <= 20; n++) {
    reactor(context, n, 390, 844, 0, 0.4, -0.2, 0.1, [])
    expect(depth()).toBe(0)
    expect(gradient.addColorStop).toHaveBeenCalled()
    gradient.addColorStop.mockClear()
  }
})

test('R21: the six optics shots share one GPU layer and one embossed mint texture', async () => {
  vi.resetModules()
  const { reactor: paint } = await import('../src/reactor')
  const { context, depth, drawImage } = surface()
  let layer: HTMLCanvasElement | undefined
  const ops = {
    createProgram: vi.fn(() => ({})),
    createShader: vi.fn(() => ({})),
    getProgramParameter: vi.fn(() => true),
    uniform1i: vi.fn(),
    uniform4f: vi.fn(),
    uniform2f: vi.fn(),
    drawArrays: vi.fn(),
    texImage2D: vi.fn(),
    getUniformLocation: (_: unknown, name: string) => name,
  }
  const gl = new Proxy(ops, {
    get(target, key) {
      return Reflect.get(target, key) ?? (() => {})
    },
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    type: string,
  ) {
    if (type === 'webgl2') {
      layer = this
      return gl as unknown as WebGL2RenderingContext
    }
    return context
  })
  for (let n = 15; n <= 20; n++) {
    paint(context, n, 820, 550, 4, 0.25, 0.1, -0.2, [])
    expect(ops.uniform1i).toHaveBeenLastCalledWith('shot', n)
    expect(ops.uniform4f).toHaveBeenCalledWith('screen', 820, 550, 0.25, 4)
    expect(ops.uniform4f).toHaveBeenCalledWith('gesture', 0, 0, 0, 0)
    expect(ops.uniform2f).toHaveBeenLastCalledWith('pointer', 0.1, -0.2)
    expect(drawImage).toHaveBeenLastCalledWith(layer, 0, 0, 820, 550)
    expect(depth()).toBe(0)
  }
  expect(ops.createProgram).toHaveBeenCalledOnce()
  expect(ops.texImage2D).toHaveBeenCalledOnce()
  expect(ops.drawArrays).toHaveBeenCalledTimes(6)
  const touch = { yaw: 2.3, pitch: -0.83, hit: 0.63, held: true }
  for (let n = 15; n <= 20; n++) {
    ops.uniform4f.mockClear()
    paint(context, n, 820, 550, 2, 0, 0, 0, [], touch)
    expect(ops.uniform4f).toHaveBeenCalledWith('gesture', 2.3, -0.83, 0.63, 1)
  }
  ops.uniform4f.mockClear()
  paint(context, 18, 820, 550, 0, 0, 0, 0, [], touch)
  expect(ops.uniform4f).toHaveBeenCalledWith('gesture', 2.3, -0.83, 0, 1)
  layer?.dispatchEvent(new Event('webglcontextlost'))
  paint(context, 17, 820, 550, 4, 0.25, 0.1, -0.2, [])
  expect(drawImage).toHaveBeenCalledTimes(13)
})

test('R23: manual rotation still works in a frozen 2D shot, and a toss adds a water pulse', async () => {
  vi.resetModules()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const { reactor: paint } = await import('../src/reactor')
  const { context, depth } = surface()
  const scale = vi.fn(),
    arc = vi.fn(),
    translate = vi.fn()
  Object.assign(context, { scale, arc, translate })
  const draw = (time: number, yaw: number, hit: number) => {
    arc.mockClear()
    paint(context, 18, 800, 600, time, 0, 0, 0, [], { yaw, pitch: 0.42, hit, held: false })
    return {
      width: scale.mock.calls.at(-1)?.[0],
      lift: translate.mock.calls.at(-2)?.[1],
      count: arc.mock.calls.length,
    }
  }
  const resting = draw(0, 0, 0)
  expect(draw(0, 0, 1)).toEqual(resting)
  expect(draw(0, 1, 0).width).not.toBeCloseTo(resting.width)
  const toss = draw(1, 0, 0.5)
  expect(toss.count).toBeGreaterThan(resting.count)
  expect(toss.lift).toBeLessThan(resting.lift)
  expect(depth()).toBe(0)
})

test.each(['die', 'program', 'shader', 'link'])(
  'R22: use the 2D prism when %s setup fails',
  async (failure) => {
    vi.resetModules()
    const { reactor: paint } = await import('../src/reactor')
    const { context, gradient, drawImage } = surface()
    const gl = {
      createProgram: () => (failure === 'program' ? null : {}),
      createShader: () => (failure === 'shader' ? null : {}),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      attachShader: vi.fn(),
      deleteShader: vi.fn(),
      linkProgram: vi.fn(),
      getProgramParameter: () => false,
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) =>
      type === 'webgl2' ? (gl as unknown as WebGL2RenderingContext) : failure === 'die' ? null : context,
    )
    paint(context, 17, 600, 800, 2, 0, 0, 0, [])
    expect(gradient.addColorStop).toHaveBeenCalled()
    expect(drawImage).not.toHaveBeenCalled()
  },
)
