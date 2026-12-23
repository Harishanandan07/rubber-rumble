/** Draws a Match: rubbers, hands, aiming arrow, crumbs. All rules live in game/. */
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Color, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Plane, Raycaster, RingGeometry, Vector2, Vector3 } from 'three'
import { eraser, HEX_COLOURS } from '../data/erasers'
import { MAX_DRAG, type Fx } from '../game/Aimer'
import { FriendMatch } from '../game/FriendMatch'
import { Match } from '../game/Match'
import { HX, HZ, START } from '../game/physics/BattleSim'
import { sfx } from '../game/sfx'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { battle } from './battleRef'
import { calm, shake } from './CameraRig'
import { makeEraser } from './eraserMesh'
import { makeHand } from './people'
import { makeRulerWalls } from './props'
export const crowd = { cheer: 0, look: [0, 0] as [number, number] }
const N = 90, ray = new Raycaster(), desk = new Plane(new Vector3(0, 1, 0), 0), at = new Vector3(), dummy = new Object3D(), mixed = new Color()
const GREEN = new Color('#3f8f4f'), YELLOW = new Color('#f1b92e'), RED = new Color('#d6303a')
interface Crumb { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; life: number }
export function Battle() {
  const gl = useThree(s => s.gl), camera = useThree(s => s.camera), effect = usePlayer(s => s.effect), mode = useGame(s => s.mode)
  const crumbs = useRef<InstancedMesh>(null!), arrow = useRef<Group>(null!), shaft = useRef<Mesh>(null!), pull = useRef<Mesh>(null!), turn = useRef<Group>(null!)
  const bits = useRef({ list: Array.from({ length: N }, (): Crumb => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, r: 0, life: 0 })), i: 0, keys: { a: Math.PI * 1.75, p: 0 } }).current
  const arrowMat = useMemo(() => new MeshBasicMaterial({ color: '#d6303a', transparent: true, opacity: .92 }), [])
  const g = useMemo(() => {
    const burst = (x: number, z: number, n: number, c: string[]) => { for (let k = 0; k < n; k++) { const i = bits.i = (bits.i + 1) % N; Object.assign(bits.list[i], { x, y: 1.6, z, vx: (Math.random() - .5) * 46, vy: 16 + Math.random() * 30, vz: (Math.random() - .5) * 46, r: Math.random() * 6, life: 4 }); crumbs.current?.setColorAt(i, mixed.set(c[k % c.length])) } if (crumbs.current?.instanceColor) crumbs.current.instanceColor.needsUpdate = true }
    const fx = (e: Fx) => {
      if (e.type === 'flick') { sfx.play('flick', { volume: .25 + e.power * .35 }); hands[e.who].release() }
      else if (e.type === 'hit') { sfx.hit(e.power); shake.v = Math.max(shake.v, Math.min(.8, e.power / 60)); if (e.power > 26) crowd.cheer = Math.max(crowd.cheer, .6)
        const look = usePlayer.getState().effect; if (e.power > 7) burst(e.x, e.z, Math.min(12, 2 + e.power / 6 | 0), look === 'chalk' ? ['#fdfdf6', '#f3efe2', '#ffd9e4'] : look === 'shavings' ? ['#e4b77c', '#c98a4b', '#d6303a'] : colours) }
      else if (e.type === 'wall') sfx.play('wall', { volume: Math.min(.6, e.power / 90) })
      else if (e.type === 'topple') sfx.play('topple')
      else if (e.type === 'fall') { sfx.play('fall'); crowd.cheer = 1.2 }
      else if (e.type === 'round') crowd.cheer = 1.2
      else if (e.type === 'match') { sfx.stopSpins(); sfx.play(e.won ? 'win' : 'lose') }
    }
    const m = useGame.getState().versus ? new FriendMatch(fx) : new Match(fx), models = [makeEraser(m.build), makeEraser(m.foeBuild)]
    const tint = (b: { body: string; hex: string }) => { const e = eraser(b.body); return e.art === 'hex' ? [HEX_COLOURS.find(c => c.id === b.hex)?.c ?? e.sleeve, e.base] : [e.base, e.sleeve, e.accent] }, colours = [...tint(m.build), ...tint(m.foeBuild)]
    const hands = [makeHand('#a86f45', false), makeHand(m.foe.skin, true)]
    /* two friends often bring the same rubber, so each gets a ring in their score colour */
    const marks = m instanceof FriendMatch ? ['#1d2f86', '#d6303a'].map(c => { const o = new Mesh(new RingGeometry(3.7, 4.15, 48), new MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false })); o.rotation.x = -Math.PI / 2; return o }) : []
    return { m, models, hands, marks }
  }, [bits])
  const walls = useMemo(() => mode === 'lastspin' ? makeRulerWalls() : null, [mode])
  useEffect(() => {
    battle.current = g.m; g.m.begin(); if (import.meta.env.DEV) (window as unknown as { rr: unknown }).rr = g.m
    const el = gl.domElement, { m } = g; let dragging = false
    const point = (e: PointerEvent, y: number) => { const r = el.getBoundingClientRect(); ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); desk.constant = -y; return ray.ray.intersectPlane(desk, at) }
    const down = (e: PointerEvent) => {
      if (e.button) return
      if (m.phase === 'aim' && point(e, 1.5)) { if (Math.hypot(at.x - START[0][0], at.z - START[0][1]) < 7) { dragging = true; el.setPointerCapture(e.pointerId); m.drag(at.x, at.z) } else useGame.getState().setHud({ message: 'Grab your rubber first' }) }
    }
    const move = (e: PointerEvent) => { if (dragging && point(e, 1.5)) m.drag(at.x, at.z) }
    const up = () => { if (dragging) { dragging = false; m.release() } }, stop = () => { if (dragging) { dragging = false; m.cancel() } }
    const menu = (e: Event) => { e.preventDefault(); if (dragging) stop(); else m.flipSpin() }
    const key = (e: KeyboardEvent) => {
      if (useGame.getState().screen !== 'battle' || m.phase !== 'aim') return
      const k = bits.keys
      if (e.key === 'r' || e.key === 'R') return m.flipSpin()
      if (e.key === 'Escape') { k.p = 0; return stop(), m.cancel() }
      if (e.key.startsWith('Arrow')) { e.preventDefault(); if (e.key === 'ArrowLeft') k.a -= .06; if (e.key === 'ArrowRight') k.a += .06; if (e.key === 'ArrowUp') k.p = Math.min(1, k.p + .06); if (e.key === 'ArrowDown') k.p = Math.max(.1, k.p - .06); k.p ||= .5; m.drag(START[0][0] - Math.cos(k.a) * k.p * MAX_DRAG, START[0][1] - Math.sin(k.a) * k.p * MAX_DRAG) }
      if (e.key === 'Enter' && m.aim && !(e.target as HTMLElement).closest?.('button')) m.release()
    }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', stop); el.addEventListener('contextmenu', menu); addEventListener('keydown', key)
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', stop); el.removeEventListener('contextmenu', menu); removeEventListener('keydown', key); sfx.stopSpins(); if (battle.current === m) battle.current = null; g.models.forEach(x => x.dispose()); g.marks.forEach(x => { x.geometry.dispose(); x.material.dispose() }); m.free() }
  }, [g, gl, camera, bits])
  useFrame((s, d) => {
    const dt = Math.min(d, .05), { m, models, hands } = g; m.update(dt)
    crowd.look = [0, 0]
    m.spinners.forEach((sp, i) => {
      const p = sp.pos, q = sp.body.rotation(), a = sp.state === 'spinning' ? Math.abs(sp.spin) : 0, o = models[i]
      o.group.position.set(p.x, p.y, p.z); o.group.quaternion.set(q.x, q.y, q.z, q.w); o.setBlur(MathUtils.clamp((a - 14) / 45, 0, 1))
      crowd.look[0] += p.x / 2; crowd.look[1] += p.z / 2
      sfx.spin(i as 0 | 1, sp.pos.y < .3 ? Math.min(1, a / 120) : 0)
      if (sp.state === 'held') { const w = i ? .12 * Math.sin(s.clock.elapsedTime * 2) : m.aim ? -m.dir * Math.hypot(m.aim.x, m.aim.z) / MAX_DRAG : 0; hands[i].pinch(p.x, o.topY - .5, p.z, w); if (!i) o.group.rotation.set(0, -w * .5, 0) }
      hands[i].update(dt)
      const mark = g.marks[i]; if (mark) { mark.visible = sp.state !== 'out' && p.y > -1; mark.position.set(p.x, .07, p.z) }
    })
    const aim = m.phase === 'aim' ? m.aim : null; arrow.current.visible = !!aim; pull.current.visible = !!aim; turn.current.visible = m.phase === 'aim'
    const [x, z] = START[0]
    if (aim) {
      const l = Math.hypot(aim.x, aim.z), k = l / MAX_DRAG, a = Math.atan2(-aim.z, -aim.x), len = 3 + k * 13
      arrow.current.position.set(x, .12, z); arrow.current.rotation.y = -a; shaft.current.scale.x = len; shaft.current.position.x = 3.4 + len / 2; (arrow.current.children[1] as Mesh).position.x = 3.4 + len + 1
      arrowMat.color.copy(k < .5 ? mixed.copy(GREEN).lerp(YELLOW, k * 2) : mixed.copy(YELLOW).lerp(RED, k * 2 - 1))
      pull.current.position.set(x + aim.x / 2, .1, z + aim.z / 2); pull.current.rotation.y = -Math.atan2(aim.z, aim.x); pull.current.scale.x = Math.max(.01, l)
    }
    turn.current.scale.z = m.dir; turn.current.rotation.y = calm ? 0 : s.clock.elapsedTime * 1.4 * m.dir
    bits.list.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.vy -= 150 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .06 && b.y > -1.5 && Math.abs(b.x) < HX && Math.abs(b.z) < HZ) { b.y = .06; b.vx = b.vy = b.vz = 0 } }
      dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.r * .3, b.r, 0); dummy.scale.setScalar(Math.max(.001, Math.min(1, b.life))); dummy.updateMatrix(); crumbs.current.setMatrixAt(i, dummy.matrix)
    }); crumbs.current.instanceMatrix.needsUpdate = true
  })
  const geo = useMemo(() => effect === 'shavings' ? new BoxGeometry(.75, .06, .3) : effect === 'chalk' ? new BoxGeometry(.28, .16, .28) : new BoxGeometry(.4, .12, .2), [effect]), bitMat = useMemo(() => new MeshStandardMaterial({ roughness: .9 }), [])
  return <group>
    {g.models.map((o, i) => <primitive key={i} object={o.group} />)}{g.hands.map((h, i) => <primitive key={i} object={h.group} />)}{g.marks.map((o, i) => <primitive key={i} object={o} />)}{walls && <primitive object={walls} />}
    <group ref={arrow} visible={false}><mesh ref={shaft} material={arrowMat}><boxGeometry args={[1, .1, .8]} /></mesh><mesh material={arrowMat} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[1.3, 2.4, 3]} /></mesh></group>
    <mesh ref={pull} visible={false}><boxGeometry args={[1, .08, .22]} /><meshBasicMaterial color="#fffbe8" /></mesh>
    <group position={[START[0][0], .1, START[0][1]]}><group ref={turn}><mesh rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[4.4, .13, 8, 40, 4.4]} /><meshBasicMaterial color="#fffbe8" /></mesh><mesh position={[4.4 * Math.cos(4.4), 0, -4.4 * Math.sin(4.4)]} rotation={[-Math.PI / 2, 0, 4.4]}><coneGeometry args={[.5, 1.2, 12]} /><meshBasicMaterial color="#fffbe8" /></mesh></group></group>
    <instancedMesh ref={crumbs} args={[geo, bitMat, N]} frustumCulled={false} castShadow />
  </group>
}
