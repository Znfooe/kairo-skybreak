import { readFileSync } from 'node:fs'
import { test, expect, vi } from 'vitest'

const stubs = vi.hoisted(() => ({
  input: vi.fn(),
  tween: vi.fn(),
  ticker: vi.fn(),
  bind: vi.fn(),
  trigger: vi.fn(),
  cue: vi.fn(),
  pin: { progress: 0, start: 0, end: 3000, getTween: vi.fn() },
  draw: vi.fn(),
  core: vi.fn(),
  paintTitle: vi.fn(),
  media: { matches: false },
  close: vi.fn(),
}))
vi.mock('gsap', () => ({
  default: { registerPlugin: vi.fn(), to: stubs.tween, ticker: { add: stubs.ticker } },
}))
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: stubs.trigger,
    refresh: vi.fn(),
    update: vi.fn(),
    snapDirectional: () => Math.round,
  },
}))
vi.mock('../src/pages', () => ({ setupPages: stubs.bind, wipe: vi.fn(), paintTitle: stubs.paintTitle }))
vi.mock('../src/stage', () => ({ makeScene: () => stubs.draw }))
vi.mock('../src/core', () => ({ createCore: () => stubs.core }))
vi.mock('../src/director', () => ({ director: stubs.cue }))
vi.mock('../src/controls', () => ({
  setupInput: () => stubs.input,
  setupAudio: vi.fn(),
  el: (q: string) => document.querySelector(q),
}))

test('B01: bootstrap tolerates a missing texture, unlocks and dispatches frame updates to each viewport layer', async () => {
  document.body.innerHTML = new DOMParser().parseFromString(
    readFileSync('index.html', 'utf8'),
    'text/html',
  ).body.innerHTML
  const stage = document.getElementById('stage') as HTMLElement
  Object.defineProperties(stage, { offsetWidth: { value: 1280 }, offsetHeight: { value: 720 } })
  document.querySelectorAll('img').forEach((img, i) => {
    img.decode = async () => {
      if (i === 1) throw Error('offline')
    }
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
    },
  )
  vi.stubGlobal('matchMedia', () => stubs.media)
  vi.stubGlobal(
    'scrollTo',
    vi.fn((_: number, y: number) => {
      stubs.pin.progress = y / 3000
    }),
  )
  stubs.trigger.mockReturnValue(stubs.pin)
  stubs.cue.mockReturnValue({ scan: 1, close: stubs.close, cancel: vi.fn(), tick: vi.fn() })
  stubs.tween.mockImplementation((target, options) => {
    Object.assign(target, options)
    options.onUpdate()
    return { kill: vi.fn() }
  })
  await import('../src/main')
  await vi.waitFor(() => expect(document.getElementById('loader')).toBeNull())
  expect(stage.inert).toBe(false)
  const trigger = stubs.trigger.mock.calls[0][0]
  expect(trigger.pin).toBe(true)
  expect(trigger.end()).toBe('+=2700')
  expect(trigger.snap.snapTo(0.77)).toBe(1)
  const [chapter, jump] = stubs.bind.mock.calls[0]
  const tick = stubs.ticker.mock.calls[0][0]
  expect(chapter()).toBe(0)
  const dialog = document.querySelector('dialog') as HTMLDialogElement
  dialog.open = true
  stubs.input.mockClear()
  const paints = stubs.draw.mock.calls.length
  for (let i = 0; i < 32; i++) tick(0, 16)
  expect(stubs.input).toHaveBeenCalledTimes(32)
  expect(stubs.draw).toHaveBeenCalledTimes(paints)
  dialog.open = false
  // After completing a native scroll snap GSAP uses 0, not always undefined.
  stubs.pin.getTween.mockReturnValue(0)
  jump(1)
  stubs.tween.mock.calls.at(-1)?.[1].onComplete()
  for (let i = 0; i < 24; i++) tick(0, 40)
  expect(stubs.paintTitle).toHaveBeenLastCalledWith(1)
  stubs.media.matches = true
  jump(2)
  expect(stubs.paintTitle).toHaveBeenLastCalledWith(2)
  expect(stubs.core.mock.calls.length).toBeGreaterThan(1)
  const count = stubs.draw.mock.calls.length
  tick(0, 16)
  expect(stubs.draw).toHaveBeenCalledTimes(count)
  const [, , invalidate, seek, active] = stubs.cue.mock.calls[0]
  expect(active()).toBe(2)
  const kill = vi.fn()
  stubs.pin.getTween.mockReturnValue({ kill })
  seek(3)
  expect(kill).toHaveBeenCalledOnce()
  invalidate()
  tick(0, 16)
  expect(stubs.paintTitle).toHaveBeenLastCalledWith(3)
  expect(stubs.draw.mock.calls.at(-1)?.[0].space).toBe(1)
  vi.unstubAllGlobals()
})
