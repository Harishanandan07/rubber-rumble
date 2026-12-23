import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { eraser, HEX_COLOURS } from '../data/erasers'
import { TIPS, tip } from '../data/tips'
import { DESKS, LIGHTS } from '../data/cosmetics'
import { CATALOGUE, unlockText, type Kind } from '../data/unlocks'
import { sfx } from '../game/sfx'
import { usePlayer } from '../stores/playerStore'
import { Buy, Meter, Panel, Thumb } from './bits'
import { Crumbs, Lock, Tick, TipDrawing } from './icons'
import { handling } from './handling'

const TABS = [{ id: 'body', name: 'Rubber' }, { id: 'tip', name: 'Tip' }, { id: 'sticker', name: 'Sticker' }, { id: 'desk', name: 'Desk' }, { id: 'saved', name: 'Saved' }] as const
type Tab = typeof TABS[number]['id']
const use = (kind: Kind, id: string) => {
  const p = usePlayer.getState()
  if (kind === 'body' || kind === 'tip' || kind === 'sticker') p.setBuild({ [kind]: id }); else p.setLook({ [kind]: id })
}
function Shelf({ kind, label, current, draw, peek, onPeek }: { kind: Kind; label: string; current: string; draw: (id: string) => ReactNode; peek?: string | null; onPeek?: (id: string | null) => void }) {
  usePlayer(s => s.owned); const stats = usePlayer(s => s.stats), owns = usePlayer.getState().owns
  return <ul className="shelf" aria-label={label}>
    {CATALOGUE[kind].map(i => {
      const mine = owns(kind, i.id), on = current === i.id, inner = <>{draw(i.id)}<b>{i.name}</b>{on && <span className="on"><Tick /></span>}{!mine && <span className="why"><Lock />{unlockText(i.unlock, stats)}</span>}</>
      return <li key={i.id} className={`item${on ? ' chosen' : ''}${mine ? '' : ' locked'}${peek === i.id ? ' peeked' : ''}`}>
        {mine || onPeek
          ? <button type="button" className="item-main" aria-pressed={mine ? on : peek === i.id} aria-label={mine ? i.name : `Look at ${i.name}, locked: ${unlockText(i.unlock, stats)}`} onClick={() => {
            if (!mine) { sfx.play('tap'); onPeek?.(i.id); return }
            sfx.play('tap'); onPeek?.(null); use(kind, i.id)
          }}>{inner}</button>
          : <div className="item-main">{inner}</div>}
        {!mine && <Buy kind={kind} id={i.id} onBought={() => { onPeek?.(null); use(kind, i.id) }} />}
      </li>
    })}
  </ul>
}
function Handling({ kind, peek }: { kind: 'body' | 'tip'; peek: string | null }) {
  const build = usePlayer(s => s.build), shown = peek ? { ...build, [kind]: peek } : build, item = kind === 'body' ? eraser(shown.body) : tip(shown.tip)
  return <section className="handling" aria-live="polite"><h2>{item.name}{peek && <small> (not yours yet)</small>}</h2><p>{item.about}</p>
    <dl className="bars">{handling(shown).map(b => <div key={b.name}><dt>{b.name}</dt><dd><Meter value={b.out / 10} label={`${b.out} out of 10`} /></dd></div>)}</dl></section>
}
function Slots() {
  const saved = usePlayer(s => s.saved), build = usePlayer(s => s.build)
  return <ol className="slots">{[0, 1, 2].map(n => {
    const b = saved[n]
    return <li key={n}>{b ? <Thumb build={b} size={64} /> : <span className="empty" aria-hidden="true" />}
      <p>{b ? <>{eraser(b.body).name}<br /><span className="muted">{tip(b.tip).name}</span></> : <span className="muted">Slot {n + 1} is empty</span>}</p>
      <span className="slot-btns">
        <button type="button" className="btn plain" aria-label={`Save ${eraser(build.body).name} in slot ${n + 1}`} onClick={() => { sfx.play('tap'); usePlayer.getState().saveBuild(n) }}>Save here</button>
        <button type="button" className="btn plain" disabled={!b} aria-label={`Load slot ${n + 1}`} onClick={() => { sfx.play('tap'); usePlayer.getState().loadBuild(n) }}>Load</button>
      </span></li>
  })}</ol>
}
export function Workshop() {
  const [tab, setTab] = useState<Tab>('body'), [peek, setPeek] = useState<string | null>(null)
  const build = usePlayer(s => s.build), desk = usePlayer(s => s.desk), light = usePlayer(s => s.light), effect = usePlayer(s => s.effect)
  const open = (t: Tab) => { if (t !== tab) { sfx.play('page'); setPeek(null); setTab(t) } }
  const keys = (e: KeyboardEvent) => {
    const at = TABS.findIndex(t => t.id === tab), to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null
    if (to === null) return
    e.preventDefault(); const t = TABS[(to + TABS.length) % TABS.length].id; open(t); document.getElementById(`tab-${t}`)?.focus()
  }
  return <Panel title="Build your rubber" note="Drag the rubber to turn it around.">
    <div className="tabs" role="tablist" aria-label="Parts" onKeyDown={keys}>{TABS.map(t =>
      <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} aria-controls="tab-page" tabIndex={tab === t.id ? 0 : -1} onClick={() => open(t.id)}>{t.name}</button>)}</div>
    <div id="tab-page" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      {tab === 'body' && <>
        {build.body === 'hex' && <fieldset className="dots"><legend>Neon colour</legend>{HEX_COLOURS.map(h => <label key={h.id} title={h.id}>
          <input type="radio" name="hex" aria-label={h.id} checked={build.hex === h.id} onChange={() => { sfx.play('tap'); usePlayer.getState().setBuild({ hex: h.id }) }} /><span style={{ background: h.c }} /></label>)}</fieldset>}
        <Shelf kind="body" label="Rubbers" current={build.body} peek={peek} onPeek={setPeek} draw={id => <Thumb build={{ ...build, body: id }} />} />
        <Handling kind="body" peek={peek} />
      </>}
      {tab === 'tip' && <><Shelf kind="tip" label="Pen tips" current={build.tip} peek={peek} onPeek={setPeek} draw={id => <TipDrawing tip={TIPS.find(t => t.id === id)!} />} /><Handling kind="tip" peek={peek} /></>}
      {tab === 'sticker' && <Shelf kind="sticker" label="Stickers" current={build.sticker} draw={id => <Thumb build={{ ...build, sticker: id }} />} />}
      {tab === 'desk' && <>
        <h2>Desk</h2><Shelf kind="desk" label="Desks" current={desk} draw={id => <span className="swatch">{DESKS.find(d => d.id === id)!.tones.map((c, i) => <i key={i} style={{ background: c }} />)}</span>} />
        <h2>Light</h2><Shelf kind="light" label="Light" current={light} draw={id => { const l = LIGHTS.find(x => x.id === id)!; return <span className="swatch"><i style={{ background: l.sky }} /><i style={{ background: l.sun }} /><i style={{ background: l.wall }} /></span> }} />
        <h2>Crumbs</h2><Shelf kind="effect" label="Crumbs" current={effect} draw={id => <Crumbs id={id} />} />
      </>}
      {tab === 'saved' && <Slots />}
    </div>
    <p className="muted">Stickers, colours and desks only change looks. The rubber and the tip decide how it plays.</p>
  </Panel>
}
