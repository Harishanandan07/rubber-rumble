/** Things on the desk: hub objects that open, clutter, the ruler fence and the collection tray. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeEraser, makeHexCase } from './eraserMesh.ts'
import { BALOO, Batch, KALAM, TAU, canvasTexture, fitText, material, mesh, rng, shade, type Draw, type V3 } from './textures.ts'

export interface Prop { group: THREE.Group; setOpen(k: number): void }
const clamp = (v: number) => Math.max(0, Math.min(1, v)), ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k) }
const paper = (w: number, h: number, draw: Draw) => new THREE.MeshStandardMaterial({ map: canvasTexture(w, h, draw), roughness: .9 })
const flat = (w: number, d: number, m: THREE.Material, p: V3, parent: THREE.Object3D) => { const o = mesh(new THREE.PlaneGeometry(w, d), m, p, parent, [-Math.PI / 2, 0, 0]); o.castShadow = false; return o }

/** A pencil lying along x, point toward +x, resting on y = 0. dip = colour of the end */
function pencil(b: Batch, len: number, body: string, dip: string, p: V3, yaw: number, roll = 0, parent?: THREE.Matrix4) {
  const r = .42, M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, 0)).setPosition(p[0], p[1] + r * .88, p[2]); if (parent) M.premultiply(parent)
  const rod = (l: number, c: string, x: number, r0 = r, r1 = r, n = 6) => b.add(new THREE.CylinderGeometry(r1, r0, l, n), c, [x, 0, 0], [roll, 0, -Math.PI / 2], 1, M)
  rod(len, body, 0); rod(.9, dip, -len / 2 - .4, r * 1.01, r * 1.01); rod(1.5, '#e6c08a', len / 2 + .75, r, r * .32, 12); rod(.5, '#2f2f33', len / 2 + 1.72, r * .32, .02, 8)
}
/** a curl of wood with its painted rim */
function shaving(b: Batch, p: V3, s: number, turn: number, rim: string) {
  const arc = 3.4 + s, n = 14, pos: number[] = []
  const at = (i: number, k: number) => { const a = i / n * arc, r = .28 + i / n * .3 + k * .32; return [Math.cos(a) * r, .08 + (1 - k) * .3 + Math.sin(a * 1.3) * .1 + i / n * .1, Math.sin(a) * r] }
  for (const [k0, k1, c] of [[0, .82, '#e8c591'], [.82, 1, rim]] as const) { pos.length = 0; for (let i = 0; i < n; i++) { const a = at(i, k0), d = at(i + 1, k0), e = at(i, k1), f = at(i + 1, k1); pos.push(...a, ...d, ...e, ...d, ...f, ...e, ...a, ...e, ...d, ...d, ...e, ...f) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); b.add(g, c, p, [0, turn, 0], s) }
}

