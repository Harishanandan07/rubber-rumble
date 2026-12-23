import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { UI } from './components'
import { OPPONENTS } from './data/opponents'
import { sfx } from './game/sfx'
import { Battle, crowd } from './scene/Battle'
import { useBattleKey } from './scene/battleRef'
import { CameraRig } from './scene/CameraRig'
import { makeClassroom } from './scene/classroom'
import { TAGS, tagEl, tagHover, tagPress } from './scene/deskTags'
import { Hub } from './scene/Hub'
import { makeKid } from './scene/people'
import { useGame } from './stores/gameStore'
import { usePlayer } from './stores/playerStore'
function Room() {
  const room = useMemo(makeClassroom, []), desk = usePlayer(s => s.desk), light = usePlayer(s => s.light), foe = useGame(s => s.foe)
  const kids = useMemo(() => {
    const foes = OPPONENTS.map(o => ({ id: o.id as string, k: makeKid({ skin: o.skin, hair: o.hair }), x: 0, z: -29 }))
    const pals = [{ id: '', k: makeKid({ skin: '#95613a', hair: 'plaits' }), x: -22, z: -34 }, { id: '', k: makeKid({ skin: '#b67c4c', hair: 'bowl' }), x: 22, z: -35 }]
    const all = [...foes, ...pals]; all.forEach(a => a.k.group.position.set(a.x, 0, a.z)); return all }, [])
  useEffect(() => room.setDesk(desk), [room, desk]); useEffect(() => room.setLight(light), [room, light])
  useEffect(() => kids.forEach(a => { a.k.group.visible = !a.id || a.id === foe }), [kids, foe])
  useFrame((s, d) => { const dt = Math.min(d, .05), t = s.clock.elapsedTime; room.update(t, dt); crowd.cheer = Math.max(0, crowd.cheer - dt); kids.forEach(a => { if (a.k.group.visible) { a.k.cheer(crowd.cheer); a.k.update(t, crowd.look[0], crowd.look[1], dt) } }) })
  return <><primitive object={room.group} />{kids.map((a, i) => <primitive key={i} object={a.k.group} />)}</>
}
export function App() {
  const screen = useGame(s => s.screen), n = useBattleKey(s => s.n), sound = usePlayer(s => s.sound), fight = screen === 'battle' || screen === 'results'
  useEffect(() => { sfx.setEnabled(sound) }, [sound])
  return <>
    <Canvas flat shadows camera={{ fov: 42, near: 1, far: 600, position: [0, 46, 70] }} style={{ position: 'fixed', inset: 0, touchAction: 'none' }}>
      <color attach="background" args={['#e9dcb8']} />
      <Room /><Hub />{fight && <Battle key={n} />}<CameraRig />
    </Canvas>
    {screen === 'hub' && <nav aria-label="On your desk">{TAGS.map(t => <button key={t.id} id={`go-${t.id}`} className="desk-tag" style={{ position: 'fixed', left: 0, top: 0, opacity: 0 }} ref={e => { tagEl[t.id] = e }} onClick={() => tagPress[t.id]?.()} onMouseEnter={() => tagHover[t.id]?.(true)} onMouseLeave={() => tagHover[t.id]?.(false)}>{t.label}</button>)}</nav>}
    <UI />
  </>
}
