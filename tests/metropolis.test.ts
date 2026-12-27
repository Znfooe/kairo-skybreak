import { expect, test } from 'vitest'
import { metropolis } from '../src/metropolis'

test.each([8, 9, 10, 11, 12, 13])(
  'city shot %i paints both orientations without leaking transforms',
  (index) => {
    const image = new Image()
    Object.defineProperties(image, { naturalWidth: { value: 1672 }, naturalHeight: { value: 941 } })
    for (const [w, h, u, assets] of [
      [1280, 720, 0, [image, image]],
      [375, 810, -0.45, []],
      [690, 490, 0.8, [image, image]],
    ] as const) {
      let depth = 0,
        strokes = 0
      const ctx = new Proxy(
        {},
        {
          get(_, name) {
            return (...args: unknown[]) => {
              if (name === 'save') depth++
              if (name === 'restore') depth--
              if (name === 'fill' || name === 'fillRect' || name === 'stroke') strokes++
              if (args.some((v) => typeof v === 'number' && !Number.isFinite(v))) throw Error(String(name))
              return { addColorStop() {} }
            }
          },
        },
      ) as CanvasRenderingContext2D
      metropolis(ctx, index, w, h, 12.8, u, -0.8, 0.6, [...assets])
      expect(depth).toBe(0)
      expect(strokes).toBeGreaterThan(15)
    }
  },
)

test.each([9, 12, 13])('shot %i animates the jet and preserves stationary reduced-motion frames', (index) => {
  const plane = new Image()
  Object.defineProperties(plane, { naturalWidth: { value: 1280 }, naturalHeight: { value: 1280 } })
  const poses: number[][] = []
  let position: number[] = []
  const c = new Proxy(
    {},
    {
      get(_, key) {
        return (...args: unknown[]) => {
          if (key === 'translate') position = args as number[]
          if (key === 'drawImage' && args[0] === plane) poses.push(position)
          return { addColorStop() {} }
        }
      },
    },
  ) as CanvasRenderingContext2D
  function frame(t: number, mx: number, w = 1440, h = 900) {
    poses.length = 0
    metropolis(c, index, w, h, t, 0, mx, 0.2, [new Image(), new Image(), plane])
    return [...poses]
  }
  const still = frame(0, 0)
  expect(still.length).toBe(index === 12 ? 4 : 1)
  expect(frame(0, 0)).toEqual(still)
  expect(frame(5, 0.4)).not.toEqual(still)
  expect(frame(5.03, -0.2, 390, 840)).toHaveLength(still.length)
})
