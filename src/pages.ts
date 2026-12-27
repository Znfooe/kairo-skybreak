import { el } from './controls'
import { label, story } from './chronicle'
import { destinations, previewRoutes } from './routes'
import './cut-styles.css'

const journal = [
  [
    '05:41 / 边境机场。KX-7 拔掉最后一根供能管。地勤拦在跑道中间，举起一张画着三条橙色斜线的纸。那是父亲教我们在无线电静默时说「一路顺风」的手势。',
    '「小星，别照地图飞。地图上所有的路都指向三年前。听着，第三个音落下时，朝着没有影子的那朵云转向。」录音到这里断了，剩下九秒，全是风声。',
  ],
  [
    '06:03 / 九号环线。雷达上没有任何活动目标，座舱外却有四架游隼与我并排飞行。它们机翼上的编号和我完全相同，只有尾焰比我慢了半拍。',
    '「注意看窗外那趟列车，第二节车厢，靠左的窗户。有没有一个穿黄色雨衣的孩子？别吓着她。三年前的今天，你就是坐那趟车去机场的。」',
  ],
  [
    '06:16 / 维修舱。外甲向十二个方向脱离，露出被烧黑的内环。锁销的位置夹着一枚旧硬币，上面刻了两个字母。小时候，我拿它和父亲打过赌。',
    '「你赌的是星星会不会掉下来。我输了。这三年里，我不得不用一整个反应堆托住一颗星。现在，把硬币拔出来吧，我想听一听它落地的声音。」',
  ],
  [
    '06:18 / 近地轨道。赤曜环带亮起第一盏灯，冰海观测站收到第二声哨响。黑洞边缘传来第三声。三条航线在导航台上同时打开，星图的边界开始后退。',
    '「这里是天穹港调度台。游隼，你的降落请求已批准。」她犹豫了一秒，按下通话键：「替我留个位置。我想先看看，这次天亮能一直飞到哪里。」',
  ],
]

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
  el('#auto').hidden = index === 2
  el('#explode').hidden = index !== 2
  el('#stage').dataset.page = String(index)
}

export function wipe(node: HTMLElement, enter: boolean, reduced: boolean) {
  const frames = reduced
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [
        { opacity: 0, transform: 'scale(1.047)', filter: 'blur(9px) saturate(0.32)' },
        { opacity: 1, transform: 'scale(1)', filter: 'blur(0px) saturate(1)' },
      ]
  return node.animate(frames, {
    duration: reduced ? 150 : 380,
    direction: enter ? 'normal' : 'reverse',
    easing: 'cubic-bezier(.2,.8,.2,1)',
  }).finished
}

function setupCutStyles() {
  const group = el('#cut-styles')
  const options = Array.from(group.querySelectorAll<HTMLButtonElement>('button[data-cut-style]'))
  const key = 'kairo.cutStyle'
  function select(option: HTMLButtonElement) {
    document.documentElement.dataset.cutStyle = option.dataset.cutStyle
    el('#cut-caption').textContent = option.title
    for (const button of options) button.setAttribute('aria-pressed', String(button === option))
  }
  let saved: string | null = null
  try {
    saved = localStorage.getItem(key)
  } catch {
    // Storage may be disabled. The in-memory selection still works.
  }
  select(options.find((option) => option.dataset.cutStyle === saved) ?? options[0])
  options.forEach((button, i) => {
    button.onclick = () => {
      select(button)
      try {
        localStorage.setItem(key, button.dataset.cutStyle as string)
      } catch {
        // Private browsing and full storage should not interrupt the film.
      }
    }
    button.onkeydown = (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      if (!step) return
      event.preventDefault()
      const next = options[(i + step + options.length) % options.length]
      next.focus()
      next.click()
    }
  })
  return group
}

