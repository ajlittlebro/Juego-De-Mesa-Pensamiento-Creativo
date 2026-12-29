// The campus map: where everything lies and how it is drawn. All shapes are drawn here, there are no image files.
import { GOAL, categoryAt } from './rules.js';

export const WORLD = { width: 1000, height: 960 };

/** A smooth curve through the given points, as a dense list of points. */
function curve(points, closed = false) {
  const at = (i) => (closed ? points[(i + points.length) % points.length] : points[Math.max(0, Math.min(points.length - 1, i))]);
  const result = [];
  const last = closed ? points.length : points.length - 1;
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      result.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  if (!closed) result.push(points[points.length - 1]);
  return result;
}

const line = (points, closed = false) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${closed ? 'Z' : ''}`;

const trail = curve([
  [112, 172], [300, 158], [500, 176], [700, 156], [850, 172], [912, 246], [850, 318], [690, 312], [520, 306], [400, 330],
  [366, 396], [430, 452], [580, 452], [730, 444], [860, 466], [908, 536], [850, 602], [690, 598], [520, 594], [380, 604],
  [318, 668], [382, 734], [540, 736], [710, 728], [850, 742], [902, 804], [836, 862], [660, 868], [460, 862], [270, 868],
  [140, 836], [104, 730], [122, 610], [142, 500],
]);

/** The 46 squares, evenly spaced along the trail. */
export const SQUARES = (() => {
  const lengths = [0];
  for (let i = 1; i < trail.length; i++) lengths.push(lengths[i - 1] + Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]));
  const total = lengths[lengths.length - 1];
  return Array.from({ length: GOAL + 1 }, (_, n) => {
    const wanted = (total * n) / GOAL;
    const i = Math.max(1, lengths.findIndex((l) => l >= wanted - 1e-6));
    const t = (wanted - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return { x: trail[i - 1][0] + (trail[i][0] - trail[i - 1][0]) * t, y: trail[i - 1][1] + (trail[i][1] - trail[i - 1][1]) * t };
  });
})();

const shore = curve(
  [
    [60, 70], [240, 40], [420, 58], [620, 36], [820, 50], [950, 90], [972, 230], [950, 370], [974, 520], [952, 680], [972, 820],
    [930, 918], [760, 936], [560, 922], [360, 938], [160, 920], [48, 860], [30, 720], [52, 560], [34, 420], [46, 250],
  ],
  true,
);

const BUILDINGS = [
  [440, 240, 1], [560, 240, 2], [680, 238, 3], [800, 244, 4], [500, 382, 5], [630, 378, 6], [760, 384, 7],
  [470, 524, 8], [610, 522, 9], [750, 528, 10], [470, 666, 11], [630, 664, 12],
];
const LIBRARY = [218, 690];
const BEAR = [212, 372];
const PEAKS = [[92, 300, 0.8], [140, 268, 1]];

/** Whether a point lies on the island. */
const onLand = (x, y) => shore.reduce((inside, [ax, ay], i) => {
  const [bx, by] = shore[(i + 1) % shore.length];
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
}, false);

/** Trees wherever nothing else stands. Always the same forest. */
function forest() {
  const taken = [...trail.map(([x, y]) => [x, y, 46]), ...BUILDINGS.map(([x, y]) => [x, y, 56]), [...LIBRARY, 66], [...BEAR, 92], ...PEAKS.map(([x, y]) => [x, y, 62])];
  const shoreGap = shore.map(([x, y]) => [x, y, 24]);
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 120; i++) {
    const x = 50 + next() * 900;
    const y = 60 + next() * 860;
    const size = 0.75 + next() * 0.45;
    if (!onLand(x, y)) continue;
    if ([...taken, ...shoreGap].some(([a, b, gap]) => Math.hypot(a - x, b - y) < gap)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.3) < 23)) continue;
    trees.push({ x, y, size, round: next() < 0.35 });
  }
  return trees.sort((a, b) => a.y - b.y);
}

const at = (x, y, scale, content) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale})">${content}</g>`;

const tree = ({ x, y, size, round }) =>
  at(x, y, size.toFixed(2), round
    ? '<path class="trunk" d="M-1.5 2h3v10h-3z"/><circle class="leaf" r="10" cy="-4"/><path class="leaf-lit" d="M-6-9a8 8 0 0 1 7-4 12 12 0 0 0-7 8z"/>'
    : '<path class="trunk" d="M-1.5 6h3v7h-3z"/><path class="leaf" d="M0-20 10 8H-10z"/><path class="leaf-lit" d="M0-20-10 8h6z"/>');

