import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { PANEL } from '../components'
import { useGame, type Screen } from '../stores/gameStore'
/** [camera, look-at, width of desk that has to stay in view] */
const VIEWS: Record<Screen, [number[], number[], number]> = {
  hub: [[0, 32, 47], [0, 5.5, -7], 57], select: [[0, 17, 36], [0, 6, -9], 34], friend: [[0, 17, 36], [0, 6, -9], 34], workshop: [[0, 10, 13.5], [0, 1.2, 0], 11],
  collection: [[0, 34, 21], [0, 0, .5], 38], stats: [[15, 24, 21], [15, 1, 3], 22], battle: [[0, 42, 50], [0, 3, -5], 60], results: [[0, 19, 32], [0, 8, -18], 42] }
export const shake = { v: 0 }
export const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const want = new Vector3(), look = new Vector3()
export function CameraRig() {
  const get = useThree(s => s.get); if (import.meta.env.DEV) (window as unknown as { r3f: unknown }).r3f = get
  const { camera, size } = useThree(), s = useRef({ p: new Vector3(0, 46, 70), l: new Vector3(0, 6, -20), ox: 0, oy: 0 }).current
  const setDpr = useThree(s => s.setDpr), pace = useRef({ avg: .016, wait: 2, dpr: Math.min(devicePixelRatio, 1.75), ceiling: 1.75 }).current
  /* keep the game smooth on old graphics cards: draw fewer pixels when frames run late (very long gaps are a hidden tab, not a slow card) */
  useFrame((_, dt) => {
    if (dt > .15) return
    pace.avg += (dt - pace.avg) * .04
    if ((pace.wait -= dt) > 0) return
    const max = Math.min(devicePixelRatio, pace.ceiling)
    let next = pace.dpr
    if (pace.avg > .024) { next = Math.max(.6, pace.dpr * .85); pace.ceiling = Math.max(.6, pace.dpr * .95) } else if (pace.avg < .0175 && pace.dpr < max) next = Math.min(max, pace.dpr * 1.1)
    pace.wait = 2
    if (next !== pace.dpr) { pace.dpr = next; setDpr(next) }
  })
  useFrame((_, dt) => {
    const screen = useGame.getState().screen, [p, l, wide] = VIEWS[screen], cam = camera as PerspectiveCamera
    const panel = screen === 'select' || screen === 'friend' || screen === 'workshop' || screen === 'collection' || screen === 'stats', side = size.width >= PANEL.breakpoint
    const w = panel && side ? size.width - PANEL.side : size.width, h = panel && !side ? size.height * (1 - PANEL.bottom) : size.height
    look.fromArray(l); want.fromArray(p).sub(look)
    /* back away until the wanted width fits in the part of the window the panel leaves free */
    const t = Math.tan(cam.fov * Math.PI / 360), need = wide / 2 / (t * (w / size.height)), tall = size.height / h
    want.multiplyScalar(Math.max(1, need / want.length(), panel && !side ? tall * .62 : 0)).add(look)
    const e = calm ? 1 : 1 - Math.exp(-4.2 * Math.min(dt, .2))
    s.p.lerp(want, e); s.l.lerp(look, e); s.ox += ((panel && side ? PANEL.side / 2 : 0) - s.ox) * e; s.oy += ((panel && !side ? size.height * PANEL.bottom / 2 : 0) - s.oy) * e
    cam.position.copy(s.p); shake.v *= Math.exp(-7 * dt)
    if (!calm && shake.v > .01) { cam.position.x += (Math.random() - .5) * shake.v; cam.position.y += (Math.random() - .5) * shake.v }
    cam.lookAt(s.l); cam.setViewOffset(size.width, size.height, s.ox, s.oy, size.width, size.height)
  })
  return null
}
