import type { Board, Point } from '../engine/index.ts';

// How boards are drawn: region outlines, town positions and labels.
// Coordinates are in the board's own units; see the viewBox in index.html.
export interface MapShapes {
  /** where each region's town or group is drawn */
  pos: Record<number, Point>;
  /** regions with a name on the board */
  labels: Record<number, [x: number, y: number, anchor: 'start' | 'middle' | 'end']>;
  /** outline of each region, as an SVG path */
  tile: Record<number, string>;
}

/** Pulls a region's outline in a little to leave a gap, and rounds its corners. */
function tilePath(cell: Point[]) {
  const GAP = 2.2;
  const ROUND = 7;
  const near = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const corners = cell.filter((p, i) => near(p, cell[(i + 1) % cell.length]) > 4);
  const n = corners.length;
  /** the inward direction of the edge from corner i to the next */
  const inward = corners.map((a, i): Point => {
    const b = corners[(i + 1) % n];
    const d = near(a, b);
    return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  });
  const inner = corners.map(([x, y], i): Point => {
    const p = inward[(i + n - 1) % n];
    const q = inward[i];
    const k = GAP / (1 + p[0] * q[0] + p[1] * q[1]);
    return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k];
  });
  const toward = (a: Point, b: Point) => {
    const t = Math.min(ROUND / near(a, b), 0.5);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map((v) => v.toFixed(1)).join(' ');
  };
  return (
    inner
      .map((p, i) => {
        const [before, after] = [inner[(i + n - 1) % n], inner[(i + 1) % n]];
        return `${i ? 'L' : 'M'}${toward(p, before)}Q${p.map((v) => v.toFixed(1)).join(' ')} ${toward(p, after)}`;
      })
      .join('') + 'Z'
  );
}

type Label = MapShapes['labels'][number];
type Spot = 'above' | 'below' | 'right' | 'left';

/** Puts a town's label on the first side that is on the board and clear of other groups. */
function placeLabel(town: Point, others: Point[], width: number, lines: number, spots: Spot[]): { at: Label; clear: boolean } {
  const [x, y] = town;
  const drop = (lines - 1) * 14;
  const options = spots.map((spot) => {
    const at: Label =
      spot === 'above' ? [x, y - 20 - drop, 'middle']
      : spot === 'below' ? [x, y + 31, 'middle']
      : spot === 'right' ? [x + 31, y - (lines > 1 ? 7 : -5), 'start']
      : [x - 31, y - (lines > 1 ? 7 : -5), 'end'];
    // room for the flag as well
    const left = at[2] === 'start' ? at[0] : at[2] === 'end' ? at[0] - width - 13 : x - width / 2 - (lines > 1 ? 0 : 13);
    const right = at[2] === 'start' ? at[0] + width + 13 : at[2] === 'end' ? at[0] : x + width / 2;
    const top = at[1] - 11;
    const bottom = at[1] + drop + 3;
    const onBoard = left > 9 && right < 381 && top > 101 && bottom < 689;
    // groups reach about 26 to each side of their town, and 13 up and down
    const hits = others.filter(([a, b]) => a > left - 26 && a < right + 26 && b > top - 13 && b < bottom + 13).length;
    return { at, cost: hits + (onBoard ? 0 : 10) };
  });
  const best = options.reduce((a, b) => (b.cost < a.cost ? b : a));
  return { at: best.at, clear: best.cost === 0 };
}

/** Drawing details for a generated board. */
export function shapeBoard({ map, towns, cells }: Board): MapShapes & { /** no label covers a group */ clear: boolean } {
  const { goal, sources, names } = map;
  const others = (i: number) => Object.keys(towns).map(Number).filter((r) => r !== i).map((r) => towns[r]);
  const nameWidth = (i: number) => names[i].length * 7.4;
  const middle = placeLabel(towns[goal], others(goal), nameWidth(goal), 1, ['above', 'below', 'right', 'left']);
  const [enemy, home] = [sources.e, sources.p].map((i, k) =>
    placeLabel(towns[i], others(i), Math.max(84, nameWidth(i)), 2, k ? ['below', 'right', 'left', 'above'] : ['right', 'left', 'below', 'above']),
  );
  return {
    clear: middle.clear && enemy.clear && home.clear,
    pos: towns,
    tile: Object.fromEntries(Object.entries(cells).map(([i, cell]) => [i, tilePath(cell)])),
    labels: {
      [goal]: middle.at,
      [sources.e]: enemy.at,
      [sources.p]: home.at,
    },
  };
}

