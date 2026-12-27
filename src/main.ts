import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { el, setupAudio, setupInput } from './controls'
import { director } from './director'
import { createCore } from './core'
import { Flight, Rotor, composition, RenderBudget, advanceShot } from './motion'
import { paintTitle, setupPages, wipe } from './pages'
import { makeScene } from './stage'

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
  const bar = el('.track span')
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
    frame = composition(w, h, position, reduce.matches)
    model.style.cssText = `left:${frame.modelX}px;top:${frame.modelY}px;width:${frame.size}px`
    core(rotor, frame.size)
    dirty = true
  }
  resize()
  new ResizeObserver(resize).observe(stage)
  let travel: gsap.core.Tween | undefined
  const cancel = () => {
    travel?.kill()
    travel = undefined
  }
  const snap = ScrollTrigger.snapDirectional(1 / 3)
  const pin = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${Math.round(stage.offsetHeight * 3.75)}`,
    pin: true,
    invalidateOnRefresh: true,
    onUpdate: invalidate,
    snap: {
      snapTo: (value: number, trigger?: ScrollTrigger) =>
        controller.cruise || travel ? value : snap(value, trigger?.direction ?? 0),
      delay: 0.24,
      inertia: false,
      duration: { min: 0.18, max: 0.38 },
      ease: 'power2.out',
    },
  })

  function stopSnap() {
    // ScrollTrigger clears a completed tween with a numeric sentinel.
    const tween = pin.getTween(true)
    if (tween) tween.kill()
  }
  let cue = -1
  const controller = director(
    rotor,
    reduce,
    invalidate,
    (p) => {
      cancel()
      stopSnap()
      cue = p
      window.scrollTo(0, pin.start + ((pin.end - pin.start) * p) / 3)
    },
    () => active,
  )

  function draw(ms: number, force = false) {
    const reduced = reduce.matches
    if (!force && document.hidden) return
    // The modal owns the same pointer. Let it settle even when the scene sleeps.
    update(ms)
    if (overlay.open && !force) return
    const animated = controller.tick(ms)
    const goal = cue < 0 ? pin.progress * 3 : cue
    cue = -1
    if (!reduced && !scene.hidden && budget.observe(ms)) fitBuffer()
    const next = force || reduced ? goal : advanceShot(position, goal, ms)
    const changed = next !== position || dirty || animated
    if (changed) {
      position = next
      frame = composition(w, h, position, reduced)
      if (active !== frame.chapter) {
        active = frame.chapter
        if (active !== 2) controller.close()
        paintTitle(active)
      }
      const sweep = reduced ? 0 : (1 - frame.opacity) * 115
      title.style.clipPath = `polygon(0 0,${115 - sweep}% 0,${100 - sweep}% 100%,0 100%)`
      inspector.style.opacity = actions.style.opacity = title.style.opacity = String(frame.opacity)
      title.style.transform = reduced ? '' : `translate3d(${(active - position) * 12}%,0,0)`
      actions.style.visibility = frame.opacity < 0.15 ? 'hidden' : 'visible'
      bar.style.transform = `scaleX(${(position + 1) / 4})`
      beacon.hidden = frame.tall || position > 0.12 || scene.hidden
      model.hidden = frame.reveal === 0
      model.style.opacity = String(frame.reveal)
      model.style.transform = `translate(-50%,-50%) scale(${reduced ? 1 : 0.45 + frame.reveal * 0.55 + frame.warp * 0.67})`
    } else if (reduced) return
    if (!reduced) elapsed += ms / 1000
    paint(frame, lens, reduced ? 0 : elapsed, controller.scan)
    if (controller.scan > 0) {
      scope.textContent = `SPECTRUM   //   X ${Math.round(((lens.x + 1) * w) / 2)}   Y ${Math.round(((lens.y + 1) * h) / 2)}`
    }
    fly(reduced ? 0 : elapsed, lens, reduced ? frame.chapter : position)
    if (!model.hidden && (changed || rotor.vx || rotor.vy)) {
      core(rotor, frame.size, reduced ? 0 : (1 - frame.reveal) * 1.9, controller.model)
    }
    dirty = false
  }

  window.addEventListener('wheel', cancel, { passive: true })
  window.addEventListener('touchstart', cancel, { passive: true })
  setupPages(
    () => active,
    (index) => {
      cancel()
      controller.cancel()
      stopSnap()
      const y = pin.start + ((pin.end - pin.start) * index) / 3
      if (overlay.open || reduce.matches) {
        window.scrollTo(0, y)
        ScrollTrigger.update()
        invalidate()
        draw(0, true)
      } else {
        const pos = { y: scrollY }
        travel = gsap.to(pos, {
          y,
          duration: 0.65 * Math.max(1, Math.abs(index - active)),
          onComplete: () => {
            travel = undefined
          },
          ease: 'power2.inOut',
          onUpdate: () => window.scrollTo(0, pos.y),
        })
      }
    },
    reduce,
  )
  ScrollTrigger.refresh()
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
  const requests = [...images.map((image) => image.decode?.()), document.fonts?.ready]
  const pending = requests.map(async (request) => {
    try {
      await request
    } catch {
      /* A failed image is handled by the CSS fallback. */
    }
    ready += 1
    if (ready <= requests.length)
      gsap.to(loading, {
        progress: ready * 26,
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
