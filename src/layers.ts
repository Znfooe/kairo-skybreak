import { flyby } from './flyby'
import { el } from './controls'
import { ramp, type Rotor, type Flight } from './motion'

const systems = [
  ['赤曜星', '环带中藏着一万座漂流的太空港。'],
  ['冰海星', '冻住的风暴在双极之间长出九道冰环。'],
  ['零号视界', '没有回波。银河在这里弯成一枚光圈。'],
]

export function layers(rotor: Rotor, invalidate: () => void) {
  const city = flyby(el('#flyby'))
  const lab = el('#lab')
  const worlds = Array.from(document.querySelectorAll<HTMLButtonElement>('#worlds button'))
  const angles = document.querySelectorAll('#lab .readouts b')
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.bridge > div'))
  let selected = 0,
    world = 0,
    last = 0,
    kick = 0
  function select(i: number) {
    selected = i
    worlds.forEach((btn, n) => {
      btn.setAttribute('aria-pressed', String(n === selected))
    })
    el('#cosmos h3').textContent = systems[i][0]
    el('#cosmos p').textContent = systems[i][1]
    invalidate()
  }
  worlds.forEach((btn, i) => {
    btn.onclick = () => select(i)
  })
  return (p: number, time: number, mouse: Flight, reduced: boolean, ms: number, playing: boolean) => {
    city(p, time, mouse.x, mouse.y, reduced)
    el('#tag').style.opacity = String(1 - ramp(0.02, 0.12, p))
    const opacity = 1 - ramp(0.17, 0.46, Math.abs(p - 2))
    lab.style.opacity = String(opacity)
    if (opacity > 0) {
      angles[0].textContent = `${Math.round((rotor.yaw * 180) / Math.PI) % 360}°`
      angles[1].textContent = `${Math.round((rotor.pitch * 180) / Math.PI) % 360}°`
    }
    cards.forEach((item, i) => {
      const delta = p - i - 0.5
      const strength = 1 - ramp(0.04, 0.2, Math.abs(delta))
      item.style.opacity = String(strength)
      item.style.transform = reduced ? '' : `translate(-50%,-50%) scale(${1 + delta * 0.78})`
      if (strength > 0) {
        const meter = item.querySelector('strong')
        if (meter)
          meter.textContent =
            i === 0
              ? String(Math.round(100 * ramp(0.31, 0.56, p)))
              : ((i === 1 ? 1 : 4) + ramp(-0.2, 0.2, delta) * 7).toFixed(2)
      }
    })
    const change = Math.min(1, (Math.abs(p - last) * 650) / Math.max(8, ms))
    last = p
    kick = reduced ? 0 : Math.max(change, kick * Math.exp(-ms / 95))
    const next = playing ? 0 : selected
    world = reduced || Math.abs(world - next) < 0.001 ? next : next + (world - next) * Math.exp(-ms / 100)
    return [p, world, kick, time] as const
  }
}
