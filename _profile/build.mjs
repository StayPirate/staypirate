// Draws the objects of the profile README: one project, one 3D printed object.
//
//   node _profile/build.mjs
//
// No dependencies. Writes <name>-dark.svg and <name>-light.svg next to this
// file. The camera, the display font and the colors are those of
// https://github.com/StayPirate/print-my-year, so that the objects look as if
// they came off the printer at the top of the page.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

// --- What is on the shelf -------------------------------------------------
// An object is a set of voxels: x goes right (0 to 12), y goes away (0 to 6)
// and z goes up (0 to 12). `fill` takes the first and last voxel of a block on
// each axis. With `size: 0.5` the voxels are half as big, and twice as many fit.
// The order of the page, the links and the alt texts are in ../README.md.

const GREEN = ['#505a6e', '#14703f', '#27a844', '#7bdc4a', '#f2ff6b'];
const STEEL = '#737b8c';
const DARK = '#1d222b';
const GOLD = '#f2c94c';

// The logo of Sentinel, from .github/assets/logo.svg of its repository:
// `#` is the logo, `o` the shield behind it.
const LOGO = [
  '..........####..........',
  '.......##########.......',
  '..###..##########..###..',
  '#####..##########..#####',
  '########################',
  '########################',
  '########################',
  '#######oooooooooo#######',
  '#####oooooooooooooo#####',
  '#####oooooooooooooo#####',
  '#####oooooooooooooo#####',
  '########oooooooooooo####',
  '############oooooooooooo',
  '################oooooooo',
  '.o##################ooo.',
  '.ooooo#################.',
  '..oooooooo############..',
  '..oooooooooooo########..',
  '..####oooooooooo######..',
  '..#####ooooooooo######..',
  '...#####oooooooo#####...',
  '...######oooooo######...',
  '....######oooo######....',
  '.....######oo######.....',
  '......############......',
  '.......##########.......',
  '........########........',
  '.........######.........',
  '...........##...........',
];

const OBJECTS = {
  'print-my-year': {
    caption: ['Prints your GitHub year,', 'layer by layer'],
    // A small calendar, busier toward the right.
    draw({ fill }) {
      let state = 7;
      for (let x = 0; x < 13; x++) {
        for (let y = 0; y < 7; y++) {
          state = (state * 1664525 + 1013904223) % 4294967296;
          const busy = (state / 4294967296) * 2.2 + 2.6 * Math.exp(-((x - 8) ** 2) / 14) - 0.4;
          const level = Math.max(0, Math.min(4, Math.floor(busy)));
          for (let z = 0; z <= level; z++) fill([x, x], [y, y], [z, z], GREEN[z]);
        }
      }
    },
  },
  sentinel: {
    caption: ['Keeps watch over', 'security updates'],
    // Its logo, a shield with battlements and an S, standing on a foot.
    size: 0.5,
    draw({ fill }) {
      fill([7, 16], [3, 10], [0, 1], STEEL);
      LOGO.forEach((row, i) => [...row].forEach((dot, x) => {
        const z = LOGO.length - i;
        if (dot !== '.') fill([x, x], [6, 8], [z, z], '#22355f');
        if (dot === '#') fill([x, x], [5, 5], [z, z], x < 12 ? '#6a9ae8' : '#4878c8');
      }));
    },
  },
  secbox: {
    caption: ['A security toolbox', 'that fits in a container'],
    // A toolbox with a padlock.
    size: 0.5,
    draw({ fill }) {
      const paint = '#f0a030';
      const trim = '#3a4252';
      const metal = '#c3cbd8';
      fill([0, 25], [2, 13], [0, 1], trim);
      fill([0, 25], [2, 13], [2, 9], paint);
      fill([0, 25], [1, 14], [10, 11], trim);
      fill([1, 24], [3, 12], [12, 13], paint);
      fill([3, 22], [4, 11], [14, 14], paint);
      for (const x of [6, 18]) fill([x, x + 1], [7, 8], [15, 18], STEEL);
      fill([6, 19], [7, 8], [19, 20], trim);
      for (const x of [3, 20]) fill([x, x + 2], [1, 1], [7, 11], metal);
      fill([10, 15], [1, 1], [8, 12], metal);
      fill([12, 13], [1, 1], [8, 10], trim);
      fill([9, 16], [0, 1], [2, 7], GOLD);
      fill([12, 13], [0, 0], [3, 5], DARK);
    },
  },
  dotfiles: {
    caption: ['curl | bash.', 'You trust me, right?'],
    // The place dotfiles live in: home.
    draw({ fill }) {
      fill([1, 11], [1, 5], [0, 4], '#d0d5de');
      for (let i = 0; i <= 5; i++) fill([i, 12 - i], [0, 6], [5 + i, 5 + i], '#d8453f');
      fill([9, 10], [3, 4], [6, 10], STEEL);
      fill([5, 7], [1, 1], [0, 2], '#1f5fa8');
      for (const x of [2, 9]) fill([x, x + 1], [1, 1], [2, 3], GREEN[4]);
    },
  },
};

