import { clone, COMBINED_ARMS, createEngine, detachment, fresh, gameRules, generateBoard, kinds, mix, PRICE, total, UNIT_NAME, UNIT_TYPES, VANTRY, VARIATIONS } from '../engine/index.ts';
import type { BoardSize, GameState, Group, Order, UnitType, Victory } from '../engine/index.ts';
import { drawBoard } from './board.ts';
import { glyph, PAGE_COLOR, token, type Mode, type TokenLook } from './draw.ts';
import { shapeBoard, VANTRY_SHAPES } from './shapes.ts';
import { firstVisit, loadGame, loadMode, saveGame, saveMode, type Setup } from './storage.ts';
import './style.css';
import { createWords, many } from './words.ts';

// these follow the game being played; useSetup changes them together
let setup: Setup = { variation: COMBINED_ARMS, victory: 'hold', board: null };
let E = createEngine(VANTRY, COMBINED_ARMS);
let words = createWords(E);
let shapes = VANTRY_SHAPES;
let NAMES = VANTRY.names;
let HOME = NAMES[VANTRY.sources.p];
let ENEMY_HOME = NAMES[VANTRY.sources.e];
/** the town to hold */
let MIDDLE = NAMES[VANTRY.goal];

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const mapEl = $<SVGSVGElement>('map');
const helpDialog = $<HTMLDialogElement>('rules');
const newDialog = $<HTMLDialogElement>('new');
const newForm = $<HTMLFormElement>('newform');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms));

interface Note { h: string; t: string }

let mode: Mode;
let G: GameState;
let sel: number | null = null;
let target: Order | null = null;
let undo: GameState | null = null;
/** the enemy is moving */
let busy = false;
let note: Note | null = null;
/** the panel's text while the enemy is moving */
let report = '';
let flash: number[] = [];
let pick: UnitType[] = [];
/** how many armies go, where groups can split */
let count = 1;
/** choosing a reinforcement for the selected region */
let feeding = false;

const save = () => saveGame(G, setup);
/** Orders for what the player has chosen to send. */
const ordersFrom = (r: number) => E.actions(G, r, pick, undefined, count);

function useSetup(next: Setup) {
  setup = next;
  const map = setup.board ? setup.board.map : VANTRY;
  E = createEngine(map, gameRules(setup.variation, setup.victory, map));
  words = createWords(E);
  shapes = setup.board ? shapeBoard(setup.board) : VANTRY_SHAPES;
  NAMES = map.names;
  HOME = NAMES[map.sources.p];
  ENEMY_HOME = NAMES[map.sources.e];
  MIDDLE = NAMES[map.goal];
  const last = E.rules.lastTurn;
  $('goal').textContent = setup.victory === 'hold' ? `End turn ${last} holding ${MIDDLE}` : `Take ${ENEMY_HOME} by turn ${last}`;
  document.documentElement.dataset.variation = setup.variation.id;
  document.documentElement.dataset.victory = setup.victory;
  // names in How to play
  const fill: Record<string, string> = { home: HOME, enemy: ENEMY_HOME, middle: MIDDLE, last: String(last) };
  for (const e of document.querySelectorAll<HTMLElement>('[data-fill]')) e.textContent = fill[e.dataset.fill!];
  renderGuide();
}

// ---------- drawing
function render() {
  const choices = sel && !feeding && !busy ? ordersFrom(sel).filter((a) => a.to !== a.from) : [];
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.r;
  mapEl.innerHTML = drawBoard(E, shapes, words, G, { mode, selected: sel, target, choices, flash });
  if (focused) mapEl.querySelector<SVGElement>(`[data-r="${focused}"]`)?.focus({ preventScroll: true });
  const now = G.over ? 'Game over'
    : G.side === 'e' ? 'Enemy turn'
    : many(G.orders, 'order') + ', ' + many(G.pool.p, 'reinforcement');
  $('status').textContent = `Turn ${G.turn}${G.hard ? ' (hard)' : ''}. ${now}`;
  renderPanel();
}

