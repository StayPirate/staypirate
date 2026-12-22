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
// and z goes up (0 to 11). `fill` takes the first and last voxel of a block on
// each axis; `cut` removes a block.
// The order of the page, the links and the alt texts are in ../README.md.

const GREEN = ['#505a6e', '#14703f', '#27a844', '#7bdc4a', '#f2ff6b'];
const BLUE = ['#1f5fa8', '#1f93d8', '#4fd3ea', '#e2fff3'];
const STEEL = '#737b8c';
const DARK = '#1d222b';
const GOLD = '#f2c94c';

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
    // A watchtower with the light on.
    draw({ fill }) {
      const stone = '#98a3b5';
      fill([2, 10], [0, 6], [0, 0], STEEL);
      fill([3, 9], [1, 5], [1, 5], stone);
      fill([5, 7], [1, 1], [1, 2], DARK);
      fill([6, 6], [1, 1], [4, 4], GOLD);
      fill([2, 10], [0, 6], [6, 6], STEEL);
      for (let x = 2; x <= 10; x += 2) for (const y of [0, 6]) fill([x, x], [y, y], [7, 7], stone);
      for (let y = 2; y <= 4; y += 2) for (const x of [2, 10]) fill([x, x], [y, y], [7, 7], stone);
      fill([4, 8], [2, 4], [7, 8], '#ffe98a');
      for (const x of [4, 8]) fill([x, x], [2, 2], [7, 8], DARK);
      fill([3, 9], [1, 5], [9, 9], '#8f5bd6');
      fill([4, 8], [2, 4], [10, 10], '#8f5bd6');
      fill([6, 6], [3, 3], [11, 11], GOLD);
    },
  },
  secbox: {
    caption: ['A security toolbox', 'that fits in a container'],
    // A pirate's chest.
    draw({ fill }) {
      fill([0, 12], [0, 6], [0, 4], '#a8622e');
      fill([0, 12], [0, 6], [5, 6], '#945628');
      fill([0, 12], [1, 5], [7, 7], '#945628');
      for (const x of [1, 11]) {
        fill([x, x], [0, 6], [0, 6], STEEL);
        fill([x, x], [1, 5], [7, 7], STEEL);
      }
      fill([0, 12], [0, 0], [4, 4], STEEL);
      fill([5, 7], [0, 0], [3, 5], GOLD);
      fill([6, 6], [0, 0], [4, 4], DARK);
    },
  },
  'session-cost': {
    caption: ['What did that agent', 'really cost me?'],
    // Three piles of coins.
    draw({ fill, cut }) {
      for (const [x, coins] of [[0, 3], [4, 6], [8, 9]]) {
        for (let z = 0; z < coins; z++) fill([x, x + 3], [2, 5], [z, z], z % 2 ? GOLD : '#dba52e');
        for (const cx of [x, x + 3]) for (const y of [2, 5]) cut([cx, cx], [y, y], [0, coins]);
      }
    },
  },
  'comfyui-agent-stack': {
    caption: ['A robot that paints,', 'in one container'],
    draw({ fill }) {
      fill([4, 8], [2, 4], [0, 0], BLUE[0]);
      fill([2, 10], [1, 5], [1, 7], BLUE[1]);
      for (const x of [1, 11]) fill([x, x], [2, 4], [3, 5], BLUE[0]);
      fill([6, 6], [3, 3], [8, 9], '#aeb8c7');
      fill([6, 6], [3, 3], [10, 10], '#ff9a3c');
      fill([3, 9], [1, 1], [2, 6], '#14202c');
      for (const x of [4, 8]) fill([x, x], [1, 1], [4, 5], BLUE[3]);
      fill([5, 7], [1, 1], [3, 3], BLUE[2]);
    },
  },
  dotfiles: {
    caption: ['curl | bash.', 'You trust me, right?'],
    // The place dotfiles live in: home.
    draw({ fill }) {
      fill([1, 11], [1, 5], [0, 4], '#d0d5de');
      for (let i = 0; i <= 5; i++) fill([i, 12 - i], [0, 6], [5 + i, 5 + i], '#d8453f');
      fill([9, 10], [3, 4], [6, 10], STEEL);
      fill([5, 7], [1, 1], [0, 2], BLUE[0]);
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
  const each = ([x0, x1], [y0, y1], [z0, z1], action) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) action(`${x},${y},${z}`);
  };
  draw({
    fill: (x, y, z, color) => each(x, y, z, (key) => voxels.set(key, color)),
    cut: (x, y, z) => each(x, y, z, (key) => voxels.delete(key)),
  });
  return voxels;
}

/** Far rows first and, inside a row, from the bottom up: nothing needs to be hidden. */
function drawVoxels(voxels) {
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
        svg += face([[x, y, z], [x, y + 1, z], [x, y + 1, z + 1], [x, y, z + 1]], shade(color, 0.55));
        for (const h of [z, z + 0.5]) svg += line([x, y, h], [x, y + 1, h], shade(color, 0.42));
      }
      runs(y, z, (x) => !get(x, y - 1, z), (a, b, color) => {
        svg += face([[a, y, z], [b, y, z], [b, y, z + 1], [a, y, z + 1]], shade(color, 0.86));
        for (const h of [z, z + 0.5]) svg += line([a, y, h], [b, y, h], shade(color, 0.68)); // two layers per voxel
      });
      runs(y, z, (x) => !get(x, y, z + 1), (a, b, color) => {
        svg += face([[a, y, z + 1], [b, y, z + 1], [b, y + 1, z + 1], [a, y + 1, z + 1]], shade(color, 1.12));
        svg += line([a + 0.1, y + 0.5, z + 1], [b - 0.1, y + 0.5, z + 1], shade(color, 0.98));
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

for (const [name, { caption, draw }] of Object.entries(OBJECTS)) {
  const object = drawVoxels(voxelsOf(draw));
  for (const [themeName, theme] of Object.entries(THEMES)) {
    const text = caption.map((words, i) => `<text x="72" y="${70 + i * 18}">${escape(words)}</text>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-62 -178 268 280" width="268" height="280">${drawBase(name, theme)}${object}`
      + `<g fill="${theme.text}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="13" text-anchor="middle">${text}</g></svg>\n`;
    const file = `${name}-${themeName}.svg`;
    writeFileSync(join(import.meta.dirname, file), svg);
    console.log(`${file}  ${(svg.length / 1024).toFixed(0)} KB`);
  }
}
