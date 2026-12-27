import { afterEach, expect, test, vi } from 'vitest'
import { drift, film, mixer } from '../src/emulsion'

afterEach(() => vi.restoreAllMocks())

function renderer(link = true) {
  const c = document.createElement('canvas')
  const out = document.createElement('canvas')
  const pixels = new Uint8ClampedArray(256 * 256 * 4)
  const ops = {
    drawArrays: vi.fn(),
    uniform4f: vi.fn(),
    texImage2D: vi.fn(),
    getUniformLocation: (_: unknown, id: string) => id,
    createShader: () => ({}),
    createProgram: () => ({}),
    getProgramParameter: () => link,
    getProgramInfoLog: () => 'Failed link',
  }
  const gl = new Proxy(ops, { get: (o, key) => Reflect.get(o, key) ?? (() => {}) })
  const surface = {
    createImageData: () => ({ data: pixels }),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    putImageData: vi.fn(),
    fillRect: vi.fn(),
  }
  const canvas = new Proxy(surface, {
    get: (o, key) => Reflect.get(o, key) ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((mode) =>
    mode === '2d' ? canvas : (gl as unknown as WebGL2RenderingContext),
  )
  return { canvas, c, out, ops, pixels, surface }
}
test('M01: static texture, live pair, fractional progress, exact endpoints, restore after GPU loss', () => {
  const { canvas, c, out, ops, pixels, surface } = renderer()
  const run = mixer(c, out)
  expect(film()).toHaveLength(256 * 256 * 4)
  expect(film()).toBe(film())
  const paint = vi.fn()
  for (const p of [0, 0.35, 0.65, 1]) run(canvas, p, 17, 7, 0.1, 0.08, false, paint)
  expect(ops.drawArrays).toHaveBeenCalledTimes(2)
  expect(ops.texImage2D).toHaveBeenCalledTimes(5)
  expect(ops.uniform4f).toHaveBeenLastCalledWith('timeline', 0.65, 17, 2, 7)
  expect(ops.uniform4f).toHaveBeenCalledWith('edit', 3, expect.any(Number), expect.any(Number), 0.28)
  expect(paint).toHaveBeenCalledTimes(2)
  expect(out.hidden).toBe(true)
  out.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
  run(canvas, 0.5, 17, 1, 0.2, 0.8, false, paint)
  expect(out.hidden).toBe(true)
  expect(surface.putImageData).toHaveBeenCalledOnce()
  const alpha = pixels.filter((_, i) => i % 4 === 3)
  expect(new Set(alpha).size).toBeGreaterThan(100)
  run(canvas, 0.5, 16, 1, 0.2, 0.8, false, paint)
  expect(pixels.filter((_, i) => i % 4 === 3).some((v, i) => v !== alpha[i])).toBe(true)
  out.dispatchEvent(new Event('webglcontextrestored'))
  run(canvas, 0.78, 17, 1, 0, 0, false, paint)
  expect(out.hidden).toBe(false)
  run(canvas, 0.78, 17, 1, 0, 0, true, paint)
  expect(out.hidden).toBe(true)
  expect(surface.fillRect).toHaveBeenCalledTimes(2)
  document.documentElement.dataset.cutStyle = 'fade'
  run(canvas, 0.44, 3, 9, 0, 0, false, paint)
  expect(out.hidden).toBe(true)
  expect(surface.fillRect).toHaveBeenCalledTimes(4)
  delete document.documentElement.dataset.cutStyle
})
test('M02: link error takes the textured fallback and the navigation contact print reflects destination and direction', () => {
  const { canvas, c, out, ops, surface } = renderer(false)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  mixer(c, out)(canvas, 0.5, 0, 2, 0, 0, false, vi.fn())
  expect(ops.drawArrays).not.toHaveBeenCalled()
  const paint = drift(c)
  paint(0.42, 18)
  paint(0.9, 18, -1)
  expect(surface.fillText).toHaveBeenCalledTimes(1)
  expect(surface.fillText.mock.calls[0][0]).toContain('RIPPLE')
  document.documentElement.dataset.cutStyle = 'print'
  paint(0.6, 6)
  document.documentElement.dataset.cutStyle = 'cinema'
  paint(0.45, 6)
  document.documentElement.dataset.cutStyle = 'fade'
  paint(0.44)
  delete document.documentElement.dataset.cutStyle
  expect(surface.fillText).toHaveBeenCalledTimes(2)
  expect(surface.drawImage.mock.calls.length).toBeGreaterThan(15)
  expect(c.width).toBe(810)
})
