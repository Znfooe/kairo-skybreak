import { el } from './controls'
import { ramp, type Rotor } from './motion'
import type { Assembly } from './core'

const parts = [
  ['结构分解', '选择部件查看特写，拖动可改变观测角度。'],
  ['分段式外甲', '十二组装甲独立展开，释放引擎余热。'],
  ['双轴转环', '两道交错的转环抵消飞行中的惯性偏移。'],
  ['能量内核', '晶格中储存的恒星能量为整座城市供电。'],
]

export function shot(seconds: number) {
  return {
    position: ramp(1.8, 5.8, seconds) + ramp(7.4, 11.4, seconds) + ramp(20, 24.3, seconds),
    explode: seconds >= 12.5 && seconds < 19,
    part: seconds < 14.2 || seconds >= 18.4 ? 0 : 1 + Math.floor((seconds - 14.2) / 1.4),
    scan: seconds >= 5.9 && seconds < 7.3,
    done: seconds >= 27,
  }
}

export function director(
  rotor: Rotor,
  reduce: MediaQueryList,
  repaint: () => void,
  seek: (position: number) => void,
  current: () => number,
) {
  const stage = el('#stage')
  const panel = el('#inspector')
  const split = el('#explode')
  const scan = el('#scan')
  const cinema = el('#cinema')
  const timeline = el('#timeline')
  const timelineButton = el('#auto')
  const partButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#parts button'))
  const model: Assembly = { spread: 0, focus: [0, 0, 0] }
  let mode = false,
    selected = 0,
    seconds = -1,
    manual = false,
    spectral = false,
    amount = 0

  function vision(on: boolean) {
    spectral = on
    scan.setAttribute('aria-pressed', String(on))
    stage.classList.toggle('spectral', on)
    repaint()
  }
  function inspect(open: boolean, part = 0) {
    if (mode === open && selected === part) return
    mode = open
    selected = part
    panel.hidden = !open
    el('#lettering').hidden = el('#read').hidden = open
    split.setAttribute('aria-expanded', String(open))
    el('#explode span:last-child').textContent = open ? '重新组装' : '拆解核心'
    el('#inspector h2').textContent = parts[part][0]
    el('#explain').textContent = parts[part][1]
    partButtons.forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(i === part))
    })
    repaint()
  }
  function stop() {
    if (seconds < 0) return
    seconds = -1
    const focused = document.activeElement === el('#stop')
    cinema.hidden = true
    stage.classList.remove('cruising')
    vision(manual)
    inspect(false)
    if (focused) el('#scroll').focus({ preventScroll: true })
  }
  function cancel() {
    stop()
    inspect(false)
  }
  timelineButton.onclick = () => {
    seconds = current() === 1 ? 5.8 : 0
    cinema.hidden = false
    el('#stop').focus({ preventScroll: true })
    stage.classList.add('cruising')
    rotor.stop()
    seek(seconds ? 1 : 0)
    repaint()
  }
  scan.onclick = () => {
    stop()
    manual = !manual
    vision(manual)
  }
  split.onclick = () => {
    stop()
    inspect(!mode)
  }
  partButtons.forEach((btn, i) => {
    btn.onclick = () => inspect(true, i)
  })
  el('#stop').onclick = stop
  for (const selector of ['#read', '#menu', '#drag']) {
    el(selector).addEventListener('pointerdown', stop)
    el(selector).addEventListener('click', stop)
  }
  window.addEventListener('wheel', stop, { passive: true })
  window.addEventListener('touchmove', stop, { passive: true })
  window.addEventListener('keydown', (e) => {
    if (el<HTMLDialogElement>('#overlay').open || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape') {
      if (seconds >= 0 || mode) cancel()
      else if (manual) scan.click()
    }
    if (e.key.toLowerCase() === 's' && !e.repeat) scan.click()
    if (['ArrowDown', 'ArrowUp', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) stop()
  })

  function tick(ms: number) {
    if (seconds >= 0) {
      seconds += ms * 0.001
      const shotFrame = shot(seconds)
      seek(shotFrame.position)
      if (shotFrame.scan !== spectral) vision(shotFrame.scan)
      if (shotFrame.position === 2) {
        inspect(shotFrame.explode, shotFrame.part)
        if (!reduce.matches) rotor.yaw += ms * 0.00052
      }
      timeline.style.transform = `scaleX(${seconds / 27})`
      if (shotFrame.done) stop()
    }
    const fade = (a: number, b: number) => {
      if (reduce.matches || Math.abs(a - b) < 0.001) return b
      return b + (a - b) * Math.exp(-ms / 82)
    }
    const old = amount
    amount = fade(amount, +spectral)
    if (old !== amount) repaint()
    model.spread = fade(model.spread, +mode)
    let changed = model.spread !== +mode
    model.focus.forEach((value, i) => {
      const target = +(selected === i + 1)
      model.focus[i] = fade(value, target)
      if (value !== model.focus[i]) changed = true
    })
    return changed || seconds >= 0
  }
  return {
    tick,
    model,
    cancel,
    close: () => inspect(false),
    get cruise() {
      return seconds >= 0
    },
    get scan() {
      return amount
    },
  }
}
