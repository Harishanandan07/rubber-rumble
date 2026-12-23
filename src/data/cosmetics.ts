import type { Unlock } from './erasers'
export interface Cosmetic { id: string; name: string; unlock: Unlock }
const S: Unlock = { kind: 'start' }
/** Looks only. Nothing in this file is ever read by the physics. */
export const STICKERS: Cosmetic[] = [
  { id: 'none', name: 'Bare', unlock: S }, { id: 'star', name: 'Teacher’s star', unlock: S },
  { id: 'smile', name: 'Ink smiley', unlock: S }, { id: 'king', name: 'KING doodle', unlock: { kind: 'coins', n: 30 } },
  { id: 'bolt', name: 'Lightning', unlock: { kind: 'coins', n: 50 } }, { id: 'label', name: 'Name label', unlock: { kind: 'coins', n: 50 } },
  { id: 'cricket', name: 'Cricket ball', unlock: { kind: 'coins', n: 90 } }]
export const DESKS: (Cosmetic & { tones: string[]; line: string })[] = [
  { id: 'teak', name: 'Old teak', unlock: S, tones: ['#94602f', '#a06b3a', '#976433', '#9d6837'], line: '#4f2c12' },
  { id: 'green', name: 'Green paint, peeling', unlock: { kind: 'coins', n: 120 }, tones: ['#6f8f76', '#78977d', '#6b8a72', '#749379'], line: '#39503f' },
  { id: 'exam', name: 'Exam hall cream', unlock: { kind: 'coins', n: 180 }, tones: ['#cdb588', '#d4bd92', '#c9b083', '#d1b98d'], line: '#8a7146' }]
export const EFFECTS: Cosmetic[] = [
  { id: 'none', name: 'Rubber crumbs', unlock: S }, { id: 'chalk', name: 'Chalk dust', unlock: { kind: 'coins', n: 60 } },
  { id: 'shavings', name: 'Pencil shavings', unlock: { kind: 'coins', n: 110 } }]
export const LIGHTS: (Cosmetic & { sun: string; sky: string; wall: string; power: number })[] = [
  { id: 'afternoon', name: 'Warm afternoon', unlock: S, sun: '#ffdf9e', sky: '#d8f1ff', wall: '#f3e4bb', power: 1 },
  { id: 'morning', name: 'Morning assembly', unlock: { kind: 'coins', n: 100 }, sun: '#fff4e2', sky: '#bfe6ff', wall: '#eee9d2', power: 1.05 },
  { id: 'monsoon', name: 'Monsoon day', unlock: { kind: 'coins', n: 160 }, sun: '#c9d8e2', sky: '#8fa6b3', wall: '#cfcfb8', power: .72 }]
