import { el } from './controls'
import { drawShip } from './kestrel'
import { metropolis } from './metropolis'
import { beyond } from './beyond'
import { LAST } from './chronicle'
import { ramp } from './motion'

export const destinations = [5, 11, 24]
const runway = [
  [23, 57],
  [50, 51],
  [77, 57],
]
const stars = [
  [22, 42],
  [43, 25],
  [72, 34],
  [62, 58],
  [38, 59],
]
const endings = [
  '「这里是游隼。」她冲出了最后一层云。失联三年的试飞编队，正等她补上最后一个空位。',
  '夜港的灯火沿着海岸亮起。穿黄色雨衣的孩子站在舷窗前，第一次看见了未来的自己。',
  '五颗星点连成父亲的航迹。地图背面，出现了一颗从未被命名的行星。',
  '「小星，一路顺风。」父亲的最后一段录音终于完整了。三条航线在黎明汇合，列车重新开动。',
]

export function previewRoutes() {
  const pics = ['#pilot', '#city', '#jet'].map((s) => el<HTMLImageElement>(s))
  document.querySelectorAll<HTMLCanvasElement>('#paths canvas').forEach((canvas, i) => {
    const c = canvas.getContext('2d')
    if (!c || canvas.dataset.ready) return
    canvas.width = 640
    canvas.height = 740
    if (i === 0) drawShip(c, 640, 740, 4, 0, 1, 0, pics)
    if (i === 1) metropolis(c, 11, 640, 740, 3, 0, 0, 0, pics)
    if (i === 2) beyond(c, 24, 640, 740, 6, 0, 0, 0, pics)
    canvas.dataset.ready = '1'
  })
}

export function missions(invalidate: () => void) {
  const root = el('#mission'),
    report = el('#mission-log p'),
    nodes = el('#buoys')
  const fly = el<HTMLButtonElement>('#launch'),
    back = el('#return-map'),
    finish = el('#ending')
  const map = el('#routes')
  const links = Array.from(document.querySelectorAll('#paths button'))
  const done = new Set<number>()
  const lamps = new Set<number>()
  const routeStory = el('#paths p')
  const routeIntro = routeStory.textContent
  let active = -1,
    mode = -1,
    step = 0,
    ending = -1,
    armed = false
  const put = (s: string) => {
    if (report.textContent !== s) report.textContent = s
  }
  el('#return-map').onclick = () => map.click()
  function win() {
    for (const b of nodes.querySelectorAll('button')) b.disabled = true
    done.add(mode)
    links[mode].setAttribute('data-complete', 'true')
    el('#routes b').textContent = `${done.size}/3`
    ending = done.size === 3 ? 3 : mode
    fly.hidden = true
    finish.hidden = back.hidden = false
    el('#stage').classList.toggle('burn', mode === 0)
    put(['突破音障 · M 2.7', '夜港已获准降落', '星图已连通'][mode])
    invalidate()
  }
  fly.onclick = () => {
    if (armed) win()
  }
  function drawNodes() {
    const coords = mode === 1 ? runway : stars
    for (const [j, [x, y]] of coords.entries()) {
      const marker = document.createElement('button')
      marker.style.left = `${x}%`
      marker.style.top = `${y}%`
      marker.textContent = mode === 1 ? '' : String(j + 1)
      marker.setAttribute('aria-label', (mode === 1 ? '引航灯 ' : '星标 ') + (j + 1))
      marker.setAttribute('aria-pressed', String(mode === 1 ? lamps.has(j) : j < step))
      if (mode === 2 && j > 0) {
        const wire = document.createElement('i')
        const [a, b] = coords[j - 1]
        wire.style.cssText = `left:${a}%;top:${b}%;--dx:${x - a}vw;--dy:${y - b}dvh`
        wire.classList.toggle('lit', j < step)
        nodes.append(wire)
      }
      marker.onclick = () => {
        if (mode === 1) {
          if (lamps.has(j)) lamps.delete(j)
          else lamps.add(j)
          marker.setAttribute('aria-pressed', String(lamps.has(j)))
          put(`点亮三盏引航灯　${lamps.size}/3`)
          if (lamps.size === 3) win()
        } else {
          if (j !== step) {
            put(`下一座星标　${step + 1}`)
            return
          }
          step++
          put(`依次连接星标　${step}/5`)
          if (j > 0) marker.previousElementSibling?.classList.add('lit')
          marker.setAttribute('aria-pressed', 'true')
          if (step === 5) win()
        }
        invalidate()
      }
      nodes.append(marker)
    }
  }

  return (pos: number, power: number, playing: boolean) => {
    const near = Math.round(pos)
    const n = playing ? -1 : destinations.indexOf(near)
    if (n !== mode || near !== active) {
      active = near
      mode = n
      nodes.replaceChildren()
      el('#stage').classList.remove('burn')
      root.hidden = mode < 0 && !(near === LAST && ending >= 0)
      root.dataset.route = String(mode)
      fly.hidden = mode !== 0
      back.hidden = near !== LAST
      finish.hidden = true
      back.textContent = near === LAST ? '结局与航线' : '选择航线'
      const showEnding = near === LAST && ending >= 0
      routeStory.textContent = showEnding ? endings[ending] : routeIntro
      if (showEnding) put(ending === 3 ? '最终通信' : '航线结局')
      if (mode === 1 || mode === 2) {
        if (mode === 1) lamps.clear()
        else step = 0
        put(mode === 1 ? '点亮三盏引航灯　0/3' : '依次连接星标　0/5')
        drawNodes()
      } else armed = false
    }
    if (root.hidden) return
    root.style.opacity = String(1 - ramp(0.24, 0.46, Math.abs(pos - near)))
    root.inert = Math.abs(pos - near) > 0.39
    if (mode === 0 && finish.hidden) {
      armed ||= power >= 0.92
      fly.disabled = !armed
      put(armed ? '引擎就绪' : '向右滑至满推力')
    }
  }
}