const THEMES = {
  dark: { top: '#4a5364', front: '#c3cbd8', side: '#7d8798', bed: '#1f242c', text: '#e6edf3' },
  light: { top: '#566176', front: '#39414f', side: '#2c333f', bed: '#1f242c', text: '#1f2328' },
};

// --- Camera: slightly to the left, looking down ----------------------------

const YAW = (13 * Math.PI) / 180;
const PITCH = (43 * Math.PI) / 180;
const SCALE = 11.5; // pixels per voxel
const X = [SCALE * Math.cos(YAW), -SCALE * Math.sin(YAW) * Math.sin(PITCH)];
const Y = [-SCALE * Math.sin(YAW), -SCALE * Math.cos(YAW) * Math.sin(PITCH)];
const Z = [0, -SCALE * Math.cos(PITCH)];

const num = (value, digits = 1) => String(+value.toFixed(digits)).replace(/^(-?)0\./, '$1.');
const point = ([x, y, z]) => [0, 1].map((i) => x * X[i] + y * Y[i] + z * Z[i]);
const at = (p) => point(p).map((v) => num(v)).join(' ');
// The stroke of the same color closes the hairline gaps between two faces.
const face = (corners, color) => `<path d="M${corners.map(at).join('L')}z" fill="${color}" stroke="${color}" stroke-width=".4"/>`;
const line = (from, to, color) => `<path d="M${at(from)}L${at(to)}" stroke="${color}" stroke-width=".7"/>`;

/** Multiplies a hex color; factors above 1 blend toward white. */
function shade(hex, factor) {
  const mix = (c) => Math.round(factor <= 1 ? c * factor : c + (255 - c) * (factor - 1));
  return `#${hex.match(/[\da-f]{2}/gi).map((pair) => mix(parseInt(pair, 16)).toString(16).padStart(2, '0')).join('')}`;
}

// --- Voxels ------------------------------------------------------------------

function voxelsOf(draw) {
  const voxels = new Map();
  draw({
    fill([x0, x1], [y0, y1], [z0, z1], color) {
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) voxels.set(`${x},${y},${z}`, color);
    },
  });
  return voxels;
}

/** Far rows first and, inside a row, from the bottom up: nothing needs to be hidden. */
function drawVoxels(voxels, size) {
  const scaled = (p) => p.map((v) => v * size);
  const side = (corners, color) => face(corners.map(scaled), color);
  const mark = (from, to, color) => line(scaled(from), scaled(to), color);
  const layers = size < 1 ? [0] : [0, 0.5]; // a printed layer is half a unit high
  const get = (x, y, z) => voxels.get(`${x},${y},${z}`);
  const cells = [...voxels.keys()].map((key) => key.split(',').map(Number));
  const [xs, ys, zs] = [0, 1, 2].map((axis) => Math.max(...cells.map((cell) => cell[axis])));
  let svg = '';
  // Neighbors of the same color become one face, so that the files stay small.
  const runs = (y, z, visible, paint) => {
    for (let x = 0; x <= xs; x++) {
      const color = visible(x) && get(x, y, z);
      if (!color) continue;
      const start = x;
      while (visible(x + 1) && get(x + 1, y, z) === color) x++;
      paint(start, x + 1, color);
    }
  };
  for (let y = ys; y >= 0; y--) {
    for (let z = 0; z <= zs; z++) {
      for (let x = xs; x >= 0; x--) {
        const color = get(x, y, z);
        if (!color || get(x - 1, y, z)) continue;
        svg += side([[x, y, z], [x, y + 1, z], [x, y + 1, z + 1], [x, y, z + 1]], shade(color, 0.55));
        for (const h of layers) svg += mark([x, y, z + h], [x, y + 1, z + h], shade(color, 0.42));
      }
      runs(y, z, (x) => !get(x, y - 1, z), (a, b, color) => {
        svg += side([[a, y, z], [b, y, z], [b, y, z + 1], [a, y, z + 1]], shade(color, 0.86));
        for (const h of layers) svg += mark([a, y, z + h], [b, y, z + h], shade(color, 0.68));
      });
      runs(y, z, (x) => !get(x, y, z + 1), (a, b, color) => {
        svg += side([[a, y, z + 1], [b, y, z + 1], [b, y + 1, z + 1], [a, y + 1, z + 1]], shade(color, 1.12));
        svg += mark([a + 0.1, y + 0.5, z + 1], [b - 0.1, y + 0.5, z + 1], shade(color, 0.98));
      });
    }
  }
  return svg;
}

