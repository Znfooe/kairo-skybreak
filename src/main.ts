import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { el, setupAudio, setupInput } from './controls'
import { director } from './director'
import { createCore } from './core'
import { Flight, Rotor, composition, RenderBudget, advanceShot } from './motion'
import { paintTitle, setupPages, wipe } from './pages'
import { makeScene } from './stage'
import { drift } from './emulsion'
import { objectInput, readout } from './scrub'
import { layers } from './layers'
import { inkMode } from './ink'
import { reel, transport } from './reel'
import { LAST } from './chronicle'
import { missions } from './routes'
import { forge } from './kestrel'
import './scenes.css'

gsap.registerPlugin(ScrollTrigger)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const stage = el('#stage')
const scene = el<HTMLCanvasElement>('#scene')
const images = [el<HTMLImageElement>('#pilot'), el<HTMLImageElement>('#city')]
const overlay = el<HTMLDialogElement>('#overlay')

const pieces = [
  [29, 19, 13, -24],
  [31, 18, 5, 22],
  [43, 25, 8, 151],
  [39, 31, 5, 2],
  [47, 81, 16, 2],
  [41, 77, 8, 21],
  [52, 68, 6, -11],
  [89, 74, 10, -32],
  [3, 67, 16, 145],
  [2, 64, 4, 11],
  [55, 12, 7, -53],
  [24, 72, 8, -10],
]

function debris() {
  const holder = el('#flecks')
  const bits = pieces.map(([x, y, w]) => {
    const bit = document.createElement('i')
    bit.style.cssText = `left:${x}%;top:${y}%;width:${w}px`
    holder.append(bit)
    return bit
  })
  return (time: number, lens: Flight, p: number) => {
    holder.style.opacity = String(Math.max(0, 1 - p * 1.15))
    if (p > 0.9) return
    bits.forEach((bit, i) => {
      const [x, y, s, angle] = pieces[i]
      const dx = (Math.sin(i + time * 0.55) + lens.x * 1.7) * s + p * (x - 60) * s
      const dy = (Math.cos(i + time * 0.4) + lens.y * 1.4) * s + p * (y - 42) * s
      bit.style.transform = `translate3d(${dx}px,${dy}px,0) rotate(${angle + Math.sin(time * 0.72) * 30}deg) scale(${1 + p})`
    })
  }
}

