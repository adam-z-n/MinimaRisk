# Build plan

## Where it stands
The prototype plays a full game on one hand-made 25-region map, in light and dark. The first version lost the player's interest in supply and punished attrition; combined arms, stricter supply and reinforcements were added in response. That second version hasn't had player feedback yet.

Simulated win rates for a computer player that plans ahead: Standard 19 of 30, Hard 13 of 30. Careless play usually loses. Small samples, so treat them as a guide.

## Open questions from playtesting
1. Does cutting supply now decide fights?
2. Are reinforcements too slow, too fast or about right?
3. Is being frozen when cut off a good threat or just frustrating? Fallback idea: let cut-off groups move toward friendly ground, but not attack.

## Order of work
1. **Playable on iPhone.** The prototype as a web app on GitHub Pages, installable to the Home Screen.
2. **Playtest.** Answer the open questions above. Step 3 can run alongside; hold rule changes until it is done.
3. **Foundation.** Port the engine to TypeScript with its tests passing, and prove it plays the same as the prototype on seeded games. The variation, map and reinforcement rule become settings passed to the engine, not constants inside it. Then move the board over and add offline play.
4. **Two variations.** Add the single-army version, and a new-game screen for variation, board size, difficulty and view.
5. **Board sizes.** Needs code that builds region shapes from points.
6. **Stronger opponent.** Look ahead past one order, respect hidden information, and give rival commanders distinct styles.
7. **Variety.** Generated maps with deliberate chokepoints, varied goals (hold, break out, capture, survive), and one map twist per game such as rivers freezing in winter.
8. **Between-game choices.** A three-perk draft at the start of each game.
9. **Phone polish.** Teaching the rules through play, sound, and app store builds if wanted.

Settle the open questions before step 5, since every extra map multiplies the cost of rule changes. Steps 7 and 8 are ideas floated early on, not commitments.

## The two variations
Working names: Combined Arms (the prototype's rules) and Classic (one army type).

Proposed for Classic, not yet agreed:
- Supply stays. It is what sets the game apart from Risk.
- Groups can be split. Today a unit type always moves at full strength, so with one type a group could never leave anyone behind.
- No shelling, scouting, fort building or mine clearing, since those belong to unit types. Digging in stays. Hidden groups and minefields need a decision.

## Board sizes
Proposed: Small about 15 regions, Standard 25 (today's map), Large about 35. Turn limit and starting strength scale with size. Three orders a turn stays fixed.

## Options: reinforcements
| Option | How it works | Good | Risk |
|---|---|---|---|
| A. Land (today) | 1 per 5 supplied regions each turn | Simple, rewards supply | The leader pulls further ahead |
| B. Depots | A few marked towns each give 1 a turn while in supply | Clear targets to cut or defend; easy to scale by board size | Needs careful placement on every map |
| C. Areas | A bonus for holding a whole group of regions | Familiar from Risk | More to read on a small screen |
| D. Schedule | Each side gets a fixed number on known turns | Easiest to balance, no runaway leader | Land matters less |

Suggested to test first: B against A, for both variations.

## Options: unit types
| Option | What changes | Good | Risk |
|---|---|---|---|
| 1. Keep five | Today's rules, tuned by costs | No rework | Engineers and recon may feel minor |
| 2. Core three | Infantry, armor, artillery. Any group can build forts or scout | Quicker to learn | Less variety |
| 3. Counters | Each fighting type is strong against one other | More to think about in each fight | More to remember, more dice math |
| 4. Unlock by size | Three types on Small, five on Standard and Large | Teaches as you go | Two sets to balance |

Suggested: keep five through playtesting, then compare 2 and 4.

## Platform
Decided: a web app first, played on an iPhone from the Home Screen. TypeScript with the current SVG board. The same code can be wrapped for the app stores later with a tool such as Capacitor.

## Known limits
- `tiles.js` holds outlines for this one map. Generated maps need code that builds region shapes from points.
- The computer thinks one order ahead and sees hidden groups.
- Enemy groups that are both hidden and cut off show a plain "?", without the red dashed outline.
- The game needs a connection to load until offline play is added in step 3.
