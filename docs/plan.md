# Build plan

## Where it stands
The prototype plays a full game on one hand-made 25-region map, in light and dark. The first version lost the player's interest in supply and punished attrition; combined arms, stricter supply and reinforcements were added in response. That second version hasn't had player feedback yet.

Simulated win rates for a computer player that plans ahead: Standard 19 of 30, Hard 13 of 30. Careless play usually loses. Small samples, so treat them as a guide.

## Open questions from playtesting
1. Does cutting supply now decide fights?
2. Are reinforcements too slow, too fast or about right?
3. Is being frozen when cut off a good threat or just frustrating? Fallback idea: let cut-off groups move toward friendly ground, but not attack.

## Order of work
1. **Playable on iPhone. Done.** The prototype as a web app on GitHub Pages, installable to the Home Screen.
2. **Playtest.** Answer the open questions above. Step 3 can run alongside; hold rule changes until it is done.
3. **Foundation. Done.** Port the engine to TypeScript with its tests passing, and prove it plays the same as the prototype on seeded games. The variation, map and reinforcement rule become settings passed to the engine, not constants inside it. Then move the board over and add offline play.
4. **Two variations. Done.** Add the single-army version, and a new-game screen for variation, board size, difficulty and view.
5. **Board sizes. Done.** Random boards in three sizes, and a choice of two goals.
6. **Stronger opponent.** Look ahead past one order, respect hidden information, and give rival commanders distinct styles.
7. **More variety.** Further goals (break out, survive), and one map twist per game such as rivers freezing in winter.
8. **Between-game choices.** A three-perk draft at the start of each game.
9. **Phone polish.** Teaching the rules through play, sound, and app store builds if wanted.

Any rule change now needs the balance table retuned for every board and goal. Steps 7 and 8 are ideas floated early on, not commitments.

## The two variations
Working names: Combined Arms (the prototype's rules) and Classic (one army type).

Both are built. The rules for each are in `docs/rules.md`, and the settings in `src/engine/variations.ts`.

## Boards and difficulty
Built: the original map, and random boards of 15, 25 and 35 regions, with two goals. Rules are in `docs/rules.md`.

Difficulty is set by adding armies to the enemy's start. The aim is that a player who looks one order ahead wins about 1 game in 4 on Standard and 1 in 7 on Hard. Measured on 200 games each, on boards not used for tuning, every combination landed between 19% and 33% on Standard and between 11% and 20% on Hard. A person who plans ahead should do better.

On small boards most losses come from the enemy taking the player's source, not from running out of turns. Watch for this in playtesting.

## Options: reinforcements
| Option | How it works | Good | Risk |
|---|---|---|---|
| A. Land (today) | 1 per 5 supplied regions each turn | Simple, rewards supply | The leader pulls further ahead |
| B. Depots | A few marked towns each give 1 a turn while in supply | Clear targets to cut or defend; easy to scale by board size | Needs careful placement on every map |
| C. Areas | A bonus for holding a whole group of regions | Familiar from Risk | More to read on a small screen |
| D. Schedule | Each side gets a fixed number on known turns | Easiest to balance, no runaway leader | Land matters less |

Simulated on 2026-12-23: A against B, with depots at Corvane, Fenwick, Eastlock, Millrace and Harrow. Player wins, and cut-off groups destroyed per game for the one-order-ahead player:

| Game | Player | A. Land | B. Depots | Destroyed, A | Destroyed, B |
|---|---|---|---|---|---|
| Combined Arms, Standard | One order ahead | 26/100 | 34/100 | 0.6 | 1.0 |
| Combined Arms, Standard | Careless | 10/100 | 18/100 | | |
| Combined Arms, Hard | One order ahead | 16/100 | 38/100 | 0.9 | 1.3 |
| Combined Arms, Hard | Careless | 6/100 | 4/100 | | |
| Classic, Standard | One order ahead | 66/100 | 72/100 | 1.2 | 1.3 |
| Classic, Standard | Careless | 35/100 | 55/100 | | |
| Classic, Hard | One order ahead | 47/100 | 38/100 | 2.0 | 2.4 |
| Classic, Hard | Careless | 21/100 | 16/100 | | |

A 100-game win rate can be off by about 10 either way. Depots make cutting supply matter more in Combined Arms and change little in Classic. These were measured before Classic was made harder. The live game uses A. Undecided.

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
- The computer thinks one order ahead and sees hidden groups.
- Enemy groups that are both hidden and cut off show a plain "?", without the red dashed outline.