/* ---------- notebook ---------- */
const ruled = (left: boolean, lines: [number, string, string?][]): Draw => (x, w, h) => {
  x.fillStyle = '#fffcf1'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9d0e8'; for (let y = 78; y < h - 14; y += 27) x.fillRect(0, y, w, 2)
  x.fillStyle = '#e79a9a'; x.fillRect(left ? w - 66 : 62, 0, 2.5, h); const g = x.createLinearGradient(left ? w : 0, 0, left ? w - 60 : 60, 0); g.addColorStop(0, 'rgba(90,70,40,.28)'); g.addColorStop(1, 'rgba(90,70,40,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; for (const [n, s, c] of lines) { x.fillStyle = c ?? '#24409a'; x.font = `${n ? 400 : 700} ${n ? 25 : 32}px ${KALAM}`; x.fillText(s, left ? 22 : 78, 74 + n * 27) }
}
export function makeNotebook(): Prop {
  const group = new THREE.Group(), g = new THREE.Group(), W = 15, D = 19, BROWN = '#b98a55'; group.add(g)
  new Batch().add(new RoundedBoxGeometry(W, .22, D, 1, .08), BROWN, [0, .11, 0]).box(W - .5, .8, D - .5, '#f4ecd6', [.05, .62, 0]).box(.4, 1.24, D, shade(BROWN, -.1), [-W / 2 + .05, .62, 0]).mesh({ roughness: .9 }, g)
  for (let i = 0; i < 3; i++) { const l = mesh(new THREE.BoxGeometry(W - .42, .03, D - .42), material('#d9cfb6'), [.08, .4 + i * .2, 0], g); l.castShadow = false }
  flat(W - .5, D - .5, paper(600, 760, ruled(false, [[0, 'Rubber league'], [2, '1.  Arjun', '#c62c39'], [3, '2.  Karthik'], [4, '3.  Vicky (undefeated!!)'], [6, 'Best of five.'], [7, 'Off the desk = out.'], [9, 'Loser buys one samosa', '#c62c39']])), [.05, 1.035, 0], g)
  /* cover and two loose leaves, all hinged on the spine */
  const hinge = (y: number) => { const h = new THREE.Group(); h.position.set(-W / 2, y, 0); g.add(h); return h }
  const cover = hinge(1.14); mesh(new RoundedBoxGeometry(W, .2, D, 1, .08), material(BROWN, { roughness: .82 }), [W / 2, 0, 0], cover)
  flat(W - .3, D - .3, paper(600, 760, (x, w, h) => { // brown paper, folded at the edges and pasted down
    const R = rng(40); x.fillStyle = BROWN; x.fillRect(0, 0, w, h); for (let i = 0; i < 1300; i++) { x.strokeStyle = `rgba(${R() < .5 ? '95,60,25' : '245,215,165'},${R() * .16})`; x.lineWidth = 1 + R(); const X = R() * w, Y = R() * h, a = R() * TAU, l = 4 + R() * 14; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke() }
    for (const [a, b, c, d] of [[70, 0, 95, h], [0, h * .9, w, h * .86], [w * .7, 0, w, h * .2]]) { x.strokeStyle = 'rgba(80,48,18,.28)'; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.strokeStyle = 'rgba(255,230,185,.3)'; x.beginPath(); x.moveTo(a + 2, b + 2); x.lineTo(c + 2, d + 2); x.stroke() }
    x.save(); x.translate(w / 2 + 14, h * .34); x.rotate(-.02); x.fillStyle = 'rgba(70,40,15,.25)'; x.fillRect(-196, -112, 400, 236); x.fillStyle = '#fffdf6'; x.beginPath(); x.roundRect(-200, -118, 400, 236, 14); x.fill(); x.strokeStyle = '#c62c39'; x.lineWidth = 5; x.beginPath(); x.roundRect(-188, -106, 376, 212, 9); x.stroke()
    x.fillStyle = '#24409a'; fitText(x, 'Maths CW', 0, -48, 66, 330, KALAM, 700); fitText(x, 'VIII B', 0, 36, 60, 330, KALAM, 700); x.fillStyle = '#b9c6d8'; for (const y of [-8, 74]) x.fillRect(-160, y, 320, 2.5); x.restore()
  }), [W / 2, .106, 0], cover)
  flat(W - .3, D - .3, material('#e9dcc0', { roughness: .95 }), [W / 2, -.106, 0], cover).rotation.x = Math.PI / 2
  const rough = paper(600, 760, ruled(true, [[0, 'Rough work'], [2, '(a + b)² = a² + 2ab + b²'], [4, '23 × 17 = 391'], [6, 'spin → right hand'], [7, 'hit → same way'], [8, 'steal → opposite way', '#c62c39']]))
  const leaves = [0, 1].map(i => { const h = hinge(1.07 - i * .015); mesh(new THREE.PlaneGeometry(W - .7, D - .7), material('#fdf8e8', { side: THREE.DoubleSide, roughness: .95 }), [W / 2, 0, 0], h, [-Math.PI / 2, 0, 0]).castShadow = false; return h })
  const back = mesh(new THREE.PlaneGeometry(W - .7, D - .7), rough, [W / 2, -.02, 0], leaves[1], [Math.PI / 2, 0, Math.PI]); back.castShadow = false // the page you see on the left
  const setOpen = (k: number) => {
    k = clamp(k); const e = ease(k), a = e * (Math.PI - .02); cover.rotation.z = a; cover.position.y = 1.14 - e * .8; g.position.x = e * W / 2
    leaves.forEach((h, i) => { const q = ease((k - .12 - i * .16) / (.8 - i * .02)); h.visible = k > .01; h.rotation.z = q * (Math.PI - .05 - i * .03); h.position.y = 1.07 - q * (.5 - i * .04) })
  }
  setOpen(0); return { group, setOpen }
}

/* ---------- pencil box ---------- */
export function makePencilBox(): Prop {
  const group = new THREE.Group(), W = 20, D = 9, H = 2.1, INK = '#e8a92e', STEEL = '#c9cfd3', b = new Batch()
  b.add(new RoundedBoxGeometry(W, .3, D, 2, .12), INK, [0, .15, 0]).box(W - .5, .1, D - .5, STEEL, [0, .34, 0])
  for (const s of [-1, 1]) b.add(new RoundedBoxGeometry(W, H, .28, 2, .1), INK, [0, H / 2, s * (D / 2 - .14)]).add(new RoundedBoxGeometry(.28, H, D, 2, .1), INK, [s * (W / 2 - .14), H / 2, 0]).box(W - .6, H - .3, .06, STEEL, [0, H / 2 + .1, s * (D / 2 - .31)]).box(.06, H - .3, D - .6, STEEL, [s * (W / 2 - .31), H / 2 + .1, 0])
  b.box(.16, H - .5, D - .6, STEEL, [2.9, H / 2, 0]) // the divider
  for (const x of [-6, 6]) b.add(new THREE.CylinderGeometry(.24, .24, 2.4, 10), '#a9b0b5', [x, H, -D / 2 - .08], [0, 0, Math.PI / 2])
  b.mesh({ roughness: .42, metalness: .12 }, group)
  const inside = new Batch(), N = ['#ff6a1f', '#c8ea2c', '#ff2f8e', '#1f9cf0']
  N.forEach((c, i) => pencil(inside, 10 - i * .7, c, '#17171a', [-3.9 - i * .3, .4, -3.1 + i * 1.05], .02 * (i - 1), i)); pencil(inside, 9, '#c62c39', '#17171a', [-3.8, .4, 1.5], -.03); pencil(inside, 7.4, '#2456b8', '#f0ead8', [-4.6, 1.05, -.6], .16)
  inside.box(11, .16, 1.7, '#eed58b', [-3.6, .48, 3.05]).add(new THREE.CylinderGeometry(.36, .36, 7.5, 12), '#f3f5f7', [-4, 1.1, 2.6], [0, .1, Math.PI / 2]).add(new THREE.CylinderGeometry(.39, .39, 2.6, 12), '#2456b8', [-6.3, 1.1, 2.83], [0, .1, Math.PI / 2])
  inside.mesh({ roughness: .55 }, group)
  const kit = new THREE.Group(), hex = makeEraser({ body: 'hex', tip: 'nib', sticker: 'none', hex: 'pink' }, { blur: false, withTip: false }); hex.group.position.y = .12; kit.add(makeHexCase(), hex.group); kit.position.set(6.35, .4, 0); group.add(kit)
  /* lid, hinged along the back edge */
  const lid = new THREE.Group(); lid.position.set(0, H, -D / 2); group.add(lid)
  const L = new Batch().add(new RoundedBoxGeometry(W + .24, .26, D + .2, 2, .11), '#c0392f', [0, .4, D / 2]).box(W - .3, .05, D - .3, STEEL, [0, .25, D / 2])
  for (const s of [-1, 1]) L.box(W + .2, .5, .14, '#c0392f', [0, .16, D / 2 + s * (D / 2 + .03)]).box(.14, .5, D + .2, '#c0392f', [s * (W / 2 + .05), .16, D / 2])
  L.add(new RoundedBoxGeometry(2.2, .34, .3, 2, .1), '#d9dee1', [0, .16, D + .2]).mesh({ roughness: .4, metalness: .12 }, lid)
  flat(W - .5, D - .5, new THREE.MeshStandardMaterial({ roughness: .42, map: canvasTexture(1000, 440, (x, w, h) => {
    x.fillStyle = '#c0392f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f2c14b'; x.lineWidth = 7; x.beginPath(); x.roundRect(20, 20, w - 40, h - 40, 26); x.stroke()
    x.fillStyle = '#f2c14b'; x.beginPath(); x.roundRect(46, 46, w - 92, h - 92, 14); x.fill(); x.fillStyle = '#24365f'; fitText(x, 'GEOMETRY BOX', w * .4, h * .38, 104, w * .62, BALOO); x.font = ''; fitText(x, 'mathematical drawing instruments', w * .4, h * .6, 34, w * .6, BALOO, 600)
    x.strokeStyle = '#24365f'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; const cx = w * .83, cy = h * .5; x.beginPath(); x.moveTo(cx - 70, cy + 105); x.lineTo(cx, cy - 95); x.lineTo(cx + 70, cy + 105); x.moveTo(cx, cy - 95); x.lineTo(cx, cy - 128); x.stroke(); x.beginPath(); x.arc(cx, cy - 95, 118, .95, 2.18); x.stroke(); x.fillStyle = '#c0392f'; x.beginPath(); x.arc(cx, cy - 95, 17, 0, TAU); x.fill()
    N.forEach((c, i) => { x.fillStyle = c; x.fillRect(w * .1 + i * w * .155, h * .71, w * .14, 16) })
    const R = rng(5); x.strokeStyle = 'rgba(255,250,235,.4)'; for (let i = 0; i < 26; i++) { x.lineWidth = 1 + R(); const X = R() * w, Y = R() * h; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (R() - .5) * 90, Y + (R() - .5) * 40); x.stroke() }
  }) }), [0, .54, D / 2], lid)
  const setOpen = (k: number) => { lid.rotation.x = -ease(k) * 1.9 }
  setOpen(0); return { group, setOpen }
}

