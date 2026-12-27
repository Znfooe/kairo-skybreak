import { afterEach, expect, test, vi } from 'vitest'
import { inkMode } from '../src/ink'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

function paper() {
  document.body.innerHTML = `<main id="stage"><button id="inkMode"></button><canvas id="ink"></canvas>
    <div id="scrub"></div></main><dialog id="overlay"></dialog>`
  const canvas = document.querySelector('canvas') as HTMLCanvasElement
  const ctx = {
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    fillStyle: '',
    clearRect: vi.fn(),
    fillRect: vi.fn(),
  }
  Object.defineProperty(canvas, 'getContext', { value: () => ctx })
  const capture = vi.fn()
  Object.assign(canvas, {
    setPointerCapture: capture,
    hasPointerCapture: () => true,
    releasePointerCapture: vi.fn(),
  })
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 900, 500))
  const start = vi.fn()
  const dispose = inkMode(start)
  const button = (selector: string) => document.querySelector(selector) as HTMLButtonElement
  const click = (selector: string) => button(selector).click()
  const key = (key: string, extra = {}) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ...extra }))
  const point = (type: string, x = 100, id = 1, extra = {}) => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 42 })
    Object.assign(e, { pointerId: id, pressure: 0.7, pointerType: 'touch', ...extra })
    canvas.dispatchEvent(e)
  }
  return { canvas, ctx, button, start, point, click, key, capture, dispose }
}

test('I01: G and Escape toggle only outside a modal; each entry stops cruise once', () => {
  const { canvas, start, button, click, key, dispose } = paper()
  const dialog = document.querySelector('dialog') as HTMLDialogElement
  expect(canvas.hidden).toBe(true)
  dialog.open = true
  key('g')
  dialog.open = false
  key('G', { repeat: true })
  key('g', { ctrlKey: true })
  expect(start).not.toHaveBeenCalled()
  key('G')
  expect(button('#inkMode').getAttribute('aria-pressed')).toBe('true')
  key('Escape')
  expect(canvas.hidden).toBe(true)
  click('#inkMode')
  expect(start).toHaveBeenCalledTimes(2)
  click('[data-ink="exit"]')
  expect(button('#inkMode').getAttribute('aria-pressed')).toBe('false')
  dispose()
})

test('I02: drawing captures only its first pointer; undo and resize replay the original marks', () => {
  const { point, canvas, ctx, button, click, capture, dispose } = paper()
  const down = vi.fn()
  canvas.parentElement?.addEventListener('pointerdown', down)
  point('pointerdown')
  expect(capture).not.toHaveBeenCalled()
  click('#inkMode')
  point('pointerdown')
  point('pointerdown', 30, 2)
  expect(capture.mock.calls).toEqual([[1]])
  expect(down).toHaveBeenCalledOnce()
  point('pointermove', 90, 2)
  point('pointerup', 90, 2)
  point('pointermove', 300)
  point('pointerup', 300)
  const first = [...ctx.ellipse.mock.calls]
  expect(first.length).toBeGreaterThan(30)
  expect(ctx.fillRect).toHaveBeenCalled()
  click('[data-color="1"]')
  point('pointerdown')
  expect(ctx.fillStyle).toBe('#090d18')
  point('pointermove', 200, 1, {
    getCoalescedEvents: () => [
      { clientX: 200, clientY: 60, timeStamp: 34, pressure: 0.5, pointerType: 'pen' },
    ],
  })
  point('pointercancel')
  ctx.ellipse.mockClear()
  click('[data-ink="undo"]')
  expect(ctx.ellipse.mock.calls).toEqual(first)
  ctx.ellipse.mockClear()
  window.dispatchEvent(new Event('resize'))
  expect(ctx.ellipse.mock.calls).toEqual(first)
  click('[data-color="2"]')
  point('pointerdown')
  expect(ctx.fillStyle).toBe('#ffffff')
  point('pointermove', 300)
  point('pointerup', 300)
  click('[data-ink="clear"]')
  expect(button('[data-ink="undo"]').disabled).toBe(true)
  point('pointerdown')
  click('#inkMode')
  window.dispatchEvent(new Event('resize'))
  click('#inkMode')
  expect(button('[data-ink="undo"]').disabled).toBe(true)
  dispose()
})
