import { useEffect, useRef } from 'react'
import { ERASERS, type EraserBody } from '../data/erasers'
import { unlockText } from '../data/unlocks'
import { sfx } from '../game/sfx'
import { useGame } from '../stores/gameStore'
import { usePlayer } from '../stores/playerStore'
import { Buy, Panel, Thumb } from './bits'
import { Lock, Tick } from './icons'
const GROUPS: { id: EraserBody['collection']; name: string }[] = [{ id: 'neon', name: 'DOMS Neon' }, { id: 'tribute', name: 'From the shop' }, { id: 'original', name: 'Made in our class' }]
const size = (e: EraserBody) => e.shape === 'block' ? `${e.l} × ${e.w} × ${e.h} cm` : `${e.l} cm across, ${e.h} cm thick`
export function Collection() {
  const inspect = useGame(s => s.inspect), build = usePlayer(s => s.build), stats = usePlayer(s => s.stats)
  usePlayer(s => s.owned); const { owns, setBuild } = usePlayer.getState()
  useEffect(() => {
    const g = useGame.getState(); if (!g.inspect) g.set({ inspect: usePlayer.getState().build.body })
    return () => useGame.getState().set({ inspect: null })
  }, [])
  /* the 3D pencil box can change the choice too */
  const chosen = useRef<HTMLLIElement>(null)
  useEffect(() => { chosen.current?.scrollIntoView({ block: 'nearest' }) }, [inspect])
  return <Panel title="Pencil box" note={`${ERASERS.filter(e => owns('body', e.id)).length} of ${ERASERS.length} rubbers are yours.`}>
    {GROUPS.map(g => <section key={g.id}><h2>{g.name}</h2><ul className="box">
      {ERASERS.filter(e => e.collection === g.id).map(e => {
        const mine = owns('body', e.id), open = inspect === e.id, used = build.body === e.id
        return <li key={e.id} ref={open ? chosen : undefined} className={open ? 'open' : undefined}>
          <button type="button" className="box-row" aria-expanded={open} onClick={() => { sfx.play('tap'); useGame.getState().set({ inspect: e.id }) }}>
            <Thumb build={{ body: e.id, sticker: 'none', hex: build.hex }} size={60} /><b>{e.name}</b>
            <span className="muted">{used ? 'In use' : mine ? 'Yours' : <Lock />}</span>
          </button>
          {open && <div className="box-more"><p>{e.about}</p><p>{size(e)}, {e.mass} g</p>
            {!mine && <p className="why"><Lock />{unlockText(e.unlock, stats)}</p>}
            {used ? <p className="good"><Tick /> You are using this one</p>
              : mine ? <button type="button" className="btn red" onClick={() => { sfx.play('tap'); setBuild({ body: e.id }) }}>Use this rubber</button>
                : <Buy kind="body" id={e.id} />}
          </div>}
        </li>
      })}</ul></section>)}
    <p className="muted">Fan-made. DOMS, Apsara, Nataraj and Camlin belong to their owners, who have no link to this game. Handling numbers are made up for play.</p>
  </Panel>
}
