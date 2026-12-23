# Lifelines

A turn-based strategy board game for phones, in the family of Risk but built around supply lines. Solo against the computer.

Read `docs/rules.md` before changing game logic and `docs/design.md` before changing the look. `docs/plan.md` has the build order and the open questions.

## What the game must be
- Minimalist and original in look. Each game should be a new tactical challenge.
- Richer than classic Risk (unit types, routes, position, fortifications) but not overwhelming.
- Quick, turn-based and board-game-like, never real-time.

## Decided. Ask before changing
- Three orders per turn.
- Light dice: each side adds 0, 1 or 2.
- Different unit types can share a region as one combined-arms group.
- A cut-off group can only dig in. It can't attack.
- Reinforcements arrive slowly, based on the regions held in supply.
- Light mode is near-white embossed tiles. Dark mode is foil on midnight blue. Same layout in both.

## Working rules
- Keep the rules engine free of drawing code, so games can be simulated without a screen.
- After any rule or balance change, run `npm test` and `npm run simulate`, and report the win rates before and after.
- Prefer small, targeted changes over broad rewrites.
- Red is reserved for cut supply. Never use it for anything else.
- Never show meaning by color alone. Pair it with shape, a dashed line or text.
- Update `docs/rules.md` in the same change as any rule change.

## Layout
- `prototype/` the working game. Open `index.html` in a browser; there is no build step.
  - `engine.js` rules and computer player. `tiles.js` map shapes. `index.html` drawing and controls.
- `tests/` rule tests. `tools/simulate.js` plays full games to measure balance.