function slide(from: number, to: number) {
  if (calm.matches) return;
  const g = mapEl.querySelector(`[data-t="${to}"]`);
  if (!g?.animate) return;
  const [a, b] = shapes.pos[from];
  const [c, d] = shapes.pos[to];
  g.animate([{ transform: `translate(${a - c}px,${b - d}px)` }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
}

// ---------- panel
type Button = [label: string, action: () => void, main?: boolean];
interface Panel { h: string; t: string; buttons: Button[]; chips?: Group }

const TIP: Record<UnitType, string> = {
  inf: 'Cheap to replace.',
  arm: 'Alone, it moves up to two regions but attacks forts at −1.',
  art: 'Alone, it shells the next region without risk.',
  eng: 'Can build a fort, and clears minefields.',
  rec: 'Can scout two regions out.',
};

function currentPanel(): Panel {
  if (G.over) return overPanel();
  if (busy) return { h: 'Enemy turn', t: report || 'Planning…', buttons: [] };
  if (feeding && sel) return reinforcePanel(sel);
  if (target) return confirmPanel(target);
  if (sel && G.a[sel]) return groupPanel(sel);
  if (sel) return landPanel(sel);
  return turnPanel();
}

function overPanel(): Panel {
  const { win, why } = G.over!;
  const t = why === 'source'
    ? win ? `${ENEMY_HOME} has fallen, and every enemy group is out of supply.`
      : `${HOME} has fallen. Your groups have no supply source.`
    : setup.victory === 'seize' ? `${ENEMY_HOME} still stands at the end of turn ${E.rules.lastTurn}.`
    : win ? `${MIDDLE} is yours at the end of turn ${E.rules.lastTurn}.`
      : `The enemy holds ${MIDDLE} at the end of turn ${E.rules.lastTurn}.`;
  return {
    h: win ? 'You win' : 'You lose', t,
    buttons: setup.board
      ? [['New board', () => start(anotherBoard(), G.hard), true], ['Same board', () => start(setup, G.hard)], ['New game', openNew]]
      : [['Play again', () => start(setup, G.hard), true], ['New game', openNew]],
  };
}

function reinforcePanel(r: number): Panel {
  const buttons = E.feeds(G, r).map((k): Button => [`${words.unitName(k)} (${PRICE[k]})`, () => reinforce(k)]);
  buttons.push(['Back', () => { feeding = false; render(); }]);
  return {
    h: `Reinforce ${NAMES[r]}`,
    t: `You have ${many(G.pool.p, 'reinforcement')}. Adds 1 strength, without using an order.`,
    buttons,
  };
}

function confirmPanel(a: Order): Panel {
  const sent = words.sent(G, a);
  const d = G.a[a.to];
  const to = NAMES[a.to];
  const types = a.types!;
  const mineCost = a.cost > 1 ? ' The minefield makes this cost 2 orders.' : '';
  const back: Button = ['Back', () => { target = null; render(); }];
  if (a.t === 'attack') {
    const A = E.atk(G, a.from, a.to, types, a.n);
    const m = mix(sent);
    const doomed = E.supplied(G, 'e').has(a.to) ? '' : ' <b>If you win, it’s destroyed.</b>';
    const t = d.seen
      ? `${words.chance(G, a)} to win: your ${A}${m ? ` (+${m} combined arms)` : ''} against ${E.def(G, a.to)} (${words.defenseParts(G, a.to)}).${doomed} Each side adds a roll of 0 to 2.`
      : `This group hasn’t been scouted, so the odds are unknown. You attack at ${A}.`;
    return { h: `Attack ${to}?`, t: t + mineCost, buttons: [['Attack', go, true], back] };
  }
  if (a.t === 'bomb')
    return {
      h: `Shell ${to}?`,
      t: 'Costs the group there 1 or 2 strength, but never destroys it. Your artillery takes no losses.',
      buttons: [['Shell', go, true], back],
    };
  const u = { ...d.u };
  for (const k of types) u[k] = (u[k] || 0) + sent[k]!;
  return {
    h: `Join ${to}?`,
    t: `Makes one group: ${words.units(u)}.${mix(u) ? ` Combined arms +${mix(u)}.` : ''}${mineCost}`,
    buttons: [['Join', go, true], [`Select ${to}`, () => select(a.to)], back],
  };
}

function groupPanel(r: number): Panel {
  const g = G.a[r];
  const cut = !E.supplied(G, g.s).has(r);
  const h = `${NAMES[r]}: ${g.s === 'e' && !g.seen ? 'unscouted group' : words.units(g.u)}`;
  const buttons: Button[] = [];
  let t: string;
  let chips: Group | undefined;
  if (g.s === 'e')
    t = g.seen
      ? `Defends at ${E.def(G, r)} (${words.defenseParts(G, r)}).${cut ? ' It can’t attack or retreat.' : ''}`
      : 'Send recon within two regions to scout it, or attack to find out.';
  else {
    const ks = kinds(g.u);
    if (cut) t = `<b>Cut off.</b> It can only dig in, and defends at ${E.def(G, r)}. Reopen its route to ${HOME}.`;
    else if (!fresh(g).length) t = 'This group has already had its orders this turn.';
    else if (!G.orders) t = 'You have no orders left.';
    else {
      chips = g;
      t = words.plain
        ? `${total(g.u) > 1 ? 'Choose how many go, then tap' : 'Tap'} a highlighted region.`
        : ks.length > 1
        ? `${mix(g.u) ? `Combined arms +${mix(g.u)}. ` : ''}Choose who goes, then tap a highlighted region.`
        : 'Tap a highlighted region. ' + TIP[ks[0]];
    }
    for (const x of ordersFrom(r))
      if (x.t === 'dig' || x.t === 'fort' || x.t === 'scout')
        buttons.push([{ dig: 'Dig in', fort: 'Build fort', scout: 'Scout' }[x.t], () => { target = x; go(); }]);
    if (E.feeds(G, r).length) buttons.push(['Reinforce', openReinforce]);
  }
  buttons.push(['Close', close]);
  return { h, t, buttons, chips };
}

function landPanel(r: number): Panel {
  const mine = G.own[r] === 'p';
  const buttons: Button[] = [];
  if (mine && E.feeds(G, r).length) buttons.push([words.plain ? 'Raise an army' : 'Raise units', openReinforce]);
  buttons.push(['Close', close]);
  return {
    h: NAMES[r],
    t: `${mine ? 'Yours' : 'Enemy land'}, with no units in it.${mine ? ' The enemy can walk in.' : ` Any supplied group next to it can walk in${words.plain ? '' : ', except recon alone'}.`}`,
    buttons,
  };
}

function turnPanel(): Panel {
  const buttons: Button[] = [];
  if (undo) buttons.push(['Undo', () => { G = undo!; undo = null; note = null; save(); render(); }]);
  buttons.push(['End turn', finish, !G.orders]);
  return {
    h: note ? note.h : `Turn ${G.turn}`,
    t: note ? note.t : `You have ${many(E.supplied(G, 'p').size, 'region')} in supply. ${words.incomeRule()} Tap a group to give it an order.`,
    buttons,
  };
}

function renderPanel() {
  const { h, t, buttons, chips } = currentPanel();
  $('ttl').textContent = h;
  $('txt').innerHTML = t;
  renderChips(chips);
  $('btns').replaceChildren(...buttons.map(([label, action, main]) => {
    const e = document.createElement('button');
    e.textContent = label;
    if (main) e.className = 'main';
    e.onclick = action;
    return e;
  }));
}

/** What the order sends: a number of armies, or toggles for each unit type. */
function renderChips(g?: Group) {
  if (E.rules.splitGroups) return renderCount(g);
  const types = g ? kinds(g.u) : [];
  $('pick').replaceChildren(...(types.length < 2 ? [] : types).map((t) => {
    const e = document.createElement('button');
    const on = pick.includes(t);
    e.disabled = !!g!.done[t];
    e.setAttribute('aria-pressed', String(on));
    e.setAttribute('aria-label', `${UNIT_NAME[t]} ${g!.u[t]}${g!.done[t] ? ', already moved' : ''}`);
    e.innerHTML = `<svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">${glyph(t, 9, 7, 'currentColor')}</svg>${g!.u[t]}`;
    e.onclick = () => {
      pick = on ? pick.filter((x) => x !== t) : UNIT_TYPES.filter((x) => x === t || pick.includes(x));
      render();
    };
    return e;
  }));
}

function renderCount(g?: Group) {
  const n = g ? total(g.u) : 0;
  if (n < 2) return $('pick').replaceChildren();
  const step = (text: string, label: string, to: number) => {
    const e = document.createElement('button');
    e.className = 'step';
    e.textContent = text;
    e.disabled = to < 1 || to > n;
    e.setAttribute('aria-label', label);
    e.onclick = () => {
      count = to;
      render();
    };
    return e;
  };
  const label = document.createElement('strong');
  label.textContent = count === n ? `Send all ${n}` : `Send ${count} of ${n}`;
  $('pick').replaceChildren(step('−', 'Send one fewer', count - 1), label, step('+', 'Send one more', count + 1));
}

// ---------- play
const canReinforce = () => {
  const s = E.supplied(G, 'p');
  return [...s].some((r) => E.feeds(G, r, s).length);
};
const hint = () =>
  G.orders ? 'Tap another group.'
  : G.pool.p && canReinforce() ? `No orders left, but you have ${many(G.pool.p, 'reinforcement')} to spend.`
  : 'No orders left. End your turn.';
const cutOff = () => {
  const s = E.supplied(G, 'p');
  return Object.keys(G.a).map(Number).filter((r) => G.a[r].s === 'p' && !s.has(r));
};

function close() {
  sel = target = null;
  feeding = false;
  render();
}
function openReinforce() {
  const choices = E.feeds(G, sel!);
  if (words.plain) return reinforce(choices[0]);
  feeding = true;
  render();
}
function select(r: number) {
  sel = r;
  target = null;
  feeding = false;
  const g = G.a[r];
  pick = g && g.s === 'p' ? fresh(g) : [];
  count = g ? total(g.u) : 1;
  render();
}

function reinforce(t: UnitType) {
  undo = clone(G);
  const r = sel!;
  E.feed(G, r, t);
  feeding = false;
  note = { h: `${words.unitName(t)} added at ${NAMES[r]}`, t: G.pool.p ? `${many(G.pool.p, 'reinforcement')} left.` : hint() };
  sel = null;
  save();
  render();
}

/** Carries out the chosen order. Orders that roll dice or reveal something can't be undone. */
function go() {
  const before = clone(G);
  const ev = E.apply(G, target!);
  undo = ev.t === 'attack' || ev.t === 'bomb' || ev.t === 'scout' ? null : before;
  note = words.tell(G, ev, hint());
  if (ev.t === 'attack' && !G.orders) note.t += ' ' + hint();
  sel = target = null;
  save();
  render();
  if (ev.t !== 'attack' || ev.win) slide(ev.from, ev.to);
}

function tap(r: number) {
  if (busy || G.over) return;
  note = null;
  const a = sel && !feeding && ordersFrom(sel).find((x) => x.to === r && x.from !== r);
  if (a) {
    target = a;
    if (a.t === 'move' || a.t === 'take') return go();
    return render();
  }
  if (sel === r) return close();
  const x = sel && G.a[sel];
  const y = G.a[r];
  const tooBig =
    x && y && x.s === 'p' && y.s === 'p' && !feeding && pick.length &&
    E.near[sel!].includes(r) && 
    total(detachment(x.u, pick, E.rules.splitGroups ? count : undefined)) + total(y.u) > E.rules.groupLimit;
  select(r);
  if (tooBig) $('txt').insertAdjacentHTML('afterbegin', `<b>Can’t join: a region holds up to ${E.rules.groupLimit}.</b> `);
}

function finish() {
  if (busy || G.over) return;
  sel = target = undo = null;
  feeding = false;
  note = null;
  const cutBefore = cutOff();
  E.endTurn(G);
  const got = E.autoFeed(G);
  save();
  void enemyTurn(cutBefore, got ? 'The enemy brought in reinforcements.' : '');
}

/** Also picks up an enemy turn that was interrupted by closing the app. */
async function enemyTurn(cutBefore: number[], opening: string) {
  const game = G;
  const log: string[] = [];
  busy = true;
  report = opening;
  render();
  await wait(900);
  // a new game may start while the enemy is moving
  while (G === game && G.orders > 0 && !G.over) {
    const act = E.choose(G, 0.3);
    if (!act) break;
    const ev = E.apply(G, act);
    save(); // so closing the app can't replay the enemy's dice
    const m = words.tell(G, ev, '');
    log.push(m.h);
    report = `${m.h}. ${ev.t === 'attack' || ev.t === 'bomb' ? m.t : ''}`;
    flash = [ev.from, ev.to];
    render();
    if (ev.t !== 'attack' || ev.win) slide(ev.from, ev.to);
    await wait(ev.t === 'attack' ? 2100 : 1250);
  }
  if (G !== game) return;
  flash = [];
  if (!G.over) E.endTurn(G);
  busy = false;
  const cut = cutOff().filter((r) => !cutBefore.includes(r));
  note = {
    h: `Turn ${G.turn}: your orders`,
    t:
      (cut.length ? `<b>Cut off: ${words.names(cut)}.</b> ` : '') +
      (log.length ? log.join('. ') + '.' : 'The enemy held still.') +
      (G.pool.p ? ` You have ${many(G.pool.p, 'reinforcement')} to place.` : ''),
  };
  save();
  render();
}

/** A new board, passing over any where a name would cover a group. */
function randomBoard(size: BoardSize) {
  let board = generateBoard(size, Math.floor(Math.random() * 2 ** 31));
  for (let i = 0; i < 20 && !shapeBoard(board).clear; i++) board = generateBoard(size, Math.floor(Math.random() * 2 ** 31));
  return board;
}
const anotherBoard = (): Setup => ({ ...setup, board: randomBoard(setup.board!.map.size as BoardSize) });

function start(next: Setup, hard: boolean) {
  useSetup(next);
  G = E.newGame(hard);
  sel = target = undo = null;
  busy = feeding = false;
  flash = [];
  note = {
    h: `Take ${setup.victory === 'hold' ? MIDDLE : ENEMY_HOME}`,
    t: `Tap a group, then a highlighted region. You have three orders, and ${many(G.pool.p, 'reinforcement')} to place.`,
  };
  save();
  render();
}

// ---------- light and dark
const UNIT_GUIDE: [UnitType[], string, TokenLook, string, string][] = [
  [['inf'], '4', {}, 'Infantry', 'Costs 1. The backbone of any group.'],
  [['arm'], '6', {}, 'Armor', 'Costs 2. Alone: moves two regions, attacks forts at −1.'],
  [['art'], '3', {}, 'Artillery', 'Costs 2. Alone: shells for 1 or 2, but defends at 1.'],
  [['eng'], '2', {}, 'Engineers', 'Costs 1. Build forts and clear minefields.'],
  [['rec'], '1', {}, 'Recon', 'Costs 1. Scouts two regions out. Can’t take land alone.'],
  [['inf', 'arm', 'art'], '9', {}, 'Combined arms', 'All three together fight at +2.'],
  [['inf'], '5', { fort: true }, 'Fort', '+2 defense. Lost if the region falls.'],
  [['inf'], '4', { tr: true }, 'Dug in', '+1 defense until the group leaves.'],
  [['arm'], '3/6', { cut: true }, 'Cut off', 'Only digs in. Defends at 3 of its 6.'],
];
const ARMY_GUIDE: typeof UNIT_GUIDE = [
  [[], '5', {}, 'Group', 'The number is how many armies are there.'],
  ...UNIT_GUIDE.slice(6).map(([, ...rest]): (typeof UNIT_GUIDE)[0] => [[], ...rest]),
];

function setMode(m: Mode) {
  mode = m;
  document.documentElement.dataset.mode = m;
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = PAGE_COLOR[m];
  renderGuide();
}

/** The key in How to play. */
function renderGuide() {
  $('units').innerHTML = (words.plain ? ARMY_GUIDE : UNIT_GUIDE).map(([u, n, look, name, about]) =>
    `<div class="row"><svg width="84" height="50" viewBox="0 0 84 50" aria-hidden="true" font-family="Figtree,sans-serif">${token(mode, 'p', 42, look.tr ? 20 : 25, u, n, look)}</svg><div><strong>${name}</strong><br><span>${about}</span></div></div>`,
  ).join('');
}

// ---------- set up
mapEl.addEventListener('click', (e) => {
  const hit = (e.target as Element).closest<SVGElement>('.hit');
  if (hit) tap(Number(hit.dataset.r));
  else if (sel && !busy) close();
});
mapEl.addEventListener('keydown', (e) => {
  const hit = (e.target as Element).closest<SVGElement>('.hit');
  if (hit && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    tap(Number(hit.dataset.r));
  }
});
$('mode').onclick = () => {
  setMode(mode === 'dark' ? 'light' : 'dark');
  saveMode(mode);
  render();
};
$('help').onclick = () => helpDialog.showModal();
$('play').onclick = () => helpDialog.close();
$('newgame').onclick = () => { helpDialog.close(); openNew(); };
$('how').onclick = () => helpDialog.showModal();
$('cancel').onclick = () => newDialog.close();
newForm.onchange = () => {
  // show the view straight away
  const view = String(new FormData(newForm).get('view'));
  saveMode(view === 'auto' ? null : (view as Mode));
  setMode(loadMode() ?? systemMode());
  render();
};
newForm.onsubmit = () => {
  const f = new FormData(newForm);
  const size = String(f.get('board'));
  start(
    {
      variation: VARIATIONS.find((r) => r.id === f.get('variation'))!,
      victory: f.get('victory') as Victory,
      board: size === 'original' ? null : randomBoard(size as BoardSize),
    },
    f.get('level') === 'hard',
  );
};
/** The new-game screen, set to what is being played now. */
function openNew() {
  const choose = (name: string, value: string) => {
    (newForm.elements.namedItem(name) as RadioNodeList).value = value;
  };
  choose('variation', E.rules.id);
  choose('board', E.map.size);
  choose('victory', setup.victory);
  choose('level', G.hard ? 'hard' : 'standard');
  choose('view', loadMode() ?? 'auto');
  newDialog.showModal();
}

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const systemMode = (): Mode => (systemDark.matches ? 'dark' : 'light');
systemDark.addEventListener('change', () => {
  if (loadMode()) return;
  setMode(systemMode());
  render();
});
setMode(loadMode() ?? systemMode());

const saved = loadGame();
if (saved) {
  useSetup(saved.setup);
  G = saved.state;
  if (G.side === 'e' && !G.over) void enemyTurn(cutOff(), 'Picking up where you left off.');
  else {
    note = G.over ? null : { h: 'Welcome back', t: 'Your game is where you left it.' };
    render();
  }
} else {
  start(setup, false);
  if (firstVisit()) openNew();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => { /* still playable online */ });
