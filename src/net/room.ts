/** Two browsers, one desk. The person who makes the room runs the physics; PeerJS only introduces the two. */
import type { DataConnection, Peer } from 'peerjs'
import { create } from 'zustand'
import { STICKERS } from '../data/cosmetics.ts'
import { eraser, HEX_COLOURS } from '../data/erasers.ts'
import type { Mode } from '../data/opponents.ts'
import { tip } from '../data/tips.ts'
import { battle } from '../scene/battleRef.ts'
import { useGame } from '../stores/gameStore.ts'
import { usePlayer, type SavedBuild } from '../stores/playerStore.ts'

export interface Friend { name: string; build: SavedBuild }
type State = 'off' | 'opening' | 'waiting' | 'joining' | 'linked' | 'lost' | 'failed'
interface Room {
  state: State; host: boolean; code: string; friend: Friend | null; mode: Mode; /** why it stopped, in plain words */ note: string
  /** who has asked for the next battle */ again: [boolean, boolean]
}
const OFF: Room = { state: 'off', host: false, code: '', friend: null, mode: 'knockout', note: '', again: [false, false] }
export const useRoom = create<Room>(() => OFF)

/** v goes up whenever the messages change, so an old tab cannot half-join a new one */
const PREFIX = 'rubber-rumble-2-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LENGTH = 5
export const cleanCode = (s: string) => [...s.toUpperCase()].filter(c => LETTERS.includes(c)).join('').slice(0, LENGTH)
export const codeReady = (s: string) => cleanCode(s).length === LENGTH
export const roomLink = (code: string) => `${location.origin}${location.pathname}?room=${code}`
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(LENGTH)), n => LETTERS[n % LETTERS.length]).join('')

/* Everything from the other browser is checked before use: it may be running anything. */
type Msg = Record<string, unknown> & { t: string }
export const num = (v: unknown, lo: number, hi: number, or = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or
export const cleanName = (v: unknown) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, 14)
function cleanFriend(v: unknown): Friend {
  const o = (v ?? {}) as { name?: unknown; build?: Partial<SavedBuild> }, b = o.build ?? {}
  return { name: cleanName(o.name) || 'Friend', build: { body: eraser(String(b.body)).id, tip: tip(String(b.tip)).id, sticker: STICKERS.find(s => s.id === b.sticker)?.id ?? 'none', hex: HEX_COLOURS.find(h => h.id === b.hex)?.id ?? 'pink' } }
}
const me = (): Friend => { const p = usePlayer.getState(); return { name: cleanName(p.name) || 'Friend', build: { ...p.build } } }

let peer: Peer | null = null, conn: DataConnection | null = null, heard = 0, tries = 0, session = 0
let beat: ReturnType<typeof setInterval> | undefined, retry: ReturnType<typeof setTimeout> | undefined
/** battle messages wait here until the desk is on screen */
let inbox: Msg[] = [], listener: ((m: Msg) => void) | null = null
export function listen(f: ((m: Msg) => void) | null) { listener = f; if (f) { const q = inbox; inbox = []; q.forEach(f) } }
export function send(m: Msg) { if (conn?.open) void conn.send(m) }

function close() {
  session++; clearInterval(beat); clearTimeout(retry); inbox = []
  const c = conn, p = peer; conn = null; peer = null
  /* give a goodbye the moment it needs to leave */
  setTimeout(() => { c?.close(); p?.destroy() }, 150)
}
export function leave() { if (useRoom.getState().state === 'off') return; send({ t: 'bye' }); close(); useRoom.setState(OFF) }
function stop(state: 'lost' | 'failed', note: string) {
  close(); useRoom.setState({ state, note, again: [false, false] })
  const s = useGame.getState(); if (s.versus && (s.screen === 'battle' || s.screen === 'results')) s.go('friend')
}

function enter(mode: Mode) {
  inbox = []; useRoom.setState({ mode, again: [false, false] })
  useGame.getState().set({ mode, versus: true, result: null }); battle.restart(); useGame.getState().go('battle')
}
/** only the person who made the room can start */
export function start() {
  const r = useRoom.getState(); if (!r.host || r.state !== 'linked') return
  send({ t: 'start', mode: r.mode, me: me() }); enter(r.mode)
}
export function setMode(mode: Mode) { useRoom.setState({ mode }); send({ t: 'mode', mode }) }
/** "I'm up for another one" */
export function wantAgain(yes = true) {
  const r = useRoom.getState(); if (r.state !== 'linked' || r.again[0] === yes) return
  useRoom.setState({ again: [yes, r.again[1]] }); send({ t: 'again', yes })
  if (yes && r.host && r.again[1]) start()
}