const building = ([x, y, n]) =>
  at(x, y, 1, `<path class="shade" d="M-27 21h58l7 6h-58z"/><path class="wall" d="M-26-6h52v28h-52z"/><path class="roof" d="M-31-6-20-23h40L31-6z"/><path class="glass" d="M-20 1h8v8h-8zM12 1h8v8h-8z"/><text class="plate" y="15" x="0">${n}</text>`);

const library = at(...LIBRARY, 1, '<path class="shade" d="M-40 27h84l7 6h-84z"/><path class="wall" d="M-40 22h80v6h-80zM-34-8h68v4h-68z"/><path class="column" d="M-31-4h9v26h-9zM-13-4h9v26h-9zM4-4h9v26H4zM22-4h9v26h-9z"/><path class="roof" d="M-40-8 0-32 40-8z"/>');

const peak = ([x, y, scale]) => at(x, y, scale, '<path class="rock" d="M-52 38-6-40 52 38z"/><path class="rock-lit" d="M-52 38-6-40-14 6l-8 10 2 22z"/><path class="snow" d="M-6-40-20-16l8-3 5 8 7-7 9 5z"/>');

const wave = (x, y) => `<path class="wave" d="M${x} ${y}q7-7 14 0t14 0 14 0"/>`;

/** One drawing per animal, on a field of 48 by 48 around the origin. */
const FACES = {
  bear: '<circle class="f-dark" cx="-12" cy="-12" r="6.5"/><circle class="f-dark" cx="12" cy="-12" r="6.5"/><circle class="f-lit" cx="-12" cy="-12" r="3"/><circle class="f-lit" cx="12" cy="-12" r="3"/><circle class="f-main" r="16.5"/><ellipse class="f-lit" cy="7" rx="8" ry="6.5"/>',
  lion: '<path class="f-dark" d="M0-21 7-17l8-1 2 8 6 5-4 7 1 8-8 2-5 6-7-3-7 3-5-6-8-2 1-8-4-7 6-5 2-8 8 1z"/><circle class="f-main" r="13.5"/><ellipse class="f-lit" cy="6" rx="7" ry="5.5"/>',
  fox: '<path class="f-dark" d="M-17-19-3-10-15 0zM17-19 3-10 15 0z"/><path class="f-main" d="M-17-7Q0-17 17-7 14 10 0 18-14 10-17-7z"/><path class="f-lit" d="M-16-1Q-7 1-3 8L0 18Q-13 11-16-1zM16-1Q7 1 3 8L0 18Q13 11 16-1z"/>',
  tiger: '<circle class="f-main" cx="-12" cy="-12" r="5.5"/><circle class="f-main" cx="12" cy="-12" r="5.5"/><circle class="f-main" r="16.5"/><path class="f-dark" d="M-2-16h4L0-7zM-9-14l4-1 1 6zM9-14l-4-1-1 6zM-16-3l7 2-7 2zM16-3 9-1l7 2zM-14 6l6-1-4 5zM14 6 8 5l4 5z"/><ellipse class="f-lit" cy="7" rx="7" ry="5.5"/>',
  wolf: '<path class="f-dark" d="M-15-21-3-9-16 1zM15-21 3-9 16 1z"/><path class="f-main" d="M-17-3Q0-17 17-3L10 9 0 18-10 9z"/><path class="f-lit" d="M-14 3-5 2 0 18-10 9zM14 3 5 2 0 18 10 9z"/>',
};
const EYES = '<circle class="f-ink" cx="-6" cy="-3" r="2"/><circle class="f-ink" cx="6" cy="-3" r="2"/><path class="f-ink" d="M-3.4 4h6.800q0 4-3.400 4.600-3.400-.6-3.400-4.600z"/>';
const FOX_EYES = EYES.replace('M-3.4 4h', 'M-3.4 13h');

export const face = (animal) => `<g class="face ${animal}">${FACES[animal]}${animal === 'fox' || animal === 'wolf' ? FOX_EYES : EYES}</g>`;
export const faceIcon = (animal) => `<svg class="icon-face" viewBox="-24 -24 48 48" aria-hidden="true">${face(animal)}</svg>`;

