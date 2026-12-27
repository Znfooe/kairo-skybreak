import { Euler, IcosahedronGeometry, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { foundry } from './foundry'
import type { Rotor } from './motion'

const tau = 2 * Math.PI
const ink = '#101a28',
  joint = '#38475b',
  orange = '#ff4917',
  plate = '#f9fdff'
type Face = { vertices: Vector3[]; fill: string; line: string; z: number; group: number }
export type Assembly = { spread: number; focus: number[] }
const sectionGroup = [2, 1, 1, 0] // energy cell, two gimbals, segmented armour

// Each armour panel is a short annular prism. The rotor and its ink contours
// share one projected vertex buffer; the core thus also works without WebGL.
function mechanism() {
  const faces: Face[] = []
  const points: Vector3[] = []
  const boundaries = [0]
  const offsets: Vector3[] = []
  const face = (vertices: Vector3[], fill: string, line = ink) =>
    faces.push({ vertices, fill, line, z: 0, group: sectionGroup[boundaries.length - 1] })
  const ball = new IcosahedronGeometry(0.33, 1)
  const vertices = ball.getAttribute('position')
  const sun = ['#ff7223', orange, '#ec3010', '#ffab45', '#f43c0f']
  for (let i = 0; i < vertices.count; i += 3) {
    const tri = Array.from({ length: 3 }, (_, j) => new Vector3().fromBufferAttribute(vertices, i + j))
    points.push(...tri)
    face(tri, sun[i % sun.length], '#ffdbc2')
  }
  ball.dispose()
  boundaries.push(points.length)

  function shell(radius: number, tilt: Euler, pieces: number) {
    const arc = tau / pieces
    function section(angle: number, inset: number, displacement: Vector3) {
      const point = (r: number, height: number) =>
        new Vector3(Math.cos(angle) * r, Math.sin(angle) * r, height).applyEuler(tilt)
      const edge = [
        point(radius - inset, 0.096 - inset),
        point(radius - 0.097 + inset, 0.096 - inset),
        point(radius - 0.097 + inset, -0.096 + inset),
        point(radius - inset, -0.096 + inset),
      ]
      points.push(...edge)
      for (let i = 0; i < 4; i++) offsets.push(displacement)
      return edge
    }
    for (let n = 0; n < pieces; n++) {
      const color = [plate, plate, orange, ink][n % 4]
      const mid = (n + 0.5) * arc
      const displacement = new Vector3(Math.cos(mid), Math.sin(mid), 0)
        .multiplyScalar(pieces === 12 ? 0.22 : 0.036)
        .applyEuler(tilt)
      let a = section(n * arc, 0.013, displacement)
      for (let j = 1; j <= 10; j++) {
        const b = section((n + j / 10) * arc, j === 10 ? 0.013 : 0, displacement)
        const fill = j === 1 ? ink : j === 9 ? orange : color
        const edge = j === 1 || j === 10 ? ink : fill
        face([a[0], b[0], b[1], a[1]], fill, edge)
        face([a[2], b[2], b[3], a[3]], fill, edge)
        const side = j < 3 ? joint : color === plate ? '#bacdde' : color === orange ? '#b53114' : '#192537'
        face([a[0], b[0], b[3], a[3]], side)
        face([a[1], b[1], b[2], a[2]], j % 3 === 0 ? joint : ink)
        a = b
      }
    }
    boundaries.push(points.length)
  }

  shell(0.51, new Euler(0.64, -0.72, 0.7), 7)
  shell(Math.SQRT1_2, new Euler(-0.52, 1.25, 0.12), 10)
  shell(0.91, new Euler(0.45, -0.55, -0.8), 12)

  const originals = points.map((p) => p.clone())
  // 2.2 world units fill the frame at the origin.
  const camera = new PerspectiveCamera((2 * Math.atan(1.1 / 4) * 180) / Math.PI, 1, 0.1, 10)
  camera.position.z = 4
  camera.updateMatrixWorld()
  const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  const rotation = new Matrix4()
  const axis = new Vector3(0.765, 0.644, 0)
  const distances = [-0.71, -0.36, 0.035, 0.53]
  const scaleUp = [0.34, 0.63, 1.68]
  return (pitch: number, yaw: number, { spread, focus }: Assembly) => {
    for (let j = 0; j < 4; j++) {
      const group = sectionGroup[j]
      const selected = focus[group]
      const split = spread - selected
      const size = 1 - 0.57 * spread + scaleUp[group] * selected
      rotation.makeRotationFromEuler(
        new Euler(
          pitch + spread * (j - 1) * 0.13,
          yaw + split * 0.48,
          -0.28 + spread * (j % 2 ? 0.24 : -0.2),
          'YXZ',
        ),
      )
      for (let i = boundaries[j]; i < boundaries[j + 1]; i++) {
        const point = points[i].copy(originals[i])
        if (j) point.addScaledVector(offsets[i - boundaries[1]], spread)
        point
          .applyMatrix4(rotation)
          .multiplyScalar(size)
          .addScaledVector(axis, distances[j] * split)
          .applyMatrix4(view)
      }
    }
    for (const f of faces) {
      let z = 0
      for (const v of f.vertices) z += v.z
      f.z = z / f.vertices.length
    }
    return faces.sort((a, b) => b.z - a.z)
  }
}

export function createCore(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('2D renderer unavailable')
  const project = mechanism()
  let gpu: ReturnType<typeof foundry> | null = null
  return (
    rotor: Rotor,
    size: number,
    turn = 0,
    state: Assembly = { spread: 0, focus: [0, 0, 0] },
    time = 0,
  ) => {
    const res = Math.min(1500, Math.round(size * Math.max(1.5, devicePixelRatio)))
    if (canvas.width !== res || canvas.height !== res) canvas.width = canvas.height = res
    const k = res / 2
    ctx.setTransform(k, 0, 0, -k, k, k)
    ctx.clearRect(-1, -1, 2, 2)
    ctx.lineJoin = 'round'
    ctx.lineWidth = 0.002
    ctx.strokeStyle = '#5583a0'
    ctx.beginPath()
    ctx.arc(0, 0, 0.946, 0, tau)
    ctx.stroke()
    for (let i = 0; i < 120; i++) {
      const angle = (i * tau) / 120
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const r = i % 10 === 0 ? 0.999 : 0.975
      ctx.beginPath()
      ctx.moveTo(0.95 * x, 0.95 * y)
      ctx.lineTo(r * x, r * y)
      ctx.strokeStyle = i % 10 === 0 ? ink : '#5583a0'
      ctx.lineWidth = i % 10 === 0 ? 0.007 : 0.003
      ctx.stroke()
    }
    if (state.spread > 0) {
      ctx.setLineDash([0.028, 0.025])
      ctx.lineWidth = 0.004
      ctx.strokeStyle = '#596e82'
      ctx.beginPath()
      ctx.moveTo(-0.725, -0.61)
      ctx.lineTo(0.725, 0.61)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (gpu === null) gpu = typeof WebGL2RenderingContext === 'undefined' ? undefined : foundry()
    const render = gpu?.(res, rotor.pitch + turn * 0.45, rotor.yaw - turn, state, time)
    if (render) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(render, 0, 0)
      return
    }
    const faces = project(rotor.pitch + turn * 0.45, rotor.yaw - turn, state)
    const focus = state.focus[0] + state.focus[1] + state.focus[2]
    for (const f of faces) {
      const alpha = 1 - focus + state.focus[f.group]
      if (alpha < 0.01) continue
      ctx.globalAlpha = Math.min(1, alpha)
      const v = f.vertices
      ctx.beginPath()
      ctx.moveTo(v[0].x, v[0].y)
      for (let j = 1; j < v.length; j++) ctx.lineTo(v[j].x, v[j].y)
      ctx.closePath()
      ctx.fillStyle = f.fill
      ctx.fill()
      ctx.strokeStyle = f.line
      ctx.lineWidth = f.line === ink ? 0.005 : 0.002
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
}
