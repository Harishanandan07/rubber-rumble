/** Classmates and hands. Kids sit behind a desk edge: group origin is at desk height, face toward +z. */
import * as THREE from 'three'
import { Batch, TAU, limb, mesh, shade, type V3 } from './textures.ts'

export type Hair = 'bowl' | 'side' | 'spike' | 'plaits'
export interface Kid { group: THREE.Group; update(t: number, lookX: number, lookZ: number, dt: number): void; cheer(amount: number): void }
const R = 6.3, HAIR = '#1f1613', SHIRT = '#f1f3f4', TIE = '#8a1f30'
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), step = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
/** Head surface: a ball with full cheeks and a narrower chin. a = angle from the nose toward +x, e = height angle, push = out from the skin. */
function face(a: number, e: number, push = 0): V3 {
  const r = R + push, y = Math.sin(e), c = Math.cos(e), low = Math.max(0, -y), n = 1 - .2 * low * low - .03 * Math.max(0, y)
  return [Math.sin(a) * c * r * n * .97, y * r * (y < 0 ? 1.03 : 1.02), Math.cos(a) * c * r * (.96 + .05 * low)]
}
function skull(w: number, h: number, push: (a: number, e: number) => number) {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const e = Math.asin(clamp(p.getY(i), -1, 1)), a = Math.atan2(p.getX(i), p.getZ(i)); p.setXYZ(i, ...face(a, e, push(a, e))) }
  // close the seam before smoothing, or it shows as a line
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const q = g.toNonIndexed(); q.computeVertexNormals(); const P = q.attributes.position, N = q.attributes.normal, sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${P.getX(i).toFixed(2)},${P.getY(i).toFixed(2)},${P.getZ(i).toFixed(2)}`
  const v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { const k = key(i); v.fromBufferAttribute(N, i); const s = sum.get(k); if (s) s.add(v); else sum.set(k, v.clone()) }
  for (let i = 0; i < P.count; i++) { v.copy(sum.get(key(i))!).normalize(); N.setXYZ(i, v.x, v.y, v.z) } g.dispose(); return q
}
/** lowest height angle that carries hair, going round from the forehead to the nape */
function hairline(style: Hair, a: number) {
  const s = Math.abs(a), front = style === 'bowl' ? .5 : style === 'spike' ? .66 : .6
  let h = front - .12 * step(.5, 1, s) - (style === 'plaits' ? .3 : .52) * step(1, 1.4, s) // temple, then sideburn in front of the ear
  h += .16 * step(1.42, 1.55, s) * (1 - step(1.85, 2.05, s)) // clear of the ear
  return h - (style === 'spike' ? .32 : .48) * step(1.75, 2.3, s)
}
function hair(style: Hair, b: Batch) {
  const part = style === 'side' ? -.24 : 0, parted = style === 'side' || style === 'plaits'
  b.add(skull(50, 30, (a, e) => {
    const on = step(-.02, .13, e - hairline(style, a) + .025 * Math.sin(a * 23)), x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e)
    const strands = parted ? Math.sin(Math.atan2(z, y + .25) * 21) : Math.sin(a * 17 + e * 2)
    let t = (style === 'spike' ? .42 + .25 * step(.5, 1.1, e) : style === 'bowl' ? .95 : .72 + .2 * step(.3, 1, e)) + .07 * strands * (1 - step(1.2, 1.5, e) * (parted ? 0 : 1))
    if (parted && z > -.35 && y > .2) t -= .5 * Math.exp(-(((x - part) / .035) ** 2))
    return -.35 + on * (.35 + t)
  }), HAIR)
  const lock = (p: [number, number, number][], r: number[]) => b.add(limb(p.map(q => face(...q)), r, 7, 6), HAIR)
  if (style === 'bowl') for (let i = 0; i < 11; i++) { const a = (i - 5) * .205, j = Math.sin(i * 7.3) * .035; lock([[a * .7, 1.08, .55], [a * .9, .8, .95], [a + j, .52, .72], [a * 1.02 + j * 2.4, .29 + Math.abs(a) * -.05 + j, .22]], [.55, .92, .86, .16]) }
  if (style === 'side') {
    for (let i = 0; i < 7; i++) { const k = i / 6; lock([[-.36 + k * .1, .98 - k * .02, .55], [-.02 + k * .34, .9 - k * .1, 1.15], [.3 + k * .62, .66 - k * .12, .95], [.62 + k * .62, .43 - k * .22, .3]], [.5, .95, .82, .15]) }
    for (let i = 0; i < 3; i++) lock([[-.42, 1 - i * .02, .5], [-.7 - i * .12, .78 - i * .08, .75], [-.98 - i * .16, .42 - i * .14, .25]], [.45, .75, .15])
  }
  if (style === 'plaits') for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const k = i / 4; lock([[s * .05, 1.12 - k * .06, .45], [s * (.42 + k * .1), .92 - k * .2, .72], [s * (.9 + k * .1), .6 - k * .24, .62], [s * 1.42, .24 - k * .2, .45]], [.4, .72, .72, .4]) }
    // the plait: strands laid over one another in turn, coming forward over the shoulder
    for (let i = 0; i < 7; i++) { const k = i / 6, x = s * (6.35 + Math.sin(k * 3) * .5), y = -2.1 - k * 8.2, z = -1.4 + k * 3.2, q = 1.18 - k * .32; for (const d of [-1, 1]) b.add(new THREE.SphereGeometry(1, 10, 8), HAIR, [x + d * .42 * q, y - (d > 0 ? .55 : 0), z], [0, 0, d * .62], [.72 * q, 1.05 * q, .82 * q]) }
    b.add(limb([[s * 6.4, -10.6, 1.8], [s * 6.5, -11.8, 2.1], [s * 6.3, -13, 2.2]], [.45, .8, .12], 6, 7), HAIR)
    const Y = -10.6, red = '#c62c39'; b.add(new THREE.SphereGeometry(.55, 8, 7), red, [s * 6.4, Y, 2.35]); for (const d of [-1, 1]) { b.add(new THREE.SphereGeometry(1, 10, 8), red, [s * 6.4 + d * 1.15, Y + .35, 2.35], [0, 0, d * .5], [1.05, .62, .34]); b.add(new THREE.SphereGeometry(1, 8, 6), red, [s * 6.4 + d * .55, Y - 1.05, 2.45], [0, 0, d * .35], [.34, .95, .16]) }
  }
  if (style === 'spike') { // short tufts, brushed up and a little forward
    for (const [e, n, l] of [[.72, 9, 1.4], [.95, 9, 1.8], [1.2, 7, 2], [1.48, 4, 2]] as const) for (let i = 0; i < n; i++) { const span = e < .8 ? 2.3 : e < 1.1 ? 4 : 6.28, a = -span / 2 + (i + .5) * span / n + Math.sin(i * 5 + e * 9) * .1, p = face(a, e, .2), h = l * (.85 + .25 * Math.sin(i * 3.7 + e)); b.add(limb([p, [p[0] * 1.07, p[1] + h * .55, p[2] * 1.05 + .3], [p[0] * 1.12 + Math.sin(i * 9) * .35, p[1] + h * 1.15, p[2] * 1.08 + 1]], [1.05, .72, .06], 6, 7), HAIR) }
  }
}

export function makeKid(o: { skin: string; hair: Hair }): Kid {
  const group = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), skin = o.skin, dark = shade(skin, -.28), warm = '#' + new THREE.Color(skin).lerp(new THREE.Color('#c8503f'), .22).getHexString()
  group.add(body); body.add(head); head.position.y = 12.5
  /* shirt, collar, tie */
  const S = new Batch(), T: [number, number][] = [[6.9, -16], [7.3, -10], [7.5, -4], [7.35, .2], [6.5, 2.9], [4.7, 4.6], [2.7, 5.5], [0, 5.6]], DZ = .64
  S.add(new THREE.LatheGeometry(new THREE.SplineCurve(T.map(p => new THREE.Vector2(...p))).getPoints(16), 26), SHIRT, [0, 0, 0], [0, 0, 0], [1, 1, DZ])
  const chest = (y: number) => { const i = T.findIndex(p => p[1] >= y), [r1, y1] = T[i], [r0, y0] = T[i - 1]; return (r0 + (r1 - r0) * (y - y0) / (y1 - y0)) * DZ }
  S.add(new THREE.CylinderGeometry(2.75, 3.5, 1.5, 20, 1, true), '#fbfbfa', [0, 5.5, .15], [.1, 0, 0])
  for (const s of [-1, 1]) { const f = new THREE.Shape([[0, 0], [2.9, .8], [2.5, -1.7], [1.1, -2.6]].map(([x, y]) => new THREE.Vector2(x * s, y))); S.add(new THREE.ExtrudeGeometry(f, { depth: .22, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }), '#ffffff', [s * .35, 5.35, 2.55], [-.62, s * .3, 0]) }
  S.box(2.7, 2.6, .2, '#e3e6e9', [3.6, -3.4, chest(-3) - .5], [0, .42, 0]).box(2.75, .5, .25, '#d6dade', [3.6, -2.2, chest(-3) - .48], [0, .42, 0])
  S.add(limb([[4, -2.6, 4.5], [4, -1.2, 4.75]], [.17, .17], 3, 6), '#2456b8')
  for (const y of [-6.5, -9.5]) S.add(new THREE.SphereGeometry(.28, 8, 6), '#cfd4d8', [1.6, y, chest(y) + .02])
  S.add(new THREE.SphereGeometry(1, 12, 8), TIE, [0, 4.1, 3.95], [.4, 0, 0], [.95, .85, .6])
  const blade: V3[] = [[0, 3.7, 4], [0, 1.6, chest(1.6) + .4], [0, -2, chest(-2) + .35], [0, -6, chest(-6) + .35], [0, -7.2, chest(-7) + .3]]
  for (let i = 0; i < 4; i++) { const w0 = [.65, 1, 1.3, 1.55, 0][i], w1 = [.65, 1, 1.3, 1.55, 0][i + 1], [, ya, za] = blade[i], [, yb, zb] = blade[i + 1], g = new THREE.BufferGeometry(), q = [[-w0, ya, za], [w0, ya, za], [-w1, yb, zb], [w1, yb, zb], [0, ya, za + .3], [0, yb, zb + (w1 ? .3 : 0)]], at = (...n: number[]) => n.flatMap(k => q[k]); g.setAttribute('position', new THREE.Float32BufferAttribute(at(0, 2, 4, 2, 5, 4, 4, 5, 1, 5, 3, 1), 3)); g.computeVertexNormals(); S.add(g, i % 2 ? shade(TIE, .06) : TIE) }
  for (const y of [.6, -2.4, -5]) S.box(1.7 + (.6 - y) * .14, .34, .12, '#d9a63c', [0, y, chest(y) + .72], [0, 0, .3])
  S.mesh({ roughness: .85 }, body)
  /* arms, swinging from the shoulder when they cheer */
  const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 6.5, 1.6, 0); body.add(g); const b = new Batch()
    b.add(limb([[0, 0, 0], [s * 1.5, -3.2, .1], [s * 1.9, -7.2, .7], [s * 1.5, -12.6, 2.6]], [2.35, 2.3, 1.95, 1.65], 14, 14), SHIRT).add(new THREE.CylinderGeometry(1.8, 1.8, 1.3, 16), '#ffffff', [s * 1.5, -12.4, 2.5], [-.35, 0, 0])
    b.add(limb([[s * 1.5, -12.6, 2.6], [s * 1.4, -14.6, 3.3]], [1.15, 1.2], 4, 10), skin).add(new THREE.SphereGeometry(1.75, 14, 10), skin, [s * 1.4, -15.6, 3.6], [0, 0, 0], [.95, 1.05, .85]).add(limb([[s * .4, -15, 4], [s * .2, -16.2, 4.7], [s * .9, -16.9, 5]], [.6, .55, .45], 6, 8), skin)
    b.mesh({ roughness: .8 }, g); return { g, s } })
  /* head */
  const H = new Batch()
  H.add(skull(32, 24, () => 0), skin).add(new THREE.CylinderGeometry(2.25, 2.7, 4.6, 18), shade(skin, -.1), [0, -7.3, -.5])
  H.add(new THREE.SphereGeometry(1, 14, 10), shade(skin, .03), face(0, -.13, .02), [-.25, 0, 0], [.8, .62, .66]) // nose
  for (const s of [-1, 1]) {
    const e = face(s * 1.56, -.04, .1); H.add(new THREE.SphereGeometry(1, 14, 12), skin, e, [0, s * -.35, s * -.12], [.62, 1.55, 1.12]).add(new THREE.SphereGeometry(1, 10, 8), dark, [e[0] + s * .33, e[1], e[2] + .22], [0, s * -.35, 0], [.42, 1, .62])
  }
  const front = H.mesh({ roughness: .72 }, head).geometry.attributes, blush = new THREE.Color('#d2604c'), c = new THREE.Color(), at = new THREE.Vector3(), cheek = new THREE.Vector3(...face(.72, -.34))
  for (let i = 0; i < front.position.count; i++) { at.fromBufferAttribute(front.position as THREE.BufferAttribute, i); at.x = Math.abs(at.x); const k = .3 * Math.exp(-at.distanceToSquared(cheek) / 2.6); if (k > .01) { c.fromBufferAttribute(front.color as THREE.BufferAttribute, i).lerp(blush, k); front.color.setXYZ(i, c.r, c.g, c.b) } }
  const tuft = new Batch(); hair(o.hair, tuft); tuft.mesh({ roughness: .58 }, head)
  const eyes = [-1, 1].map(s => {
    const g = new THREE.Group(), a = s * .375, p = face(a, .05, -.22); g.position.set(...p); g.rotation.set(-.05, a * .6, 0); head.add(g)
    const white = new Batch().add(new THREE.SphereGeometry(1, 16, 10), '#fbfaf5', [0, 0, 0], [0, 0, 0], [1.28, 1.42, .56]).add(limb([[-1.28, .55, .3], [-.75, 1.22, .46], [0, 1.45, .5], [.75, 1.22, .46], [1.28, .55, .3]], [.09, .19, .22, .19, .09], 7, 5), HAIR).mesh({ roughness: .35 }, g); white.castShadow = false
    const iris = new Batch().add(new THREE.SphereGeometry(1, 14, 8), '#4a2b17', [0, 0, 0], [0, 0, 0], [.82, .88, .24]).add(new THREE.SphereGeometry(1, 12, 6), '#120c0a', [0, 0, .12], [0, 0, 0], [.48, .52, .2]).add(new THREE.SphereGeometry(1, 8, 6), '#ffffff', [.26, .34, .3], [0, 0, 0], [.2, .22, .08]).mesh({ roughness: .25 }, g); iris.castShadow = false; iris.position.z = .42
    const thick = o.hair === 'plaits' ? .2 : .3, brow = mesh(limb([face(s * .19, .385, .06), face(s * .36, .425, .12), face(s * .58, .33, .04)], [thick * .8, thick, .09], 8, 7), new THREE.MeshStandardMaterial({ color: HAIR, roughness: .7 }), [0, 0, 0], head); brow.castShadow = false
    return { g, iris, brow, s }
  })
  const smile = mesh(limb([face(-.31, -.4, .02), face(-.17, -.52, .06), face(0, -.56, .08), face(.17, -.52, .06), face(.31, -.4, .02)], [.1, .2, .23, .2, .1], 12, 7), new THREE.MeshStandardMaterial({ color: shade(warm, -.5), roughness: .7 }), [0, 0, 0], head); smile.castShadow = false
  const half = (r: number, z: number, y0 = 0) => { const g = new THREE.SphereGeometry(r, 18, 10, 0, TAU, Math.PI / 2, Math.PI / 2); g.scale(1, 1, .28); g.translate(0, y0, z); return g }
  const mouth = new THREE.Group(); mouth.position.set(...face(0, -.4, -.12)); mouth.rotation.x = .36; head.add(mouth)
  const gape = new Batch().add(half(1.85, 0), '#5c1a1e').add(new THREE.CircleGeometry(1.85, 18, Math.PI, Math.PI), '#5c1a1e', [0, 0, .3]).add(new THREE.SphereGeometry(1, 12, 8), '#d86a6a', [0, -1.1, .42], [0, 0, 0], [.95, .55, .22]).add(new THREE.BoxGeometry(2.7, .42, .3), '#fffdf6', [0, -.22, .42]).mesh({ roughness: .6 }, mouth); gape.castShadow = false

  let joy = 0, want = 0, nextBlink = 1 + Math.random() * 3, blink = 0, yaw = 0, pitch = 0; const seed = Math.random() * 9, v = new THREE.Vector3()
  return {
    group,
    cheer(a) { want = clamp(a, 0, 1) },
    update(t, lookX, lookZ, dt) {
      joy += (want - joy) * Math.min(1, dt * 7); const idle = Math.sin(t * 1.7 + seed)
      body.position.y = Math.abs(Math.sin(t * 8 + seed)) * joy * 1.7 + idle * .1; body.rotation.z = Math.sin(t * 6 + seed) * .035 * joy + Math.sin(t * .5 + seed) * .012
      group.updateWorldMatrix(true, false); group.worldToLocal(v.set(lookX, 0, lookZ)); v.y -= 12.5
      const flat = Math.max(4, Math.hypot(v.x, v.z)), ty = clamp(Math.atan2(v.x, Math.max(1, v.z)), -1, 1), tp = clamp(Math.atan2(-v.y, flat), -.2, .75), k = Math.min(1, dt * 5)
      yaw += (ty - yaw) * k; pitch += (tp - pitch) * k
      head.rotation.set(pitch * .46 * (1 - joy * .6), yaw * .68, Math.sin(t * .7 + seed) * .04 + Math.sin(t * 9 + seed) * .06 * joy)
      if ((nextBlink -= dt) < 0) { nextBlink = 1.6 + Math.random() * 3.6; blink = 1 } blink = Math.max(0, blink - dt * 6.5)
      const lid = 1 - .92 * Math.sin(blink * Math.PI) - joy * .12
      for (const i of eyes) { i.g.scale.y = lid; i.iris.position.x += (clamp(ty * .75, -.42, .42) - i.iris.position.x) * k; i.iris.position.y += (-clamp(tp * .62, -.2, .42) - i.iris.position.y) * k; i.brow.position.y = joy * .55 + Math.max(0, Math.sin(t * .37 + seed) - .93) * 5 }
      const open = step(.25, .8, joy); mouth.visible = open > .02; mouth.scale.set(.6 + .5 * open, Math.max(.02, open), 1); smile.visible = open < .5
      for (const a of arms) { a.g.rotation.x = -joy * (2.6 + .22 * Math.sin(t * 13 + seed + a.s)); a.g.rotation.z = a.s * (.04 + joy * .34) + idle * .01 }
    },
  }
}

/* ---------- hands ---------- */
export interface Hand { group: THREE.Group; pinch(x: number, y: number, z: number, twist: number): void; release(): void; update(dt: number): void }
/** Group origin = the pinch point on the stem. The arm leaves low and to the side, so it never crosses the rubber. */
export function makeHand(skin: string, flip: boolean): Hand {
  const group = new THREE.Group(), pose = new THREE.Group(); group.add(pose); pose.scale.setScalar(.9); if (flip) pose.rotation.y = Math.PI
  const nail = shade(skin, .24), crease = shade(skin, -.07), opt = { roughness: .7 }
  const P = new Batch() // palm, back of the hand, three curled fingers, wrist
  P.add(limb([[7.9, 1, 9], [6.9, 1.5, 6.4], [5.9, 1.95, 3.6], [5.15, 2.3, 1.5]], [1.25, 1.45, 1.95, 1.6], 16, 16), skin).add(new THREE.SphereGeometry(1, 18, 12), skin, [6.2, 1.7, 2.8], [0, .35, -.25], [1.75, 1.45, 2.3]).add(new THREE.SphereGeometry(1, 14, 10), skin, [5, 1.35, 4.1], [0, .5, 0], [1.35, 1.1, 1.8])
  for (let i = 0; i < 3; i++) { const x = 5.5 + i * .98, y = 2.5 - i * .24, z = .75 + i * .5, r = .82 - i * .06; P.add(limb([[x + .25, y, z + .9], [x - .35, y + .05, z - 1.1], [x - .75, y - .95, z - 1.9], [x - .7, y - 1.75, z - 1], [x - .2, y - 1.6, z + .35]], [r, r, r * .94, r * .88, r * .74], 18, 11), i % 2 ? crease : skin) }
  P.mesh(opt, pose)
  const finger = (pts: V3[], r: number[], n: V3, nr: V3, ns: V3) => new Batch().add(limb(pts, r, 20, 13), skin).add(new THREE.SphereGeometry(1, 12, 8), nail, n, nr, ns).mesh(opt, pose)
  const index = finger([[5, 2.35, 1.5], [3.9, 3, -.3], [2.3, 2.75, -1.35], [1.05, 1.35, -1.2], [.22, .02, -.66]], [.95, .88, .76, .68, .52], [.35, .55, -1.14], [.45, .3, -.55], [.34, .48, .13])
  const thumb = finger([[5.1, 1.2, 4.3], [3.7, 1.25, 3.7], [2.1, 1.05, 2.4], [.9, .5, 1.35], [.2, 0, .74]], [1.2, 1.05, .82, .76, .56], [.72, .72, 1.72], [-.62, .55, -.5], [.4, .52, .15])
  /* long white sleeve with a buttoned cuff */
  const C = new Batch(), way: V3[] = flip ? [[7.3, 1.25, 7.5], [7.6, .7, 10], [6.6, -.8, 14.5], [3.4, -3.6, 20.5]] : [[7.3, 1.25, 7.5], [8.7, .75, 11.5], [13.5, -.9, 25], [21, -4, 46], [30, -8.5, 72]]
  C.add(limb(way, flip ? [1.75, 1.95, 2.2, 2.5] : [1.75, 1.95, 2.3, 2.8, 3.3], 30, 18), SHIRT)
  const dir = new THREE.Vector3(way[1][0] - way[0][0], way[1][1] - way[0][1], way[1][2] - way[0][2]).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir))
  const cuff = new THREE.LatheGeometry([[1.62, -.9], [1.98, -1], [2.08, -.85], [2.16, 1.05], [2.02, 1.2], [1.7, 1.2]].map(p => new THREE.Vector2(...p as [number, number])), 24)
  C.add(cuff, '#ffffff', [way[0][0] - dir.x * .1, way[0][1] - dir.y * .1, way[0][2] - dir.z * .1], [e.x, e.y, e.z]).add(new THREE.SphereGeometry(.26, 8, 6), '#c9ced3', [6.5, 2.95, 7.5])
  C.mesh({ roughness: .86 }, pose)
  let away = 1; group.visible = false
  return {
    group,
    pinch(x, y, z, twist) { const w = clamp(twist, -1, 1); away = 0; group.visible = true; group.position.set(x, y, z); pose.rotation.x = 0; index.position.x = -w * .75; thumb.position.x = w * .75; index.position.z = Math.abs(w) * .06; thumb.position.z = -Math.abs(w) * .06 },
    release() { if (group.visible && away === 0) away = .001 },
    update(dt) { // opens the fingers, then lifts up and back toward its owner
      if (!group.visible || away === 0) return
      away += dt * 2.3; const s = flip ? -1 : 1, v = 18 + 70 * away; group.position.y += dt * v * .55; group.position.z += dt * v * s; group.position.x += dt * v * .35 * s; index.position.z = -Math.min(1, away * 5) * .8; thumb.position.z = Math.min(1, away * 5) * .8; pose.rotation.x = -away * .25 * s
      if (away >= 1) group.visible = false
    },
  }
}
