/** Std VIII B: the player's desk, everything around it, and the light. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DESKS, LIGHTS } from '../data/cosmetics.ts'
import { BALOO, Batch, KALAM, TAU, canvasTexture, deskTexture, fitText, limb, mesh, rng, shade, type Draw, type V3 } from './textures.ts'

export interface Classroom { group: THREE.Group; update(t: number, dt: number): void; setDesk(id: string): void; setLight(id: string): void }
const FLOOR = -44, BACK = -150, SIDE = 128, CEIL = 92

const board: Draw = (x, w, h) => {
  const R = rng(12); x.fillStyle = '#2a5746'; x.fillRect(0, 0, w, h)
  // yesterday's lessons, half rubbed out in sweeping arcs
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(225,238,226,${.012 + R() * .03})`; x.lineWidth = 16 + R() * 46; x.lineCap = 'round'; const X = R() * w, Y = R() * h, l = 90 + R() * 260; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + l * .5, Y - 30 - R() * 70, X + l, Y + (R() - .5) * 60); x.stroke() }
  const chalk = (s: string, X: number, Y: number, z: number, c = '#f2f1e4', a = 0, align: CanvasTextAlign = 'left', weight = 700) => { x.save(); x.translate(X, Y); x.rotate(a); x.font = `${weight} ${z}px ${KALAM}`; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = c; x.globalAlpha = .93; x.fillText(s, 0, 0); x.globalAlpha = .25; x.fillText(s, 1.6, 1.2); x.restore() }
  const rule = (a: number, b: number, c: number, d: number, col = '#f2f1e4', t = 4) => { x.strokeStyle = col; x.lineWidth = t; x.globalAlpha = .85; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2, (b + d) / 2 + 3, c, d); x.stroke(); x.globalAlpha = 1 }
  chalk('Lunch break', w / 2, 104, 80, '#f2f1e4', -.012, 'center'); rule(w / 2 - 215, 126, w / 2 + 215, 121)
  chalk(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), 52, 82, 44, '#f2f1e4', 0, 'left', 400); chalk('Std VIII B', 52, 142, 48)
  chalk('Present  41', w - 54, 82, 46, '#f2f1e4', 0, 'right', 400); chalk('Absent  3', w - 54, 142, 46, '#f2f1e4', 0, 'right', 400)
  // a square for the algebra, and somebody's drawing of sir
  x.strokeStyle = '#bfe0f0'; x.lineWidth = 4; x.globalAlpha = .8; x.strokeRect(150, 232, 170, 170); x.beginPath(); x.moveTo(262, 232); x.lineTo(262, 402); x.moveTo(150, 344); x.lineTo(320, 344); x.stroke(); x.globalAlpha = 1
  chalk('a²', 184, 302, 38, '#bfe0f0'); chalk('b²', 274, 386, 30, '#bfe0f0'); chalk('ab', 272, 300, 30, '#bfe0f0'); chalk('ab', 184, 386, 30, '#bfe0f0')
  chalk('H.W. — Ex 4.2, Q 1 to 10', 400, 330, 40, '#f2f1e4', 0, 'left', 400)
  x.strokeStyle = '#f2f1e4'; x.lineWidth = 4; x.globalAlpha = .8; const cx = 1360, cy = 300; x.beginPath(); x.arc(cx, cy, 52, 0, TAU); x.moveTo(cx - 40, cy - 8); x.arc(cx - 22, cy - 8, 17, Math.PI, Math.PI * 3); x.moveTo(cx + 39, cy - 8); x.arc(cx + 22, cy - 8, 17, 0, TAU); x.moveTo(cx - 26, cy + 24); x.quadraticCurveTo(cx, cy + 6, cx + 26, cy + 24); x.moveTo(cx - 30, cy + 34); x.lineTo(cx + 30, cy + 34); x.stroke(); x.globalAlpha = 1
  // the lines that matter, low on the board where the camera sees them
  chalk('(a + b)² = a² + 2ab + b²', 70, 548, 66, '#ffe48a', -.01)
  chalk('No playing with rubbers!', w - 78, 546, 58, '#ffbccb', .008, 'right'); x.strokeStyle = '#ffbccb'; x.lineWidth = 4.5; x.globalAlpha = .85; x.beginPath(); x.roundRect(w - 720, 482, 682, 96, 10); x.stroke(); x.globalAlpha = 1
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(245,245,235,${R() * .16})`; x.fillRect(R() * w, h - R() * R() * 70, 2, 2) }
}
const chart: Draw = (x, w, h) => {
  x.fillStyle = '#f7efd6'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9544a'; x.fillRect(0, 0, w, 62); x.fillStyle = '#fff8e6'; fitText(x, 'THE SOLAR SYSTEM', w / 2, 32, 38, w * .9, BALOO)
  x.save(); x.beginPath(); x.rect(18, 78, w - 36, h - 150); x.clip(); x.fillStyle = '#2f4a6b'; x.fillRect(0, 0, w, h); x.fillStyle = '#f0b93c'; x.beginPath(); x.arc(0, h * .46, 92, 0, TAU); x.fill()
  const P: [number, number, string][] = [[122, 7, '#c9b9a0'], [152, 11, '#e2b071'], [186, 12, '#6fb0d4'], [218, 9, '#cc6a4a'], [268, 25, '#dcb48a'], [330, 20, '#e6d09a']]
  for (const [r, s, c] of P) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(0, h * .46, r, 0, TAU); x.stroke(); const a = Math.sin(r) * .7; x.fillStyle = c; x.beginPath(); x.arc(Math.cos(a) * r, h * .46 + Math.sin(a) * r, s, 0, TAU); x.fill() } x.restore()
  x.fillStyle = '#4a3a30'; fitText(x, 'Science corner  VIII B', w / 2, h - 36, 28, w * .8, KALAM, 700)
}
const dial: Draw = (x, w) => {
  const c = w / 2; x.fillStyle = '#fbf6e6'; x.beginPath(); x.arc(c, c, c, 0, TAU); x.fill(); x.fillStyle = x.strokeStyle = '#33302c'
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r = i % 5 ? .93 : .87; x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(c + Math.sin(a) * c * r, c - Math.cos(a) * c * r); x.lineTo(c + Math.sin(a) * c * .97, c - Math.cos(a) * c * .97); x.stroke() }
  for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; fitText(x, String(i), c + Math.sin(a) * c * .72, c - Math.cos(a) * c * .72, 40, 60, BALOO, 600) }
}

export function makeClassroom(): Classroom {
  const group = new THREE.Group()
  /* ---- the player's desk ---- */
  const top = new THREE.MeshStandardMaterial({ roughness: .62 }), edge = new THREE.MeshStandardMaterial({ roughness: .75 })
  const slab = mesh(new THREE.BoxGeometry(52, 2, 34), [edge, edge, top, edge, edge, edge], [0, -1, 0], group); slab.name = 'desk'
  const steel = '#5d6a72', legs = new Batch()
  for (const s of [-1, 1]) { for (const z of [-13, 13]) legs.add(new RoundedBoxGeometry(2, 41.5, 2, 2, .4), steel, [s * 23.5, -22.8, z]).box(2.7, .9, 2.7, '#33393d', [s * 23.5, FLOOR + .45, z]); legs.box(1.5, 1.8, 25, steel, [s * 23.5, -3, 0]).box(1.4, 1.4, 25, steel, [s * 23.5, -36, 0]) }
  legs.box(46, 1.8, 1.5, steel, [0, -3, -13]).box(46, 1.4, 1.4, steel, [0, -36, -13]).box(45, .8, 23, '#8a6238', [0, -11, 0])
  legs.mesh({ roughness: .5 }, group)

  /* ---- shell of the room ---- */
  const wall = new THREE.MeshStandardMaterial({ roughness: .95 }), quiet = (m: THREE.Mesh) => { m.castShadow = false; return m }
  const panel = (w: number, h: number, p: V3, ry = 0) => quiet(mesh(new THREE.PlaneGeometry(w, h), wall, p, group, [0, ry, 0]))
  panel(SIDE * 2, CEIL - FLOOR, [0, (CEIL + FLOOR) / 2, BACK]); for (const s of [-1, 1]) panel(300, CEIL - FLOOR, [s * SIDE, (CEIL + FLOOR) / 2, 0], -s * Math.PI / 2)
  const tiles = canvasTexture(512, 512, (x, w) => { const R = rng(6); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = shade('#b3a690', (R() - .5) * .1); x.fillRect(i * w / 4, j * w / 4, w / 4, w / 4) } x.strokeStyle = 'rgba(90,76,60,.4)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, w); x.moveTo(0, i * w / 4); x.lineTo(w, i * w / 4); x.stroke() } for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${R() < .5 ? '70,55,40' : '255,245,225'},${R() * .1})`; x.fillRect(R() * w, R() * w, 3, 2) } })
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(4, 5)
  quiet(mesh(new THREE.PlaneGeometry(SIDE * 2, 300), new THREE.MeshStandardMaterial({ map: tiles, roughness: .8 }), [0, FLOOR, 0], group, [-Math.PI / 2, 0, 0]))

  const far = new Batch(), glass = new Batch(), DUSTY = '#86a9b0', FRAME = '#5b8291', BAR = '#46616c'
  far.box(SIDE * 2, 44, 1, DUSTY, [0, FLOOR + 22, BACK + .3]).box(SIDE * 2, 1.5, 1.6, '#5f8089', [0, .4, BACK + .4]).box(SIDE * 2, 5, 1.8, '#6b5a4a', [0, FLOOR + 2.5, BACK + .5])
  for (const s of [-1, 1]) far.box(1, 44, 300, DUSTY, [s * (SIDE - .3), FLOOR + 22, 0]).box(1.6, 1.5, 300, '#5f8089', [s * (SIDE - .4), .4, 0]).box(1.8, 5, 300, '#6b5a4a', [s * (SIDE - .5), FLOOR + 2.5, 0])
  /* barred windows: two beside the board, three down each side */
  const window_ = (w: number, h: number, p: V3, ry: number) => {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(...p), b = (a: number, c: number, d: number, col: string, q: V3) => far.box(a, c, d, col, q, [0, 0, 0], M)
    glass.add(new THREE.PlaneGeometry(w, h), '#ffffff', [0, 0, .5], [0, 0, 0], 1, M)
    for (const s of [-1, 1]) { b(2.2, h + 4.4, 2.6, FRAME, [s * (w / 2 + 1.1), 0, .8]); b(w, 2.2, 2.6, FRAME, [0, s * (h / 2 + 1.1), .8]) }
    b(w + 8, 1.4, 5, '#d9cba6', [0, -h / 2 - 2.8, 1.8]); b(1.5, h, 1.6, FRAME, [0, 0, .9])
    for (let i = 1; i < 8; i++) if (i !== 4) far.add(new THREE.CylinderGeometry(.36, .36, h, 7), BAR, [(i / 8 - .5) * w, 0, 1.4], [0, 0, 0], 1, M)
    for (const y of [-.25, .25]) b(w, .8, .7, BAR, [0, y * h, 1.4])
  }
  for (const s of [-1, 1]) { window_(27, 42, [s * 101, 33, BACK + .3], 0); for (const z of [-104, -50, 4]) window_(34, 42, [s * (SIDE - .3), 33, z], -s * Math.PI / 2) }
  const pane = new THREE.MeshBasicMaterial({ vertexColors: true }), panes = glass.mesh({}, group, false); (panes.material as THREE.Material).dispose(); panes.material = pane; panes.receiveShadow = false

  /* ---- blackboard ---- */
  const WOOD = '#83582f'
  for (const s of [-1, 1]) far.box(2.6, 56, 2.6, WOOD, [s * 64.3, 27, BACK + 1.6]).box(131, 2.6, 2.6, WOOD, [0, 27 + s * 26.7, BACK + 1.6])
  far.box(127, 52, 1.2, '#24493b', [0, 27, BACK + 1.4]).box(124, 1, 5, '#94683a', [0, -.3, BACK + 5]).box(124, 1.3, .7, '#94683a', [0, .1, BACK + 7.3])
  for (const [x, c, l] of [[-40, '#fdfdf5', 4], [-34, '#ffb9c8', 3], [22, '#fdfdf5', 3.4], [27, '#ffe48a', 2.6], [31, '#fdfdf5', 1.6]] as const) far.add(new THREE.CylinderGeometry(.5, .5, l, 8), c, [x, .75, BACK + 5.2], [0, .3, Math.PI / 2])
  far.add(new RoundedBoxGeometry(8, 1.5, 3, 2, .3), '#9a6b3c', [44, 2.1, BACK + 5]).box(7.8, 1.2, 2.8, '#4a4640', [44, .9, BACK + 5])
  quiet(mesh(new THREE.PlaneGeometry(126, 51), new THREE.MeshStandardMaterial({ map: canvasTexture(1600, 640, board), roughness: .95 }), [0, 27, BACK + 2.2], group))

  /* ---- clock, chart ---- */
  far.add(new THREE.CylinderGeometry(6.9, 6.9, 1.8, 32), '#7a4b2a', [76, 48, BACK + 1], [Math.PI / 2, 0, 0])
  quiet(mesh(new THREE.CircleGeometry(6.1, 32), new THREE.MeshStandardMaterial({ map: canvasTexture(320, 320, dial), roughness: .6 }), [76, 48, BACK + 2], group))
  const hand = (w: number, l: number, c: string, z: number, turn: number) => { const m = quiet(mesh(new THREE.BoxGeometry(w, l, .12).translate(0, l * .42, 0), new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), [76, 48, BACK + z], group)); m.rotation.z = -turn * TAU; return m }
  hand(.62, 3.2, '#2c2926', 2.2, (12 + 40 / 60) / 12); hand(.42, 4.8, '#2c2926', 2.35, 40 / 60); const second = hand(.18, 5.2, '#c62c39', 2.5, 0)
  quiet(mesh(new THREE.PlaneGeometry(17, 23), new THREE.MeshStandardMaterial({ map: canvasTexture(400, 540, chart), roughness: .9 }), [-75.4, 38, BACK + 1], group, [0, 0, .012]))
  far.box(18.4, 1, 1, '#6b4a2c', [-75.4, 49.8, BACK + 1.2]).box(18.4, 1, 1, '#6b4a2c', [-75.4, 26.2, BACK + 1.2])

  /* ---- benches facing the board, so we look at their backs ---- */
  const W = ['#a8733e', '#9c6936', '#b07b45', '#96632f'], R = rng(31)
  const bag = (x: number, z: number, c: string, s = 1) => {
    const d = shade(c, -.22), y = -21; far.add(new RoundedBoxGeometry(11 * s, 13, 5.4, 2, 1.7), c, [x, y, z + 2.9]).add(new RoundedBoxGeometry(10.6 * s, 6.6, 5.9, 2, 1.5), d, [x, y + 3.6, z + 3]).add(new RoundedBoxGeometry(7.8 * s, 5, 1.8, 2, .8), d, [x, y - 3.4, z + 5.7]).box(1.2, 1.5, .5, '#d8c9a4', [x, y + .6, z + 6.1])
    for (const k of [-1, 1]) far.add(limb([[x + k * 2.6, y + 5.6, z + 1.4], [x + k * 2.4, y + 12.6, z + .8], [x + k * 2.2, y + 13.4, z - 1], [x + k * 2.2, y + 10, z - 2]], [.55, .6, .6, .5], 10, 6), d)
  }
  const bench = (x: number, z: number) => {
    const L = 62; for (let i = 0; i < 3; i++) far.box(L, 1.8, 5.1, W[(R() * 4) | 0], [x, -4.9, z - 5.2 + i * 5.2]) // desk top planks
    far.box(L - 4, 12, 1, W[3], [x, -12, z - 7]).box(L - 4, .8, 11, W[1], [x, -13, z - 1])
    for (let i = 0; i < 2; i++) far.box(L, 1.7, 5.2, W[(R() * 4) | 0], [x, -26, z + 13 + i * 5.3]) // seat
    for (let i = 0; i < 2; i++) far.box(L, 4.2, 1.2, W[(R() * 4) | 0], [x, -9.6 - i * 6, z + 21.6]) // back rest
    for (const s of [-1, 1]) { const X = x + s * (L / 2 - 2.5); far.box(1.8, 38, 1.8, steel, [X, -25, z - 5.5]).box(1.8, 38, 1.8, steel, [X, -25, z + 5]).box(1.8, 36, 1.8, steel, [X, -26, z + 20.2]).box(1.6, 1.6, 27, steel, [X, -40, z + 7]).box(1.6, 1.6, 12, steel, [X, -27.7, z + 14]) }
  }
  for (const z of [-58, -92, -124]) for (const s of [-1, 1]) bench(s * 44, z)
  bag(-58, -35.7, '#38577f'); bag(-29, -35.7, '#9b3b3f', .92); bag(56, -35.7, '#4f7550'); bag(32, -69.7, '#c08a34', .95); bag(-46, -69.7, '#6f4f7c', .9)
  // books left on the desks behind
  for (const [x, z, c, r] of [[-60, -60, '#b9854b', .2], [-26, -57, '#3f6fa3', -.15], [30, -59, '#b9854b', .1], [62, -57, '#a84a44', -.3], [-52, -93, '#b9854b', .3], [50, -94, '#4f7550', .1]] as const) far.box(9, 1.2, 12, c, [x, -3.3, z], [0, r, 0]).box(8.7, .9, 12.1, '#f5efdd', [x + .3, -3.3, z], [0, r, 0])
  /* faces down only: on a tall phone the battle camera sits above it and has to see through */
  quiet(mesh(new THREE.PlaneGeometry(SIDE * 2, 300), new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: .95 }), [0, CEIL - .5, 0], group, [Math.PI / 2, 0, 0]))
  const shell = far.mesh({ roughness: .84 }, group, false); shell.receiveShadow = true

  /* ---- ceiling fans ---- */
  const fans = [-46, 46].map((x, n) => {
    const g = new THREE.Group(); g.position.set(x, 66, -86); group.add(g)
    const rod = new Batch().add(new THREE.CylinderGeometry(.7, .7, CEIL - 66, 10), '#e4dac0', [0, (CEIL - 66) / 2 + 1, 0]).add(new THREE.ConeGeometry(2.4, 3, 16), '#e4dac0', [0, 4, 0], [Math.PI, 0, 0]).mesh({}, g, false); rod.name = 'rod'
    const hub = new THREE.Group(); g.add(hub); const b = new Batch().add(new THREE.CylinderGeometry(4.6, 4, 2.6, 24), '#8a6a4a').add(new THREE.SphereGeometry(2.6, 16, 8), '#d8b45a', [0, -1.2, 0], [0, 0, 0], [1, .5, 1])
    for (let i = 0; i < 3; i++) { const M = new THREE.Matrix4().makeRotationY(i * TAU / 3); b.box(7, .5, 1.6, '#6b4f36', [6.5, 0, 0], [0, 0, 0], M).add(new RoundedBoxGeometry(20, .5, 5.6, 1, .24), '#b08d62', [18.5, 0, 0], [.16, 0, 0], 1, M) }
    b.mesh({ roughness: .6 }, hub, false); hub.rotation.y = n; return hub
  })

  /* ---- light ---- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b99c78', 1.75), sun = new THREE.DirectionalLight('#ffffff', 2)
  sun.position.set(-44, 66, 28); sun.target.position.set(0, 0, -6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 36, bottom: -36, near: 20, far: 150 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 3.5
  group.add(hemi, sun, sun.target)
  /* soft slanting shafts from the windows on the sunny side */
  const beam = canvasTexture(128, 256, (x, w, h) => { const im = x.createImageData(w, h); for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const u = X / (w - 1) * 2 - 1, v = Y / (h - 1), side = (1 - u * u) ** 1.4, i = (Y * w + X) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * side * (1 - v) ** 1.3 * Math.min(1, v * 9) } x.putImageData(im, 0, 0) })
  const shaftMat = new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  const shafts = [-104, -50].flatMap(z => [-9, 0, 9].map(o => {
    const a: V3 = [-SIDE + 3, 54, z + o - 6], b: V3 = [-SIDE + 3, 14, z + o + 6], d: V3 = [96, -70, -14], g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, a[0] + d[0], a[1] + d[1], a[2] + d[2], b[0] + d[0], b[1] + d[1], b[2] + d[2]], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setIndex([0, 1, 2, 1, 3, 2])
    const m = new THREE.Mesh(g, shaftMat); m.renderOrder = 6; group.add(m); return m
  }))

  const setDesk = (id: string) => { const d = DESKS.find(i => i.id === id) ?? DESKS[0]; top.map?.dispose(); top.map = deskTexture(d.id); top.needsUpdate = true; edge.color.set(shade(d.tones[1], -.12)) }
  const setLight = (id: string) => {
    const l = LIGHTS.find(i => i.id === id) ?? LIGHTS[0], dull = l.id === 'monsoon'
    hemi.color.set('#ffffff').lerp(new THREE.Color(l.sky), .5).lerp(new THREE.Color(l.sun), .12); hemi.groundColor.set('#b99c78').lerp(new THREE.Color(l.sky), dull ? .4 : .08)
    hemi.intensity = 1.72 * (dull ? 1.18 : l.power); sun.color.set(l.sun).lerp(new THREE.Color('#ffffff'), .5); sun.intensity = (dull ? 1.2 : 2.05) * l.power; sun.shadow.radius = dull ? 8 : 3.5
    wall.color.set(l.wall).lerp(new THREE.Color('#ffffff'), .2); pane.color.set(l.sky); shaftMat.color.set(l.sun); shaftMat.opacity = dull ? .05 : .3 * l.power
  }
  setDesk('teak'); setLight('afternoon')
  return {
    group, setDesk, setLight,
    update(t, dt) { fans[0].rotation.y += dt * 6.5; fans[1].rotation.y += dt * 5.6; second.rotation.z = -Math.floor(t) / 60 * TAU; shafts.forEach((s, i) => { s.position.y = Math.sin(t * .2 + i) * .6 }) },
  }
}
