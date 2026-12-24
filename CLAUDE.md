# Lifelines

A turn-based strategy board game for phones, in the family of Risk but built around supply lines. Solo against the computer.

Read `docs/rules.md` before changing game logic and `docs/design.md` before changing the look. `docs/plan.md` has the build order and the open questions.

## What the game must be
- Minimalist and original in look. Each game should be a new tactical challenge.
- Richer than classic Risk (unit types, routes, position, fortifications) but not overwhelming.
- Quick, turn-based and board-game-like, never real-time.

## Decided. Ask before changing
- Starts as a web app for iPhone, published from `main` by GitHub Pages. App stores may come later.
- Two variations: one with several unit types, and one closer to classic Risk with a single army type.
- The player chooses the variation, the board (original, or random in three sizes), the goal (hold the middle or take the enemy's source), and light or dark.
- Three orders per turn.
- Light dice: each side adds 0, 1 or 2.
- With several unit types, different types can share a region as one combined-arms group.
- A cut-off group can only dig in. It can't attack.
- Reinforcements arrive slowly. How they are earned is still open; see the options in `docs/plan.md`.
- Light mode is near-white embossed tiles. Dark mode is foil on midnight blue. Same layout in both.

## Working rules
- Keep the rules engine free of drawing code, so games can be simulated without a screen.
- After any rule or balance change, run `npm test` and `npm run simulate`, and report the win rates before and after.
- Prefer small, targeted changes over broad rewrites.
- Red is reserved for cut supply. Never use it for anything else.
- Never show meaning by color alone. Pair it with shape, a dashed line or text.
- Update `docs/rules.md` in the same change as any rule change.
- For reinforcements and unit balance, offer the user options with simulated results. Don't settle them alone.
- Pushing to `main` publishes the live game, so run `npm run check` and `npm test` first.

## Layout
- `src/engine/` rules and computer player in TypeScript. No drawing code; `npm run check` fails if any gets in.
  - `generate.ts` makes random boards from a seed. `balance.ts` sets the enemy's extra armies for each board and goal.
  - `createEngine(map, rules)` builds a game from its settings. Maps are in `maps.ts`, variations in `variations.ts`.
- `src/ui/` board, panel, saved games and offline support. `shapes.ts` holds region outlines.
- `tests/` rule tests, and parity tests that replay seeded games against the prototype. `tools/simulate.ts` measures balance.
- `prototype/` the original game, kept as the reference. Don't edit it. Once a rule is changed on purpose, retire the parity tests.

## Working on both variations
- A rule that differs between variations is a setting in `Rules`, not a check on the variation's name.
- Text for one variation only: class `ca` (Combined Arms) or `cl` (Classic) in `index.html`.
- `npm run simulate` covers Combined Arms. Add any of `classic`, `small`, `medium`, `large`, `seize` and `depots` after `--`.
- After a rule change, recheck every board and goal, and adjust `balance.ts`.

## Commands
`npm install` once, then `npm run dev` to play locally, `npm run check` for types, `npm test`, `npm run simulate`, `npm run build`.
