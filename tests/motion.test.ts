import { expect, test } from 'vitest'
import { RenderBudget, advanceShot, Flight, Rotor, composition, chapterStep } from '../src/motion'

test('F01: pointer speed determines refraction and the lens returns to rest', () => {
  const slow = new Flight(),
    fast = new Flight()
  slow.point(0.2, 0.3, 5, 16)
  fast.point(0.6, -0.6, 150, 16)
  slow.tick(16)
  fast.tick(16)
  expect(fast.split).toBeGreaterThan(slow.split)
  expect(fast.x).toBeGreaterThan(0)
  expect(fast.y).toBeLessThan(0)
  for (let i = 0; i < 120; i++) fast.tick(16)
  expect(fast.split).toBe(0)
  fast.reset()
  fast.tick(1000)
  expect(fast.x).toBe(0)
})

test('F02: camera zooms, blends at the midpoint and does not jump at the title swap', () => {
  const frame = (p: number) => composition(1440, 900, p, false)
  expect(frame(0).mix).toBe(0)
  expect(frame(0.23).pilot[2]).toBeGreaterThan(frame(0).pilot[2])
  expect(frame(0.5).opacity).toBe(0)
  expect(frame(0.5).mix).toBeCloseTo(0.5)
  expect(frame(0.49999).city[2]).toBeCloseTo(frame(0.50001).city[2])
  expect(frame(1).mix).toBe(1)
  expect(frame(2)).toMatchObject({ mist: 1, reveal: 1, chapter: 2 })
  expect(chapterStep(0, -1)).toBe(3)
  expect(chapterStep(3, 1)).toBe(0)
  expect(frame(3)).toMatchObject({ space: 1, reveal: 0, approach: 1 })
})

test('F03: mobile reduced motion uses a static crop with a usable dial', () => {
  const a = composition(375, 812, 0, true)
  const b = composition(375, 812, 2, true)
  expect(a.pilot).toEqual(b.pilot)
  expect(a.city).toEqual(b.city)
  for (const p of [0.42, 1.47, 2.55]) {
    expect(composition(375, 812, p, true)).toMatchObject({ pulse: 0, roll: 0, warp: 0 })
  }
  expect(b.size).toBeLessThan(375)
  expect(b.modelY + b.size / 2).toBeLessThan(420)
})

test('F04: positive drag continues after release, independent of frame rate, then stops', () => {
  const fast = new Rotor(),
    slow = new Rotor()
  for (const r of [fast, slow]) r.drag(0.1, 0.2, 20)
  const start = fast.yaw
  for (let i = 0; i < 50; i++) fast.tick(10)
  for (let i = 0; i < 10; i++) slow.tick(50)
  expect(fast.yaw).toBeGreaterThan(start)
  expect(fast.yaw).toBeCloseTo(slow.yaw)
  expect(fast.pitch).toBeLessThan(-0.48)
  fast.tick(5000)
  fast.tick(16)
  expect(fast.vx).toBe(0)
  slow.stop()
  expect(slow.vy).toBe(0)
})

test('F05: low frame rate lowers only the backing resolution, without skipping an iris transition', () => {
  const budget = new RenderBudget()
  expect(budget.density(1280, 720, 1)).toBe(1)
  expect(budget.observe(120)).toBe(false)
  for (let i = 0; i < 5; i++) budget.observe(16)
  expect(budget.density(1280, 720, 1)).toBe(1)
  for (let i = 0; i < 16; i++) budget.observe(80)
  expect(budget.density(1280, 720, 1)).toBeLessThan(1)
  for (let i = 0; i < 250; i++) budget.observe(15)
  expect(budget.density(1280, 720, 1)).toBe(1)
  let pos = 0,
    middle = 0
  for (let i = 0; i < 32; i++) {
    pos = advanceShot(pos, 1, 125)
    if (pos > 0.355 && pos < 0.645) middle++
  }
  expect(middle).toBeGreaterThanOrEqual(2)
  expect(pos).toBe(1)
  expect(advanceShot(pos, 0, 160)).toBeGreaterThan(0.8)
})
