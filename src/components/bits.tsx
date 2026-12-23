import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { sfx } from '../game/sfx'
import { leave, useRoom } from '../net/room'
import { eraserThumb } from '../scene/eraserMesh'
import { useGame, type Screen } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { CATALOGUE, type Kind } from '../data/unlocks'
import { Coin } from './icons'
import { PANEL } from './panel'

const wideQuery = `(min-width: ${PANEL.breakpoint}px)`
export const useWide = () => useSyncExternalStore(
  f => { const m = matchMedia(wideQuery); m.addEventListener('change', f); return () => m.removeEventListener('change', f) },
  () => matchMedia(wideQuery).matches)

/** going back to the desk also leaves a friend's room, except from the workshop, where you were only changing your rubber */
export const goTo = (s: Screen) => {
  const on = useRoom.getState().state !== 'off'
  if (on && s === 'hub' && ['workshop', 'collection'].includes(useGame.getState().screen)) s = 'friend'
  else if (on && s === 'hub') leave()
  sfx.play('page'); useGame.getState().go(s)
}

/* Thumbnails are drawn a few per frame, after the fonts load, so opening a page stays smooth. */
type Look = { body: string; sticker: string; hex?: string }
const drawn = new Map<string, HTMLCanvasElement>(), queue: (() => void)[] = []
let running = false
const pump = () => {
  const stop = performance.now() + 6
  try { do queue.shift()?.(); while (queue.length && performance.now() < stop) }
  finally { if (queue.length) requestAnimationFrame(pump); else running = false }
}
const later = (job: () => void) => { queue.push(job); if (!running) { running = true; void document.fonts.ready.then(() => requestAnimationFrame(pump)) } }
export function Thumb({ build, size = 72 }: { build: Look; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), { body, sticker, hex } = build
  useEffect(() => {
    let live = true
    const key = [body, sticker, body === 'hex' ? hex : '', size].join()
    const paint = (src: HTMLCanvasElement) => { const c = ref.current; if (!c) return; c.width = src.width; c.height = src.height; c.getContext('2d')?.drawImage(src, 0, 0) }
    const have = drawn.get(key)
    if (have) paint(have)
    else later(() => {
      if (!live) return
      let mine = drawn.get(key)
      if (!mine) {
        const src = eraserThumb({ body, sticker, hex }, size * 2)
        mine = document.createElement('canvas'); mine.width = src.width; mine.height = src.height; mine.getContext('2d')?.drawImage(src, 0, 0); drawn.set(key, mine)
      }
      paint(mine)
    })
    return () => { live = false }
  }, [body, sticker, hex, size])
  return <canvas ref={ref} className="thumb" style={{ width: size, height: size }} aria-hidden="true" />
}

/** Buys, then puts the thing straight to use. */
export function Buy({ kind, id, onBought }: { kind: Kind; id: string; onBought?: () => void }) {
  const coins = usePlayer(s => s.coins), item = CATALOGUE[kind].find(i => i.id === id)
  if (!item || item.unlock.kind !== 'coins') return null
  const short = item.unlock.n - coins
  return <button type="button" className="btn buy" disabled={short > 0} aria-label={short > 0 ? `${item.name} costs ${item.unlock.n} coins, you need ${short} more` : `Buy ${item.name} for ${item.unlock.n} coins`}
    onClick={() => { if (usePlayer.getState().buy(kind, id)) { sfx.play('buy'); onBought?.() } }}>
    {short > 0 ? `${short} more needed` : <>Buy <Coin s={18} />{item.unlock.n}</>}
  </button>
}

export function Panel({ title, note, children, footer }: { title: string; note?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const wide = useWide(), id = useId(), h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { h.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) goTo('hub') }
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc)
  }, [])
  const away = wide ? { x: PANEL.side + 12, y: 0, opacity: 0 } : { x: 0, y: '100%', opacity: 0 }
  return <motion.section className="panel" aria-labelledby={id} initial={away} animate={{ x: 0, y: 0, opacity: 1 }} exit={{ ...away, transition: { duration: .16, ease: 'easeIn' } }} transition={{ duration: .32, ease: [.2, .8, .3, 1] }}>
    <div className="panel-scroll"><div className="page">
      <h1 id={id} ref={h} tabIndex={-1}>{title}</h1>
      {note && <p className="note">{note}</p>}
      {children}
    </div></div>
    {footer && <div className="panel-foot">{footer}</div>}
  </motion.section>
}

export const Meter = ({ value, label }: { value: number; label: string }) =>
  <span className="meter" role="img" aria-label={label}><span style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} /></span>
