# Build plan

## Where it stands
The prototype plays a full game on one hand-made 25-region map, in light and dark. The first version lost the player's interest in supply and punished attrition; combined arms, stricter supply and reinforcements were added in response. That second version hasn't had player feedback yet.

Simulated win rates for a computer player that plans ahead: Standard 19 of 30, Hard 13 of 30. Careless play usually loses. Small samples, so treat them as a guide.

## Open questions from playtesting
1. Does cutting supply now decide fights?
2. Are reinforcements too slow, too fast or about right?
3. Is being frozen when cut off a good threat or just frustrating? Fallback idea: let cut-off groups move toward friendly ground, but not attack.

## Suggested order
1. **Foundation.** Choose the platform, set up the project, port the engine with its tests passing.
2. **Stronger opponent.** Look ahead past one order, respect hidden information, and give rival commanders distinct styles.
3. **Variety.** Generated maps with deliberate chokepoints, varied goals (hold, break out, capture, survive), and one map twist per game such as rivers freezing in winter.
4. **Between-game choices.** A three-perk draft at the start of each game.
5. **Phone polish.** Teaching the rules through play, sound, haptics, saved games, app store builds.

Settle the open questions before step 3, since generated maps multiply the cost of rule changes. Steps 3 and 4 are ideas floated early on, not commitments.

## Platform decision
Not made. Suggested default: TypeScript with the current SVG board, wrapped for the app stores with a tool such as Capacitor. It reuses the working engine and look. A game engine such as Godot would suit heavier animation, but means rebuilding both.

## Known limits
- `tiles.js` holds outlines for this one map. Generated maps need code that builds region shapes from points.
- The computer thinks one order ahead and sees hidden groups.