/* ---------- sharpener ---------- */
export function makeSharpener(): Prop {
  const group = new THREE.Group(), body = new THREE.Group(), RED = '#d8433b'; group.add(body)
  /* wedge block with finger grips, seen from the side then pushed through */
  const s = new THREE.Shape(); s.moveTo(-2.5, 0); s.lineTo(2.5, 0); s.lineTo(2.5, 2.9); s.lineTo(-2.5, 2.1); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.9, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 3 }); g.translate(0, .16, -1.45)
  const b = new Batch().add(g, RED); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) b.add(new RoundedBoxGeometry(.24, 1.5, .24, 1, .1), shade(RED, -.16), [-1 + i * .5, 1.15, k * 1.62])
  b.add(new THREE.CylinderGeometry(.78, .78, .12, 22), '#3a1614', [2.68, 1.5, 0], [0, 0, Math.PI / 2]).mesh({ roughness: .45 }, body)
  const tilt = Math.atan2(.8, 5), blade = new Group3(body, [-.1, 2.98, .1], [0, 0, tilt])
  new Batch().add(new RoundedBoxGeometry(4, .14, 1.7, 1, .05), '#cdd3d8').box(3.9, .1, .34, '#eef2f5', [0, .03, .72]).add(new THREE.CylinderGeometry(.46, .5, .22, 18), '#a7afb5', [.1, .14, -.12]).box(.7, .06, .12, '#5b6268', [.1, .27, -.12], [0, .6, 0]).mesh({ roughness: .28, metalness: .3 }, blade.g)
  /* the pencil goes in from +x and turns */
  const slide = new THREE.Group(), spin = new THREE.Group(); slide.position.set(2.7, 1.5, 0); body.add(slide); slide.add(spin)
  const p = new Batch(); p.add(new THREE.CylinderGeometry(.56, .56, 8, 6), '#1f9cf0', [4.6, 0, 0], [0, 0, Math.PI / 2]).add(new THREE.CylinderGeometry(.57, .57, 1.1, 6), '#17171a', [9.1, 0, 0], [0, 0, Math.PI / 2]).add(new THREE.CylinderGeometry(.56, .1, 1.7, 14), '#e6c08a', [-.2, 0, 0], [0, 0, -Math.PI / 2]).box(7.6, .1, .3, '#f4f8fb', [4.6, .48, 0]).mesh({ roughness: .45 }, spin)
  const curls = new Batch(); for (const [x, z, k, r] of [[-3.4, 1.6, 1.3, 0], [-2.4, 2.9, 1.1, 2], [-4.3, -.3, 1, 4], [-1, 2.7, .8, 1], [-3.2, -2.3, .9, 5]]) shaving(curls, [x, 0, z], k, r, '#1f9cf0'); curls.mesh({ side: THREE.DoubleSide, roughness: .9 }, group)
  const fresh = new Batch(); shaving(fresh, [0, 0, 0], 1.2, 0, '#1f9cf0'); const curl = fresh.mesh({ side: THREE.DoubleSide, roughness: .9 }, body)
  const setOpen = (k: number) => { k = clamp(k); spin.rotation.x = k * TAU * 2; slide.position.x = 3.1 - ease(k) * .75; curl.visible = k > .04; curl.scale.setScalar(.3 + k * .8); curl.position.set(-.4 - k * .5, 2.75 + k * .45, .9 + k * .5); curl.rotation.set(-.6 * k, k * 5, .4) }
  setOpen(0); return { group, setOpen }
}
class Group3 { g = new THREE.Group(); constructor(parent: THREE.Object3D, p: V3, r: V3) { this.g.position.set(...p); this.g.rotation.set(...r); parent.add(this.g) } }