function hear(m: Msg) {
  heard = Date.now(); if (!m || typeof m !== 'object') return
  const r = useRoom.getState(), mode: Mode = m.mode === 'lastspin' ? 'lastspin' : 'knockout'
  if (m.t === 'me') { const friend = cleanFriend(m.me); if (r.state !== 'linked' && r.host) { send({ t: 'mode', mode: r.mode }) } useRoom.setState({ friend, state: 'linked', note: '' }) }
  else if (m.t === 'mode' && !r.host) useRoom.setState({ mode })
  else if (m.t === 'start' && !r.host) { useRoom.setState({ friend: cleanFriend(m.me) }); enter(mode) }
  else if (m.t === 'again') { useRoom.setState({ again: [r.again[0], m.yes !== false] }); const s = useGame.getState().screen; if (m.yes !== false && r.host && r.again[0] && s === 'results') start() }
  else if (m.t === 'bye') stop('lost', `${r.friend?.name ?? 'Your friend'} left the room.`)
  else if (m.t === 'full') stop('failed', 'Two people are already playing in that room.')
  else if (m.t === 'ping') return
  else if (listener) listener(m)
  else inbox.push(m)
}
function attach(c: DataConnection) {
  conn = c; const mine = session
  const ready = () => {
    if (mine !== session) return
    clearTimeout(retry); heard = Date.now(); send({ t: 'me', me: me() })
    clearInterval(beat); beat = setInterval(() => { send({ t: 'ping' }); if (Date.now() - heard > 20000) stop('lost', 'The connection dropped.') }, 1000)
  }
  c.on('data', d => { if (mine === session && conn === c) hear(d as Msg) })
  c.on('close', () => { if (mine === session && conn === c && useRoom.getState().state === 'linked') stop('lost', `${useRoom.getState().friend?.name ?? 'Your friend'} got disconnected.`) })
  if (c.open) ready(); else c.on('open', ready)
}

const NET = 'Could not reach the room service. Check your internet and try again.'
async function open(id: string | null, up: (p: Peer) => void, bad: (type: string) => boolean) {
  const mine = ++session
  try {
    const { Peer } = await import('peerjs'); if (mine !== session) return
    const p = peer = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 })
    let once = false
    p.on('open', () => { if (mine === session && !once) { once = true; up(p) } })
    p.on('disconnected', () => { setTimeout(() => { if (mine === session && !p.destroyed && p.disconnected) p.reconnect() }, 1500) })
    p.on('error', e => { if (mine !== session || bad(e.type)) return; if (useRoom.getState().state !== 'linked') stop('failed', NET) })
  } catch { if (mine === session) stop('failed', NET) }
}
export function makeRoom() {
  close(); const code = newCode()
  useRoom.setState({ ...OFF, state: 'opening', host: true, code, mode: useGame.getState().mode })
  void open(PREFIX + code, p => {
    useRoom.setState({ state: 'waiting' })
    p.on('connection', c => {
      if (conn && useRoom.getState().state === 'linked') { c.on('open', () => { void c.send({ t: 'full' }); setTimeout(() => c.close(), 500) }); return }
      attach(c)
    })
  }, type => {
    if (type === 'unavailable-id') { makeRoom(); return true }
    /* the phone was asleep or in another app: the socket comes back by itself */
    return useRoom.getState().state === 'waiting'
  })
}
export function joinRoom(raw: string) {
  const code = cleanCode(raw); if (!codeReady(code)) return
  close(); tries = 0; useRoom.setState({ ...OFF, state: 'joining', code })
  const again = (p: Peer) => {
    clearTimeout(retry)
    if (++tries > 7) return stop('failed', `No answer from room ${code}. Check the code, and ask your friend to keep the game open on their screen.`)
    if (tries > 2) useRoom.setState({ note: 'Still looking. Ask your friend to open the game again.' })
    if (!p.disconnected) attach(p.connect(PREFIX + code, { reliable: true, serialization: 'json' }))
    retry = setTimeout(() => { if (peer === p && useRoom.getState().state === 'joining') again(p) }, 6000)
  }
  void open(null, again, type => {
    if (type !== 'peer-unavailable' && type !== 'webrtc') return false
    const p = peer; clearTimeout(retry); retry = setTimeout(() => { if (p && peer === p && useRoom.getState().state === 'joining') again(p) }, 2500); return true
  })
}
/* a changed rubber or name reaches the friend straight away */
usePlayer.subscribe((s, o) => { if ((s.build !== o.build || s.name !== o.name) && useRoom.getState().state === 'linked') send({ t: 'me', me: me() }) })
if (typeof window !== 'undefined') {
  addEventListener('pagehide', e => { if (!e.persisted) send({ t: 'bye' }) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && peer && !peer.destroyed && peer.disconnected) peer.reconnect() })
}
