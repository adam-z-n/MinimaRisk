import type { Group, Units, UnitType } from './types.ts';

export const UNIT_TYPES: UnitType[] = ['inf', 'arm', 'art', 'eng', 'rec'];
export const UNIT_NAME: Record<UnitType, string> = {
  inf: 'Infantry', arm: 'Armor', art: 'Artillery', eng: 'Engineers', rec: 'Recon',
};
export const PRICE: Record<UnitType, number> = { inf: 1, arm: 2, art: 2, eng: 1, rec: 1 };

export const kinds = (u: Units) => UNIT_TYPES.filter((t) => (u[t] ?? 0) > 0);
export const total = (u: Units) => UNIT_TYPES.reduce((n, t) => n + (u[t] || 0), 0);
export const part = (u: Units, types: UnitType[]): Units =>
  Object.fromEntries(types.map((t) => [t, u[t] || 0]));

/** The units an order sends: whole types, or n armies where groups can split. */
export const detachment = (u: Units, types: UnitType[], n?: number): Units =>
  n === undefined ? part(u, types) : { [types[0]]: Math.min(n, u[types[0]] || 0) };

/** Combined arms: +1 for each fighting type (infantry, armor, artillery) beyond the first. */
export const mix = (u: Units) =>
  Math.max(0, (['inf', 'arm', 'art'] as const).filter((t) => (u[t] ?? 0) > 0).length - 1);

/** Artillery and recon with nobody to protect them defend at 1. */
export const frail = (u: Units) => !u.inf && !u.arm && !u.eng;

/** Unit types that can still take an order this turn. */
export const fresh = (g: Group) => kinds(g.u).filter((t) => !g.done[t]);

/** Defending strength before trench and fort. Cut-off groups count half. */
export const holdStrength = (u: Units, inSupply: boolean) =>
  inSupply ? (frail(u) ? 1 : total(u) + mix(u)) : Math.ceil((frail(u) ? 1 : total(u)) / 2);

/** Takes n losses, largest unit first, then the cheapest. */
export function lose(u: Units, n: number) {
  for (let left = n; left > 0 && total(u) > 0; left--) {
    const t = kinds(u).sort((x, y) => u[y]! - u[x]! || PRICE[x] - PRICE[y])[0];
    u[t] = u[t]! - 1;
  }
  for (const t of UNIT_TYPES) if (!u[t]) delete u[t];
}

/** What the loser of a fight drops: a third, rounded up, at least 2. */
export const defeatLoss = (u: Units) => Math.max(2, Math.ceil(total(u) / 3));

/** Chance to win by the attacker's lead. Each side adds 0, 1 or 2; ties go to the defender. */
export const odds = (lead: number) =>
  lead >= 3 ? 1 : lead === 2 ? 8 / 9 : lead === 1 ? 6 / 9 : lead === 0 ? 3 / 9 : lead === -1 ? 1 / 9 : 0;
