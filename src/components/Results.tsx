import { useEffect, useRef, useState } from 'react'
import { animate, motion, useReducedMotion } from 'framer-motion'
import { opponent, OPPONENTS } from '../data/opponents'
import { sfx } from '../game/sfx'
import { useRoom, wantAgain } from '../net/room'
import { battle } from '../scene/battleRef'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { goTo, Thumb } from './bits'
import { Coin, Tick } from './icons'
const KIND = { body: 'Rubber', tip: 'Pen tip', sticker: 'Sticker', desk: 'Desk', effect: 'Crumbs', light: 'Light' }
function CountUp({ to }: { to: number }) {
  const still = useReducedMotion(), [n, setN] = useState(still ? to : 0)
  useEffect(() => {
    if (still) { setN(to); return }
    const a = animate(0, to, { duration: Math.min(1.4, .4 + to / 100), delay: .35, ease: 'easeOut', onUpdate: v => setN(Math.round(v)) })
    const t = setTimeout(() => sfx.play('coin'), 350)
    return () => { a.stop(); clearTimeout(t) }
  }, [to, still])
  return <p className="earned"><span aria-hidden="true"><Coin s={30} /><b>+{n}</b> coins</span><span className="sr">You earned {to} coins</span></p>
}
function FriendRematch({ name }: { name: string }) {
  const [mine, theirs] = useRoom(s => s.again)
  return <><button type="button" className="btn red" disabled={mine} onClick={() => { sfx.play('tap'); wantAgain() }}>{mine ? `Waiting for ${name}` : 'Rematch'}</button>
    {theirs && !mine && <p className="good" role="status">{name} wants a rematch</p>}</>
}
export function Results() {
  /* kept from the first render, so the slip still reads right while it slides away */
  const [r] = useState(() => useGame.getState().result), beaten = usePlayer(s => s.stats.beaten), h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { h.current?.focus({ preventScroll: true }) }, [])
  const foe = opponent(r?.foe ?? 'arjun'), rival = r?.friend ?? foe.name, next = r?.won && !r.friend && beaten[foe.id] === 1 ? OPPONENTS.find(o => o.needs === foe.id) : undefined
  return <motion.section className="slip" aria-labelledby="result" initial={{ opacity: 0, y: 60, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 40, transition: { duration: .15 } }} transition={{ duration: .35, ease: [.2, .8, .3, 1] }}>
    <div className="slip-scroll">
      <h1 id="result" ref={h} tabIndex={-1} className={r?.won ? 'good' : 'bad'}>{!r ? 'No battle yet' : r.won ? `You beat ${rival}!` : `${rival} wins this one`}</h1>
      {r && <>
        <p className="final" role="img" aria-label={`Score ${r.score[0]} to ${r.score[1]}`}>{r.score[0]} – {r.score[1]}</p>
        {!r.friend && <p className="quote">{foe.name}: “{r.won ? foe.lines.lose : foe.lines.win}”</p>}
        <CountUp to={r.reward.coins} />
        {(r.reward.challenges.length > 0 || r.reward.unlocked.length > 0 || next) && <ul className="news">
          {r.reward.challenges.map(c => <li key={c.name}><span className="good"><Tick /></span><span>Challenge done: <b>{c.name}</b> (+{c.coins} coins)</span></li>)}
          {r.reward.unlocked.map(u => <li key={u.kind + u.id}>{u.kind === 'body' ? <Thumb build={{ body: u.id, sticker: 'none' }} size={56} /> : <span className="good"><Tick /></span>}<span>{KIND[u.kind]} unlocked: <b>{u.name}</b></span></li>)}
          {next && <li><span className="good"><Tick /></span><span><b>{next.name}</b> will play you now</span></li>}
        </ul>}
        <dl className="tally"><div><dt>Longest spin</dt><dd>{r.longestSpin.toFixed(1)} s</dd></div><div><dt>Hits</dt><dd>{r.hits}</dd></div><div><dt>Rpm stolen</dt><dd>{Math.round(r.stolenRpm)}</dd></div></dl>
      </>}
    </div>
    <div className="slip-foot">
      {r?.friend ? <FriendRematch name={rival} /> : <button type="button" className="btn red" onClick={() => { sfx.play('tap'); battle.restart(); useGame.getState().go('battle') }}>Rematch</button>}
      <button type="button" className="btn plain" onClick={() => goTo('workshop')}>Change rubber</button>
      <button type="button" className="btn plain" onClick={() => goTo('hub')}>Back to desk</button>
    </div>
  </motion.section>
}
