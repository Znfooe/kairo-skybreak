import { readFileSync } from 'node:fs'
import { beforeEach, afterEach, test, expect, vi } from 'vitest'
import { Flight, Rotor, advanceShot } from '../src/motion'
import { el } from '../src/controls'
import { forge } from '../src/kestrel'
import { foundry } from '../src/foundry'
import { missions, previewRoutes } from '../src/routes'
import { reel, transport } from '../src/reel'
import { setupPages } from '../src/pages'
import { layers } from '../src/layers'
import { objectInput } from '../src/scrub'
import { story, LAST } from '../src/chronicle'

const html = readFileSync('index.html', 'utf8')
const pointer = (target: Element, type: string, x: number, y = 0, kind = 'mouse') => {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerType: kind, pointerId: 4 }),
  )
}
const key = (selector: string, k: string) =>
  el(selector).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
beforeEach(() => {
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  const stage = el('#stage')
  Object.defineProperties(stage, { offsetWidth: { value: 1000 }, offsetHeight: { value: 800 } })
  stage.setPointerCapture = vi.fn()
  for (const pic of document.images) {
    Object.defineProperties(pic, { naturalWidth: { value: 1672 }, naturalHeight: { value: 941 } })
  }
})
afterEach(() => vi.restoreAllMocks())

function canvas() {
  let balance = 0,
    paths = 0
  const fake = new Proxy(
    {
      save() {
        balance++
      },
      restore() {
        balance--
      },
      measureText() {
        return { width: 50 }
      },
      getTransform() {
        return { a: 1, b: 0, c: 0, d: 1 }
      },
      createLinearGradient() {
        return { addColorStop() {} }
      },
      createRadialGradient() {
        return { addColorStop() {} }
      },
      arc(_x: number, _y: number, r: number) {
        if (r < 0) throw Error('negative radius')
      },
    },
    {
      get(target, key) {
        return (
          Reflect.get(target, key) ??
          ((...args: unknown[]) => {
            if (args.some((v) => typeof v === 'number' && !Number.isFinite(v))) throw Error(String(key))
            if (key === 'stroke') paths++
          })
        )
      },
    },
  ) as unknown as CanvasRenderingContext2D
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind) =>
    kind === '2d' ? fake : null,
  )
  return () => ({ balance, paths })
}

