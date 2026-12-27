import { Euler, Matrix4, Vector3, SphereGeometry } from 'three'
import vert from './alloy.vert?raw'
import frag from './alloy.frag?raw'
import type { Assembly } from './core'

const tau = Math.PI * 2
const bands = [
  [0.52, 0.048, 0.046, 9, 0.74, -0.62, 0.39],
  [Math.SQRT1_2, 0.049, 0.066, 10, -0.49, 1.08, 0.11],
  [0.907, 0.066, 0.096, 12, 0.34, -0.58, -0.8],
]
const unit = new Vector3()
function lathe() {
  const buf: number[] = [],
    indices: number[] = [],
    ranges = [0]
  const ball = new SphereGeometry(0.348, 64, 48)
  const vert = ball.getAttribute('position')
  const base = ball.getIndex()
  for (let i = 0; i < vert.count; i++) {
    const a = new Vector3().fromBufferAttribute(vert, i)
    buf.push(...a.toArray(), ...a.normalize().toArray(), 0, 0, 0, 0, 0, 0)
  }
  if (base) indices.push(...base.array)
  ball.dispose()
  ranges.push(indices.length)
  // Spin a rolled rectangular profile along short arcs. The normal traverses
  // each bevel rather than being averaged across the large milled flats.
  for (const [radius, width, height, count, ax, ay, az] of bands) {
    const rot = new Euler(ax, ay, az)
    const vec = (a: number, r: number, z: number) =>
      new Vector3(Math.cos(a) * r, Math.sin(a) * r, z).applyEuler(rot)
    for (let k = 0; k < count; k++) {
      const mid = ((k + 0.5) * tau) / count
      const delta = vec(mid, count === 12 ? 0.222 : 0.022, 0)
      function track(r: number, w: number, h: number, bevel: number, kind: number) {
        const sides = 20,
          steps = 18
        const start = buf.length / 12
        for (let j = 0; j <= steps; j++) {
          const u = j / steps,
            a = mid + (u - 0.5) * (tau / count - 0.011)
          const end = Math.abs(u - 0.5) > 0.499
          const inset = end ? bevel * 0.64 : 0
          for (let i = 0; i <= sides; i++) {
            const angle = ((Math.floor((i % 20) / 5) + (i % 5) / 4) * tau) / 4
            const x = Math.cos(angle),
              y = Math.sin(angle)
            const sx = i % 20 < 5 || i % 20 >= 15 ? 1 : -1,
              sy = i % 20 < 10 ? 1 : -1
            const V = sx * (w - bevel) + x * (bevel - inset),
              Z = sy * (h - bevel) + y * (bevel - inset)
            const v = vec(a, r + V, Z)
            const n = vec(a, x, y)
              .addScaledVector(vec(a + tau / 4, 1, 0), end ? (2 * u - 1) * 1.4 : 0)
              .normalize()
            buf.push(
              ...v.toArray(),
              ...n.toArray(),
              ...delta.toArray(),
              u,
              (V / w + Z / h + 2) * 0.25,
              kind + k / 100,
            )
            if (i > 0 && j > 0) {
              const d = start + j * (sides + 1) + i
              indices.push(d - 1, d, d - sides - 1, d - 1, d - sides - 1, d - sides - 2)
            }
          }
          if (end) {
            const cap = start + j * (sides + 1)
            for (let i = 1; i < sides; i++) indices.push(cap, cap + i, cap + i + 1)
          }
        }
      }
      track(radius, width, height, 0.016, 1)
      for (const dir of [-1, 1]) {
        track(radius + dir * width * 0.68, width * 0.175, height + 0.007, 0.004, 2)
      }
      track(radius - width - 0.013, 0.012, 0.036, 0.005, 3)
      track(radius + width + 0.006, 0.007, 0.007, 0.0035, 4)
    }
    ranges.push(indices.length)
  }
  return { vertices: new Float32Array(buf), indices: new Uint32Array(indices), ranges }
}

export function foundry() {
  const surface = document.createElement('canvas')
  const g = surface.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false })
  if (!g?.createVertexArray) return
  const program = g.createProgram()
  if (!program) return
  for (const [kind, src] of [
    [g.VERTEX_SHADER, vert],
    [g.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = g.createShader(kind)
    if (!shader) return
    g.shaderSource(shader, src)
    g.compileShader(shader)
    g.attachShader(program, shader)
    g.deleteShader(shader)
  }
  g.linkProgram(program)
  if (!g.getProgramParameter(program, g.LINK_STATUS)) {
    console.warn(g.getProgramInfoLog(program))
    return
  }
  g.useProgram(program)
  const data = lathe()
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER, data.vertices, g.STATIC_DRAW)
  for (let i = 0; i < 4; i++) {
    g.enableVertexAttribArray(i)
    g.vertexAttribPointer(i, 3, g.FLOAT, false, 48, 12 * i)
  }
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer())
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, data.indices, g.STATIC_DRAW)
  g.enable(g.DEPTH_TEST)
  const u = (name: string) => g.getUniformLocation(program, name)
  const rot = u('orientation'),
    format = u('lens'),
    clock = u('phase'),
    off = u('offset')
  const matrix = new Matrix4()
  const group = [2, 1, 1, 0]
  let lost = false
  surface.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
  })
  return (size: number, pitch: number, yaw: number, state: Assembly, time: number) => {
    if (lost) return
    if (surface.width !== size || surface.height !== size) surface.width = surface.height = size
    g.viewport(0, 0, size, size)
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
    g.uniform1f(clock, time)
    const { spread, focus } = state
    for (let j = 0; j < 4; j++) {
      const selected = focus[group[j]],
        visible = 1 - focus[0] - focus[1] - focus[2] + selected
      if (visible < 0.006) continue
      const diff = spread - selected
      const scale = 1 - 0.57 * spread + [0.34, 0.66, 1.98][group[j]] * selected
      const d = [-0.71, -0.36, 0.035, 0.53][j] * diff
      const axis = unit.set(0.765, 0.644, 0).multiplyScalar(d)
      matrix.makeRotationFromEuler(
        new Euler(
          pitch + spread * (j - 1) * 0.13,
          yaw + diff * 0.48,
          -0.28 + spread * (j % 2 ? 0.24 : -0.2),
          'YXZ',
        ),
      )
      g.uniformMatrix4fv(rot, false, matrix.elements)
      g.uniform4f(format, scale, spread, visible, j)
      g.uniform3f(off, axis.x, axis.y, axis.z)
      g.drawElements(g.TRIANGLES, data.ranges[j + 1] - data.ranges[j], g.UNSIGNED_INT, data.ranges[j] * 4)
    }
    return surface
  }
}
