/** What is on screen right now. Never saved. */
import { create } from 'zustand'
import type { Mode, Opponent } from '../data/opponents.ts'
import type { Reward } from './playerStore.ts'
export type Screen = 'hub' | 'select' | 'workshop' | 'collection' | 'stats' | 'battle' | 'results' | 'friend'
export type Phase = 'aim' | 'fight' | 'between'
export interface Hud {
  phase: Phase; round: number; score: [number, number]; time: number
  /** rpm, always positive */ rpm: [number, number]; /** 0..1 */ level: [number, number]; dirs: [1 | -1, 1 | -1]; status: ['ready' | 'spinning' | 'stopped' | 'out', 'ready' | 'spinning' | 'stopped' | 'out']
  aiming: boolean; /** 0..1 launch power while dragging */ power: number; message: string; hint: string
}
export interface Result { won: boolean; score: [number, number]; foe: Opponent['id']; /** set when the rival was a real person */ friend?: string; mode: Mode; reward: Reward; longestSpin: number; hits: number; stolenRpm: number }
export const NEW_HUD: Hud = { phase: 'aim', round: 1, score: [0, 0], time: 0, rpm: [0, 0], level: [0, 0], dirs: [1, 1], status: ['ready', 'ready'], aiming: false, power: 0, message: '', hint: '' }
interface GameState { screen: Screen; mode: Mode; /** against a friend, not a classmate */ versus: boolean; foe: Opponent['id']; hud: Hud; result: Result | null; /** eraser being looked at in the collection */ inspect: string | null
  go: (s: Screen) => void; set: (p: Partial<Pick<GameState, 'mode' | 'foe' | 'versus' | 'inspect' | 'result'>>) => void; setHud: (h: Partial<Hud>) => void }
export const useGame = create<GameState>()(set => ({
  screen: 'hub', mode: 'knockout', versus: false, foe: 'arjun', hud: NEW_HUD, result: null, inspect: null,
  go: screen => set({ screen }), set: p => set(p), setHud: h => set(s => ({ hud: { ...s.hud, ...h } })) }))
