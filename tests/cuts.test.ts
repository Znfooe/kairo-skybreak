import { afterEach, expect, test, vi } from 'vitest'
import { LAST } from '../src/chronicle'
import { composePlate, cutFor, matte, techniques } from '../src/cuts'

afterEach(() => {
  delete document.documentElement.dataset.cutStyle
})

test('C01: the 27 edits follow the story, not an index modulo or a time-based shuffle', () => {
  const cues = Array.from({ length: LAST }, (_, i) => cutFor(i))
  expect(new Set(cues.map((c) => c.mode)).size).toBeGreaterThanOrEqual(16)
  expect(new Set(cues.map((c) => JSON.stringify(c))).size).toBe(27)
  expect(cues[3].mode).toBe(techniques.tear)
  expect(cues[5].mode).toBe(techniques.whip)
  expect(cues[18].mode).toBe(techniques.ripple)
  expect(cues[25].mode).toBe(techniques.eclipse)
  for (let i = LAST - 1; i >= 0; i--) {
    expect(cutFor(i)).toBe(cues[i])
    expect(cues[i].mode).not.toBe(cues[i + 1]?.mode)
  }
  expect(cutFor(0, 'invalid')).toBe(cues[0])
  expect(cutFor(LAST).mode).toBe(techniques.fade)
})

test('C02: styles change the framing and matte, never the endpoints; no motion means no transforms', () => {
  const plate = { translate: vi.fn(), rotate: vi.fn(), scale: vi.fn() }
  const plot = (i: number, p: number, reverse: boolean) =>
    composePlate(plate as unknown as CanvasRenderingContext2D, cutFor(i), p, reverse, 900, 640)
  for (const style of ['director', 'cinema', 'print', 'fade']) {
    document.documentElement.dataset.cutStyle = style
    const schemes = new Set<number>()
    for (let i = 0; i < LAST; i++) {
      const c = cutFor(i)
      schemes.add(c.mode)
      for (const x of [-0.48, -0.1, 0.39])
        for (const y of [-0.37, 0.27]) {
          const value = matte(c, x, y, -0.23, 0.16)
          expect(value).toBeGreaterThanOrEqual(0)
          expect(value).toBeLessThanOrEqual(1)
        }
      plot(i, 0, false)
      plot(i, 1, true)
    }
    expect(plate.translate).not.toHaveBeenCalled()
    expect(schemes.size).toBeGreaterThanOrEqual(style === 'fade' ? 1 : 5)
    for (let i = 0; i < LAST; i++) for (const reverse of [false, true]) plot(i, 0.55, reverse)
    if (style === 'fade') expect(plate.translate).not.toHaveBeenCalled()
    else expect(plate.translate).toHaveBeenCalled()
    expect(plate.scale.mock.calls.flat().every((v) => Number.isFinite(v) && v >= 1)).toBe(true)
    vi.clearAllMocks()
  }
  expect(cutFor(14).mode).toBe(techniques.fade)
})
