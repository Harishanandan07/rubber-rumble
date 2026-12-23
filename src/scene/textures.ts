/** Canvas textures and small geometry helpers shared by the scene factories. No image files anywhere. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DESKS } from '../data/cosmetics.ts'

export type Ctx = CanvasRenderingContext2D
export type Draw = (x: Ctx, w: number, h: number) => void
export const TAU = Math.PI * 2
export const BALOO = '"Baloo 2","Trebuchet MS",sans-serif', KALAM = 'Kalam,"Comic Sans MS",cursive'

/** repeatable random numbers, so a texture looks the same when it is redrawn */
export function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** mix a colour toward black (f < 0) or white (f > 0) */
export function shade(c: string, f: number) { return '#' + new THREE.Color(c).lerpColors(new THREE.Color(c), new THREE.Color(f < 0 ? '#000' : '#fff'), Math.abs(f)).getHexString() }

/* ---------- textures that can be redrawn once the web fonts arrive ---------- */
const live = new Set<() => void>()
let fontsIn = false
export function canvasTexture(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')!, t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const paint = () => { x.save(); x.clearRect(0, 0, w, h); draw(x, w, h); x.restore(); t.needsUpdate = true }
  paint()
  if (!fontsIn) { live.add(paint); t.addEventListener('dispose', () => { live.delete(paint) }) }
  return t
}
/** run now-drawn 2D work again when the fonts are in (menu thumbnails) */
export function againWithFonts(paint: () => void) { if (!fontsIn) live.add(paint) }
let waiting: Promise<void> | null = null
/** Call once at start-up. Redraws every live text texture after 'Baloo 2' and 'Kalam' have loaded. */
export function redrawOnFonts(): Promise<void> {
  if (waiting) return waiting
  const f = typeof document === 'undefined' ? undefined : document.fonts
  if (!f?.load) return waiting = Promise.resolve()
  return waiting = Promise.all(['600 40px "Baloo 2"', '800 40px "Baloo 2"', '400 40px Kalam', '700 40px Kalam'].map(s => f.load(s))).then(() => {
    fontsIn = true; for (const p of live) p(); live.clear()
  }).catch(() => { /* offline: the fallback fonts stay */ })
}
/** draw text centred on (cx,cy), shrunk until it fits maxW */
export function fitText(x: Ctx, s: string, cx: number, cy: number, size: number, maxW: number, font: string, weight = 800, style = '') {
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = `${style} ${weight} ${size}px ${font}`.trim()
  const m = x.measureText(s).width; if (m > maxW) { size *= maxW / m; x.font = `${style} ${weight} ${size}px ${font}`.trim() }
  x.fillText(s, cx, cy + size * (font === BALOO ? .07 : .04))
}

