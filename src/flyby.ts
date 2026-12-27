import './flyby.css'

// The parallel lanes are part of the wordmark, not a font effect.
const lettering = `
  <svg class="nx-mark" viewBox="0 0 634 104" preserveAspectRatio="none" aria-label="NEXUS">
    <g transform="translate(30 2) skewX(-15)">
      <path d="M0 100V0h36l48 55V0h30v100H80L30 43v57z
               M123 100V0h106l6 23h-79v15h65v22h-65v17h63l-7 23z"/>
      <path d="M221 100 311 0h47l-92 100z"/>
      <path class="nx-accent" d="M239 0h43l73 100h-43z"/>
      <g class="nx-lanes">
        <path pathLength="1" d="M362 0v75l25 25h68l23-23V0h-33v67l-7 7h-36l-7-7V0z
                 M488 100V76h77l5-5v-6l-5-5-62-3-15-15V19l19-19h94l-9 24h-67l-5 5v5l4 4 62 3 16 16v23l-20 20z"/>
        <path pathLength="1" d="M373 0v71l20 20h57l17-17V0 M384 0v68l14 14h46l12-12V0
                 M488 88h87l11-11V62l-10-10-64-3-8-8V24l12-12h81"/>
      </g>
    </g>
  </svg>`

const course = 'M0 93H184C248 93 246 10 326 10H720'
const markings = Array.from({ length: 51 }, (_, i) => `M${i * 10} 0v${i % 5 ? 6 : 14}`).join('')

export function flyby(host: HTMLElement) {
  host.style.opacity = '0'
  host.setAttribute('aria-hidden', 'true')
  host.innerHTML = `
    <div class="nx-exhaust">
      <svg viewBox="0 0 1672 941">
        <g class="nx-distant">
          <path pathLength="100" d="M874 447 Q902 505 1672 759"/>
          <path pathLength="100" d="M1012 445 L1137 488"/>
        </g>
        <g class="nx-thrust">
          <path pathLength="100" d="M1249 510 L1688 674"/>
          <path pathLength="100" d="M1297 509 L1688 645"/>
        </g>
        <g class="nx-nozzles">
          <circle cx="1249" cy="510" r="4"/><circle cx="1297" cy="509" r="4"/>
        </g>
      </svg>
    </div>
    ${lettering}
    <div class="nx-name"><strong>天穹之城</strong><span lang="ja">ネクサス</span></div>
    <div class="nx-route">
      <svg viewBox="0 0 720 105" preserveAspectRatio="none">
        <path d="${course}"/>
        <path class="nx-trace" pathLength="100" stroke-dasharray="8 104" d="${course}"/>
      </svg>
      <span class="nx-call">KX-7 <i></i> 07</span>
      <div class="nx-target">
        <svg viewBox="-50 -50 100 100">
          <circle r="38" stroke-width="2" stroke-dasharray="47 12.69"/>
          <circle r="47" stroke-width="6" stroke-dasharray="1.5 4.652"/>
          <path d="M-7-42H7L0-31Z" fill="currentColor" stroke="none"/>
        </svg>
      </div>
    </div>
    <div class="nx-panel">
      <div><span>ALT <small>/ M</small></span><b data-altitude></b></div>
      <div><span>SPD <small>/ KT</small></span><b data-speed></b></div>
      <div class="nx-scale">
        <svg viewBox="0 0 500 14" preserveAspectRatio="none"><path d="${markings}"/></svg>
        <i></i>
      </div>
    </div>`

  const part = (selector: string) =>
    host.querySelector<HTMLElement | SVGElement>(selector) as HTMLElement | SVGElement
  const mark = part('.nx-mark'),
    route = part('.nx-route'),
    trace = part('.nx-trace')
  const lanes = part('.nx-lanes'),
    compass = part('.nx-target svg')
  const exhaust = part('.nx-exhaust'),
    thrust = part('.nx-thrust'),
    distant = part('.nx-distant')
  const nozzles = part('.nx-nozzles')
  const needle = part('.nx-scale i'),
    altitude = part('[data-altitude]'),
    speed = part('[data-speed]')
  const metric = new Intl.NumberFormat('en-US')

  return (p: number, timeSeconds: number, mouseX: number, mouseY: number, reduced: boolean) => {
    // A reversible, zero-slope fade, independent of the chapter's discrete index.
    const t = Math.max(0, Math.min(1, (0.5 - Math.abs(p - 1)) / 0.31))
    host.style.opacity = String(t * t * (3 - 2 * t))
    if (!t) return

    const travel = reduced ? 0 : 2 * (p - 1)
    const x = reduced ? 0 : mouseX,
      y = reduced ? 0 : mouseY
    const drift = reduced ? 0 : Math.sin(timeSeconds * 0.88)
    // Project the engine highlights in artwork coordinates. They taper out
    // before either iris or dive starts banking the underlying image.
    const time = reduced ? 0 : timeSeconds
    exhaust.style.opacity = String(reduced ? 0 : Math.max(0, 1 - 16 * travel * travel))
    exhaust.style.transform = `translate3d(${-54 - x * 1.1}%,${-42.5 - y * 1.68}%,0)`
    thrust.style.strokeDashoffset = String(-((time * 79) % 64))
    distant.style.strokeDashoffset = String(-((time * 53) % 86))
    nozzles.style.opacity = String(0.73 + 0.23 * Math.sin(time * 8))
    mark.style.transform = `translate3d(${travel * 2 - x}%,${-travel * 4 - y * 2 + drift * 0.85}%,0) scale(${1 + 0.13 * travel})`
    lanes.style.strokeDashoffset = String(travel * travel * 0.97)
    route.style.transform = `translate3d(${-x * 1.9 - travel * 2}%,${-y * 10}%,0) rotate(${travel * 1.4 + x * 0.4}deg)`
    compass.style.transform = `rotate(${travel * 95 + x * 14 + drift * 9 + time * 12}deg)`
    // Wrap by exactly one dash period, keeping the marker continuous on reverse scroll.
    trace.style.strokeDashoffset = String(-54 - travel * 46 - (reduced ? 0 : (timeSeconds * 17) % 112))
    const knots = Math.round(482 + travel * 114 + x * 7 + drift * 3)
    const meters = metric.format(Math.round(12600 - travel * 1360 - y * 48 + drift * 6))
    if (altitude.textContent !== meters) altitude.textContent = meters
    if (speed.textContent !== String(knots)) speed.textContent = String(knots)
    needle.style.transform = `translateX(${drift * 4 + travel * 34 + x * 8}%)`
  }
}