/* ---------- report card ---------- */
export function makeReportCard(): Prop {
  const group = new THREE.Group(), card = new THREE.Group(); card.position.z = 7.5; group.add(card)
  new Batch().add(new RoundedBoxGeometry(11, .18, 15, 1, .07), '#e9c86f', [0, .09, -7.5]).box(10.8, .06, 14.8, '#f8f0da', [0, .02, -7.5]).mesh({ roughness: .85 }, card)
  flat(10.8, 14.8, paper(660, 900, (x, w, h) => {
    x.fillStyle = '#f1d68a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7d2433'; x.lineWidth = 6; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 2; x.strokeRect(34, 34, w - 68, h - 68)
    x.fillStyle = '#7d2433'; x.beginPath(); x.moveTo(w / 2 - 44, 62); x.lineTo(w / 2 + 44, 62); x.lineTo(w / 2 + 44, 112); x.quadraticCurveTo(w / 2 + 40, 146, w / 2, 164); x.quadraticCurveTo(w / 2 - 40, 146, w / 2 - 44, 112); x.fill(); x.fillStyle = '#f1d68a'; fitText(x, 'VIII', w / 2, 106, 40, 70, BALOO)
    x.fillStyle = '#7d2433'; fitText(x, 'Report card', w / 2, 226, 92, w * .8, BALOO); x.fillStyle = '#24409a'; fitText(x, 'Std VIII B', w / 2, 300, 42, 300, KALAM, 700)
    x.fillStyle = '#fffaf0'; x.fillRect(66, 352, w - 132, 400); x.strokeStyle = '#b98d4a'; x.lineWidth = 2.5; x.strokeRect(66, 352, w - 132, 400); for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(66, 352 + i * 80); x.lineTo(w - 66, 352 + i * 80); x.stroke() } x.beginPath(); x.moveTo(w * .66, 352); x.lineTo(w * .66, 752); x.stroke()
    x.textBaseline = 'middle'; [['Maths', '78'], ['Science', '81'], ['Hindi', '69'], ['Spinning', 'A+'], ['Conduct', 'Talks a lot']].forEach(([a, b], i) => { x.textAlign = 'left'; x.font = `600 38px ${BALOO}`; x.fillStyle = '#4a3a30'; x.fillText(a, 90, 394 + i * 80); x.fillStyle = i > 2 ? '#c62c39' : '#24409a'; fitText(x, b, w * .78, 392 + i * 80, 38, 140, KALAM, 700) })
    x.fillStyle = '#6b5a3a'; fitText(x, 'Parent’s signature ....................', w / 2, 812, 30, w * .74, KALAM, 400)
  }), [0, .19, -7.5], card)
  const setOpen = (k: number) => { const e = ease(k); card.rotation.x = e * .62; card.position.y = e * 1.4 }
  setOpen(0); return { group, setOpen }
}

