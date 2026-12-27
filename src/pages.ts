import { el } from './controls'
import { chapterStep } from './motion'

const chapters = [
  {
    id: 'ASTRA',
    kana: 'アストラ',
    title: '星轨先锋',
    kind: 'PILOT',
    label: '角色档案',
    story:
      '三年前，天穹城从雷达上消失。今天清晨，试飞员阿斯特拉的耳机里传来一段童年的口哨声。她认出了父亲的信号，独自飞向禁航区。',
    specs: [
      ['呼号', 'ASTRA · 01'],
      ['机型', 'KX-7 游隼'],
      ['目的地', '天穹城'],
    ],
  },
  {
    id: 'NEXUS',
    kana: 'ネクサス',
    title: '天穹之城',
    kind: 'CITY',
    label: '城市档案',
    story:
      '穿过最后一层云，熟悉的高架桥出现在机翼下。列车悬在半空，整座城市停在失联的那一秒。只有中央塔顶，一枚橙色核心仍在转动。',
    specs: [
      ['空域', 'NEXUS · 07'],
      ['巡航高度', '12,600 m'],
      ['停摆时刻', '06:17:24'],
    ],
  },
  {
    id: 'HELIX',
    kana: 'ヘリックス',
    title: '螺旋核心',
    kind: 'CORE',
    label: '核心档案',
    story:
      '阿斯特拉拨动最外侧的环，三道轨道依次咬合。耳机里的口哨声接上了最后一个音。云下的列车再次驶出车站，父亲说：「欢迎回家。」',
    specs: [
      ['型号', 'HELIX · III'],
      ['构造', '三轴重力环'],
      ['系统时刻', '06:17:25'],
    ],
  },
  {
    id: 'ORBIT',
    kana: 'オービット',
    title: '超行星轨道',
    kind: 'PLANET',
    label: '轨道档案',
    story:
      '城市上空，云层裂开了一条缝。阿斯特拉终于看到，故乡只是巨行星环带上，一座缓缓漂流的太空港。她调转机翼，向下一盏航标灯飞去。',
    specs: [
      ['母星', 'KEPLER · 09'],
      ['轨道半径', '143,200 km'],
      ['航行状态', '自由巡航'],
    ],
  },
]

export function paintTitle(index: number) {
  const c = chapters[index]
  el('#name').textContent = c.id
  el('h1 use').setAttribute('href', `#${c.id.toLowerCase()}`)
  el('#eyebrow').textContent = `${c.kind}  /  00${index + 1}`
  el('#kana').textContent = c.kana
  el('#role').textContent = c.title
  el('#read span').textContent = c.label
  el('#current').textContent = `0${index + 1}`
  el('#scroll').setAttribute('aria-label', index === 3 ? '返回首章' : '滚动至下一章')
  el('#scroll span:last-child').textContent = index === 3 ? 'BACK TO TOP' : 'SCROLL TO EXPLORE'
  el('#scroll svg').classList.toggle('up', index === 3)
  el('#auto').hidden = index === 2
  el('#explode').hidden = index !== 2
  el('#stage').dataset.page = String(index)
}

export function wipe(node: HTMLElement, enter: boolean, reduced: boolean) {
  const frames = reduced
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [
        { clipPath: 'polygon(115% 0, 115% 0, 100% 100%, 100% 100%)' },
        { clipPath: 'polygon(0 0, 115% 0, 100% 100%, -15% 100%)' },
      ]
  return node.animate(frames, {
    duration: reduced ? 150 : 380,
    direction: enter ? 'normal' : 'reverse',
    easing: 'cubic-bezier(.2,.8,.2,1)',
  }).finished
}

export function setupPages(current: () => number, jump: (index: number) => void, reduce: MediaQueryList) {
  const dialog = el<HTMLDialogElement>('#overlay')
  const cursor = el('#cursor')
  const list = el('#chapters')
  const artwork = el<HTMLImageElement>('.art img')
  const detail = el('#archive')
  let busy = false
  const showArt = (i: number) => {
    artwork.dataset.art = String(i)
    artwork.hidden = i === 3
    artwork.parentElement?.classList.toggle('orbit-preview', i === 3)
    if (i !== 3)
      artwork.src = i === 2 ? el<HTMLCanvasElement>('#core').toDataURL() : i ? '/nexus.webp' : '/astra.webp'
  }
  async function close(index?: number) {
    if (busy || !dialog.open) return
    busy = true
    if (index !== undefined) jump(index)
    await wipe(dialog, false, reduce.matches)
    document.body.append(cursor)
    dialog.close()
    busy = false
  }
  const items = chapters.map((c, i) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.innerHTML = `<span>0${i + 1}</span><strong>${c.id}</strong><svg class="icon diagonal" aria-hidden="true"><use href="#arrow"/></svg>`
    btn.setAttribute('aria-label', `${c.id} ${c.title}`)
    btn.onclick = () => close(i)
    btn.onmouseenter = btn.onfocus = () => showArt(i)
    list.append(btn)
    return btn
  })
  async function open(menu: boolean) {
    if (busy || dialog.open) return
    busy = true
    const i = current(),
      c = chapters[i]
    el('#page-title span:last-child').textContent = menu ? 'CHAPTERS' : `0${i + 1}  /  ${c.label}`
    list.hidden = !menu
    detail.hidden = menu
    items.forEach((button, n) => {
      if (i === n) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
    el('#archive h3').textContent = c.id
    el('#archive p').textContent = c.story
    el('#archive dl').innerHTML = c.specs.map(([field, v]) => `<dt>${field}</dt><dd>${v}</dd>`).join('')
    el('#continue span').textContent = i === 3 ? '回到起点' : '下一章'
    showArt(i)
    dialog.append(cursor)
    dialog.showModal()
    dialog.scrollTop = 0
    await wipe(dialog, true, reduce.matches)
    busy = false
  }
  el('#menu').onclick = () => open(true)
  el('#read').onclick = () => open(false)
  el('#dismiss').onclick = () => close()
  el('#continue').onclick = () => close(chapterStep(current(), 1))
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  el('#beacon').onclick = () => jump(3)
  el('#home').onclick = () => jump(0)
  el('#prev').onclick = () => jump(chapterStep(current(), -1))
  el('#next').onclick = el('#scroll').onclick = () => jump(chapterStep(current(), 1))
  window.addEventListener('keydown', (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      jump(chapterStep(current(), e.key === 'ArrowRight' ? 1 : -1))
    }
  })
}
