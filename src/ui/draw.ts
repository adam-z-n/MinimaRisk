// Colors and small marks. Everything here returns SVG text and keeps no state.
import type { Side, UnitType } from '../engine/index.ts';

export type Mode = 'light' | 'dark';
type Trio = [fill: string, edge: string, ink: string];

interface Palette {
  ink: string;
  /** your groups, enemy groups, cut-off groups */
  p: Trio; e: Trio; c: Trio;
  /** land: yours, enemy, cut off */
  gp: string; ge: string; gc: string;
  /** labels on that land */
  lp: string; le: string; lc: string;
  /** cut supply, and nothing else */
  sig: string;
  /** what the player can tap or has selected */
  act: string; actink: string;
  /** contested routes, under and over */
  n1: string; n2: string;
  /** minefields: ink and ground */
  mi: string; mg: string;
  /** token shadow, then land highlights and shadows */
  sh: string; hiP: string; shP: string; hiE: string; shE: string;
}

export const PAL: Record<Mode, Palette> = {
  light: {
    ink: '#29313A',
    p: ['#FFFFFF', '#29313A', '#29313A'], e: ['#29313A', '#29313A', '#FFFFFF'], c: ['#ECEFF1', '#B3202C', '#8E1722'],
    gp: '#FBFCFD', ge: '#D5DBE1', gc: '#ECEFF1',
    lp: '#29313A', le: '#1D242B', lc: '#8E1722',
    sig: '#B3202C', act: '#1D5FC4', actink: '#FFFFFF',
    n1: '#5F6C78', n2: '#FFFFFF', mi: '#29313A', mg: '#FFFFFF',
    sh: '#6F7E8C', hiP: '#FFFFFF', shP: '#8996A3', hiE: '#FFFFFF', shE: '#7F8D9B',
  },
  dark: {
    ink: '#FFFFFF',
    p: ['#F0CF8C', '#F0CF8C', '#1B2C38'], e: ['#142029', '#A9BECC', '#E6EEF3'], c: ['#23333F', '#FF938A', '#FFB3AC'],
    gp: '#365062', ge: '#142029', gc: '#23333F',
    lp: '#FFFFFF', le: '#E6EEF3', lc: '#FFB3AC',
    sig: '#FF938A', act: '#8FD3FF', actink: '#0E1D28',
    n1: '#0A1218', n2: '#C9D6DE', mi: '#E6EEF3', mg: '#0D161D',
    sh: '#000000', hiP: '#527085', shP: '#060C11', hiE: '#3B4F5E', shE: '#04090D',
  },
};
export const PAGE_COLOR: Record<Mode, string> = { light: '#ECEFF1', dark: '#23333F' };

export const line = (d: string, color: string, width: number, extra = '') =>
  d
    ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
    : '';

/** A unit's mark, based on standard military map symbols. */
export function glyph(u: UnitType, x: number, y: number, c: string) {
  const a = `fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"`;
  switch (u) {
    case 'inf': return `<path d="M${x - 5.5} ${y - 4}l11 8m0-8l-11 8" ${a}/>`;
    case 'arm': return `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="4" ${a}/>`;
    case 'art': return `<circle cx="${x}" cy="${y}" r="3.8" fill="${c}"/>`;
    case 'eng': return `<path d="M${x - 6} ${y + 3.5}v-7h12v7M${x} ${y - 3.5}v7" ${a}/>`;
    case 'rec': return `<path d="M${x - 5.5} ${y + 4}l11-8" ${a}/>`;
  }
}

export const tokenWidth = (units: UnitType[], text: string) =>
  units.length
    ? 26 + 16 * Math.min(units.length, 3) + (units.length > 3 ? 9 : 0) + (text.length > 2 ? (text.length - 2) * 8 + 2 : 0)
    : 26;

export interface TokenLook {
  cut?: boolean;
  fort?: boolean;
  /** dug in */
  tr?: boolean;
  /** no orders left this turn */
  dim?: boolean;
}

/** A group: rounded for the player, square for the enemy. */
export function token(mode: Mode, side: Side, x: number, y: number, units: UnitType[], text: string, look: TokenLook = {}) {
  const { cut, fort, tr, dim } = look;
  const P = PAL[mode];
  const [fill, edge, ink] = P[cut ? 'c' : side];
  const w = tokenWidth(units, text);
  const h = 25;
  const radius = side === 'p' ? 12.5 : 3;
  const ground = P[cut ? 'gc' : side === 'p' ? 'gp' : 'ge'];
  const box = (k: number, at: string, dx = 0, dy = 0) =>
    `<rect x="${x - w / 2 - k + dx}" y="${y - h / 2 - k + dy}" width="${w + 2 * k}" height="${h + 2 * k}" rx="${radius + (side === 'p' ? k : k ? 1 : 0)}" ${at}/>`;

  let o = '';
  if (fort) o += box(5, `fill="${ground}" stroke="${P[side][1]}" stroke-width="2.6"`);
  if (!cut) o += box(0, `fill="${P.sh}" opacity=".4"`, 1, 2.6);
  o += box(0, `fill="${dim ? ground : fill}" stroke="${edge}" stroke-width="${cut ? 2 : 1.5}"${cut ? ' stroke-dasharray="4 3"' : ''}`);

  const color = dim && !cut ? (side === 'p' ? P.lp : P.le) : ink;
  const label = (at: number) =>
    `<text x="${at}" y="${y + 5.3}" text-anchor="middle" font-size="15" font-weight="700" fill="${color}">${text}</text>`;
  if (units.length) {
    units.slice(0, 3).forEach((k, i) => (o += glyph(k, x - w / 2 + 13 + 16 * i, y, color)));
    let end = x - w / 2 + 13 + 16 * Math.min(units.length, 3);
    if (units.length > 3) {
      o += `<path d="M${end - 5} ${y}h6m-3-3v6" stroke="${color}" stroke-width="1.7" stroke-linecap="round"/>`;
      end += 9;
    }
    o += label((end - 6 + x + w / 2 - 7) / 2);
  } else o += label(x);

  if (tr) {
    const zigzag = `M${x - 18} ${y + h / 2 + (fort ? 14 : 9)}` + 'l3 -5h3l3 5h3'.repeat(3);
    o += line(zigzag, ground, 5) + line(zigzag, edge, 1.9);
  }
  return o;
}

/** A minefield: three asterisks on the route. */
export function minefield(mode: Mode, x: number, y: number) {
  const P = PAL[mode];
  let o = `<rect x="${x - 17}" y="${y - 6.5}" width="34" height="13" rx="6.5" fill="${P.mg}" stroke="${P.mi}"/>`;
  for (const d of [-10, 0, 10])
    o += line(`M${x + d - 3} ${y}h6M${x + d - 1.5} ${y - 2.6}l3 5.2m0-5.2l-3 5.2`, P.mi, 1.3);
  return o;
}
