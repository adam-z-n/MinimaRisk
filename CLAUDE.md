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
- The player chooses the variation, the board size, and light or dark.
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
- Pushing to `main` publishes the live game, so run `npm test` first.

## Layout
- `prototype/` the working game. Open `index.html` in a browser; there is no build step.
  - `engine.js` rules and computer player. `tiles.js` map shapes. `index.html` drawing and controls.
- `tests/` rule tests. `tools/simulate.js` plays full games to measure balance.
