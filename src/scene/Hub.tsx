/** Everything lying on the desk outside a battle. Each object is a door to a screen. */
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Group, MathUtils, Vector3 } from 'three'
import { tagEl, tagHover, tagPress } from './deskTags'
import { ERASERS } from '../data/erasers'
import { sfx } from '../game/sfx'
import { useGame, type Screen } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { makeEraser } from './eraserMesh'
import { makeBell, makeClutter, makeNotebook, makePencilBox, makeReportCard, makeSharpener, makeTray, TRAY_SLOTS } from './props'
interface Thing { id: string; make: () => { group: Group; setOpen(k: number): void }; at: [number, number]; turn: number; /** where its label sits: height, and distance toward the player */ tag: [number, number]; to: Screen; on: Screen[]; sound: 'page' | 'tap' | 'bell' }
const THINGS: Thing[] = [
  { id: 'notebook', make: makeNotebook, at: [-1, 4], turn: .06, tag: [1, 7], to: 'select', on: ['hub', 'select', 'friend'], sound: 'page' },
  { id: 'box', make: makePencilBox, at: [-13, -9.5], turn: .12, tag: [3, 5.5], to: 'collection', on: ['hub', 'select', 'friend', 'stats'], sound: 'tap' },
  { id: 'sharpener', make: makeSharpener, at: [8, -8.5], turn: -.35, tag: [1, 5], to: 'workshop', on: ['hub', 'select', 'friend', 'workshop', 'stats'], sound: 'tap' },
  { id: 'card', make: makeReportCard, at: [16.5, 4.5], turn: -.16, tag: [1, 8.6], to: 'stats', on: ['hub', 'stats'], sound: 'page' },
  { id: 'bell', make: makeBell, at: [-19.5, 5], turn: .3, tag: [0, 5.5], to: 'hub', on: ['hub'], sound: 'bell' }]
