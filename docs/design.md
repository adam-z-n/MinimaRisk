# Look and feel

Embossed paper: your land is raised, enemy land is pressed in, and every region is its own tile. Quiet surfaces, with one loud signal: red for cut supply.

`docs/screens/` has captures of the playable game. The two mockup files there are the approved originals; they are source for reference and don't run on their own.

## The same in both modes
- Your groups are rounded and the brightest thing on the board. Enemy groups are square.
- In Classic a group is only its number, with no unit marks.
- Units use simple marks based on standard military map symbols: cross (infantry), oval (armor), dot (artillery), bracket (engineers), slash (recon).
- Supplied routes are solid, contested routes dotted, cut routes red and dashed.
- A fort is a second outline. Being dug in is a zigzag under the group. Minefields are three asterisks on the route.
- A cut-off group shows defending strength over full strength, such as 3/6.
- Blue marks only what the player can tap or has selected.
- Typeface: Figtree.

## Colors
| Role | Light | Dark |
|---|---|---|
| Background | #ECEFF1 | #23333F |
| Your land | #FBFCFD | #365062 |
| Enemy land | #D5DBE1, fine ribbing | #142029 |
| Text | #29313A | #FFFFFF |
| Your groups | #FFFFFF, #29313A outline | #F0CF8C |
| Enemy groups | #29313A | #142029, #A9BECC outline |
| Cut supply | #B3202C line, #8E1722 text | #FF938A line, #FFB3AC text |
| Can act | #1D5FC4 | #8FD3FF |

The full palette is `PAL` in `src/ui/draw.ts`. The main text and line pairs were checked for contrast in both modes.

## Rejected
- Loose, dangling threads for cut routes.
