import type { Grip } from './scrub'
export const story = [
  ['ASTRA', '星轨先锋', '五点四十一分，我从没有坐标的跑道起飞。'],
  ['RETINA', '虹膜授权', '右眼里藏着一份密钥。它认出我，也认出了另一个人。'],
  ['CARRIER', '静默波段', '我把电台拧回父亲当年的频率，噪声里多了三声口哨。'],
  ['OUTLAW', '越界通缉', '管制塔撤销了我的呼号。全城的屏幕亮起同一张脸。'],
  ['ECHO', '记忆重影', '我在三块反光板里，看见三个不同年纪的自己。'],
  ['KESTREL', '游隼试飞', '机翼收拢到二十七度，这是它穿过风墙的唯一姿态。'],
  ['MACH', '音障破裂', '发动机的轰鸣落在了身后。我第一次听见云的声音。'],
  ['NEXUS', '天穹之城', '城市从云层中升起。这里的太阳比记忆中近得多。'],
  ['RING 09', '第九环线', '铁轨绕城七圈，列车在同一座车站经过了两次。'],
  ['SPAN', '悬空高架', '桥面在我眼前折叠，桥下是另一座倒立的天穹城。'],
  ['STASIS', '停摆时刻', '六点十七分二十四秒。钟摆停在最低处，雨滴停在窗前。'],
  ['NIGHT PORT', '夜空港', '我关掉识别灯，一扇扇舷窗亮起，拼出了降落许可。'],
  ['PHANTOMS', '幻影编队', '四架与我同号的游隼，携带着四种不同的未来。'],
  ['DIVE', '垂直俯冲', '我选了没有尾焰的那一架，跟着它冲入中央塔。'],
  ['HELIX', '螺旋核心', '三道重力环还在转。整个城市的时间锁在这里。'],
  ['EXOSHELL', '十二片外甲', '装甲逐片退开，每片背面刻着一个月的维修日期。'],
  ['RESONANCE', '共振回路', '我沿着声纹调整磁场。父亲的三声口哨合成了一条闭合曲线。'],
  ['PRISM', '晶格记忆', '棱镜折出一道白光。我认出了当年站台上的黄色雨衣。'],
  ['RIPPLE', '落地回声', '卡在轴承里的那枚硬币落地，时间从接触点向外扩散。'],
  ['SYNAPSE', '灯塔联网', '沿线所有失联的港口依次应答，连成一幅新的星图。'],
  ['IGNITION', '点火序列', '舷窗外的光被拉成直线。我松开操纵杆，城市开始下坠。'],
  ['ORBIT', '超行星轨道', '原来整座城市，只是一颗巨行星旁的太空港。'],
  ['GLACIER', '冰海风暴', '厚达七千米的冰壳下，有一片从未见过太阳的潮汐。'],
  ['HORIZON', '事件视界', '我看见自己的尾灯从前方飞来。这里连光都绕了一个圈。'],
  ['ATLAS', '远星航图', '星星之间没有路。有人先飞过，后来的人才有线可循。'],
  ['FOLD', '折叠航道', '导航仪把八光年的距离，折进了两次心跳之间。'],
  ['BINARY', '双日相食', '两颗太阳重叠的瞬间，耳机里响起了第四声口哨。'],
  ['HOME', '回到明天', '「这里是天穹港，欢迎回家。」列车驶离站台，时钟向前走了一秒。'],
] as const
export const LAST = story.length - 1
export function label(i: number) {
  return String(i + 1).padStart(2, '0')
}
export type Art = (
  ctx: CanvasRenderingContext2D,
  index: number,
  w: number,
  h: number,
  time: number,
  u: number,
  mx: number,
  my: number,
  pics: HTMLImageElement[],
  gesture?: Grip,
) => void
export const red = '#ff4820',
  dark = '#09111d',
  paper = '#eefaff',
  cyan = '#6deaff',
  tau = 2 * Math.PI

export function line(c: CanvasRenderingContext2D, color: string, width: number, ...xy: number[]) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let n = 2; n < xy.length; n += 2) c.lineTo(xy[n], xy[n + 1])
  c.stroke()
}
export function ring(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  width = 1,
  from = 0,
  to = tau,
) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(x, y, r, from, to)
  c.stroke()
}
export function type(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  stroke = false,
) {
  c.font = `850 ${size}px Saira, "Noto Sans SC", sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = Math.max(1, size * 0.008)
    c.strokeText(text, x, y)
  } else {
    c.fillStyle = color
    c.fillText(text, x, y)
  }
}
export function cover(
  c: CanvasRenderingContext2D,
  pic: HTMLImageElement,
  w: number,
  h: number,
  scale: number,
  x: number,
  y: number,
) {
  if (!pic.naturalWidth) return
  const k = Math.max(w / pic.naturalWidth, h / pic.naturalHeight) * scale
  const dw = pic.naturalWidth * k,
    dh = pic.naturalHeight * k
  // Crop the source before applying a canvas filter. The preceding triple
  // exposure can remain visible through the first part of the aircraft wipe.
  const sx = Math.max(0, Math.min(dw - w, dw * x - w * 0.5)) / k
  const sy = Math.max(0, Math.min(dh - h, dh * y - h * 0.5)) / k
  c.drawImage(pic, sx, sy, w / k, h / k, 0, 0, w, h)
}