/** The hand-made 25-region map, copied from prototype/tiles.js. */
export const VANTRY_SHAPES: MapShapes = {
  pos: {
    1: [195, 135],
    2: [80, 165],
    3: [310, 160],
    4: [135, 225],
    5: [245, 220],
    6: [345, 245],
    7: [50, 275],
    8: [185, 300],
    9: [280, 310],
    10: [105, 350],
    11: [350, 350],
    12: [40, 420],
    13: [170, 400],
    14: [245, 400],
    15: [320, 440],
    16: [100, 475],
    17: [205, 485],
    18: [350, 520],
    19: [55, 560],
    20: [145, 570],
    21: [270, 565],
    22: [200, 640],
    23: [330, 630],
    24: [80, 645],
    25: [40, 348],
  },
  labels: {
    9: [280, 290, 'middle'],
    8: [182, 281, 'middle'],
    13: [163, 381, 'middle'],
    14: [245, 381, 'middle'],
    1: [226, 128, 'start'],
    22: [200, 671, 'middle'],
  },
  tile: {
    1: 'M186.2 191.8L188 192.5L189.8 192.5L191.6 191.9L246.1 159.8L247.6 158.4L248.5 156.6L259.5 106.1L259.5 104.3L259 102.6L257.8 101.2L256.3 100.3L254.6 100L133 100L131.2 100.3L129.7 101.3L128.5 102.7L128 104.5L128.2 106.3L142.4 161L143.2 162.7L144.5 163.9Z',
    2: 'M123.4 103.7L122.4 101.8L120.6 100.5L118.5 100L31.2 100L26.6 100.4L22 101.7L19.5 103L15.6 105.6L12.3 109L9.7 112.9L8 117.3L7.1 121.9L7 198.3L7.5 200.4L8.8 202.1L10.7 203.1L73.5 220.3L75.2 220.4L76.8 220L78.2 219.1L136.7 165.5L137.8 164.1L138.3 162.3L138.2 160.5Z',
    3: 'M297.8 209L299.4 210.2L301.4 210.6L303.4 210.3L379.9 178.8L381.5 177.7L382.6 176.1L383 174.1L382.8 121.4L381.9 116.8L380 112.5L377.4 108.6L374.4 105.6L372.5 104.2L370.1 102.7L366.2 101.1L363.4 100.4L358.8 100L268.9 100L266.7 100.5L265 101.9L264 103.9L252.5 156.8L252.6 159.2L253.7 161.3Z',
    4: 'M186.5 242.4L187.7 241.3L188.5 239.7L188.7 238.1L187 199.5L186.3 197.3L184.7 195.6L144.6 168.8L142.6 168L140.4 168.2L138.5 169.3L82.3 220.8L81 222.7L80.7 224.9L81.3 227.1L113.9 282.4L115.2 283.9L117 284.7L119.3 285.3L121.4 285.3L123.3 284.6Z',
    5: 'M285.4 253.9L287.3 252.6L288.4 250.5L296.8 217.2L296.9 215.5L296.5 213.9L295.6 212.6L252.1 165.5L250.3 164.2L248.1 163.9L245.9 164.6L193.4 195.4L192.1 196.6L191.2 198.2L191 200L192.7 238.5L193.3 240.6L194.7 242.3L233.7 271.5L235.2 272.3L236.9 272.5L238.5 272.2Z',
    6: 'M303.7 214.5L301.8 215.8L300.7 217.9L292.4 251.1L292.3 252.8L292.7 254.5L293.7 255.9L332.4 294.6L334.1 295.7L336.2 296L378.2 294L380.1 293.6L381.6 292.5L382.6 290.9L383 289L383 189.3L382.6 187.4L381.5 185.7L379.9 184.7L378 184.3L376.1 184.7Z',
    7: 'M107.4 288.1L108.6 286.8L109.3 285.1L109.4 283.3L108.7 281.5L76.5 226.7L75.2 225.2L73.5 224.4L13.3 208L11.5 207.8L9.7 208.3L8.3 209.4L7.3 211L7 212.8L7 299.9L7.3 301.7L8.2 303.2L9.6 304.3L11.3 304.9L71 313L72.9 312.9L74.6 312.1Z',
    8: 'M233.2 279.2L233.1 277.5L232.4 275.9L231.2 274.7L193.6 246.5L191.8 245.6L189.8 245.6L187.9 246.3L128.6 285.8L127.2 287.2L126.5 288.9L126.5 290.9L127.1 292.6L158.9 343.4L160.4 344.9L162.4 345.7L205.3 352.1L207 352.1L208.6 351.5L224.6 341.9L226.2 340.3L227 338.1Z',
    9: 'M288.9 363.1L290.6 363.4L292.4 363.2L293.9 362.3L295 360.9L328.8 301.8L329.4 299.8L329.1 297.6L328 295.8L291.3 259.1L289.7 258.1L287.9 257.7L286 258L240.3 275.8L238.8 276.7L237.7 278.2L237.2 279.9L231.2 336.7L231.4 338.9L232.5 340.7L234.3 341.9Z',
    10: 'M121.7 291.4L120.3 290L118.6 289.2L116.4 288.7L114.2 288.6L112.2 289.5L77.5 315L76 316.7L75.4 318.9L73.5 380.9L73.9 383L75.1 384.7L101.6 409.3L103 410.2L104.8 410.6L107.2 410.1L109.1 408.6L154.3 349.8L155.2 348L155.3 346L154.6 344.1Z',
    11: 'M337.1 300L335.5 300.4L334.1 301.2L333 302.5L297.3 365L296.7 367.3L297.1 369.6L302.3 380.4L303.5 382L305.2 383L376.4 406.7L378.3 406.9L380.1 406.5L381.6 405.4L382.6 403.8L383 402L383 303.1L382.6 301.1L381.5 299.4L379.7 298.4L377.8 298.1Z',
    12: 'M95.9 416.3L96.9 414.6L97.2 412.7L96.8 410.8L95.6 409.2L72.1 387.3L70.5 386.3L68.7 386L12 386L10.1 386.4L8.5 387.5L7.4 389.1L7 391L7 486.8L7.4 488.8L8.7 490.5L10.5 491.5L12.5 491.7L26.4 490.2L28.1 489.7L29.6 488.7Z',
    13: 'M202.4 434.2L204 433.1L205.1 431.5L205.5 429.6L205.5 360.5L205.2 358.8L204.3 357.3L202.9 356.2L201.2 355.6L162.7 349.8L160.9 349.8L159.3 350.5L158 351.7L113.9 408.9L113.1 410.5L112.9 412.4L113.4 414.1L114.5 415.6L152.9 451.4L154.5 452.4L156.3 452.8L158.2 452.4Z',
    14: 'M298.3 386.1L298.9 383.9L298.4 381.6L293.2 370.5L292 369L290.5 368L231.1 344.9L228.9 344.6L226.7 345.3L211.9 354.2L210.6 355.3L209.8 356.8L209.5 358.5L209.5 429.8L209.9 431.7L210.9 433.2L212.4 434.3L256.2 455L258 455.4L259.9 455.2L261.6 454.3L262.7 452.8Z',
    15: 'M264.7 457.7L264.1 459.8L264.4 461.9L275.8 491L276.9 492.7L278.6 493.8L283.5 495.8L285.3 496.1L287.2 495.8L379.8 461.1L381.5 460L382.6 458.4L383 456.4L383 416.7L382.6 414.7L381.4 413L379.6 412L306.7 387.7L305 387.4L303.3 387.8L301.8 388.7L300.7 390.1Z',
    16: 'M36.8 486.6L35.9 488.2L35.5 489.9L35.8 491.7L36.8 493.3L38.2 494.4L101.6 528L103.8 528.6L106 528.1L145.2 509.5L146.6 508.5L147.6 507.1L148.1 505.5L152.5 459.2L152.2 457L150.9 455.1L109 416L107.5 415L105.8 414.6L103.1 415L101.4 416.2Z',
    17: 'M203.6 545.3L205.6 546.1L207.7 546L209.7 545L269.8 496.2L271.1 494.6L271.6 492.5L271.3 490.5L260.5 462.9L259.5 461.3L258 460.2L209.4 437.4L207.4 436.9L205.4 437.3L159.5 456.2L157.9 457.2L156.9 458.6L156.4 460.4L152.1 505.8L152.2 507.5L152.9 509.1L154.1 510.3Z',
    18: 'M327.1 568.8L328.5 570.4L330.5 571.2L377.1 579.7L379.3 579.6L381.2 578.6L382.5 576.9L383 574.8L383 471.4L382.6 469.5L381.6 467.9L380 466.8L378.1 466.4L376.2 466.7L293.7 497.6L291.9 498.8L290.7 500.6L290.4 502.7L291.1 504.8Z',
    19: 'M101.2 535.9L101 533.9L100.1 532.2L98.6 530.9L30.2 494.7L28.8 494.2L27.3 494.2L11.5 495.9L9.7 496.4L8.3 497.5L7.3 499.1L7 500.8L7 611.5L7.3 613.3L8.3 614.9L9.8 616L11.6 616.5L13.4 616.3L91.8 593.3L93.5 592.4L94.7 590.9L95.3 589Z',
    20: 'M136.5 625.6L137.9 626.5L139.6 626.8L141.3 626.6L142.8 625.8L203.8 577.8L205.3 576L205.7 573.7L204.9 553.5L204.3 551.3L202.8 549.6L151.9 513.6L150.3 512.9L148.5 512.7L146.8 513.2L108.1 531.5L106.7 532.5L105.8 533.9L105.3 535.5L99.2 590.5L99.5 592.8L100.9 594.8Z',
    21: 'M261.2 624.3L262.8 625.3L264.6 625.6L266.5 625.3L268 624.3L321.5 574.9L322.8 573.1L323.1 570.9L322.5 568.8L284.8 501.8L283.7 500.5L282.3 499.6L278.1 497.9L276.4 497.5L274.6 497.8L273.1 498.7L210.8 549.3L209.4 551.1L208.9 553.4L209.8 574.2L210.2 576.1L211.4 577.7Z',
    22: 'M262.8 633L262.4 631.2L261.3 629.8L210.9 582.7L209.4 581.8L207.7 581.4L206 581.6L204.4 582.5L143.6 630.3L142.1 632.1L141.7 634.4L143.8 685.2L144.2 687.1L145.3 688.6L146.9 689.6L148.8 690L261.8 690L263.8 689.6L265.5 688.4L266.5 686.6L266.8 684.6Z',
    23: 'M330 575.2L327.7 575.3L325.7 576.5L268.5 629.3L267.2 631.2L266.9 633.4L270.9 685.4L271.4 687.2L272.5 688.7L274 689.7L275.9 690L361.6 689.8L365.7 689L368 688.3L372.5 685.8L375.8 683.1L377.4 681.4L380.3 677.1L381.9 673.2L382.5 670.9L383 666.1L383 589L382.7 587.3L381.8 585.8L380.5 584.7L378.9 584.1Z',
    24: 'M137.6 634L137.2 632.1L135.9 630.4L98.4 597.9L97 597L95.3 596.7L93.7 596.9L10.6 621.3L8.7 622.3L7.5 624L7 626.1L7 665.8L7.2 668.6L8 672.7L8.9 675.4L10.9 679.1L12.6 681.4L15.6 684.4L17.9 686.1L21.6 688.1L24.3 689L28.4 689.8L134.8 690L136.7 689.6L138.4 688.5L139.4 686.8L139.8 684.8Z',
    25: 'M71.3 321.6L71.1 319.8L70.2 318.3L68.8 317.1L67 316.5L12.7 309.1L10.6 309.3L8.7 310.3L7.4 312L7 314L7 377L7.4 378.9L8.5 380.5L10.1 381.6L12 382L64.6 382L66.5 381.6L68.1 380.6L69.2 379L69.6 377.2Z',
  },
};