function start() {
  let dirty = true,
    w = 0,
    h = 0,
    active = -1,
    position = 0,
    elapsed = 0
  let frame = composition(1, 1, 0, false)
  const lens = new Flight(),
    rotor = new Rotor()
  const invalidate = () => {
    dirty = true
  }
  const paint = makeScene(scene, el('#poster'), images, invalidate)
  const core = createCore(el('#core'))
  const update = setupInput(lens, rotor, reduce, invalidate)
  const fly = debris()
  const model = el('#model'),
    title = el('#lettering'),
    actions = el('.actions')
  const beacon = el('#beacon'),
    scope = el('#scope')
  const inspector = el('#inspector')
  const showLayers = layers(rotor, invalidate)
  const convert = forge(invalidate)
  const mission = missions(invalidate)
  const drawReel = reel([...images, el<HTMLImageElement>('#jet')])
  setupAudio()

  const budget = new RenderBudget()
  function fitBuffer() {
    const dpr = budget.density(w, h, devicePixelRatio)
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr)
    if (scene.width !== width || scene.height !== height) {
      scene.width = width
      scene.height = height
      dirty = true
    }
  }
  function resize() {
    w = stage.offsetWidth
    h = stage.offsetHeight
    fitBuffer()
    frame = composition(w, h, transport(position).lens, reduce.matches)
    model.style.cssText = `left:${frame.modelX}px;top:${frame.modelY}px;width:${frame.size}px`
    core(rotor, frame.size)
    dirty = true
  }
  resize()
  new ResizeObserver(resize).observe(stage)
  let travel: gsap.core.Tween | undefined
  const jumpMask = el<HTMLCanvasElement>('#jump')
  let paintJump: ReturnType<typeof drift> | undefined
  const cancel = () => {
    jumpMask.hidden = true
    travel?.kill()
    travel = undefined
  }
  const pin = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${Math.round(stage.offsetHeight * LAST * 0.82)}`,
    pin: true,
    invalidateOnRefresh: true,
    onUpdate: invalidate,
  })
  let cue = -1
  const handoff = () => {
    cancel()
    controller.cancel()
  }
  inkMode(handoff)
  const grip = objectInput(
    stage,
    () => position,
    () => reduce.matches,
    invalidate,
    () => {
      cancel()
      controller.stop()
    },
  )
  const controller = director(
    rotor,
    reduce,
    invalidate,
    (p) => {
      cancel()
      cue = p
      window.scrollTo(0, pin.start + ((pin.end - pin.start) * p) / LAST)
    },
    () => position,
  )

  function draw(ms: number, force = false) {
    const reduced = reduce.matches
    if (!force && document.hidden) return
    // The modal owns the same pointer. Let it settle even when the scene sleeps.
    update(ms)
    if (overlay.open && !force) return
    const animated = controller.tick(ms)
    const direct = cue >= 0 || !!travel
    const goal = cue < 0 ? pin.progress * LAST : cue
    cue = -1
    if (!reduced && !scene.hidden && budget.observe(ms)) fitBuffer()
    const next = force || reduced || direct ? goal : advanceShot(position, goal, ms)
    const changed = next !== position || dirty || animated
    if (changed) {
      position = next
      frame = composition(w, h, transport(position).lens, reduced)
      if (active !== frame.chapter) {
        active = frame.chapter
        if (active !== 2) controller.close()
        paintTitle(active)
      }
      inspector.style.opacity = actions.style.opacity = title.style.opacity = String(frame.opacity)
      title.style.transform = reduced ? '' : `translate3d(${(active - transport(position).lens) * 12}%,0,0)`
      actions.style.visibility = frame.opacity < 0.15 ? 'hidden' : 'visible'
      readout(position)
      beacon.hidden = frame.tall || position > 0.34 || scene.hidden
      const labOpacity = transport(position).hub
      model.hidden = Math.abs(position - 14) >= 1 || labOpacity < 0.001
      model.style.opacity = String(labOpacity)
      model.inert = labOpacity < 0.48
      model.style.transform = `translate(-50%,-50%) scale(${reduced ? 1 : 0.68 + labOpacity * 0.32})`
    } else if (reduced) return
    if (!reduced) elapsed += ms / 1000
    if (!jumpMask.hidden && jumpMask.style.opacity === '1') return
    const state = transport(position)
    const gesture = grip(ms)
    const influence = 1 - Math.min(1, Math.max(0, state.offset - 0.24) / 0.26)
    const handle = {
      ...gesture,
      yaw: gesture.yaw * influence,
      pitch: gesture.pitch * influence,
      hit: gesture.hit * influence,
    }
    // Lens stops at the fourth title. The surface shader still needs travel past ORBIT.
    const extra = showLayers(position / 7, reduced ? 0 : elapsed, lens, reduced, ms, controller.cruise)
    const tint = state.target + extra[1] * Math.max(0, 1 - state.target)
    if (state.a % 7 === 0 || state.b % 7 === 0 || state.a === 22 || state.a === 23)
      paint(frame, lens, reduced ? 0 : elapsed, controller.scan, [extra[0], tint, extra[2], extra[3]], handle)
    const power = convert(position, ms, controller.cruise, reduced)
    drawReel(position, w, h, reduced ? 0 : elapsed, lens, reduced, power, grip.at)
    mission(position, power, controller.cruise)
    if (controller.scan > 0) {
      scope.textContent = `SPECTRUM   //   X ${Math.round(((lens.x + 1) * w) / 2)}   Y ${Math.round(((lens.y + 1) * h) / 2)}`
    }
    fly(reduced ? 0 : elapsed, lens, reduced ? frame.chapter : state.lens)
    if (!model.hidden && (changed || rotor.vx || rotor.vy || !reduced)) {
      const assembly = controller.model
      const deployed = reduced ? assembly.spread : Math.max(assembly.spread, (1 - state.hub) * 1.42)
      core(
        rotor,
        frame.size,
        reduced ? 0 : (position - 14) * 1.65 + 0.29 * Math.sin(elapsed * 0.62) + lens.x * 0.28 + handle.yaw,
        { spread: Math.min(1, deployed), focus: assembly.focus },
        reduced ? 0 : elapsed,
      )
    }
    dirty = false
  }

  let resizeTimer = 0
  let hold: number | null = null
  function refit() {
    hold ??= position
    clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      cancel()
      ScrollTrigger.refresh()
      resize()
      if (!controller.cruise) {
        const p = hold ?? position
        window.scrollTo(0, pin.start + ((pin.end - pin.start) * p) / LAST)
        ScrollTrigger.update()
        cue = p
      }
      hold = null
      invalidate()
    }, 85)
  }
  window.addEventListener('resize', refit)
  window.visualViewport?.addEventListener('resize', refit)
  window.addEventListener('wheel', cancel, { passive: true })
  window.addEventListener('touchstart', cancel, { passive: true })
  function jump(index: number, exact = false) {
    index = exact ? index : index * 7
    cancel()
    controller.cancel()
    const y = pin.start + ((pin.end - pin.start) * index) / LAST
    if (reduce.matches) {
      window.scrollTo(0, y)
      ScrollTrigger.update()
      invalidate()
      draw(0, true)
    } else {
      const start = scrollY
      const pos = { y: start }
      const distance = Math.abs(index - position)
      const warp = distance > 3 && Math.abs(y - start) > 1
      if (warp) {
        jumpMask.hidden = false
        jumpMask.style.opacity = '0'
      }
      travel = gsap.to(pos, {
        y,
        duration: Math.min(1.72, 0.86 * Math.sqrt(Math.max(1, distance))),
        onComplete: () => {
          jumpMask.hidden = true
          travel = undefined
        },
        ease: 'power1.inOut',
        onUpdate: () => {
          window.scrollTo(0, pos.y)
          if (warp) {
            const t = (pos.y - start) / (y - start)
            const radius = Math.min(1, Math.min(t, 1 - t) * distance * 1.4)
            jumpMask.style.opacity = String(radius)
            paintJump ??= drift(jumpMask)
            paintJump(t, index, Math.sign(y - start))
          }
        },
      })
    }
  }
  setupPages(() => active, jump, reduce)
  el('#ending').onclick = () => jump(LAST, true)
  ScrollTrigger.refresh()
  const initial = Number(new URLSearchParams(location.search).get('shot'))
  if (Number.isInteger(initial) && initial >= 1 && initial <= LAST + 1) {
    cue = initial - 1
    window.scrollTo(0, pin.start + ((pin.end - pin.start) * cue) / LAST)
    ScrollTrigger.update()
  }
  draw(0, true)
  gsap.ticker.add((_, dt) => draw(Math.min(160, dt)))
}

async function boot() {
  const loader = el('#loader')
  const line = el('.loading-line div')
  const percent = el('#percent')
  stage.inert = true
  let ready = 0
  const loading = { progress: 0 }
  const show = () => {
    line.style.transform = `scaleX(${loading.progress / 100})`
    percent.textContent = `${Math.round(loading.progress)}%`
  }
  const requests = [
    ...images.map((image) => image.decode?.()),
    document.fonts?.ready,
    el<HTMLImageElement>('#jet').decode?.(),
  ]
  const pending = requests.map(async (request) => {
    try {
      await request
    } catch {
      /* A failed image is handled by the CSS fallback. */
    }
    ready += 1
    if (ready <= requests.length)
      gsap.to(loading, {
        progress: (ready * 78) / requests.length,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: show,
      })
  })
  try {
    await Promise.race([Promise.all(pending), new Promise((resolve) => setTimeout(resolve, 8000))])
    ready = requests.length
    start()
    await gsap.to(loading, {
      progress: 100,
      duration: reduce.matches ? 0.15 : 0.54,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: show,
    })
    await wipe(loader, false, reduce.matches)
  } finally {
    stage.inert = false
    loader.remove()
  }
}

void boot()
