import type { ReactNode } from 'react'
import type { Tip } from '../data/tips'
const Svg = ({ s = 24, children, flip }: { s?: number; children: ReactNode; flip?: boolean }) =>
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={flip ? { transform: 'scaleX(-1)' } : undefined}>{children}</svg>
export const Bell = () => <Svg><path d="M12 3v2M5 17c1.6-1.6 1.6-3.6 1.6-6a5.4 5.4 0 0 1 10.8 0c0 2.4 0 4.4 1.6 6Z" fill="#f1d98a" /><path d="M10 20a2 2 0 0 0 4 0" /></Svg>
export const Sound = ({ on }: { on: boolean }) => <Svg><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />{on ? <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}</Svg>
export const Coin = ({ s = 22 }: { s?: number }) => <Svg s={s}><circle cx="12" cy="12" r="9" fill="#e9c558" stroke="#7a5a12" /><path d="M9 8h6M9 11h6M9 8c5 0 5 5.5 0 5.5L13.5 17" stroke="#7a5a12" strokeWidth="1.5" /></Svg>
export const Lock = () => <Svg s={18}><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>
export const Tick = ({ s = 20 }: { s?: number }) => <Svg s={s}><path d="M4 13.5 9 19 20.5 4.5" strokeWidth="3" /></Svg>
export const Menu = () => <Svg><path d="M5 7h14M5 12h14M5 17h14" /></Svg>
/** drawn anticlockwise as seen from above; mirrored for clockwise */
export const SpinArrow = ({ dir, s = 22 }: { dir: 1 | -1; s?: number }) => <Svg s={s} flip={dir === -1}><path d="M15.3 4.9A7.8 7.8 0 1 0 19.8 12M16.4 14.6l3.4-3.4 3.2 3.6" strokeWidth="2.4" /></Svg>
/** the real lathe outline of the tip, point down */
export const TipDrawing = ({ tip }: { tip: Tip }) => {
  const y = (h: number) => 70 - h * 38, side = (k: 1 | -1) => tip.profile.map(([r, h]) => `${32 + k * r * 38},${y(h)}`)
  return <svg width="64" height="72" viewBox="0 0 64 74" aria-hidden="true" focusable="false"><polygon points={[...side(-1), ...side(1).reverse()].join(' ')} fill={tip.color} stroke="#2a2a33" strokeWidth="1.5" strokeLinejoin="round" /></svg>
}
export const Crumbs = ({ id }: { id: string }) => <svg width="64" height="44" viewBox="0 0 64 44" aria-hidden="true" focusable="false">
  {id === 'chalk' ? <g fill="#fff" stroke="#8f9aa5"><circle cx="20" cy="28" r="9" /><circle cx="34" cy="22" r="11" /><circle cx="46" cy="30" r="7" /></g>
    : id === 'shavings' ? <g fill="#e9c48c" stroke="#a03a3a" strokeWidth="2"><path d="M10 32c2-16 18-18 20-6-6-3-12 0-20 6ZM34 34c0-15 16-20 20-9-7-1-12 3-20 9Z" /></g>
      : <g fill="none" stroke="#c23c78" strokeWidth="5" strokeLinecap="round"><path d="M12 30l8-5M28 18l9 3M44 32l7-6M30 34l6 1" /></g>}</svg>