/* ---------- the desk ---------- */
const drawDesk = (id: string): Draw => (x, w, h) => {
  const d = DESKS.find(i => i.id === id) ?? DESKS[0], R = rng(id.length * 77 + 5), n = 4, ph = h / n, paint = id === 'green'
  for (let i = 0; i < n; i++) {
    x.save(); x.beginPath(); x.rect(0, i * ph, w, ph); x.clip()
    x.fillStyle = d.tones[i % d.tones.length]; x.fillRect(0, i * ph, w, ph)
    // broad, soft patches of tone
    for (let k = 0; k < 16; k++) { const px = R() * w, py = (i + R()) * ph, r = 60 + R() * 190, g = x.createRadialGradient(px, py, 0, px, py, r), a = .05 + R() * .07, c = R() < .5 ? '255,225,170' : '50,25,8'; g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.save(); x.translate(0, py); x.scale(1, .35); x.translate(0, -py); x.fillRect(px - r, py - r, r * 2, r * 2); x.restore() }
    // grain: short, broken, uneven strokes that never line up into a pattern
    for (let k = 0; k < 620; k++) {
      const X = R() * w, Y = (i + R()) * ph, l = 10 + R() * R() * 95, b = (R() - .5) * 5
      x.strokeStyle = `rgba(${R() < .7 ? '58,28,8' : '255,222,165'},${(paint ? .03 : .04) + R() * (paint ? .06 : .085)})`; x.lineWidth = .8 + R() * 2.2; x.lineCap = 'round'
      x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + l / 2, Y + b, X + l, Y + (R() - .5) * 4); x.stroke()
    }
    if (i % 2 === 0) { const kx = w * (.12 + R() * .76), ky = (i + .3 + R() * .4) * ph; for (let q = 5; q > 0; q--) { x.strokeStyle = `rgba(50,24,8,${(5 - q) * .035 + .05})`; x.lineWidth = 2; x.beginPath(); x.ellipse(kx + R() * 2, ky + R() * 2, q * 5.5, q * 2.8, .1, 0, TAU); x.stroke() } }
    x.restore()
  }
  if (paint) for (let i = 0; i < 46; i++) { // peeled chips showing the timber
    const cx = R() < .55 ? (R() < .5 ? R() * w * .16 : w - R() * w * .16) : R() * w, cy = R() * h, s = 5 + R() * R() * 34
    for (const [o, c] of [[2, '#4f6654'], [0, R() < .5 ? '#a47a4c' : '#966b3f']] as const) { x.fillStyle = c; x.beginPath(); const Q = rng(i + 9); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, r = s * (.5 + Q() * .6); x.lineTo(cx + Math.cos(a) * r * 1.6 + o, cy + Math.sin(a) * r * .7 + o) } x.fill() }
  }
  for (let i = 1; i < n; i++) { x.fillStyle = d.line; x.globalAlpha = .85; x.fillRect(0, i * ph - 1.6, w, 3.2); x.globalAlpha = .3; x.fillStyle = '#fff0cf'; x.fillRect(0, i * ph + 1.8, w, 1.4); x.globalAlpha = 1 }
  // compass-point scratches
  for (let i = 0; i < 40; i++) { const X = R() * w, Y = R() * h, a = R() * TAU, l = 15 + R() * 70; x.strokeStyle = R() < .5 ? 'rgba(255,235,195,.22)' : 'rgba(45,20,6,.26)'; x.lineWidth = 1 + R(); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l * .7); x.stroke() }
  const S = w / 1560, dark = shade(d.line, -.25), lite = shade(d.tones[0], .45)
  const carve = (s: string, X: number, Y: number, z: number, a: number) => {
    x.save(); x.translate(X * S, Y * S); x.rotate(a); x.font = `700 ${z * S}px ${KALAM}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'
    x.globalAlpha = .7; x.fillStyle = lite; x.fillText(s, 2.2, 2.4); x.globalAlpha = .88; x.fillStyle = dark; x.fillText(s, 0, 0); x.restore()
  }
  carve('R + S', 1285, 470, 58, -.18); carve('8B', 95, 480, 78, .14); carve('KING', 1240, 850, 54, -.08)
  carve('Raju was here', 120, 890, 46, .05); carve('INDIA', 700, 128, 44, -.02); carve('IV', 420, 235, 34, .3); carve('Sir is coming', 560, 985, 30, -.03)
  // heart round R + S, and a game of noughts and crosses
  x.strokeStyle = dark; x.globalAlpha = .7; x.lineWidth = 3 * S; x.lineCap = 'round'; x.beginPath(); const hx = 1352 * S, hy = 452 * S, q = 62 * S
  x.moveTo(hx, hy + q * 1.05); x.bezierCurveTo(hx - q * 2.5, hy - q * .3, hx - q * 1.2, hy - q * 1.7, hx, hy - q * .72); x.bezierCurveTo(hx + q * 1.2, hy - q * 1.7, hx + q * 2.5, hy - q * .3, hx, hy + q * 1.05); x.stroke()
  const gx = 1030 * S, gy = 840 * S, c = 26 * S; x.lineWidth = 2.4 * S
  for (const k of [1, 2]) { x.beginPath(); x.moveTo(gx + k * c, gy); x.lineTo(gx + k * c + 2, gy + 3 * c); x.moveTo(gx, gy + k * c); x.lineTo(gx + 3 * c, gy + k * c - 2); x.stroke() }
  for (const [i, j] of [[0, 0], [1, 1], [2, 1]]) { x.beginPath(); x.arc(gx + (i + .5) * c, gy + (j + .5) * c, c * .26, 0, TAU); x.stroke() }
  for (const [i, j] of [[1, 0], [0, 2], [2, 2]]) { const X = gx + (i + .5) * c, Y = gy + (j + .5) * c, r = c * .24; x.beginPath(); x.moveTo(X - r, Y - r); x.lineTo(X + r, Y + r); x.moveTo(X + r, Y - r); x.lineTo(X - r, Y + r); x.stroke() }
  // ink blot
  x.globalAlpha = .62; x.fillStyle = '#1d2f86'; const B = rng(3), bx = 1130 * S, by = 165 * S; x.beginPath()
  for (let k = 0; k <= 18; k++) { const a = k / 18 * TAU, r = (30 + B() * 13) * S; x.lineTo(bx + Math.cos(a) * r * 1.25, by + Math.sin(a) * r * .85) } x.fill()
  for (const [a, b, r] of [[52, 22, 7], [66, 34, 4], [-46, -26, 5], [40, -30, 3]]) { x.beginPath(); x.arc(bx + a * S, by + b * S, r * S, 0, TAU); x.fill() }
  // chalk oval: dabs of chalk rather than one clean line
  x.fillStyle = '#fffbee'; for (let k = 0; k < 1500; k++) { const a = R() * TAU, j = (R() - .5) * 6 * S; x.globalAlpha = .12 + R() * .4; x.beginPath(); x.ellipse(w / 2 + Math.cos(a) * (w * .235 + j), h / 2 + Math.sin(a) * (h * .315 + j), 1 + R() * 3.2, .8 + R() * 1.6, a + Math.PI / 2, 0, TAU); x.fill() }
  // worn, darker rim where forearms and tiffin boxes have been
  x.globalAlpha = 1; for (const [x0, y0, x1, y1] of [[0, 0, 0, h * .05], [0, h, 0, h * .95], [0, 0, w * .03, 0], [w, 0, w * .97, 0]]) { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(45,22,8,.32)'); g.addColorStop(1, 'rgba(45,22,8,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h) }
}
export const deskTexture = (deskId: string) => canvasTexture(1560, 1020, drawDesk(deskId))

/* ---------- geometry ---------- */
export type V3 = [number, number, number]
export const material = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .78, ...o })
export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], p: V3 = [0, 0, 0], parent?: THREE.Object3D, r: V3 = [0, 0, 0]) {
  const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; parent?.add(o); return o
}
/** Gathers many small coloured solids into one draw call (colours live on the vertices). */
export class Batch {
  private parts: THREE.BufferGeometry[] = []
  add(geo: THREE.BufferGeometry, color: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1, parent?: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.clearGroups(); g.morphAttributes = {}
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s))
    g.applyMatrix4(parent ? m.premultiply(parent) : m)
    const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this
  }
  box(w: number, h: number, d: number, color: string, p?: V3, r?: V3, parent?: THREE.Matrix4) { return this.add(new THREE.BoxGeometry(w, h, d), color, p, r, 1, parent) }
  mesh(o: THREE.MeshStandardMaterialParameters = {}, parent?: THREE.Object3D, shadow = true) {
    const g = mergeGeometries(this.parts)!; this.parts.forEach(p => p.dispose()); this.parts = []
    const m = mesh(g, new THREE.MeshStandardMaterial({ roughness: .78, vertexColors: true, ...o }), [0, 0, 0], parent); m.castShadow = shadow; return m
  }
}
/** a smooth tube with its own radius at every control point and rounded ends: fingers, hair locks, straps */
export function limb(points: V3[], radii: number[], seg = 16, round = 12, flat = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal'), fr = curve.computeFrenetFrames(seg, false)
  const pos: number[] = [], idx: number[] = [], P = new THREE.Vector3(), len = curve.getLength()
  const radius = (t: number) => { const f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)), k = f - i, e = k * k * (3 - 2 * k); return radii[i] * (1 - e) + radii[i + 1] * e }
  const ring = (t: number, r: number, push: number) => { curve.getPointAt(t, P); const i = Math.round(t * seg), T = fr.tangents[i]; P.addScaledVector(T, push); for (let j = 0; j < round; j++) { const a = j / round * TAU, n = fr.normals[i], b = fr.binormals[i], c = Math.cos(a) * r, s = Math.sin(a) * r * flat; pos.push(P.x + n.x * c + b.x * s, P.y + n.y * c + b.y * s, P.z + n.z * c + b.z * s) } }
  const r0 = Math.min(radii[0], len / 2), r1 = Math.min(radii[radii.length - 1], len / 2)
  for (const a of [.02, .5, .85]) ring(0, radii[0] * Math.sin(a * Math.PI / 2), -r0 * flat * Math.cos(a * Math.PI / 2))
  for (let i = 0; i <= seg; i++) ring(i / seg, radius(i / seg), 0)
  for (const a of [.85, .5, .02]) ring(1, radii[radii.length - 1] * Math.sin(a * Math.PI / 2), r1 * flat * Math.cos(a * Math.PI / 2))
  const rows = seg + 7; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < round; j++) { const a = i * round + j, b = i * round + (j + 1) % round, c = a + round, d = b + round; idx.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** free everything under a group */
export function disposeTree(o: THREE.Object3D) { o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const k of [m.material].flat() as THREE.MeshStandardMaterial[]) { k.map?.dispose(); k.dispose() } }) }
