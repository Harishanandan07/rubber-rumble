import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { opponent } from '../data/opponents'
import { sfx } from '../game/sfx'
import { useRoom } from '../net/room'
import { battle } from '../scene/battleRef'
import { useGame } from '../stores/gameStore'
import { goTo } from './bits'
import { Menu, SpinArrow } from './icons'
import { SoundToggle } from './TopBar'
const word = (d: 1 | -1) => d === 1 ? 'anticlockwise' : 'clockwise'
const TOO_HARD = .93

function Side({ i, name }: { i: 0 | 1; name: string }) {
  const rpm = useGame(s => s.hud.rpm[i]), level = useGame(s => s.hud.level[i]), status = useGame(s => s.hud.status[i]), dir = useGame(s => s.hud.dirs[i])
  return <div className={i ? 'side theirs' : 'side yours'}>
    <b className="who">{name}</b>
    <span className="rpm">
      {/* the rival's direction stays secret until they flick */}
      {(i === 0 || status !== 'ready') && <span role="img" aria-label={word(dir)}><SpinArrow dir={dir} s={20} /></span>}
      {status === 'spinning' ? `${rpm} rpm` : status === 'ready' ? 'Ready' : status === 'out' ? 'Off desk' : 'Stopped'}
    </span>
    <span className="spinbar" aria-hidden="true"><span style={{ transform: `scaleX(${level})` }} /></span>
  </div>
}
function Clock() {
  const last = useGame(s => s.mode === 'lastspin'), t = useGame(s => s.mode === 'lastspin' ? s.hud.time.toFixed(1) : String(Math.floor(s.hud.time)))
  return <span className={last ? 'clock main' : 'clock'} role="timer" aria-live="off">{t} s</span>
}
function Middle() {
  const mode = useGame(s => s.mode), a = useGame(s => s.hud.score[0]), b = useGame(s => s.hud.score[1]), round = useGame(s => s.hud.round)
  return <div className="middle"><span className="mode">{mode === 'knockout' ? 'Knockout' : 'Last Spin'}</span>
    <b className="score" role="img" aria-label={`Round ${round}, score ${a} to ${b}`}>{a} – {b}</b><Clock /></div>
}
function GameMenu() {
  const versus = useGame(s => s.versus), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc) }
  }, [open])
  return <div className="menu" ref={box}>
    <button ref={btn} type="button" className="btn plain icon" aria-label="Battle menu" aria-expanded={open} onClick={() => { sfx.play('tap'); setOpen(!open) }}><Menu /></button>
    {open && <div className="menu-list">
      {!versus && <button type="button" className="btn plain" onClick={() => { sfx.play('tap'); setOpen(false); battle.restart() }}>Restart</button>}
      <button type="button" className="btn plain" onClick={() => goTo('hub')}>Leave</button>
      <SoundToggle words />
    </div>}
  </div>
}
function Message() {
  const text = useGame(s => s.hud.message)
  /* clearing it also lets the same message show again later */
  useEffect(() => { if (!text) return; const t = setTimeout(() => useGame.getState().setHud({ message: '' }), 2600); return () => clearTimeout(t) }, [text])
  return <div className="message" role="status" aria-live="polite"><AnimatePresence mode="popLayout" initial={false}>
    {text && <motion.p key={text} initial={{ opacity: 0, y: 14, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: -1 }} exit={{ opacity: 0, transition: { duration: .12 } }} transition={{ duration: .2 }}>{text}</motion.p>}
  </AnimatePresence></div>
}
function Gauge() {
  const pct = useGame(s => Math.round(s.hud.power * 100)), hard = pct > TOO_HARD * 100
  return <div className={hard ? 'gauge hard' : 'gauge'} role="meter" aria-label="Launch power" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
    <div className="gauge-words"><b>Power {pct}%</b><span>Too hard</span></div>
    <div className="gauge-track"><i style={{ left: `${TOO_HARD * 100}%` }} /><span style={{ transform: `scaleX(${pct / 100})` }} /></div>
  </div>
}
function SpinButton() {
  const dir = useGame(s => s.hud.dirs[0])
  return <button type="button" className="btn plain spin" aria-label={`Your spin is ${word(dir)}. Change direction, or press R`} onClick={() => { sfx.play('tap'); battle.current?.flipSpin() }}>
    <SpinArrow dir={dir} s={26} />Spin {word(dir)}<kbd>R</kbd></button>
}
export function Battle() {
  const versus = useGame(s => s.versus), friend = useRoom(s => s.friend?.name ?? 'Friend'), foe = useGame(s => s.foe), phase = useGame(s => s.hud.phase), aiming = useGame(s => s.hud.aiming), hint = useGame(s => s.hud.hint)
  return <motion.div className="battle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .12 } }} transition={{ duration: .25 }}>
    <div className="hud-top"><div className="strip"><Side i={0} name="You" /><Middle /><Side i={1} name={versus ? friend : opponent(foe).name} /></div><GameMenu /></div>
    <Message />
    <div className="hud-foot">{phase === 'aim' && aiming ? <Gauge /> : <>
      {phase === 'aim' && <SpinButton />}
      {hint && <p className="hint">{hint}</p>}</>}</div>
  </motion.div>
}
