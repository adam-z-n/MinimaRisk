# Rules, as built

There are two variations, chosen on the new-game screen. The rules below are for Combined Arms. Classic uses the same ones except where the next section says otherwise.

## Classic
- One kind of army. Every group is a number, up to 10, and each army costs 1 reinforcement.
- The player chooses how many armies go with an order. The rest stay, and can still take an order this turn.
- Armies that join a group use up that group's order for the turn.
- Only the armies sent fight. After a failed attack the survivors return to the group they left.
- All enemy groups are visible, and there are no minefields. The starting forts stay, but no new ones can be built.
- Groups start in the same regions as in Combined Arms. The enemy gets extra armies to keep the game hard.
- No combined-arms bonus, shelling or scouting. Supply, digging in, fighting and reinforcements are unchanged.

## Winning
The player picks one of two goals on the new-game screen.
- **Hold the middle:** hold the flagged town when the last turn ends (after the enemy's turn). On the original map that is Vantry, on turn 9.
- **Take their source:** take the enemy's supply source before the last turn ends, or lose. The game is three turns longer, and the enemy's source has no fort.
- Under both goals, taking the enemy's source wins at once, and losing your own loses at once.

## Boards
| Board | Regions | You start with | Turns to hold | Turns to take their source |
|---|---|---|---|---|
| Original (hand-made) | 25 | 10 | 9 | 12 |
| Small (random) | 15 | 6 | 7 | 10 |
| Medium (random) | 25 | 10 | 9 | 12 |
| Large (random) | 35 | 14 | 11 | 14 |

- Random boards always have sources at opposite ends, a town to hold near the middle on the enemy's side, some routes missing to make chokepoints, and no dead ends.
- On small boards the player's source starts with a fort, because the enemy is close enough to rush it.
- Starting groups grow with the board. The enemy also gets extra armies, or fewer, to keep difficulty even. The table is in `src/engine/balance.ts`.

## Turn
- Three orders per turn. Each unit type in a group can take one order per turn.
- The player picks which unit types in a group go and which stay. A type always moves at its full strength; it can't be split.
- Orders: move, join, attack, shell, dig in, build fort, scout.
- Crossing a minefield costs two orders. With engineers along it costs one and clears the mines.

## Groups
- One group per region, up to 10 strength, any mix of types.
- Combined arms: +1 for each type among infantry, armor and artillery beyond the first (maximum +2), in attack and defense.

| Unit | Cost | Alone |
|---|---|---|
| Infantry | 1 | No special ability |
| Armor | 2 | Moves two regions. Attacks forts at -1 |
| Artillery | 2 | Shells a neighboring group for 1 or 2, never destroying it. Defends at 1 |
| Engineers | 1 | Build forts, clear mines |
| Recon | 1 | Scouts two regions out. Defends at 1. Can't take land or attack alone |

In a group with infantry, armor or engineers, artillery and recon count at full strength.

## Fighting
- Each side adds a roll of 0, 1 or 2 to its strength. Higher total wins. Ties go to the defender.
- Attacker's lead and chance to win: -2 or worse 0%, -1 11%, 0 33%, +1 67%, +2 89%, +3 or more 100%.
- The loser drops a third of its strength, rounded up, at least 2. The winner loses 1, but never its last point. The largest unit takes losses first.
- A winning attacker moves in. A beaten defender falls back to a neighboring supplied region of its own with room for it. With none, it is destroyed.

## Defenses
- Dug in: +1 until the whole group leaves.
- Fort: +2 for the region. Lost if the region is captured.

## Supply
- A region is supplied if a chain of its side's regions links it to that side's source.
- A cut-off group can only dig in. It can't move, attack, shell, scout, build or be reinforced.
- It defends at half strength, rounded up, without the combined-arms bonus. Trench and fort bonuses still count.
- It has no supplied region to fall back to, so losing a fight destroys it.

## Reinforcements
- Every 5 supplied regions give 1 reinforcement a turn. Remainders and unspent reinforcements carry over.
- Placing one adds 1 strength, uses no order, and is limited to one per group per turn.
- Groups add only types they already have. The source can add any type, and can raise a new group if empty.

## Hidden information
- Enemy groups show as "?" until scouted or fought. They then stay visible.
- The computer sees everything. This is a prototype shortcut, not a design goal.