const spot = new Vector3()
function DeskObject({ t }: { t: Thing }) {
  const model = useMemo(t.make, [t]), root = useRef<Group>(null!), st = useRef({ open: 0, show: 1, lift: 0, ring: 0 }).current, busy = useRef(false)
  const [hover, setHover] = useState(false), screen = useGame(s => s.screen), gl = useThree(s => s.gl)
  const live = screen === 'hub'
  useEffect(() => { gl.domElement.style.cursor = hover && live ? 'pointer' : ''; return () => { gl.domElement.style.cursor = '' } }, [hover, live, gl])
  const press = (e?: ThreeEvent<MouseEvent>) => {
    e?.stopPropagation(); if (!live || busy.current) return
    sfx.play(t.sound); st.ring = 1.6
    if (t.to === 'hub') return
    busy.current = true; setTimeout(() => { busy.current = false; useGame.getState().go(t.to) }, 420)
  }
  useEffect(() => { tagPress[t.id] = () => press(); tagHover[t.id] = setHover; if (!live) setHover(false) })
  useFrame(({ camera, size }, d) => {
    const tag = tagEl[t.id]
    if (tag) { spot.set(t.at[0], t.tag[0], t.at[1] + t.tag[1]).project(camera); tag.style.transform = `translate(-50%,-50%) translate(${Math.min(size.width - 60, Math.max(60, (spot.x + 1) / 2 * size.width))}px,${Math.min(size.height - 26, (1 - spot.y) / 2 * size.height)}px)`; tag.style.opacity = '1' }
    const dt = Math.min(d, .15), open = (screen === t.to && t.to !== 'hub') || busy.current ? 1 : 0, show = t.on.includes(screen) ? 1 : 0
    st.open = MathUtils.damp(st.open, open, 5, dt); st.show = MathUtils.damp(st.show, show, 9, dt); st.lift = MathUtils.damp(st.lift, hover && live ? 1 : 0, 10, dt); st.ring = Math.max(0, st.ring - dt)
    model.setOpen(t.id === 'bell' ? Math.sin((1.6 - st.ring) * 16) * st.ring / 1.6 : st.open)
    root.current.position.y = st.lift * .7; root.current.scale.setScalar(Math.max(.001, st.show)); root.current.visible = show ? true : st.show > .12
  })
  return <group ref={root} position={[t.at[0], 0, t.at[1]]} rotation={[0, t.turn, 0]} onClick={press} onPointerOver={e => { e.stopPropagation(); setHover(true) }} onPointerOut={() => setHover(false)}>
    <primitive object={model.group} />
  </group>
}
/** the rubber being built, turned by dragging */
function Preview() {
  const build = usePlayer(s => s.build), model = useMemo(() => makeEraser(build, { blur: false }), [build]), g = useRef<Group>(null!), gl = useThree(s => s.gl), r = useRef({ y: .5, x: 0, v: .35, held: false }).current
  useEffect(() => () => model.dispose(), [model])
  useEffect(() => {
    const el = gl.domElement; let px = 0, py = 0
    const down = (e: PointerEvent) => { r.held = true; px = e.clientX; py = e.clientY; el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (!r.held) return; r.v = (e.clientX - px) * .6; r.y += (e.clientX - px) * .01; r.x = MathUtils.clamp(r.x + (e.clientY - py) * .008, -.5, 1.2); px = e.clientX; py = e.clientY }
    const up = () => { r.held = false }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
  }, [gl, r])
  useFrame((_, dt) => { if (!r.held) { r.v = MathUtils.damp(r.v, .35, 1.5, dt); r.y += r.v * dt } g.current.rotation.set(r.x, r.y, 0, 'XYZ'); g.current.position.y = .1 + Math.abs(Math.sin(r.x)) * 2.6 })
  return <group ref={g} scale={1.15}><primitive object={model.group} /></group>
}
function Tray() {
  const inspect = useGame(s => s.inspect), build = usePlayer(s => s.build), stats = usePlayer(s => s.stats), owned = usePlayer(s => s.owned), owns = usePlayer(s => s.owns)
  const tray = useMemo(makeTray, []), refs = useRef<(Group | null)[]>([])
  const items = useMemo(() => ERASERS.map(e => { const got = owns('body', e.id); return { e, got, m: makeEraser({ body: e.id, tip: 'nib', sticker: 'none', hex: build.hex }, { blur: false, withTip: false, ghost: !got }) } }), [stats, owned, build.hex, owns])
  useEffect(() => () => items.forEach(i => i.m.dispose()), [items])
  useFrame((s, d) => items.forEach((i, n) => {
    const g = refs.current[n], on = inspect === i.e.id, dt = Math.min(d, .05); if (!g) return
    const [x, z] = TRAY_SLOTS[n]
    g.position.set(MathUtils.damp(g.position.x, on ? x * .6 : x, 7, dt), MathUtils.damp(g.position.y, on ? 8 : .6, 7, dt), MathUtils.damp(g.position.z, on ? z * .6 + 3 : z, 7, dt))
    g.scale.setScalar(MathUtils.damp(g.scale.x, on ? 1.5 : 1, 7, dt)); g.rotation.y = on ? Math.sin(s.clock.elapsedTime * .8) * .55 : MathUtils.damp(g.rotation.y % 6.283, 0, 7, dt); g.rotation.x = MathUtils.damp(g.rotation.x, on ? .45 : 0, 7, dt)
  }))
  return <group><primitive object={tray} />{items.map((i, n) => <group key={i.e.id} ref={g => { refs.current[n] = g }} position={[TRAY_SLOTS[n][0], .6, TRAY_SLOTS[n][1]]} onClick={e => { e.stopPropagation(); sfx.play('tap'); useGame.getState().set({ inspect: i.e.id }) }}><primitive object={i.m.group} /></group>)}</group>
}
export function Hub() {
  const screen = useGame(s => s.screen), clutter = useMemo(makeClutter, []), fight = screen === 'battle' || screen === 'results'
  return <>
    <primitive object={clutter} visible={!fight && screen !== 'collection'} />
    {THINGS.map(t => <DeskObject key={t.id} t={t} />)}
    {screen === 'workshop' && <Preview />}
    {screen === 'collection' && <Tray />}
  </>
}
