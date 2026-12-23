/** Everything that is saved between visits (localStorage). */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CATALOGUE, CHALLENGES, challengesDone, isEarned, NEW_STATS, type Kind, type Stats } from '../data/unlocks.ts'
export interface SavedBuild { body: string; tip: string; sticker: string; /** colour id, only used by the Neon Hex */ hex: string }
export interface BattleReport { won: boolean; foe: string; baseCoins: number; roundsWon: number; knockouts: number; spinWins: number; hits: number; stolenRpm: number; longestSpin: number }
export interface Reward { coins: number; unlocked: { kind: Kind; id: string; name: string }[]; challenges: { name: string; coins: number }[] }
interface PlayerState {
  /** shown to a friend you play online */ name: string; setName: (n: string) => void
  coins: number; owned: string[]; stats: Stats; build: SavedBuild; saved: SavedBuild[]; desk: string; effect: string; light: string; sound: boolean; done: string[]
  owns: (k: Kind, id: string) => boolean
  buy: (k: Kind, id: string) => boolean
  setBuild: (b: Partial<SavedBuild>) => void
  /** three slots in the pencil box */ saveBuild: (slot: number) => void
  loadBuild: (slot: number) => void
  setLook: (l: Partial<{ desk: string; effect: string; light: string }>) => void
  toggleSound: () => void
  record: (r: BattleReport) => Reward
  reset: () => void
}
const FRESH = { name: '', coins: 0, owned: [] as string[], stats: NEW_STATS, build: { body: 'hex', tip: 'nib', sticker: 'none', hex: 'pink' }, saved: [] as SavedBuild[], desk: 'teak', effect: 'none', light: 'afternoon', sound: true, done: [] as string[] }
const key = (k: Kind, id: string) => `${k}:${id}`
export const usePlayer = create<PlayerState>()(persist((set, get) => ({
  ...FRESH,
  owns: (k, id) => { const i = CATALOGUE[k].find(x => x.id === id); return !!i && (get().owned.includes(key(k, id)) || isEarned(i.unlock, get().stats)) },
  buy: (k, id) => {
    const i = CATALOGUE[k].find(x => x.id === id), s = get()
    if (!i || i.unlock.kind !== 'coins' || s.owns(k, id) || s.coins < i.unlock.n) return false
    set({ coins: s.coins - i.unlock.n, owned: [...s.owned, key(k, id)] }); return true
  },
  setBuild: b => set(s => ({ build: { ...s.build, ...b } })),
  saveBuild: n => set(s => { const saved = [...s.saved]; saved[n] = { ...s.build }; return { saved } }),
  loadBuild: n => set(s => s.saved[n] ? { build: { ...s.saved[n] } } : {}),
  setName: name => set({ name }), setLook: l => set(l), toggleSound: () => set(s => ({ sound: !s.sound })),
  record: r => {
    const s = get(), o = s.stats, streak = r.won ? o.streak + 1 : 0
    const stats: Stats = { wins: o.wins + +r.won, losses: o.losses + +!r.won, knockouts: o.knockouts + r.knockouts, spinWins: o.spinWins + r.spinWins, hits: o.hits + r.hits, stolen: o.stolen + r.stolenRpm, longestSpin: Math.max(o.longestSpin, r.longestSpin), streak, bestStreak: Math.max(o.bestStreak, streak), beaten: r.won ? { ...o.beaten, [r.foe]: (o.beaten[r.foe] ?? 0) + 1 } : o.beaten }
    const fresh = challengesDone(stats).filter(c => !s.done.includes(c.id))
    const unlocked = (Object.keys(CATALOGUE) as Kind[]).flatMap(kind => CATALOGUE[kind].filter(i => !isEarned(i.unlock, o) && isEarned(i.unlock, stats)).map(i => ({ kind, id: i.id, name: i.name })))
    const base = (r.won ? r.baseCoins : 8) + r.roundsWon * 5, coins = base + fresh.reduce((a, c) => a + c.coins, 0)
    set({ stats, coins: s.coins + coins, done: [...s.done, ...fresh.map(c => c.id)] })
    return { coins, unlocked, challenges: fresh.map(c => ({ name: c.name, coins: c.coins })) }
  },
  reset: () => set({ ...FRESH })
}), { name: 'rubber-rumble-v1', version: 1 }))
export { CHALLENGES }
