import { readFileSync } from 'node:fs'
import { beforeEach, expect, test, vi } from 'vitest'
import { el, setupAudio, setupInput } from '../src/controls'
import { director, shot } from '../src/director'
import { Flight, Rotor } from '../src/motion'
import { paintTitle, setupPages } from '../src/pages'

const html = readFileSync('index.html', 'utf8')
const key = (value: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: value }))
const media = (matches = false) => ({ matches, addEventListener: vi.fn() }) as unknown as MediaQueryList
const pointer = (element: Element, name: string, x: number, y: number, stamp: number, id = 3) => {
  const event = new PointerEvent(name, {
    pointerId: id,
    pointerType: 'mouse',
    bubbles: true,
    clientX: x,
    clientY: y,
  })
  Object.defineProperty(event, 'timeStamp', { value: stamp })
  element.dispatchEvent(event)
}

beforeEach(() => {
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
})

test('D01: all film cue points, including the three component lenses, are reachable in order', () => {
  expect(shot(0).position).toBe(0)
  expect(shot(23.2)).toMatchObject({ position: 7, scan: true })
  expect(shot(45)).toMatchObject({ position: 14, explode: true })
  expect([46.4, 47.9, 49.1, 51.2].map((t) => shot(t).part)).toEqual([1, 2, 3, 0])
  expect(shot(93)).toMatchObject({ position: 27, done: true, explode: false })
  let p = 0
  for (let t = 0; t <= 93; t += 0.03) {
    const frame = shot(t)
    expect(frame.position).toBeGreaterThanOrEqual(p)
    expect(frame.part).toBeLessThan(4)
    p = frame.position
  }
})

test('D02: assembly, inspection, cruising, interruption and scan have reversible states', () => {
  const rotor = new Rotor(),
    seek = vi.fn()
  const d = director(rotor, media(), vi.fn(), seek, () => 0)
  el('#explode').click()
  d.tick(100)
  expect(d.model.spread).toBeGreaterThan(0.5)
  el('#parts button:nth-child(2)').click()
  d.tick(600)
  expect(d.model.focus[0]).toBeGreaterThan(0.98)
  key('Escape')
  d.tick(600)
  expect(el('#inspector').hidden).toBe(true)
  expect(d.model.focus[0]).toBeLessThan(0.01)
  key('s')
  d.tick(600)
  expect(d.scan).toBeGreaterThan(0.98)
  key('Escape')
  expect(el('#scan').getAttribute('aria-pressed')).toBe('false')
  el('#auto').click()
  d.tick(23200)
  expect(d.cruise).toBe(true)
  expect(seek).toHaveBeenLastCalledWith(7)
  d.tick(23200)
  expect(el('#inspector h2').textContent).toBe('分段式外甲')
  d.tick(5000)
  expect(el('#inspector').hidden).toBe(true)
  d.tick(42000)
  expect(d.cruise).toBe(false)
  el('#auto').click()
  el('#stop').click()
  expect(d.cruise).toBe(false)
  d.cancel()
  d.close()
})

test('P01: chapter metadata, menu selection, overlay transitions, cyclic keys and archive continuation', async () => {
  const jump = vi.fn(),
    dialog = el<HTMLDialogElement>('#overlay')
  dialog.animate = vi.fn(() => ({ finished: Promise.resolve() }) as unknown as Animation)
  dialog.showModal = () => {
    dialog.open = true
  }
  dialog.close = () => {
    dialog.open = false
  }
  el<HTMLCanvasElement>('#core').toDataURL = () => 'data:,'
  let active = 0
  setupPages(() => active, jump, media(true))
  for (const title of ['ASTRA', 'NEXUS', 'HELIX', 'ORBIT']) {
    paintTitle(active)
    expect(el('#name').textContent).toBe(title)
    el('#read').click()
    await Promise.resolve()
    expect(el('#archive h3').textContent).toBe(title)
    expect(dialog.open).toBe(true)
    el('#records button:nth-child(2)').click()
    expect(el('#archive p').textContent).toContain('/')
    el('#records button:last-child').click()
    expect(el('#archive p').textContent).toContain('「')
    el('#continue').click()
    await Promise.resolve()
    expect(jump).toHaveBeenLastCalledWith((active + 1) % 4)
    expect(dialog.open).toBe(false)
    active++
  }
  active = 1
  el('#menu').click()
  await Promise.resolve()
  const item = el('#chapters button:last-child')
  item.focus()
  expect(el('.art img').hidden).toBe(true)
  item.click()
  await Promise.resolve()
  expect(jump).toHaveBeenLastCalledWith(3)
  el('#menu').click()
  await Promise.resolve()
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
  await Promise.resolve()
  expect(dialog.open).toBe(false)
  el('#menu').click()
  await Promise.resolve()
  el('#shot-index').scrollIntoView = vi.fn()
  el('.index-switch').click()
  expect(el('#shot-index').childElementCount).toBe(28)
  el('#shot-index button:nth-child(6)').click()
  await Promise.resolve()
  expect(jump).toHaveBeenLastCalledWith(5, true)
  key('ArrowRight')
  expect(jump).toHaveBeenLastCalledWith(2)
  key('ArrowLeft')
  expect(jump).toHaveBeenLastCalledWith(0)
  for (const [i, button] of ['#prev', '#home', '#next', '#beacon'].entries()) {
    el(button).click()
    expect(jump).toHaveBeenLastCalledWith([0, 0, 2, 3][i])
  }
})