// --- The display font: 5x7 dots, five columns per glyph, bit 0 on top --------

const GLYPHS = {
  '-': '0808080808',
  a: '2054547840', b: '7F28444438', c: '3844444428', d: '384444287F', e: '3854545418',
  f: '00087E0902', g: '18A4A49C78', h: '7F08040478', i: '00447D4000', j: '2040403D00',
  k: '7F10284400', l: '00417F4000', m: '7C04780478', n: '7C08040478', o: '3844444438',
  p: 'FC18242418', q: '18242418FC', r: '7C08040408', s: '4854545424', t: '04043F4424',
  u: '3C4040207C', v: '1C2040201C', w: '3C4030403C', x: '4428102844', y: '4C9090907C',
  z: '4464544C44',
};

function columnsOf(char) {
  const columns = GLYPHS[char].match(/../g).map((pair) => parseInt(pair, 16));
  while (columns[0] === 0) columns.shift();
  while (columns.at(-1) === 0) columns.pop();
  return columns;
}

/** The name on the front of the base, centered between `x0` and `x1`. */
function nameplate(name, [x0, x1], y, z) {
  const dot = name.length > 14 ? 0.143 : 0.17; // long names need smaller dots
  const columns = [...name].flatMap((char) => [...columnsOf(char), 0]).slice(0, -1);
  const left = (x1 - x0 - columns.length * dot) / 2;
  const top = 1.5 - 3.5 * dot; // the seven dots are centered on the plate
  let path = '';
  columns.forEach((column, index) => {
    for (let row = 0; row < 8; row++) {
      if (column >> row & 1) path += `M${num(left + (index + 0.5) * dot, 3)} ${num(top + row * dot, 3)}v${dot}`;
    }
  });
  const matrix = [...X, -Z[0], -Z[1], ...point([x0, y, z])].map((v) => num(v, 3)).join();
  return `<path transform="matrix(${matrix})" d="${path}" fill="none" stroke="#fff" stroke-width="${dot}"/>`;
}

// --- The base ----------------------------------------------------------------

function drawBase(name, theme) {
  const [x0, x1, y0, y1, z0] = [-3, 16, -2, 9, -3.6];
  return face([[x0, y0, z0], [x0, y1, z0], [x0, y1, 0], [x0, y0, 0]], theme.side)
    + face([[x0, y0, z0], [x1, y0, z0], [x1, y0, 0], [x0, y0, 0]], theme.front)
    + face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], theme.top)
    + face([[x0 + 0.35, y0, z0 + 0.3], [x1 - 0.35, y0, z0 + 0.3], [x1 - 0.35, y0, -0.3], [x0 + 0.35, y0, -0.3]], '#0e131b')
    + face([[x0 + 0.6, y0 + 0.6, 0], [x1 - 0.6, y0 + 0.6, 0], [x1 - 0.6, y1 - 0.6, 0], [x0 + 0.6, y1 - 0.6, 0]], theme.bed)
    + nameplate(name, [x0, x1], y0, -0.3);
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

for (const [name, { caption, size = 1, draw }] of Object.entries(OBJECTS)) {
  const object = drawVoxels(voxelsOf(draw), size);
  for (const [themeName, theme] of Object.entries(THEMES)) {
    const text = caption.map((words, i) => `<text x="72" y="${70 + i * 18}">${escape(words)}</text>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-62 -178 268 280" width="268" height="280">${drawBase(name, theme)}${object}`
      + `<g fill="${theme.text}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" text-anchor="middle">${text}</g></svg>\n`;
    const file = `${name}-${themeName}.svg`;
    writeFileSync(join(import.meta.dirname, file), svg);
    console.log(`${file}  ${(svg.length / 1024).toFixed(0)} KB`);
  }
}