/* ---------- bell ---------- */
/** k is the swing itself and may run from -1 to 1 */
export function makeBell(): Prop {
  const group = new THREE.Group(), g = new THREE.Group(), pivot = 7; g.position.y = pivot; group.add(g)
  const P = (l: [number, number][]) => new THREE.LatheGeometry(l.map(p => new THREE.Vector2(...p)), 36), b = new Batch(), at: V3 = [0, -pivot, 0]
  b.add(P([[2.95, .05], [3.2, 0], [3.3, .25], [3.05, .55], [2.65, 1.1], [2.3, 2], [2.05, 3], [1.75, 3.9], [1.2, 4.5], [.5, 4.75], [0, 4.8]]), '#d9a441', at).add(P([[0, 4.5], [1.1, 4.25], [1.9, 2.9], [2.15, 1.9], [2.5, 1], [2.95, .05]]), '#8f6424', at)
  for (const [y, r] of [[1.35, 2.62], [3.55, 1.96]]) b.add(new THREE.TorusGeometry(r, .09, 8, 36), '#f0c766', [0, y - pivot, 0], [Math.PI / 2, 0, 0])
  b.add(new THREE.CylinderGeometry(.62, .78, .6, 18), '#c08c30', [0, 4.95 - pivot, 0]).mesh({ roughness: .3, metalness: .25 }, g)
  new Batch().add(P([[0, 5.1], [.5, 5.15], [.52, 5.6], [.78, 6.5], [.7, 7.4], [.45, 8], [.62, 8.5], [.5, 8.95], [0, 9.1]]), '#7c4526', at).mesh({ roughness: .45 }, g)
  const tongue = new THREE.Group(); tongue.position.y = 4.4 - pivot; g.add(tongue); new Batch().add(new THREE.CylinderGeometry(.1, .1, 3.2, 8), '#6b6f73', [0, -1.6, 0]).add(new THREE.SphereGeometry(.55, 14, 10), '#6b6f73', [0, -3.3, 0]).mesh({ roughness: .4 }, tongue)
  const setOpen = (k: number) => { k = Math.max(-1, Math.min(1, k)); g.rotation.z = k * .5; g.position.y = pivot + Math.abs(k) * 1.5; tongue.rotation.z = -k * .85 }
  setOpen(0); return { group, setOpen }
}