export function setupPages(
  current: () => number,
  jump: (index: number, exact?: boolean) => void,
  reduce: MediaQueryList,
) {
  const dialog = el<HTMLDialogElement>('#overlay')
  const cursor = el('#cursor')
  const list = el('#chapters')
  const cutStyles = setupCutStyles()
  const artwork = el<HTMLImageElement>('.art img')
  const detail = el('#archive')
  let busy = false
  const catalogue = el('#shot-index')
  const indexSwitch = document.createElement('button')
  indexSwitch.className = 'index-switch'
  indexSwitch.textContent = '展开全部 28 个镜头  ＋'
  indexSwitch.type = 'button'
  indexSwitch.onclick = () => {
    catalogue.hidden = !catalogue.hidden
    indexSwitch.textContent = catalogue.hidden ? '展开全部 28 个镜头  ＋' : '收起镜头目录  −'
    if (!catalogue.hidden) catalogue.scrollIntoView({ block: 'nearest' })
  }
  for (const [i, [name, caption, description]] of story.entries()) {
    const link = document.createElement('button')
    link.type = 'button'
    link.title = name
    link.setAttribute('aria-description', description)
    link.textContent = `${label(i)}  ${caption}`
    link.onclick = () => close(i, true)
    catalogue.append(link)
  }
  const showArt = (i: number) => {
    artwork.dataset.art = String(i)
    artwork.hidden = i === 3
    artwork.parentElement?.classList.toggle('orbit-preview', i === 3)
    if (i !== 3)
      artwork.src = i === 2 ? el<HTMLCanvasElement>('#core').toDataURL() : i ? '/nexus.webp' : '/astra.webp'
  }
  async function close(index?: number, exact = false) {
    if (busy || !dialog.open) return
    busy = true
    await wipe(dialog, false, reduce.matches)
    document.body.append(cursor)
    dialog.close()
    dialog.classList.remove('routing')
    busy = false
    if (index !== undefined) {
      if (exact) jump(index, true)
      else jump(index)
    }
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
  const records = Array.from(document.querySelectorAll<HTMLButtonElement>('#records button'))
  function showRecord(i: number, selection: number) {
    const [log, transmission] = journal[i]
    records.forEach((button, n) => {
      button.setAttribute('aria-pressed', String(selection === n))
    })
    el('#archive p').textContent = [chapters[i].story, log, transmission][selection]
    el('.art').dataset.zoom = String(selection)
  }
  records.forEach((button, n) => {
    button.onclick = () => showRecord(current(), n)
  })
  const atlas = el('#paths')
  Array.from(atlas.querySelectorAll('button')).forEach((b, i) => {
    b.onclick = () => close(destinations[i], true)
  })
  async function open(menu: boolean, paths = false) {
    if (busy || dialog.open) return
    busy = true
    const i = current(),
      c = chapters[i]
    el('#page-title span:last-child').textContent = menu ? 'CHAPTERS' : `0${i + 1}  /  ${c.label}`
    atlas.hidden = !paths
    dialog.classList.toggle('routing', paths)
    if (paths) {
      el('#page-title span:last-child').textContent = '航线选择  /  FLIGHT PATHS'
      previewRoutes()
    }
    list.after(indexSwitch)
    indexSwitch.hidden = !menu
    catalogue.hidden = true
    indexSwitch.textContent = '展开全部 28 个镜头  ＋'
    list.hidden = !menu
    cutStyles.hidden = !menu
    detail.hidden = menu || paths
    items.forEach((button, n) => {
      if (i === n) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
    el('#archive h3').textContent = c.id
    showRecord(i, 0)
    el('#archive dl').innerHTML = c.specs.map(([field, v]) => `<dt>${field}</dt><dd>${v}</dd>`).join('')
    el('#continue span').textContent = '返回画面'
    showArt(i)
    dialog.append(cursor)
    dialog.showModal()
    dialog.scrollTop = 0
    await wipe(dialog, true, reduce.matches)
    busy = false
  }
  el('#routes').onclick = () => open(false, true)
  el('#menu').onclick = () => open(true)
  el('#read').onclick = () => open(false)
  el('#dismiss').onclick = () => close()
  el('#continue').onclick = () => close()
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  el('#home').onclick = () => open(true)
}
