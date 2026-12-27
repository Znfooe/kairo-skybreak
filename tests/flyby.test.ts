import { expect, test } from 'vitest'
import { flyby } from '../src/flyby'

function cockpit() {
  const host = document.createElement('div')
  return { host, update: flyby(host) }
}

test('N01: the fly-by fades to both chapter boundaries, including reverse travel', () => {
  const { host, update } = cockpit()
  const opacity = (position: number) => {
    update(position, 0, 0, 0, false)
    return Number(host.style.opacity)
  }
  expect(host.style.opacity).toBe('0')
  expect([0, 0.5, 1, 1.5, 3].map(opacity)).toEqual([0, 0, 1, 0, 0])
  expect(opacity(1.499)).toBeLessThan(0.001)
  expect(opacity(1.4)).toBeGreaterThan(opacity(1.49))
  expect(opacity(0.6)).toBeGreaterThan(opacity(0.51))
  expect(opacity(0.501)).toBeLessThan(0.001)
  const midpoint = opacity(0.64)
  opacity(1.42)
  expect(opacity(0.64)).toBe(midpoint)
})

test('N02: the airspace readout tracks the dive without replacing the instruments', () => {
  const { host, update } = cockpit()
  update(1, 0, 0, 0, false)
  const altitude = host.querySelector('[data-altitude]')
  const speed = host.querySelector('[data-speed]')
  expect(host.textContent).toContain('天穹之城')
  expect(altitude?.textContent).toBe('12,600')
  const cruise = speed?.textContent
  update(1.3, 4, 0.5, -0.3, false)
  expect(Number(altitude?.textContent?.replace(',', ''))).toBeLessThan(12600)
  expect(speed?.textContent).not.toBe(cruise)
  update(1, 0, 0, 0, false)
  expect(altitude?.textContent).toBe('12,600')
  expect(speed?.textContent).toBe(cruise)
})

test('N03: reduced motion holds the instrument scene while permitting a crossfade', () => {
  const { host, update } = cockpit()
  update(1, 0, 0, 0, true)
  const still = host.innerHTML
  update(0.59, 900, 1, -1, true)
  expect(host.innerHTML).toBe(still)
  expect(Number(host.style.opacity)).toBeLessThan(1)
  update(0.59, 900, 1, -1, false)
  expect(host.innerHTML).not.toBe(still)
})