test('E01: 28 distinct beats; every chapter, shot and midpoint can be scrubbed backwards', () => {
  const stats = canvas()
  expect(new Set(story.map((s) => s[1])).size).toBe(28)
  const draw = reel(['#pilot', '#city', '#jet'].map((q) => el<HTMLImageElement>(q)))
  const mouse = new Flight()
  for (const p of [0, 0.1, 0.5, 0.96, 1, 5, 6, 13.9, 14, 15, 21, 22.5, 27]) {
    expect(Math.abs(advanceShot(0, p, 140))).toBeLessThanOrEqual(0.11)
    expect(Math.abs(advanceShot(p, 0, 140) - p)).toBeLessThan(0.111)
    expect(advanceShot(p, p + 0.0001, 1)).toBeCloseTo(p + 0.0001)
  }
  for (let i = LAST; i >= 0; i--) {
    const frame = transport(i)
    expect(frame.near).toBe(i)
    expect(frame.hub).toBe(i % 7 === 0 ? 1 : 0)
    draw(i, 1280, 720, 7, mouse, false, 1)
    expect(el('#stage').dataset.shot).toBe(String(i + 1))
    expect(el('.bottom').textContent?.trim()).toBe('滚轮推进')
    expect(el('.bottom').querySelectorAll('svg')).toHaveLength(1)
    expect(
      document.querySelector('#subtitle,#action-hint,#scrub,#current,.meter,.counter,#hint,#timeline'),
    ).toBeNull()
    expect(el('.hero').inert).toBe(i % 7 !== 0)
    if (i === 0) break
    for (const p of [i - 0.5, i - 0.8]) {
      draw(p, 375, 812, 2, mouse, false, 0.41)
      draw(p, 600, 400, 0, mouse, true, 0)
    }
    expect(stats().balance).toBe(0)
  }
  expect(stats().paths).toBeGreaterThan(100)
  expect(transport(4.9996).a).toBe(5)
  expect(transport(5.025).a).toBe(5)
  expect(transport(22.5).target).toBeCloseTo(1.5)
})
test('E02: pointer input spins a local object and cannot move the timeline', () => {
  const stage = el('#stage')
  const hint = el('#scroll')
  let now = 18
  const stop = vi.fn()
  const update = objectInput(
    stage,
    () => now,
    () => false,
    vi.fn(),
    stop,
  )
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  pointer(hint, 'pointerdown', 99)
  pointer(hint, 'pointermove', 666)
  pointer(hint, 'pointerup', 666)
  expect(stop).not.toHaveBeenCalled()
  pointer(stage, 'pointerdown', 355, 234)
  pointer(stage, 'pointermove', 615, 344)
  const grasp = update(16)
  expect(grasp.held).toBe(true)
  const angle = grasp.yaw
  expect(angle).toBeGreaterThan(1)
  expect(grasp.pitch).not.toBe(0)
  pointer(stage, 'pointerup', 615, 344)
  expect(update(45).yaw).toBeGreaterThan(angle)
  pointer(stage, 'pointerdown', 100, 150)
  pointer(stage, 'pointerup', 100, 150)
  expect(update(10).hit).toBeGreaterThan(0.9)
  expect(update(1200).hit).toBe(0)
  pointer(stage, 'pointerdown', 50, 55)
  pointer(stage, 'lostpointercapture', 50, 55)
  expect(update(16).held).toBe(false)
  now = 17
  expect(update(16).yaw).toBe(0)
  now = 0
  update(16)
  el('#beacon').click()
  expect(update(16).yaw).toBeGreaterThan(0)
  pointer(stage, 'pointerdown', 200, 300)
  window.dispatchEvent(new Event('blur'))
  expect(update(16).held).toBe(false)
  expect(scroll).not.toHaveBeenCalled()
  expect(hint.textContent?.trim()).toBe('滚轮推进')
})
test('E08: reversing through a blend preserves both poses and the original toss clock', () => {
  const stage = el('#stage')
  let pos = 18.499
  const input = objectInput(
    stage,
    () => pos,
    () => false,
    vi.fn(),
    vi.fn(),
  )
  pointer(stage, 'pointerdown', 130, 100)
  pointer(stage, 'pointermove', 390, 185)
  const held = input(16)
  pos = 18.501
  expect(input(16)).toEqual({ yaw: 0, pitch: 0, held: false, hit: 0 })
  expect(stage.dataset.grabbed).toBe('false')
  pos = 18.499
  expect(input(16)).toEqual({ ...held, held: false })
  pointer(stage, 'pointerdown', 160, 180)
  pointer(stage, 'pointerup', 160, 180)
  const coin = input(125)
  pos = 18.501
  input(125)
  expect(input.at(18)).toEqual({ ...coin, hit: 0.75 })
  pointer(stage, 'pointerdown', 220, 130)
  pointer(stage, 'pointermove', 100, 180)
  const network = input(125)
  pos = 18.499
  expect(input(125)).toEqual({ ...coin, hit: 0.5 })
  expect(input.at(19)).toEqual({ ...network, held: false })
  expect(input(700)).toEqual({ ...coin, hit: 0 })
})
test('E03: three different routes compose the fourth ending; flight assembly works with touch and keyboard', () => {
  canvas()
  previewRoutes()
  expect(document.querySelectorAll('#paths canvas[data-ready]').length).toBe(3)
  const f = forge(vi.fn())
  const m = missions(vi.fn())
  const pad = el('#forge')
  f(5, 16, false, false)
  pointer(pad, 'pointerdown', 5, 0, 'touch')
  expect(f(5, 16, false, true)).toBe(0)
  pointer(pad, 'pointermove', innerWidth)
  const part = f(5, 16, false, false)
  expect(part).toBeGreaterThan(0)
  expect(part).toBeLessThan(1)
  key('#forge', 'End')
  expect(f(5, 100, false, true)).toBe(1)
  m(5, 0, false)
  expect(el<HTMLButtonElement>('#launch').disabled).toBe(true)
  m(5, 1, false)
  el('#launch').click()
  expect(el('#routes b').textContent).toBe('1/3')
  m(27, 0, false)
  expect(el('#paths p').textContent).toContain('试飞编队')
  m(11, 0, false)
  expect(el('#paths p').textContent).toContain('每条航线')
  expect(el('#return-map').textContent).toBe('选择航线')
  el('#buoys button').click()
  el('#buoys button').click()
  document.querySelectorAll<HTMLButtonElement>('#buoys button').forEach((button) => {
    button.click()
  })
  expect(el('#routes b').textContent).toBe('2/3')
  el('#buoys button').click()
  expect(el('#mission-log p').textContent).toBe('夜港已获准降落')
  expect(el('#paths p').textContent).not.toContain('试飞编队')
  expect(el('#buoys button').getAttribute('aria-pressed')).toBe('true')
  m(24, 0, false)
  el('#buoys button:last-child').click()
  expect(el('#mission-log p').textContent).toContain('下一座')
  document.querySelectorAll<HTMLButtonElement>('#buoys button').forEach((button) => {
    button.click()
  })
  expect(el('#routes b').textContent).toBe('3/3')
  el('#buoys button').click()
  expect(el('#mission-log p').textContent).toBe('星图已连通')
  expect(document.querySelectorAll('#buoys i.lit').length).toBe(4)
  m(27, 0, false)
  expect(el('#mission-log p').textContent).toBe('最终通信')
  expect(el('#paths p').textContent).toContain('最后一段录音')
  expect(el('#return-map').textContent).toBe('结局与航线')
  el('#return-map').click()
  m(5, 1, true)
  expect(el('#mission').hidden).toBe(true)
})
test.each([
  [11, '夜港的灯火'],
  [24, '父亲的航迹'],
] as const)('E06: independent ending for route %i', (pos, expected) => {
  const m = missions(vi.fn())
  m(pos, 0, false)
  const markers = document.querySelectorAll<HTMLButtonElement>('#buoys button')
  for (const item of markers) item.click()
  expect([...markers].every((b) => b.disabled)).toBe(true)
  m(27, 0, false)
  expect(el('#paths p').textContent).toContain(expected)
  m(pos, 0, false)
  expect(el<HTMLButtonElement>('#buoys button').disabled).toBe(false)
})
test('E04: planet palette interpolation, passive scroll hint and route menu', async () => {
  canvas()
  const render = layers(new Rotor(), vi.fn())
  const mouse = new Flight()
  el('#worlds button:last-child').click()
  expect(render(3, 1, mouse, false, 50, false)[1]).toBeGreaterThan(0)
  expect(render(3, 1, mouse, true, 50, false)[1]).toBe(2)
  expect(render(2, 1, mouse, true, 50, true)[1]).toBe(0)
  for (const p of [0.5, 1.5, 2.5]) expect(render(p, 1, mouse, false, 50, false)[2]).toBe(1)
  document.documentElement.dataset.cutStyle = 'fade'
  expect(render(3, 1, mouse, false, 50, false)[2]).toBe(0)
  document.documentElement.dataset.cutStyle = 'print'
  expect(render(3, 1, mouse, false, 50, false)[2]).toBe(2)
  delete document.documentElement.dataset.cutStyle
  const dialog = el<HTMLDialogElement>('#overlay')
  dialog.animate = () => ({ finished: Promise.resolve() }) as unknown as Animation
  dialog.showModal = () => {
    dialog.open = true
  }
  dialog.close = () => {
    dialog.open = false
  }
  const jump = vi.fn()
  setupPages(() => 0, jump, { matches: false } as MediaQueryList)
  el('#scroll').click()
  expect(jump).not.toHaveBeenCalled()
  el('#routes').click()
  await Promise.resolve()
  expect(el('#paths').hidden).toBe(false)
  el('#paths button:nth-child(2)').click()
  await Promise.resolve()
  expect(jump).toHaveBeenLastCalledWith(11, true)
  expect(dialog.open).toBe(false)
  expect(dialog.classList.contains('routing')).toBe(false)
})

test('E05: lathed alloy uses finite mesh positions, four depth groups and handles context loss', () => {
  const draw = vi.fn()
  let canvas: HTMLCanvasElement | undefined
  const gl = new Proxy(
    {
      createProgram: () => ({}),
      createShader: () => ({}),
      getProgramParameter: () => true,
      drawElements: draw,
      bufferData(_target: number, b: Float32Array) {
        expect(b.every(Number.isFinite)).toBe(true)
      },
    },
    {
      get(o, k) {
        return Reflect.get(o, k) ?? (() => {})
      },
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    canvas = this
    return gl as unknown as WebGL2RenderingContext
  })
  const generate = foundry()
  const state = { focus: [0, 0, 0], spread: 0 }
  expect(generate?.(700, 1, 1, state, 30)?.width).toBe(700)
  expect(draw).toHaveBeenCalledTimes(4)
  state.focus[2] = 1
  generate?.(700, 2, 1, state, 50)
  expect(draw).toHaveBeenCalledTimes(5)
  canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
  expect(generate?.(500, 1, 1, state, 0)).toBeUndefined()
})