test('C01: music state follows actual playback and handles a failed play request', async () => {
  const sound = el('#sound'),
    track = el<HTMLAudioElement>('#track')
  setupAudio()
  track.play = vi.fn(async () => {
    track.dispatchEvent(new Event('playing'))
  })
  track.pause = vi.fn(() => {
    track.dispatchEvent(new Event('pause'))
  })
  track.load = vi.fn()
  sound.click()
  expect(sound.getAttribute('aria-pressed')).toBe('true')
  Object.defineProperty(track, 'paused', { value: false, configurable: true })
  sound.click()
  expect(sound.getAttribute('aria-pressed')).toBe('false')
  Object.defineProperty(track, 'paused', { value: true })
  track.play = vi.fn(async () => {
    throw Error('no media')
  })
  sound.click()
  await Promise.resolve()
  expect(track.load).toHaveBeenCalled()
})

test('C02: cursor lags pointer, captured drag coasts, keyboard and click also rotate', () => {
  vi.stubGlobal('matchMedia', () => media(true))
  const r = new Rotor(),
    f = new Flight(),
    drag = el('#drag')
  const update = setupInput(f, r, media(), vi.fn())
  drag.setPointerCapture = vi.fn()
  Object.defineProperty(drag, 'offsetWidth', { value: 400 })
  pointer(el('#menu'), 'pointermove', 0, 0, 10)
  pointer(el('#menu'), 'pointermove', 204, 320, 28)
  update(16)
  expect(el('#cursor').classList.contains('hover')).toBe(true)
  expect(el('#cursor').style.transform).not.toContain('204px')
  expect(f.split).toBeGreaterThan(0)
  pointer(drag, 'pointerdown', 0, 0, 100)
  pointer(drag, 'pointermove', 45, 80, 112)
  pointer(drag, 'pointerup', 45, 80, 120)
  const start = r.yaw
  update(20)
  expect(r.yaw).toBeGreaterThan(start)
  window.dispatchEvent(new Event('blur'))
  expect(r.vx).toBe(0)
  drag.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  expect(r.vx).toBeLessThan(0)
  drag.click()
  expect(r.vx).toBeGreaterThan(0)
  expect(() => el('#missing')).toThrow('Missing element')
  vi.unstubAllGlobals()
})

test('C03: touch release followed by pointerleave keeps momentum; cancel clears it', () => {
  vi.stubGlobal('matchMedia', () => media(false))
  const rotor = new Rotor(),
    drag = el('#drag')
  const update = setupInput(new Flight(), rotor, media(), vi.fn())
  drag.setPointerCapture = vi.fn()
  Object.defineProperty(drag, 'offsetWidth', { value: 330 })
  const touch = (type: string, target: EventTarget, x: number) => {
    target.dispatchEvent(
      new PointerEvent(type, { pointerType: 'touch', pointerId: 7, clientX: x, bubbles: true }),
    )
  }
  touch('pointerdown', drag, 30)
  touch('pointermove', drag, 110)
  touch('pointerup', drag, 110)
  touch('pointerleave', document, 110)
  const release = rotor.yaw
  update(50)
  expect(rotor.yaw).toBeGreaterThan(release)
  touch('pointerdown', drag, 110)
  touch('pointermove', drag, 40)
  touch('pointercancel', drag, 40)
  expect(rotor.vx).toBe(0)
  vi.unstubAllGlobals()
})
