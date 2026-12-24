// Turns game facts into the sentences the player reads.
import { detachment, frail, kinds, mix, odds, total, UNIT_NAME } from '../engine/index.ts';
import type { Engine, GameState, Order, OrderResult, Side, Units, UnitType } from '../engine/index.ts';

const lastAnd = (s: string) => s.replace(/, ([^,]*)$/, ' and $1');
export const many = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's');

export function createWords(E: Engine) {
  const NAMES = E.map.names;
  /** one army type, so groups are just numbers */
  const plain = E.rules.unitTypes.length === 1;
  const unitName = (t: UnitType) => (plain ? 'Army' : UNIT_NAME[t]);

  /** 'Infantry 5 and Armor 4', or '5 armies' */
  function units(u: Units, side: Side = 'p') {
    if (plain) return `${total(u)} ${side === 'e' ? 'enemy ' : ''}${total(u) === 1 ? 'army' : 'armies'}`;
    const list = lastAnd(kinds(u).map((t) => UNIT_NAME[t] + ' ' + u[t]).join(', '));
    return side === 'e' ? 'Enemy ' + list.toLowerCase() : list;
  }

  /** How the armies or units sent add up in an attack. */
  const sent = (s: GameState, a: Order) => detachment(s.a[a.from].u, a.types!, a.n);

  const incomeRule = () => {
    const r = E.rules.reinforcements;
    return r.kind === 'land' ? `Every ${r.per} bring 1 reinforcement a turn.` : 'Each depot among them brings 1 reinforcement a turn.';
  };
  const names = (l: number[]) => lastAnd(l.map((i) => NAMES[i]).join(', '));

  const chance = (s: GameState, a: Order) =>
    Math.round(odds(E.atk(s, a.from, a.to, a.types, a.n) - E.def(s, a.to)) * 100) + '%';

  /** For screen readers. */
  function regionLabel(s: GameState, i: number, cut: boolean) {
    const g = s.a[i];
    const group = g ? ', ' + (g.s === 'e' && !g.seen ? 'unscouted group' : units(g.u)) : ', empty';
    return `${NAMES[i]}, ${s.own[i] === 'p' ? 'yours' : 'enemy'}${cut ? ', cut off' : ''}${group}`;
  }

  /** Where a group's defending strength comes from. */
  function defenseParts(s: GameState, r: number) {
    const g = s.a[r];
    const n = total(g.u);
    const parts: string[] = [];
    if (!E.supplied(s, g.s).has(r)) parts.push(`${n} halved, cut off`);
    else if (frail(g.u)) parts.push('no infantry, armor or engineers to defend');
    else {
      parts.push(`strength ${n}`);
      if (mix(g.u)) parts.push(`+${mix(g.u)} combined arms`);
    }
    if (g.tr) parts.push('+1 trench');
    if (s.forts[r]) parts.push('+2 fort');
    return parts.join(', ');
  }

  /** What happened, as a heading and a sentence. `hint` follows the player's own moves. */
  function tell(s: GameState, ev: OrderResult, hint: string) {
    const to = NAMES[ev.to];
    const me = ev.side === 'p';
    const seen = me || (s.a[ev.to] && s.a[ev.to].seen);
    const who = units(ev.u, ev.side);
    switch (ev.t) {
      case 'attack': {
        const h = ev.win
          ? me ? `You took ${to}` : `The enemy took ${to}`
          : me ? `Attack on ${to} failed` : `${to} held`;
        const outcome = ev.win
          ? ev.back ? `The defender lost ${ev.lossD} and fell back to ${NAMES[ev.back]}.`
          : ev.cut ? 'The defender was cut off, so it was destroyed.'
          : ev.gone === 'trapped' ? 'The defender had nowhere to go and was destroyed.'
          : 'The defender was destroyed.'
          : ev.lost ? 'The attacker was destroyed.' : `The attacker lost ${ev.lossA}, the defender 1.`;
        return { h, t: `Rolled ${ev.A}+${ev.ra} against ${ev.D}+${ev.rd}. ${outcome}` };
      }
      case 'bomb':
        return { h: `${to} was shelled`, t: ev.hit ? `The group there lost ${ev.hit}.` : 'No further losses.' };
      case 'scout':
        return ev.found!.length
          ? { h: `Scouted ${names(ev.found!)}`, t: 'Their strength is now on the map.' }
          : { h: 'Nothing new found', t: 'No hidden groups within two regions.' };
      case 'dig':
        return { h: me ? `Dug in at ${to}` : `The enemy dug in at ${to}`, t: '+1 defense until the group leaves.' };
      case 'fort':
        return { h: me ? `Fort built at ${to}` : `The enemy built a fort at ${to}`, t: '+2 defense. Lost if the region falls.' };
      default:
        return {
          h: me ? `${who} ${plain ? 'moved to' : 'now in'} ${to}`
            : ev.t === 'take' ? `The enemy walked into ${to}`
            : `${seen ? who : 'A hidden group'} moved to ${to}`,
          t: (ev.cleared ? 'Minefield cleared. ' : '') + (me ? hint : ''),
        };
    }
  }

  return { plain, unitName, units, sent, incomeRule, names, chance, regionLabel, defenseParts, tell };
}
export type Words = ReturnType<typeof createWords>;
