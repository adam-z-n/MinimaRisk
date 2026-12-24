import { fresh, holdStrength, kinds, total } from '../engine/index.ts';
import type { Engine, GameState, Group, Order } from '../engine/index.ts';
import { line, minefield, PAL, token, tokenWidth, type Mode } from './draw.ts';
import type { MapShapes } from './shapes.ts';
import type { Words } from './words.ts';

export interface BoardView {
  mode: Mode;
  selected: number | null;
  target: Order | null;
  /** orders the player can tap on the map */
  choices: Order[];
  /** regions in the enemy's latest move */
  flash: number[];
}

/** Draws the whole board as SVG text. */
export function drawBoard(E: Engine, shapes: MapShapes, words: Words, s: GameState, view: BoardView) {
  const { mode, selected, target, choices, flash } = view;
  const { tile, pos, labels } = shapes;
  const { names, sources, goal, edges } = E.map;
  const P = PAL[mode];
  /** marks on a group: none when there is only one army type */
  const marks = (g: Group) => (words.plain ? [] : kinds(g.u));
  const sup = { p: E.supplied(s, 'p'), e: E.supplied(s, 'e') };
  const isCut = (i: number) => !sup[s.own[i]].has(i);
  const land: Record<'p' | 'e' | 'c', number[]> = { p: [], e: [], c: [] };
  for (const i of E.regions) land[isCut(i) ? 'c' : s.own[i]].push(i);
  const outline = (k: 'p' | 'e') => land[k].map((i) => tile[i]).join('');
  const mine = outline('p');
  const theirs = outline('e');

  // land: yours raised, the enemy's pressed in, cut-off regions dashed
  let o = `<defs><filter id="b1" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.4"/></filter><filter id="b2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.1"/></filter><clipPath id="ce"><path d="${theirs || 'M0 0'}"/></clipPath><pattern id="rib" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3h6" stroke="#C3CBD3" stroke-width="1.1"/></pattern></defs>`;
  if (theirs) {
    o += `<path d="${theirs}" transform="translate(1.1 1.6)" fill="${P.hiE}"/><path d="${theirs}" fill="${P.ge}"/>`;
    if (mode === 'light') o += `<path d="${theirs}" fill="url(#rib)"/>`;
    o += `<g clip-path="url(#ce)"><path d="M-60 20H450V780H-60Z${theirs}" fill-rule="evenodd" transform="translate(1.8 3.5)" fill="${P.shE}" opacity=".7" filter="url(#b2)"/></g>`;
  }
  if (mine)
    o += `<path d="${mine}" transform="translate(2.6 4.4)" fill="${P.shP}" opacity=".7" filter="url(#b1)"/><path d="${mine}" transform="translate(-1 -1.3)" fill="${P.hiP}"/><path d="${mine}" fill="${P.gp}"/>`;
  for (const i of land.c) {
    o += `<path d="${tile[i]}" fill="none" stroke="${P.sig}" stroke-width="1.8" stroke-dasharray="5 5"/>`;
    if (s.own[i] === 'e') o += `<path d="${tile[i]}" fill="${P.ge}" opacity=".45"/>`;
  }

  // routes: supplied solid, contested dotted, cut red and dashed
  const route = { contested: '', e: '', p: '', cut: '' };
  for (const [a, b] of edges) {
    const kind = s.own[a] !== s.own[b] ? 'contested' : isCut(a) ? 'cut' : s.own[a];
    route[kind] += `M${pos[a]}L${pos[b]}`;
  }
  o += line(route.contested, P.n1, 4.2, 'stroke-dasharray=".1 9"') + line(route.contested, P.n2, 2.2, 'stroke-dasharray=".1 9"');
  if (mode === 'light')
    o +=
      line(route.e, P.ge, 5) + line(route.e, P.ink, 1.7) +
      line(route.p, '#A3AFBA', 8.5, 'transform="translate(1.1 2)" opacity=".75"') +
      line(route.p, '#FFFFFF', 8.5) + line(route.p, P.ink, 1.9);
  else
    o +=
      line(route.e, '#A9BECC', 1.8) + line(route.p, '#1B2C38', 5, 'transform="translate(.8 1.4)"') +
      line(route.p, '#F0CF8C', 3.2) + line(route.p, '#FFF3D4', 1, 'transform="translate(-.4 -.6)"');
  o += line(route.cut, P.sig, 2, 'stroke-dasharray="4 6"');
  for (const k in s.mines) {
    const [a, b] = k.split('-').map(Number);
    o += minefield(mode, (pos[a][0] + pos[b][0]) / 2, (pos[a][1] + pos[b][1]) / 2);
  }

  // what the player can do
  for (const r of flash) o += `<path d="${tile[r]}" fill="${P.act}" fill-opacity=".16" stroke="${P.act}" stroke-width="3"/>`;
  if (selected) o += `<path d="${tile[selected]}" fill="none" stroke="${P.act}" stroke-width="3.5"/>`;
  for (const a of choices) {
    const on = target?.to === a.to;
    o += `<path d="${tile[a.to]}" fill="${P.act}" fill-opacity="${on ? 0.3 : 0.13}" stroke="${P.act}" stroke-width="${on ? 3.5 : 1.5}"/>`;
  }

  // empty towns: round for you, square for the enemy
  for (const i of E.regions) {
    if (s.a[i]) continue;
    const [x, y] = pos[i];
    const k = s.own[i];
    const ground = k === 'p' ? P.gp : P.ge;
    const [fill, edge] = P[isCut(i) ? 'c' : k];
    if (s.forts[i])
      o += k === 'p'
        ? `<circle cx="${x}" cy="${y}" r="11" fill="${ground}" stroke="${P[k][1]}" stroke-width="2.6"/>`
        : `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" fill="${ground}" stroke="${P[k][1]}" stroke-width="2.6"/>`;
    o += k === 'p'
      ? `<circle cx="${x}" cy="${y}" r="5" fill="${fill}" stroke="${edge}" stroke-width="1.6"/>`
      : `<rect x="${x - 4.7}" y="${y - 4.7}" width="9.4" height="9.4" fill="${fill}" stroke="${edge}" stroke-width="1.6"/>`;
  }

  // names
  o += '<g font-size="13.5" font-weight="700" stroke-width="5" stroke-linejoin="round" paint-order="stroke">';
  for (const i of Object.keys(labels).map(Number)) {
    let [x, y, anchor] = labels[i];
    const g = s.a[i];
    // a label beside a town makes room for the group standing there
    const beside = { start: 1, middle: 0, end: -1 }[anchor];
    if (beside && g)
      x = pos[i][0] + beside * ((g.seen ? tokenWidth(marks(g), '' + total(g.u)) : 26) / 2 + (s.forts[i] ? 10 : 5));
    // the flag marks what the player has to take
    const flagged = i === (E.rules.victory === 'hold' ? goal : sources.e);
    let flagX = x - names[i].length * 3.7 - 13;
    if (flagged && beside) {
      flagX = beside > 0 ? x + 1 : x - 10;
      x += beside * 13;
    }
    const k = isCut(i) ? 'c' : s.own[i];
    const ink = { p: P.lp, e: P.le, c: P.lc }[k];
    const at = `text-anchor="${anchor}" fill="${ink}" stroke="${{ p: P.gp, e: P.ge, c: P.gc }[k]}"`;
    o += `<text x="${x}" y="${y}" ${at}>${names[i]}</text>`;
    if (i === sources.p || i === sources.e)
      o += `<text x="${x}" y="${y + 14}" ${at} font-weight="500" font-size="12.5">Supply source</text>`;
    if (flagged)
      o += `<path d="M${Math.round(flagX)} ${y + 1}v-11.5h8l-2 3 2 3h-8" fill="${ink}" stroke="${ink}" stroke-width="1.5"/>`;
  }
  o += '</g>';

  // groups
  for (const i of Object.keys(s.a).map(Number)) {
    const g = s.a[i];
    const [x, y] = pos[i];
    const cut = isCut(i);
    const n = total(g.u);
    const fort = !!s.forts[i];
    const hidden = g.s === 'e' && !g.seen;
    const text = cut && n > 1 ? `${holdStrength(g.u, false)}/${n}` : '' + n;
    const dim = g.s === 'p' && !fresh(g).length && s.side === 'p';
    o += `<g data-t="${i}">${
      hidden ? token(mode, 'e', x, y, [], '?', { fort }) : token(mode, g.s, x, y, marks(g), text, { cut, fort, tr: g.tr, dim })
    }</g>`;
  }

  // tags on the regions the player can tap
  for (const a of choices) {
    const [x, y] = pos[a.to];
    const t =
      a.t === 'attack' ? (s.a[a.to].seen ? words.chance(s, a) : 'Attack')
      : a.t === 'bomb' ? 'Shell'
      : a.t === 'join' ? 'Join'
      : a.cost > 1 ? '2 orders' : '';
    if (t) {
      const w = t.length * 7.2 + 12;
      o += `<g><rect x="${x - w / 2}" y="${y + 15}" width="${w}" height="19" rx="9.5" fill="${P.act}"/><text x="${x}" y="${y + 29}" text-anchor="middle" font-size="13" font-weight="700" fill="${P.actink}">${t}</text></g>`;
    } else o += `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="${P.act}" stroke-width="3"/>`;
  }

  for (const i of E.regions)
    o += `<path class="hit" d="${tile[i]}" data-r="${i}" tabindex="0" role="button" aria-label="${words.regionLabel(s, i, isCut(i))}"/>`;
  return o;
}