/** The symbols of the five categories, on a field of 16 by 16 around the origin. */
const SYMBOLS = {
  mat: '<path d="M-1.500-7h3v5.500H7v3H1.500V7h-3V1.500H-7v-3h5.500z"/>',
  cie: '<path d="M-3.500-7h7v2h-1v3.500L7 5.500Q7.500 7 6 7H-6q-1.500 0-1-1.500l4.500-7V-5h-1z"/>',
  art: '<path d="M0-7a7 7 0 0 0 0 14c2 0 2-1.500 1.300-2.600C.6 3 1.600 2 3 2h2c1.300 0 2-1 2-2.500C7-4.500 4-7 0-7zm-3.500 7.500a1.400 1.400 0 1 1 0-2.800 1.400 1.400 0 0 1 0 2.800zM-.5-2.700a1.400 1.400 0 1 1 0-2.800 1.400 1.400 0 0 1 0 2.800zM3.500-1.500a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600z"/>',
  his: '<path d="M0-7.500 7.500-3.500v1.500h-15v-1.500zM-6-1h2.500v5H-6zM-1.200-1h2.500v5h-2.500zM3.500-1H6v5H3.500zM-7.500 5h15v2h-15z"/>',
  log: '<path d="M-7-5h4.200a2.300 2.300 0 1 1 3.600 0H5v4.300a2.300 2.300 0 1 1 0 3.600V7H-7z"/>',
};
export const symbol = (category) => `<svg class="symbol ${category}" viewBox="-9 -9 18 18" aria-hidden="true">${SYMBOLS[category]}</svg>`;

function square({ x, y }, n) {
  const category = categoryAt(n);
  if (category) return `<g class="square ${category}" data-square="${n}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="disc" r="28"/><g class="mark" transform="translate(0 -13) scale(.95)">${SYMBOLS[category]}</g><text class="number" y="15">${n + 1}</text></g>`;
  const goal = n === GOAL;
  const inside = goal
    ? '<path class="pole" d="M-3-52h4v52h-4z"/><path class="flag" d="M1-52h34v22H1z"/><path class="check" d="M1-52h8.500v7.300H1zM18-52h8.500v7.300H18zM9.500-44.700H18v7.400H9.500zM26.500-44.700H35v7.400h-8.500zM1-37.300h8.500V-30H1zM18-37.300h8.500V-30H18z"/><text class="number" y="16">46</text>'
    : '<path class="arrow" d="M-13-17h13v-7L15-11 0 2v-7h-13z"/><text class="number" y="20">1</text>';
  return `<g class="square ${goal ? 'goal' : 'start'}" data-square="${n}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="disc" r="34"/>${inside}</g>`;
}

/** Everything on the map except the tokens. */
export function drawMap() {
  const island = line(shore, true);
  const way = line(trail);
  return `
    <g aria-hidden="true">
      <path class="tide t3" d="${island}"/><path class="tide t2" d="${island}"/><path class="tide t1" d="${island}"/>
      <path class="island" d="${island}"/>
      ${wave(-70, 190)}${wave(-96, 230)}${wave(1020, 330)}${wave(1052, 372)}${wave(1026, 700)}${wave(-86, 640)}${wave(-60, 676)}
      ${PEAKS.map(peak).join('')}
      ${forest().map(tree).join('')}
      <path class="way-edge" d="${way}"/><path class="way" d="${way}"/><path class="way-dots" d="${way}"/>
      ${BUILDINGS.map(building).join('')}${library}
      ${at(...BEAR, 3, '<path class="shade" d="M-15 27h34l4 3h-34z"/><path class="plinth" d="M-13 13h26l2 14h-30z"/><g transform="translate(0 -3)">' + face('bear') + '</g>')}
      ${SQUARES.map(square).join('')}
    </g>`;
}

/** The die, drawn with its spots. */
const SPOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export const die = (n) => `<svg class="die" viewBox="-24 -24 48 48" aria-hidden="true"><rect x="-21" y="-21" width="42" height="42" rx="8"/>${SPOTS[n].map(([x, y]) => `<circle cx="${x * 11}" cy="${y * 11}" r="4.200"/>`).join('')}</svg>`;