/* ---------- loose things ---------- */
export function makeClutter(): THREE.Group {
  const group = new THREE.Group(), b = new Batch(), R = rng(17)
  pencil(b, 12.5, '#ff6a1f', '#17171a', [-17.2, 0, -16.1], .015); pencil(b, 9.5, '#c62c39', '#17171a', [16.6, 0, -16], -.03, .5); pencil(b, 10.5, '#c8ea2c', '#17171a', [23.4, 0, -9.4], 1.42); pencil(b, 6.5, '#ff2f8e', '#17171a', [25, 0, -7.6], 1.55, .4)
  b.add(new THREE.CylinderGeometry(.48, .52, 2.3, 14), '#fcfbf3', [21.8, .5, -14.9], [Math.PI / 2, 0, .8]).add(new THREE.CylinderGeometry(.4, .42, 1.1, 12), '#ffc2cf', [19.7, .42, -14.7], [Math.PI / 2, 0, -.5])
  for (let i = 0; i < 46; i++) { const left = i % 2, x = left ? -25 + R() * 3.4 : 18.5 + R() * 6, z = left ? -14.6 + R() * 5 : -15.4 + R() * 2.6; b.add(new THREE.CapsuleGeometry(.07 + R() * .06, .16 + R() * .3, 2, 5), ['#f7f3ea', '#ff8fb5', '#d8d2c6', '#8fa3c8'][(R() * 4) | 0], [x, .08, z], [Math.PI / 2, 0, R() * 6]) }
  b.mesh({ roughness: .6 }, group)
  const c = new Batch(); for (const [x, z, s, r, k] of [[-24.4, -13.4, 1.25, 1, '#ff6a1f'], [-22.8, -14.3, 1, 3, '#ff6a1f'], [-24.7, -11.4, .9, 5, '#c62c39'], [24.4, -13.6, 1.1, 2, '#c62c39'], [22.9, -13.2, .8, 0, '#c8ea2c']] as const) shaving(c, [x, 0, z], s, r, k); c.mesh({ side: THREE.DoubleSide, roughness: .9 }, group)
  return group
}

/** Four rulers on edge. The inner faces sit where the Last Spin walls are in BattleSim (24.8 and 15.8). */
export function makeRulerWalls(): THREE.Group {
  const group = new THREE.Group(), H = 1.6, T = .34
  const scale = (n: number) => new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTexture(2048, 64, (x, w, h) => {
    const R = rng(n), u = w / n; x.fillStyle = '#dfb36c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${R() < .6 ? '140,85,30' : '255,235,190'},${R() * .2})`; x.fillRect(R() * w, R() * h, 8 + R() * 60, 1) }
    x.fillStyle = '#3b2716'; for (let i = 0; i <= n * 10; i++) { const l = i % 10 ? i % 5 ? .16 : .25 : .36; x.fillRect(i * u / 10 - .6, 0, i % 10 ? 1.1 : 2, h * l) }
    for (let i = 1; i < n; i++) fitText(x, String(i), i * u, h * .62, 27, u * .8, BALOO, 600)
  }) }), wood = material('#c99a55', { roughness: .65 })
  const make = (n: number, p: V3, ry: number) => { const m = scale(n); mesh(new THREE.BoxGeometry(n, H, T), [wood, wood, wood, wood, m, m], p, group, [0, ry, 0]) }
  const x = 24.8 + T / 2, z = 15.8 + T / 2; make(50, [0, H / 2, -z], 0); make(50, [0, H / 2, z], 0); make(31.6, [-x, H / 2, 0], Math.PI / 2); make(31.6, [x, H / 2, 0], -Math.PI / 2)
  /* old rubber stubs wedged behind to hold them up */
  const b = new Batch(); for (const s of [-1, 1]) { for (const k of [-16, 0, 16]) b.add(new RoundedBoxGeometry(2, .95, .66, 2, .14), ['#f58ab4', '#f8f6ee', '#7fb2d8'][(k / 16 + 1 + (s > 0 ? 1 : 0)) % 3], [k + s, .475, s * 16.5]); for (const k of [-9, 9]) b.add(new RoundedBoxGeometry(.66, .95, 2, 2, .14), k * s > 0 ? '#f8f6ee' : '#9cc58c', [s * 25.5, .475, k]) }
  b.mesh({ roughness: .8 }, group); return group
}

/* ---------- collection tray ---------- */
const TW = 34, TD = 24, CX = 8.1, CZ = 7.5
/** centres of the 12 compartments, left to right, back row first. The floor of each is at y = .5 */
export const TRAY_SLOTS: [number, number][] = Array.from({ length: 12 }, (_, i) => [((i % 4) - 1.5) * CX, (Math.floor(i / 4) - 1) * CZ])
export function makeTray(): THREE.Group {
  const group = new THREE.Group(), b = new Batch(), RIM = '#b9c1c6', IN = '#9fa9af', H = 1.7
  b.add(new RoundedBoxGeometry(TW, .5, TD, 2, .2), RIM, [0, .25, 0])
  for (const s of [-1, 1]) b.add(new RoundedBoxGeometry(TW, H, .5, 2, .2), RIM, [0, H / 2, s * (TD / 2 - .25)]).add(new RoundedBoxGeometry(.5, H, TD, 2, .2), RIM, [s * (TW / 2 - .25), H / 2, 0]).add(new RoundedBoxGeometry(TW + .5, .24, .9, 2, .11), '#cfd6da', [0, H, s * (TD / 2 - .15)]).add(new RoundedBoxGeometry(.9, .24, TD + .5, 2, .11), '#cfd6da', [s * (TW / 2 - .15), H, 0]).add(new THREE.TorusGeometry(1.7, .22, 8, 18, Math.PI), '#aeb7bc', [s * (TW / 2 + .2), H - .3, 0], [Math.PI / 2, 0, -s * Math.PI / 2])
  for (let i = 0; i < 3; i++) b.box(.22, .95, TD - .8, IN, [(i - 1) * CX, .9, 0]); for (const s of [-.5, .5]) b.box(TW - .8, .95, .22, IN, [0, .9, s * CZ])
  for (const [x, z] of TRAY_SLOTS) b.add(new RoundedBoxGeometry(CX - .7, .06, CZ - .7, 1, .02), '#8f9aa1', [x, .5, z])
  b.mesh({ roughness: .4, metalness: .15 }, group); return group
}
