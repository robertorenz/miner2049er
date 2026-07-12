'use strict';
/* ============================================================
   MINER 2049ER — a Bounty Bob tribute
   Ten stations: claiming, ladders, lifts, chutes, transporters
   and the cannon. Mind the mutants.
   ============================================================ */

const TILE = 20, W = 800, H = 560;
const GRAV = 0.35, JUMPV = -6.2, SPEED = 2.3, CLIMB = 1.8, TERMV = 8;
const MAXFALL = 115;                 // px of fall Bob survives
const SLIDE_SPD = 3.4;               // px/frame down a chute
const SCARE_TIME = 7 * 60;           // frames mutants stay edible
const RESPAWN_TIME = 9 * 60;         // frames before an eaten mutant returns

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

/* ---------------- sprites (pixel maps) ---------------- */

const BOB_PAL = {
  R: '#C9402E', N: '#8C2B20', S: '#E5B48C', K: '#20140C',
  Y: '#F0A833', P: '#33587A', B: '#2A1B10'
};

const BOB_STAND = [
  '....RRRR....',
  '..RRRRRRRR..',
  '.YYYYYYYYYY.',
  '....SSSS....',
  '....SKSK....',
  '....SSSS....',
  '...RRRRRR...',
  '..RRRRRRRR..',
  '..RRRYYRRR..',
  '..RRRRRRRR..',
  '..SS.RR.SS..',
  '...PPPPPP...',
  '...PP..PP...',
  '...PP..PP...',
  '..BBB..BBB..',
  '..BBB..BBB..'
];
const BOB_WALK1 = BOB_STAND.slice(0, 11).concat([
  '...PPPPPP...',
  '..PPP..PPP..',
  '..PP....PP..',
  '.BBB....BBB.',
  '.BBB....BBB.'
]);
const BOB_WALK2 = BOB_STAND.slice(0, 11).concat([
  '....PPPP....',
  '....PPPP....',
  '....PP.P....',
  '...BBB.BB...',
  '...BBB.BB...'
]);
const BOB_JUMP = BOB_STAND.slice(0, 11).concat([
  '...PPPPPP...',
  '..PPP..PPP..',
  '.BPP....PPB.',
  '.BB......BB.',
  '............'
]);
const BOB_CLIMB1 = [
  '..S......S..',
  '..R......R..',
  '..RRRRRRRR..',
  '...RRRRRR...',
  '....NNNN....',
  '....NNNN....',
  '...RRRRRR...',
  '..RRRRRRRR..',
  '..RRRYYRRR..',
  '..RRRRRRRR..',
  '...RRRRRR...',
  '...PPPPPP...',
  '...PP..PP...',
  '...PP..PP...',
  '..BBB..BB...',
  '..BBB.......'
];
const BOB_CLIMB2 = BOB_CLIMB1.slice(0, 14).concat([
  '...BB..BBB..',
  '.......BBB..'
]);

const MUT_PAL   = { G: '#3ECF8E', D: '#0E3B28', W: '#CFF5E4' };
const MUT_SCARE = { G: '#4A90D9', D: '#0A2A4A', W: '#FFFFFF' };
const MUT_FLASH = { G: '#E8F4FA', D: '#4A90D9', W: '#FFFFFF' };

const MUT_A = [
  '...GGGGGG...',
  '..GGGGGGGG..',
  '.GGWGGGGWGG.',
  '.GGDGGGGDGG.',
  'GGGGGGGGGGGG',
  'GGGGGGGGGGGG',
  '.GGGGGGGGGG.',
  '.G.GG..GG.G.',
  '.G..G..G..G.',
  '............'
];
const MUT_B = MUT_A.slice(0, 7).concat([
  '.G.GG..GG.G.',
  '..G..G..G.G.',
  '............'
]);

const ITEM_TYPES = {
  pickaxe:  { value: 300, pal: { G: '#9FB2C0', W: '#8A5A2B' }, map: [
    '.GGGGGG.', 'G......G', '...WW...', '...WW...', '...WW...', '...WW...', '...WW...', '........'] },
  lantern:  { value: 200, pal: { Y: '#F0A833', A: '#FFE9B0' }, map: [
    '...YY...', '..Y..Y..', '.YAAAAY.', '.YAAAAY.', '.YAAAAY.', '..YYYY..', '...YY...', '........'] },
  dynamite: { value: 500, pal: { R: '#E05A47', K: '#F0A833' }, map: [
    '....K...', '...K....', '.RRRRRR.', '.RRRRRR.', '........', '.RRRRRR.', '.RRRRRR.', '........'] },
  coffee:   { value: 250, pal: { C: '#D8E1E8', G: '#9FB2C0', W: '#78899A' }, map: [
    '..W..W..', '.W..W...', '.CCCCC..', '.CCCCCG.', '.CCCCCG.', '.CCCCC..', '..CCC...', '........'] },
  wrench:   { value: 150, pal: { G: '#9FB2C0' }, map: [
    '.GG..GG.', '.GG..GG.', '..GGGG..', '...GG...', '...GG...', '...GG...', '..GGGG..', '........'] },
  boot:     { value: 100, pal: { B: '#8A5A2B', K: '#4A2F16' }, map: [
    '..BB....', '..BB....', '..BB....', '..BB....', '..BBB...', '..BBBBB.', '.KKKKKK.', '........'] }
};

const TP_COLORS = ['#3ECF8E', '#4A90D9', '#F0A833'];

function drawMap(g, map, pal, cx, by, s, flip) {
  const h = map.length, w = map[0].length;
  g.save();
  g.translate(cx, by);
  g.scale(flip || 1, 1);
  for (let r = 0; r < h; r++) {
    const row = map[r];
    for (let c = 0; c < w; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      g.fillStyle = pal[ch];
      g.fillRect((c - w / 2) * s, (r - h) * s, s, s);
    }
  }
  g.restore();
}

/* ---------------- level data ----------------
   platforms:    x,y,w in tiles (y = surface row)
   ladders:      x tile col, y1 top row, y2 bottom row
   items:        tile col, row, type
   mutants:      platform index, speed, off (spawn 0..1 along platform)
   slides:       x,y = top tile, dir +1/-1, len tiles (45 degrees down)
   transporters: x tile col, y row, g group (booths cycle in listed order)
   cannons:      x tile col, y row, pow launch speed, rail [minCol,maxCol]
   elevator:     x,w in tiles, top/bot rows, spd px/frame
------------------------------------------------ */

const LEVELS = [
  {
    name: 'CENTRAL SHAFT', time: 150,
    platforms: [
      { x: 0,  y: 26, w: 40 },
      { x: 0,  y: 21, w: 15 }, { x: 25, y: 21, w: 15 },
      { x: 8,  y: 16, w: 24 },
      { x: 0,  y: 11, w: 12 }, { x: 28, y: 11, w: 12 },
      { x: 11, y: 6,  w: 18 }
    ],
    ladders: [
      { x: 3,  y1: 21, y2: 26 }, { x: 36, y1: 21, y2: 26 },
      { x: 11, y1: 16, y2: 21 }, { x: 28, y1: 16, y2: 21 },
      { x: 9,  y1: 11, y2: 16 }, { x: 30, y1: 11, y2: 16 },
      { x: 11, y1: 6,  y2: 11 }, { x: 28, y1: 6,  y2: 11 }
    ],
    items: [
      { x: 8,  y: 21, t: 'lantern' }, { x: 32, y: 21, t: 'pickaxe' },
      { x: 5,  y: 11, t: 'dynamite' }, { x: 19, y: 6, t: 'coffee' }
    ],
    mutants: [{ p: 0, spd: 0.8 }, { p: 3, spd: 0.9 }],
    spawn: { x: 110, y: 520 }
  },
  {
    name: 'THE CROSSCUT', time: 170,
    platforms: [
      { x: 0,  y: 26, w: 19 }, { x: 21, y: 26, w: 19 },
      { x: 5,  y: 21, w: 10 }, { x: 26, y: 21, w: 9 },
      { x: 0,  y: 16, w: 8 },  { x: 15, y: 16, w: 10 }, { x: 32, y: 16, w: 8 },
      { x: 5,  y: 11, w: 12 }, { x: 22, y: 11, w: 12 },
      { x: 0,  y: 6,  w: 14 }, { x: 28, y: 6,  w: 12 }
    ],
    ladders: [
      { x: 8,  y1: 21, y2: 26 }, { x: 30, y1: 21, y2: 26 },
      { x: 6,  y1: 16, y2: 21 }, { x: 33, y1: 16, y2: 21 },
      { x: 7,  y1: 11, y2: 16 }, { x: 15, y1: 11, y2: 16 }, { x: 32, y1: 11, y2: 16 },
      { x: 10, y1: 6,  y2: 11 }, { x: 30, y1: 6,  y2: 11 }
    ],
    items: [
      { x: 12, y: 26, t: 'wrench' }, { x: 32, y: 21, t: 'lantern' },
      { x: 18, y: 16, t: 'pickaxe' }, { x: 26, y: 11, t: 'dynamite' },
      { x: 4,  y: 6,  t: 'coffee' }, { x: 34, y: 6, t: 'boot' }
    ],
    mutants: [{ p: 1, spd: 0.9 }, { p: 5, spd: 0.9 }, { p: 7, spd: 1.0 }],
    spawn: { x: 60, y: 520 }
  },
  {
    name: 'THE LIFT WORKS', time: 190,
    platforms: [
      { x: 0,  y: 26, w: 24 }, { x: 27, y: 26, w: 13 },
      { x: 0,  y: 21, w: 10 }, { x: 14, y: 21, w: 9 }, { x: 30, y: 21, w: 10 },
      { x: 0,  y: 16, w: 7 },  { x: 33, y: 16, w: 7 },
      { x: 10, y: 11, w: 20 },
      { x: 0,  y: 6,  w: 12 }, { x: 28, y: 6,  w: 12 }
    ],
    ladders: [
      { x: 4,  y1: 21, y2: 26 }, { x: 16, y1: 21, y2: 26 }, { x: 34, y1: 21, y2: 26 },
      { x: 3,  y1: 16, y2: 21 }, { x: 35, y1: 16, y2: 21 },
      { x: 11, y1: 6,  y2: 11 }, { x: 28, y1: 6,  y2: 11 }
    ],
    items: [
      { x: 5,  y: 21, t: 'wrench' }, { x: 19, y: 21, t: 'pickaxe' },
      { x: 2,  y: 16, t: 'lantern' }, { x: 36, y: 16, t: 'boot' },
      { x: 14, y: 11, t: 'dynamite' }, { x: 32, y: 6, t: 'coffee' }
    ],
    mutants: [{ p: 0, spd: 0.9 }, { p: 3, spd: 1.0 }, { p: 7, spd: 1.0 }, { p: 9, spd: 1.1 }],
    elevator: { x: 24, w: 3, top: 11, bot: 27, spd: 1.0 },
    spawn: { x: 60, y: 520 }
  },
  {
    name: 'THE CHUTES', time: 170,
    platforms: [
      { x: 0,  y: 26, w: 40 },
      { x: 0,  y: 21, w: 12 }, { x: 20, y: 21, w: 14 },
      { x: 4,  y: 16, w: 12 }, { x: 24, y: 16, w: 12 },
      { x: 0,  y: 11, w: 10 }, { x: 14, y: 11, w: 12 }, { x: 30, y: 11, w: 10 },
      { x: 8,  y: 6,  w: 24 }
    ],
    ladders: [
      { x: 3,  y1: 21, y2: 26 }, { x: 28, y1: 21, y2: 26 },
      { x: 6,  y1: 16, y2: 21 }, { x: 26, y1: 16, y2: 21 },
      { x: 5,  y1: 11, y2: 16 }, { x: 32, y1: 11, y2: 16 },
      { x: 22, y1: 11, y2: 21 },
      { x: 15, y1: 6,  y2: 11 }, { x: 8,  y1: 6, y2: 11 }
    ],
    slides: [
      { x: 32, y: 6,  dir: 1,  len: 5 },
      { x: 8,  y: 6,  dir: -1, len: 5 },
      { x: 16, y: 16, dir: 1,  len: 5 },
      { x: 10, y: 11, dir: 1,  len: 5 }
    ],
    items: [
      { x: 2,  y: 21, t: 'lantern' }, { x: 30, y: 21, t: 'pickaxe' },
      { x: 18, y: 11, t: 'coffee' }, { x: 20, y: 6, t: 'dynamite' },
      { x: 34, y: 11, t: 'wrench' }
    ],
    mutants: [{ p: 0, spd: 0.9 }, { p: 2, spd: 1.0 }, { p: 8, spd: 1.0 }],
    spawn: { x: 110, y: 520 }
  },
  {
    name: 'TRANSPORTER BAY', time: 180,
    platforms: [
      { x: 0,  y: 26, w: 40 },
      { x: 2,  y: 21, w: 10 }, { x: 28, y: 21, w: 10 },
      { x: 0,  y: 16, w: 8 },  { x: 16, y: 16, w: 8 }, { x: 32, y: 16, w: 8 },
      { x: 4,  y: 11, w: 12 }, { x: 24, y: 11, w: 12 },
      { x: 12, y: 6,  w: 16 }
    ],
    ladders: [
      { x: 4,  y1: 21, y2: 26 }, { x: 30, y1: 21, y2: 26 },
      { x: 3,  y1: 16, y2: 21 }, { x: 33, y1: 16, y2: 21 },
      { x: 14, y1: 6,  y2: 11 }
    ],
    transporters: [
      { x: 20, y: 26, g: 0 }, { x: 19, y: 16, g: 0 }, { x: 25, y: 6, g: 0 },
      { x: 1,  y: 16, g: 1 }, { x: 6,  y: 11, g: 1 }, { x: 33, y: 11, g: 1 }
    ],
    items: [
      { x: 10, y: 21, t: 'lantern' }, { x: 36, y: 21, t: 'wrench' },
      { x: 22, y: 16, t: 'pickaxe' }, { x: 8,  y: 11, t: 'boot' },
      { x: 28, y: 11, t: 'coffee' }, { x: 13, y: 6, t: 'dynamite' }
    ],
    mutants: [{ p: 0, spd: 1.0 }, { p: 8, spd: 1.0 }, { p: 7, spd: 0.9 }],
    spawn: { x: 60, y: 520 }
  },
  {
    name: 'SLURRY RUN', time: 180,
    platforms: [
      { x: 0,  y: 26, w: 17 }, { x: 20, y: 26, w: 20 },
      { x: 6,  y: 21, w: 10 }, { x: 24, y: 21, w: 10 },
      { x: 0,  y: 16, w: 10 }, { x: 14, y: 16, w: 12 }, { x: 30, y: 16, w: 10 },
      { x: 6,  y: 11, w: 10 }, { x: 21, y: 11, w: 13 },
      { x: 0,  y: 6,  w: 16 }, { x: 26, y: 6, w: 14 }
    ],
    ladders: [
      { x: 8,  y1: 21, y2: 26 }, { x: 26, y1: 21, y2: 26 },
      { x: 7,  y1: 16, y2: 21 }, { x: 15, y1: 16, y2: 21 }, { x: 31, y1: 16, y2: 21 },
      { x: 24, y1: 11, y2: 16 }, { x: 8,  y1: 11, y2: 16 },
      { x: 10, y1: 6,  y2: 11 }, { x: 28, y1: 6,  y2: 11 }
    ],
    slides: [
      { x: 16, y: 6,  dir: 1,  len: 5 },
      { x: 34, y: 11, dir: 1,  len: 5 },
      { x: 6,  y: 21, dir: -1, len: 5 }
    ],
    items: [
      { x: 14, y: 26, t: 'wrench' }, { x: 36, y: 26, t: 'lantern' },
      { x: 12, y: 21, t: 'pickaxe' }, { x: 2, y: 16, t: 'coffee' },
      { x: 4,  y: 6,  t: 'dynamite' }, { x: 36, y: 6, t: 'boot' }
    ],
    mutants: [{ p: 1, spd: 1.0 }, { p: 5, spd: 1.0 }, { p: 9, spd: 1.0 }, { p: 8, spd: 0.9 }],
    spawn: { x: 40, y: 520 }
  },
  {
    name: 'THE GANTRY', time: 190,
    platforms: [
      { x: 0,  y: 26, w: 20 }, { x: 23, y: 26, w: 17 },
      { x: 0,  y: 21, w: 12 }, { x: 26, y: 21, w: 12 },
      { x: 4,  y: 16, w: 12 }, { x: 24, y: 16, w: 12 },
      { x: 0,  y: 11, w: 14 }, { x: 26, y: 11, w: 14 },
      { x: 8,  y: 6,  w: 12 }, { x: 23, y: 6,  w: 10 }
    ],
    ladders: [
      { x: 2,  y1: 21, y2: 26 }, { x: 28, y1: 21, y2: 26 },
      { x: 6,  y1: 16, y2: 21 }, { x: 30, y1: 16, y2: 21 },
      { x: 5,  y1: 11, y2: 16 }, { x: 28, y1: 11, y2: 16 }
    ],
    transporters: [
      { x: 16, y: 26, g: 0 }, { x: 36, y: 11, g: 0 }
    ],
    items: [
      { x: 8,  y: 21, t: 'lantern' }, { x: 34, y: 21, t: 'wrench' },
      { x: 12, y: 16, t: 'pickaxe' }, { x: 32, y: 16, t: 'coffee' },
      { x: 16, y: 6,  t: 'dynamite' }, { x: 30, y: 6, t: 'boot' }
    ],
    mutants: [{ p: 0, spd: 1.0 }, { p: 3, spd: 1.0 }, { p: 6, spd: 1.0 }, { p: 5, spd: 1.1 }],
    elevator: { x: 20, w: 3, top: 6, bot: 27, spd: 1.5 },
    spawn: { x: 60, y: 520 }
  },
  {
    name: 'SHAFT & CHUTE', time: 190,
    platforms: [
      { x: 0,  y: 26, w: 12 }, { x: 15, y: 26, w: 10 }, { x: 28, y: 26, w: 12 },
      { x: 4,  y: 21, w: 10 }, { x: 20, y: 21, w: 12 },
      { x: 0,  y: 16, w: 10 }, { x: 14, y: 16, w: 10 }, { x: 28, y: 16, w: 12 },
      { x: 6,  y: 11, w: 12 }, { x: 24, y: 11, w: 10 },
      { x: 0,  y: 6,  w: 14 }, { x: 20, y: 6,  w: 16 }
    ],
    ladders: [
      { x: 6,  y1: 21, y2: 26 }, { x: 22, y1: 21, y2: 26 },
      { x: 5,  y1: 16, y2: 21 }, { x: 21, y1: 16, y2: 21 }, { x: 30, y1: 16, y2: 21 },
      { x: 8,  y1: 11, y2: 16 }, { x: 30, y1: 11, y2: 16 },
      { x: 10, y1: 6,  y2: 11 }, { x: 26, y1: 6,  y2: 11 }
    ],
    slides: [
      { x: 18, y: 11, dir: 1,  len: 5 },
      { x: 34, y: 11, dir: 1,  len: 5 },
      { x: 20, y: 6,  dir: -1, len: 5 }
    ],
    transporters: [
      { x: 34, y: 26, g: 0 }, { x: 2, y: 6, g: 0 }
    ],
    items: [
      { x: 2,  y: 26, t: 'wrench' }, { x: 18, y: 26, t: 'boot' },
      { x: 10, y: 21, t: 'lantern' }, { x: 26, y: 21, t: 'pickaxe' },
      { x: 5,  y: 6,  t: 'coffee' }, { x: 28, y: 6, t: 'dynamite' }
    ],
    mutants: [{ p: 1, spd: 1.0 }, { p: 4, spd: 1.0 }, { p: 8, spd: 1.0 }, { p: 11, spd: 1.1 }],
    spawn: { x: 40, y: 520 }
  },
  {
    name: 'THE GAUNTLET', time: 190,
    platforms: [
      { x: 0,  y: 26, w: 40 },
      { x: 0,  y: 21, w: 8 },  { x: 12, y: 21, w: 7 }, { x: 22, y: 21, w: 7 }, { x: 33, y: 21, w: 7 },
      { x: 4,  y: 16, w: 8 },  { x: 16, y: 16, w: 8 }, { x: 28, y: 16, w: 8 },
      { x: 0,  y: 11, w: 7 },  { x: 10, y: 11, w: 8 }, { x: 21, y: 11, w: 8 }, { x: 32, y: 11, w: 8 },
      { x: 6,  y: 6,  w: 12 }, { x: 22, y: 6,  w: 12 }
    ],
    ladders: [
      { x: 3,  y1: 21, y2: 26 }, { x: 14, y1: 21, y2: 26 }, { x: 25, y1: 21, y2: 26 }, { x: 35, y1: 21, y2: 26 },
      { x: 6,  y1: 16, y2: 21 }, { x: 17, y1: 16, y2: 21 }, { x: 28, y1: 16, y2: 21 }, { x: 33, y1: 16, y2: 21 },
      { x: 5,  y1: 11, y2: 16 }, { x: 16, y1: 11, y2: 16 }, { x: 22, y1: 11, y2: 16 }, { x: 34, y1: 11, y2: 16 },
      { x: 12, y1: 6,  y2: 11 }, { x: 26, y1: 6,  y2: 11 }
    ],
    items: [
      { x: 1,  y: 21, t: 'lantern' }, { x: 27, y: 21, t: 'wrench' },
      { x: 8,  y: 16, t: 'pickaxe' }, { x: 30, y: 16, t: 'coffee' },
      { x: 8,  y: 6,  t: 'dynamite' }, { x: 31, y: 6, t: 'boot' }
    ],
    mutants: [
      { p: 0, spd: 1.1, off: 0.3 }, { p: 0, spd: 0.9, off: 0.7 },
      { p: 6, spd: 1.0 }, { p: 9, spd: 1.0 }, { p: 13, spd: 1.0 }
    ],
    spawn: { x: 60, y: 520 }
  },
  {
    name: 'THE CANNON', time: 200,
    platforms: [
      { x: 0,  y: 26, w: 40 },
      { x: 0,  y: 21, w: 10 }, { x: 30, y: 21, w: 10 },
      { x: 8,  y: 16, w: 8 },  { x: 24, y: 16, w: 8 },
      { x: 0,  y: 11, w: 8 },  { x: 16, y: 11, w: 8 }, { x: 32, y: 11, w: 8 },
      { x: 4,  y: 6,  w: 12 }, { x: 24, y: 6,  w: 12 }
    ],
    ladders: [
      { x: 3,  y1: 21, y2: 26 }, { x: 35, y1: 21, y2: 26 }
    ],
    cannons: [
      { x: 20, y: 26, pow: 15, rail: [4, 36] },
      { x: 19, y: 11, pow: 12, rail: [16, 23] }
    ],
    items: [
      { x: 10, y: 16, t: 'dynamite' }, { x: 28, y: 16, t: 'coffee' },
      { x: 2,  y: 11, t: 'wrench' }, { x: 36, y: 11, t: 'boot' },
      { x: 8,  y: 6,  t: 'pickaxe' }, { x: 30, y: 6, t: 'lantern' }
    ],
    mutants: [
      { p: 0, spd: 1.1, off: 0.25 }, { p: 0, spd: 1.0, off: 0.75 },
      { p: 8, spd: 1.0 }, { p: 9, spd: 1.0 }
    ],
    spawn: { x: 60, y: 520 }
  }
];

/* ---------------- audio ---------------- */

let AC = null;
let muted = localStorage.getItem('m2049-mute') === '1';

function ac() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  return AC;
}
function tone(f0, f1, dur, type, vol, delay) {
  if (muted || !AC) return;
  const t0 = AC.currentTime + (delay || 0);
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
  g.gain.setValueAtTime(vol || 0.1, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  jump:   () => tone(180, 420, 0.14, 'square', 0.08),
  claim:  (alt) => tone(alt ? 830 : 880, alt ? 830 : 880, 0.045, 'sine', 0.045),
  pickup: () => { tone(660, 660, 0.07, 'square', 0.08); tone(990, 990, 0.1, 'square', 0.08, 0.08); },
  munch:  () => tone(320, 130, 0.14, 'sawtooth', 0.12),
  die:    () => tone(400, 55, 0.6, 'sawtooth', 0.13),
  clear:  () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.13, 'square', 0.09, i * 0.11)),
  life:   () => { tone(784, 784, 0.1, 'square', 0.1); tone(1047, 1047, 0.16, 'square', 0.1, 0.1); },
  tp:     () => { tone(1400, 350, 0.22, 'sine', 0.09); tone(350, 1400, 0.22, 'sine', 0.06, 0.03); },
  clunk:  () => tone(220, 110, 0.09, 'square', 0.09),
  cannon: () => { tone(70, 35, 0.5, 'sawtooth', 0.2); tone(500, 60, 0.3, 'square', 0.1); },
  slide:  () => tone(500, 240, 0.15, 'sine', 0.05)
};

/* ---------------- state ---------------- */

const hud = {
  score: document.getElementById('hudScore'),
  hi: document.getElementById('hudHi'),
  station: document.getElementById('hudStation'),
  lives: document.getElementById('hudLives'),
  timeFill: document.getElementById('timeFill'),
  claim: document.getElementById('hudClaim')
};

let state = 'menu';           // menu | playing | dying | clear | gameover | paused
let score = 0, lives = 3, stationNum = 1, loop = 0;
let hiScore = +(localStorage.getItem('m2049-hi') || 0);
let nextLifeAt = 10000;
let level = null;             // runtime level
let time = 0, timeMax = 1;
let scareTimer = 0, tpCooldown = 0;
let frame = 0, clearT = 0, deathT = 0, deathVy = 0;
let floaters = [];            // {x,y,txt,t,col}
let particles = [];           // {x,y,vx,vy,t,col}
let bgCanvas = null;
let claimAlt = false;
let pausedFrom = null;

const pl = {
  px: 0, py: 0, vx: 0, vy: 0, facing: 1,
  onGround: false, climbing: false, ladder: null, ride: null,
  sliding: null, inCannon: null, cannonFlight: false,
  apexY: 0, invuln: 0, anim: 0
};

const keys = { left: false, right: false, up: false, down: false };
let jumpQueued = false, upQueued = false;

/* ---------------- level construction ---------------- */

function mutantHome(m) {
  const p = level.platforms[m.p];
  return (p.x + p.w * (m.off ?? 0.5)) * TILE;
}

function buildLevel(idx) {
  const def = LEVELS[idx];
  const diff = 1 + loop * 0.25;
  const L = {
    name: def.name,
    platforms: def.platforms.map(p => ({
      x: p.x, y: p.y, w: p.w,
      claimed: new Array(p.w).fill(false)
    })),
    ladders: def.ladders,
    items: def.items.map(it => ({ ...it, taken: false })),
    mutants: def.mutants.map(m => ({
      p: m.p, spd: m.spd * diff, off: m.off ?? 0.5,
      x: 0, y: def.platforms[m.p].y * TILE,
      dir: 1, dead: false, respawn: 0
    })),
    slides: (def.slides || []).map(s => ({
      dir: s.dir,
      topX: s.x * TILE, topY: s.y * TILE,
      len: s.len * TILE,
      botX: (s.x + s.dir * s.len) * TILE, botY: (s.y + s.len) * TILE
    })),
    transporters: (def.transporters || []).map(tp => ({
      g: tp.g, bx: (tp.x + 0.5) * TILE, rowY: tp.y * TILE
    })),
    tpGroups: {},
    cannons: (def.cannons || []).map(c => ({
      cx: (c.x + 0.5) * TILE, rowY: c.y * TILE, pow: c.pow,
      r0: (c.rail[0] + 0.5) * TILE, r1: (c.rail[1] + 0.5) * TILE
    })),
    elevator: null,
    spawn: def.spawn,
    total: def.platforms.reduce((s, p) => s + p.w, 0),
    claimedCount: 0
  };
  for (const tp of L.transporters) {
    (L.tpGroups[tp.g] = L.tpGroups[tp.g] || []).push(tp);
  }
  if (def.elevator) {
    const e = def.elevator;
    L.elevator = {
      x: e.x, w: e.w,
      y: e.bot * TILE, prevY: e.bot * TILE,
      minY: e.top * TILE, maxY: e.bot * TILE,
      vy: -e.spd * Math.min(diff, 1.5)
    };
  }
  timeMax = Math.max(90, def.time - loop * 25);
  time = timeMax;
  buildBackground(idx);
  return L;
}

function buildBackground(idx) {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = W; bgCanvas.height = H;
  const g = bgCanvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0B1119');
  grad.addColorStop(1, '#07090C');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // deterministic rock speckle
  let seed = (idx + 1) * 9973 + loop * 131;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 420; i++) {
    const x = rnd() * W, y = rnd() * H, r = rnd();
    g.fillStyle = r > 0.7 ? 'rgba(74,99,120,0.10)' : 'rgba(20,30,40,0.5)';
    g.fillRect(x, y, 2 + r * 3, 2 + r * 2);
  }
  g.font = '700 44px "Cascadia Mono", Consolas, monospace';
  g.fillStyle = 'rgba(74,99,120,0.09)';
  g.textAlign = 'center';
  g.fillText(LEVELS[idx].name, W / 2, 64);
}

function resetPlayer() {
  pl.px = level.spawn.x; pl.py = level.spawn.y;
  pl.vy = 0; pl.onGround = true; pl.climbing = false;
  pl.ladder = null; pl.ride = null; pl.facing = 1;
  pl.sliding = null; pl.inCannon = null; pl.cannonFlight = false;
  pl.apexY = pl.py; pl.invuln = 120; pl.anim = 0;
  jumpQueued = false; upQueued = false; tpCooldown = 0;
}

function startStation() {
  level = buildLevel((stationNum - 1) % LEVELS.length);
  for (const m of level.mutants) m.x = mutantHome(m);
  scareTimer = 0; floaters = []; particles = [];
  resetPlayer();
  state = 'playing';
}

let menuStart = Math.min(Math.max(+(localStorage.getItem('m2049-start') || 1), 1), LEVELS.length);

function startGame() {
  score = 0; lives = 3; stationNum = menuStart; loop = 0; nextLifeAt = 10000;
  startStation();
}

/* ---------------- scoring & fx ---------------- */

function addScore(n) {
  score += n;
  if (score >= nextLifeAt) {
    lives++; nextLifeAt += 10000;
    sfx.life();
    floaters.push({ x: pl.px, y: pl.py - 44, txt: 'EXTRA LIFE!', t: 90, col: '#3ECF8E' });
  }
  if (score > hiScore) {
    hiScore = score;
    localStorage.setItem('m2049-hi', String(hiScore));
  }
}

function burst(x, y, col, n) {
  for (let i = 0; i < (n || 12); i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 3.2,
      vy: (Math.random() - 0.5) * 3.2 - 0.6,
      t: 24 + Math.random() * 12, col
    });
  }
}

/* ---------------- physics helpers ---------------- */

function platRange(p) { return [p.x * TILE, (p.x + p.w) * TILE]; }

function findSupport() {
  for (const p of level.platforms) {
    const sy = p.y * TILE;
    if (Math.abs(pl.py - sy) < 3) {
      const [x0, x1] = platRange(p);
      if (pl.px > x0 - 6 && pl.px < x1 + 6) return { plat: p, surf: sy };
    }
  }
  const e = level.elevator;
  if (e) {
    if (Math.abs(pl.py - e.y) < 4 && pl.px > e.x * TILE - 6 && pl.px < (e.x + e.w) * TILE + 6) {
      return { elev: e, surf: e.y };
    }
  }
  return null;
}

function findLanding(prevY, newY) {
  let best = null;
  for (const p of level.platforms) {
    const sy = p.y * TILE;
    if (prevY <= sy + 0.5 && newY >= sy) {
      const [x0, x1] = platRange(p);
      if (pl.px > x0 - 6 && pl.px < x1 + 6) {
        if (!best || sy < best.surf) best = { plat: p, surf: sy };
      }
    }
  }
  for (const s of level.slides) {
    const t = (pl.px - s.topX) * s.dir;
    if (t < -4 || t > s.len + 4) continue;
    const sy = s.topY + Math.max(0, Math.min(t, s.len));
    if (prevY <= sy + 0.5 && newY >= sy) {
      if (!best || sy < best.surf) best = { slide: s, surf: sy };
    }
  }
  const e = level.elevator;
  if (e) {
    const relPrev = prevY - e.prevY, relNew = newY - e.y;
    if (relPrev <= 0.6 && relNew >= 0 &&
        pl.px > e.x * TILE - 6 && pl.px < (e.x + e.w) * TILE + 6) {
      if (!best || e.y < best.surf) best = { elev: e, surf: e.y };
    }
  }
  return best;
}

function claimUnder(p) {
  const idx = Math.floor((pl.px - p.x * TILE) / TILE);
  if (idx >= 0 && idx < p.w && !p.claimed[idx]) {
    p.claimed[idx] = true;
    level.claimedCount++;
    addScore(25);
    claimAlt = !claimAlt;
    sfx.claim(claimAlt);
    if (level.claimedCount >= level.total) stationCleared();
  }
}

function settleAt(y) {
  pl.py = y;
  const sup = findSupport();
  if (sup) {
    pl.onGround = true; pl.vy = 0; pl.apexY = pl.py;
    pl.ride = sup.elev || null;
    if (sup.plat) claimUnder(sup.plat);
  } else {
    pl.onGround = false; pl.vy = 0; pl.apexY = pl.py; pl.ride = null;
  }
}

/* ---------------- death & clear ---------------- */

function die() {
  if (state !== 'playing') return;
  state = 'dying';
  deathT = 0; deathVy = -4;
  pl.inCannon = null; pl.sliding = null;
  sfx.die();
}

function afterDeath() {
  lives--;
  if (lives <= 0) {
    state = 'gameover';
    showModal({
      title: 'GAME OVER',
      sub: 'the mine claims another mountie',
      body: 'Final score<span class="big">' + score.toLocaleString() + '</span>' +
            (score >= hiScore && score > 0
              ? '<span style="color:var(--teal)">&#9733; NEW HIGH SCORE &#9733;</span>'
              : 'High score: <b>' + hiScore.toLocaleString() + '</b>'),
      btn: 'PLAY AGAIN',
      onClick: () => { hideModal(); showMenu(); }
    });
  } else {
    time = timeMax;
    scareTimer = 0;
    for (const m of level.mutants) {
      m.x = mutantHome(m); m.dir = 1;
      m.dead = false; m.respawn = 0;
    }
    resetPlayer();
    state = 'playing';
  }
}

function stationCleared() {
  state = 'clear';
  clearT = 0;
  sfx.clear();
}

function showClearModal() {
  const bonus = Math.floor(time) * 10;
  addScore(bonus);
  showModal({
    title: 'STATION ' + stationNum + ' SECURED',
    sub: level.name.toLowerCase() + ' fully claimed',
    body: 'Air supply bonus<span class="big">+' + bonus.toLocaleString() + '</span>' +
          'Score: <b>' + score.toLocaleString() + '</b>',
    btn: 'NEXT STATION',
    onClick: () => {
      hideModal();
      stationNum++;
      if ((stationNum - 1) % LEVELS.length === 0) loop++;
      startStation();
    }
  });
}

/* ---------------- update ---------------- */

function update() {
  frame++;

  if (state === 'dying') {
    deathT++;
    deathVy += 0.25;
    pl.py += deathVy;
    if (deathT > 110 || pl.py > H + 60) afterDeath();
    return;
  }
  if (state === 'clear') {
    clearT++;
    if (clearT === 70) showClearModal();
    return;
  }
  if (state !== 'playing') { upQueued = false; return; }

  /* --- timers --- */
  time -= 1 / 60;
  if (time <= 0) { time = 0; die(); return; }
  if (scareTimer > 0) scareTimer--;
  if (pl.invuln > 0) pl.invuln--;
  if (tpCooldown > 0) tpCooldown--;

  /* --- elevator --- */
  const e = level.elevator;
  if (e) {
    e.prevY = e.y;
    e.y += e.vy;
    if (e.y <= e.minY) { e.y = e.minY; e.vy = Math.abs(e.vy); }
    if (e.y >= e.maxY) { e.y = e.maxY; e.vy = -Math.abs(e.vy); }
  }

  /* --- player --- */
  if (pl.inCannon) {
    const c = pl.inCannon;
    let mv = 0;
    if (keys.left) mv -= 1;
    if (keys.right) mv += 1;
    c.cx = Math.max(c.r0, Math.min(c.r1, c.cx + mv * 1.4));
    pl.px = c.cx; pl.py = c.rowY;
    if (jumpQueued || upQueued) {
      pl.inCannon = null;
      pl.vy = -c.pow; pl.onGround = false; pl.ride = null;
      pl.cannonFlight = true; pl.apexY = pl.py;
      sfx.cannon();
      burst(c.cx, c.rowY - 40, '#F0A833', 16);
      burst(c.cx, c.rowY - 40, '#9FB2C0', 10);
    }
    jumpQueued = false;
  } else if (pl.climbing) {
    const lad = pl.ladder;
    const topY = lad.y1 * TILE, botY = lad.y2 * TILE;
    if (keys.up)   { pl.py -= CLIMB; pl.anim += 0.15; }
    if (keys.down) { pl.py += CLIMB; pl.anim += 0.15; }
    if (pl.py <= topY) { pl.py = topY; pl.climbing = false; pl.onGround = true; pl.vy = 0; pl.apexY = pl.py; }
    else if (pl.py >= botY) { pl.py = botY; pl.climbing = false; pl.onGround = true; pl.vy = 0; pl.apexY = pl.py; }
  } else if (pl.sliding) {
    const s = pl.sliding;
    pl.px = Math.max(8, Math.min(W - 8, pl.px + s.dir * SLIDE_SPD));
    pl.anim += 0.3;
    const t = (pl.px - s.topX) * s.dir;
    if (t >= s.len) {
      pl.px = s.botX; pl.sliding = null;
      settleAt(s.botY);
    } else {
      pl.py = s.topY + Math.max(0, t);
      pl.apexY = pl.py;
    }
  } else {
    let mv = 0;
    if (keys.left) mv -= 1;
    if (keys.right) mv += 1;
    if (mv !== 0) { pl.facing = mv; if (pl.onGround) pl.anim += 0.22; }
    pl.px = Math.max(8, Math.min(W - 8, pl.px + mv * SPEED));

    // use key (up): cannon, then transporter
    if (upQueued && pl.onGround) {
      for (const c of level.cannons) {
        if (Math.abs(pl.px - c.cx) < 14 && Math.abs(pl.py - c.rowY) < 3) {
          pl.inCannon = c; pl.ride = null; pl.px = c.cx;
          upQueued = false;
          sfx.clunk();
          break;
        }
      }
      if (!pl.inCannon && upQueued && tpCooldown <= 0) {
        for (const tp of level.transporters) {
          if (Math.abs(pl.px - tp.bx) < 12 && Math.abs(pl.py - tp.rowY) < 3) {
            const grp = level.tpGroups[tp.g];
            const dst = grp[(grp.indexOf(tp) + 1) % grp.length];
            burst(pl.px, pl.py - 18, TP_COLORS[tp.g % TP_COLORS.length], 14);
            pl.px = dst.bx; pl.py = dst.rowY;
            pl.onGround = true; pl.vy = 0; pl.apexY = pl.py; pl.ride = null;
            pl.invuln = Math.max(pl.invuln, 50);
            tpCooldown = 36;
            upQueued = false;
            burst(pl.px, pl.py - 18, TP_COLORS[tp.g % TP_COLORS.length], 14);
            sfx.tp();
            break;
          }
        }
      }
    }

    if (!pl.inCannon) {
      // grab a ladder
      if ((keys.up || keys.down) && pl.onGround) {
        for (const lad of level.ladders) {
          const lx = (lad.x + 0.5) * TILE;
          if (Math.abs(pl.px - lx) >= 11) continue;
          const topY = lad.y1 * TILE, botY = lad.y2 * TILE;
          if (keys.up && pl.py <= botY + 2 && pl.py > topY + 2) {
            pl.climbing = true; pl.ladder = lad; pl.px = lx;
            pl.onGround = false; pl.ride = null; pl.vy = 0;
            break;
          }
          if (keys.down && Math.abs(pl.py - topY) < 4) {
            pl.climbing = true; pl.ladder = lad; pl.px = lx;
            pl.onGround = false; pl.ride = null; pl.vy = 0;
            pl.py += 3;
            break;
          }
        }
      }

      if (!pl.climbing) {
        // jump
        if (jumpQueued && pl.onGround) {
          pl.vy = JUMPV; pl.onGround = false; pl.ride = null;
          pl.apexY = pl.py;
          sfx.jump();
        }
        jumpQueued = false;

        if (!pl.onGround) {
          pl.vy = Math.min(pl.vy + GRAV, TERMV);
          const prevY = pl.py;
          pl.py += pl.vy;
          pl.apexY = Math.min(pl.apexY, pl.py);
          if (pl.vy > 0) {
            const land = findLanding(prevY, pl.py);
            if (land) {
              pl.py = land.surf;
              if (!pl.cannonFlight && pl.py - pl.apexY > MAXFALL) { die(); return; }
              pl.cannonFlight = false;
              if (land.slide) {
                pl.sliding = land.slide; pl.vy = 0; pl.onGround = false;
                pl.apexY = pl.py;
                sfx.slide();
              } else {
                pl.vy = 0; pl.onGround = true;
                pl.ride = land.elev || null;
                if (land.plat) claimUnder(land.plat);
              }
            }
          }
          if (pl.py > H + 40) { die(); return; }
        } else {
          // riding elevator: follow it
          if (pl.ride) pl.py = pl.ride.y;
          const sup = findSupport();
          if (!sup) {
            pl.onGround = false; pl.vy = 0; pl.apexY = pl.py; pl.ride = null;
          } else {
            pl.ride = sup.elev || null;
            if (sup.elev) pl.py = sup.elev.y;
            if (sup.plat) claimUnder(sup.plat);
          }
        }
      }
    }
  }
  upQueued = false;

  /* --- items --- */
  if (!pl.inCannon) {
    for (const it of level.items) {
      if (it.taken) continue;
      const ix = (it.x + 0.5) * TILE, iy = it.y * TILE;
      if (Math.abs(pl.px - ix) < 16 && pl.py > iy - 30 && pl.py <= iy + 6) {
        it.taken = true;
        const def = ITEM_TYPES[it.t];
        addScore(def.value);
        scareTimer = SCARE_TIME;
        sfx.pickup();
        floaters.push({ x: ix, y: iy - 24, txt: '+' + def.value, t: 60, col: '#F0A833' });
      }
    }
  }

  /* --- mutants --- */
  for (const m of level.mutants) {
    if (m.dead) {
      if (--m.respawn <= 0) {
        m.dead = false;
        m.x = mutantHome(m);
      }
      continue;
    }
    const p = level.platforms[m.p];
    const [x0, x1] = platRange(p);
    const spd = scareTimer > 0 ? m.spd * 0.55 : m.spd;
    m.x += m.dir * spd;
    if (m.x < x0 + 13) { m.x = x0 + 13; m.dir = 1; }
    if (m.x > x1 - 13) { m.x = x1 - 13; m.dir = -1; }
    m.y = p.y * TILE;

    // collision with Bob
    if (pl.invuln > 0 || pl.inCannon || state !== 'playing') continue;
    const overlapX = Math.abs(m.x - pl.px) < 18;
    const overlapY = pl.py > m.y - 24 && pl.py - 26 < m.y;
    if (overlapX && overlapY) {
      if (scareTimer > 0) {
        m.dead = true; m.respawn = RESPAWN_TIME;
        addScore(800);
        sfx.munch();
        floaters.push({ x: m.x, y: m.y - 28, txt: '+800', t: 60, col: '#3ECF8E' });
      } else {
        die(); return;
      }
    }
  }

  /* --- fx --- */
  for (const f of floaters) { f.y -= 0.5; f.t--; }
  floaters = floaters.filter(f => f.t > 0);
  for (const pt of particles) { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.06; pt.t--; }
  particles = particles.filter(p => p.t > 0);
}

/* ---------------- render ---------------- */

function render() {
  ctx.clearRect(0, 0, W, H);
  if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);
  if (!level) return;

  /* ladders */
  ctx.lineWidth = 2;
  for (const lad of level.ladders) {
    const lx = lad.x * TILE, y0 = lad.y1 * TILE, y1 = lad.y2 * TILE;
    ctx.strokeStyle = '#3D5164';
    ctx.beginPath();
    ctx.moveTo(lx + 4, y0); ctx.lineTo(lx + 4, y1);
    ctx.moveTo(lx + 16, y0); ctx.lineTo(lx + 16, y1);
    ctx.stroke();
    ctx.strokeStyle = '#54708A';
    ctx.beginPath();
    for (let y = y0 + 6; y < y1; y += 9) {
      ctx.moveTo(lx + 4, y); ctx.lineTo(lx + 16, y);
    }
    ctx.stroke();
  }

  /* slides */
  for (const s of level.slides) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2E4152';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.topX, s.topY + 5); ctx.lineTo(s.botX, s.botY + 5);
    ctx.stroke();
    ctx.strokeStyle = '#54708A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.topX, s.topY + 1); ctx.lineTo(s.botX, s.botY + 1);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /* platforms */
  for (const p of level.platforms) {
    const sy = p.y * TILE;
    for (let i = 0; i < p.w; i++) {
      const x = (p.x + i) * TILE;
      if (p.claimed[i]) {
        ctx.fillStyle = '#C98A22';
        ctx.fillRect(x, sy, TILE - 1, 9);
        ctx.fillStyle = '#FFC85E';
        ctx.fillRect(x, sy, TILE - 1, 2);
        ctx.fillStyle = 'rgba(240,168,51,0.14)';
        ctx.fillRect(x, sy - 4, TILE - 1, 4);
      } else {
        ctx.fillStyle = '#1D2833';
        ctx.fillRect(x, sy, TILE - 1, 9);
        ctx.fillStyle = '#4A6378';
        ctx.fillRect(x, sy, TILE - 1, 1);
      }
    }
  }

  /* elevator */
  const e = level.elevator;
  if (e) {
    const ex = e.x * TILE, ew = e.w * TILE;
    ctx.strokeStyle = '#3D5164';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ex + ew / 2, e.minY - 18);
    ctx.lineTo(ex + ew / 2, e.y);
    ctx.stroke();
    ctx.fillStyle = '#8C2B20';
    ctx.fillRect(ex, e.y, ew, 9);
    ctx.fillStyle = '#F0A833';
    for (let x = ex; x < ex + ew - 6; x += 12) ctx.fillRect(x + 2, e.y + 2, 6, 5);
    ctx.fillStyle = '#FFC85E';
    ctx.fillRect(ex, e.y, ew, 2);
  }

  /* transporter booths */
  for (const tp of level.transporters) {
    const col = TP_COLORS[tp.g % TP_COLORS.length];
    const bx = tp.bx, y = tp.rowY;
    ctx.fillStyle = '#3D5164';
    ctx.fillRect(bx - 14, y - 42, 4, 42);
    ctx.fillRect(bx + 10, y - 42, 4, 42);
    ctx.fillRect(bx - 14, y - 47, 28, 5);
    ctx.globalAlpha = 0.10 + 0.06 * Math.sin(frame * 0.08 + tp.bx);
    ctx.fillStyle = col;
    ctx.fillRect(bx - 10, y - 42, 20, 42);
    ctx.globalAlpha = 0.55;
    for (let k = 0; k < 3; k++) {
      const yy = y - 4 - ((frame * 0.8 + k * 13) % 38);
      ctx.fillRect(bx - 8, yy, 16, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.fillRect(bx - 14, y - 47, 28, 2);
  }

  /* items */
  for (const it of level.items) {
    if (it.taken) continue;
    const def = ITEM_TYPES[it.t];
    const bob2 = Math.sin(frame * 0.06 + it.x) * 1.5;
    drawMap(ctx, def.map, def.pal, (it.x + 0.5) * TILE, it.y * TILE - 2 + bob2, 2, 1);
  }

  /* mutants */
  for (const m of level.mutants) {
    if (m.dead) continue;
    const wob = Math.floor(frame / 9) % 2;
    let pal = MUT_PAL;
    if (scareTimer > 0) {
      pal = (scareTimer < 120 && Math.floor(frame / 8) % 2) ? MUT_FLASH : MUT_SCARE;
    }
    drawMap(ctx, wob ? MUT_A : MUT_B, pal, m.x, m.y, 2, m.dir);
  }

  /* player */
  if (state === 'dying') {
    if (Math.floor(deathT / 4) % 2 === 0) {
      ctx.save();
      ctx.translate(pl.px, pl.py - 16);
      ctx.rotate(deathT * 0.12);
      ctx.translate(-pl.px, -(pl.py - 16));
      drawMap(ctx, BOB_STAND, BOB_PAL, pl.px, pl.py, 2, pl.facing);
      ctx.restore();
    }
  } else if (state !== 'menu' && !pl.inCannon) {
    const blink = pl.invuln > 0 && Math.floor(frame / 4) % 2 === 0;
    if (!blink) {
      let map = BOB_STAND;
      if (pl.climbing) map = Math.floor(pl.anim) % 2 ? BOB_CLIMB1 : BOB_CLIMB2;
      else if (pl.sliding || !pl.onGround) map = BOB_JUMP;
      else if (keys.left || keys.right) map = Math.floor(pl.anim) % 2 ? BOB_WALK1 : BOB_WALK2;
      drawMap(ctx, map, BOB_PAL, pl.px, pl.py, 2, pl.facing);
    }
  }

  /* cannons (in front so Bob disappears inside) */
  for (const c of level.cannons) {
    const y = c.rowY;
    ctx.strokeStyle = '#2E4152';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(c.r0 - 12, y - 2); ctx.lineTo(c.r1 + 12, y - 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8C2B20';
    ctx.fillRect(c.cx - 14, y - 10, 28, 9);
    ctx.fillStyle = '#F0A833';
    ctx.fillRect(c.cx - 14, y - 10, 28, 2);
    ctx.fillStyle = '#4A6378';
    ctx.fillRect(c.cx - 7, y - 40, 14, 31);
    ctx.fillStyle = '#54708A';
    ctx.fillRect(c.cx - 7, y - 40, 14, 4);
    if (pl.inCannon === c) {
      // Bob's hat peeking out of the muzzle
      ctx.fillStyle = '#C9402E';
      ctx.fillRect(c.cx - 5, y - 46, 10, 5);
      ctx.fillStyle = '#F0A833';
      ctx.fillRect(c.cx - 7, y - 42, 14, 2);
    }
  }

  /* fx */
  for (const pt of particles) {
    ctx.globalAlpha = Math.min(1, pt.t / 20);
    ctx.fillStyle = pt.col;
    ctx.fillRect(pt.x - 1, pt.y - 1, 3, 3);
  }
  ctx.globalAlpha = 1;

  ctx.font = '700 13px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.t / 24);
    ctx.fillStyle = f.col;
    ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  /* station clear flash */
  if (state === 'clear' && Math.floor(clearT / 8) % 2 === 0) {
    ctx.font = '800 34px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = '#3ECF8E';
    ctx.textAlign = 'center';
    ctx.fillText('STATION SECURED!', W / 2, H / 2 - 20);
  }

  /* paused overlay */
  if (state === 'paused') {
    ctx.fillStyle = 'rgba(4,7,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = '800 30px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = '#F0A833';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '13px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = '#78899A';
    ctx.fillText('press P to resume', W / 2, H / 2 + 28);
  }

  /* scared-timer strip */
  if (scareTimer > 0 && (state === 'playing' || state === 'paused')) {
    ctx.fillStyle = 'rgba(74,144,217,0.85)';
    ctx.fillRect(0, 0, W * (scareTimer / SCARE_TIME), 3);
  }
}

function renderHUD() {
  hud.score.textContent = score.toLocaleString();
  hud.hi.textContent = hiScore.toLocaleString();
  hud.station.textContent = String(stationNum);
  hud.lives.textContent = '●'.repeat(Math.max(0, Math.min(lives, 6)));
  const pct = time / timeMax * 100;
  hud.timeFill.style.width = pct + '%';
  hud.timeFill.className = pct < 22 ? 'low' : '';
  hud.claim.textContent = level
    ? Math.floor(level.claimedCount / level.total * 100) + '%'
    : '0%';
}

/* ---------------- modal ---------------- */

const modalEl = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalSub = document.getElementById('modalSub');
const modalBody = document.getElementById('modalBody');
const modalBtn = document.getElementById('modalBtn');
let modalAction = null;

function showModal(opts) {
  modalTitle.textContent = opts.title;
  modalSub.textContent = opts.sub || '';
  modalBody.innerHTML = opts.body || '';
  modalBtn.textContent = opts.btn || 'OK';
  modalAction = opts.onClick;
  modalEl.classList.remove('hidden');
  modalBtn.focus();
}
function hideModal() {
  modalEl.classList.add('hidden');
  modalAction = null;
}
modalBtn.addEventListener('click', () => {
  ac(); // unlock audio on user gesture
  if (modalAction) modalAction();
});

function drawCast(canvasEl) {
  const g = canvasEl.getContext('2d');
  g.imageSmoothingEnabled = false;
  drawMap(g, BOB_STAND, BOB_PAL, 40, 54, 3, 1);
  drawMap(g, MUT_A, MUT_PAL, 120, 52, 3, 1);
  drawMap(g, MUT_B, MUT_SCARE, 185, 52, 3, -1);
}

function showMenu() {
  showModal({
    title: 'MINER 2049ER',
    sub: 'ten stations of the uranium mine',
    body:
      '<canvas class="cast" id="castCv" width="230" height="60"></canvas>' +
      '<span class="rules">' +
      '<b class="amber">&#9632;</b> Walk every platform section to <b>claim</b> it<br>' +
      '<b class="teal">&#9679;</b> Mutants are deadly &mdash; grab <b>equipment</b> to stun them<br>' +
      '<b class="red">&#9660;</b> Don\'t fall too far, and watch your <b>air supply</b><br>' +
      '<b>&#8593;</b> climbs ladders, boards <b>transporters</b> and <b>cannons</b><br>' +
      '<b>&#9670;</b> Chutes slide you down &mdash; cannons fire with <b>Space</b>' +
      '</span>' +
      '<div class="stgrid">' +
      LEVELS.map((L, i) =>
        `<button class="stbtn${i + 1 === menuStart ? ' sel' : ''}" data-s="${i + 1}" title="${L.name}">${i + 1}</button>`
      ).join('') +
      '</div>' +
      '<div class="stname" id="stName">START AT: ' + LEVELS[menuStart - 1].name + '</div>',
    btn: 'START SHIFT',
    onClick: () => { hideModal(); startGame(); }
  });
  const cast = document.getElementById('castCv');
  if (cast) drawCast(cast);
  const nameEl = document.getElementById('stName');
  modalBody.querySelectorAll('.stbtn').forEach(b => b.addEventListener('click', () => {
    menuStart = +b.dataset.s;
    localStorage.setItem('m2049-start', String(menuStart));
    modalBody.querySelectorAll('.stbtn').forEach(x => x.classList.toggle('sel', x === b));
    nameEl.textContent = 'START AT: ' + LEVELS[menuStart - 1].name;
  }));
}

/* ---------------- input ---------------- */

window.addEventListener('keydown', (ev) => {
  const c = ev.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) ev.preventDefault();
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = true;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = true;
  if (c === 'ArrowUp' || c === 'KeyW') { keys.up = true; if (!ev.repeat) upQueued = true; }
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = true;
  if (c === 'Space' && !ev.repeat) jumpQueued = true;
  if (c === 'KeyP' && !ev.repeat) togglePause();
  if (c === 'KeyM' && !ev.repeat) toggleMute();
});
window.addEventListener('keyup', (ev) => {
  const c = ev.code;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
  if (c === 'ArrowUp' || c === 'KeyW') keys.up = false;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
});
window.addEventListener('blur', () => {
  if (state === 'playing') togglePause();
});

function togglePause() {
  if (state === 'playing') { pausedFrom = 'playing'; state = 'paused'; }
  else if (state === 'paused') { state = pausedFrom || 'playing'; }
}

const muteBtn = document.getElementById('muteBtn');
function toggleMute() {
  muted = !muted;
  localStorage.setItem('m2049-mute', muted ? '1' : '0');
  muteBtn.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
}
muteBtn.addEventListener('click', () => { ac(); toggleMute(); muteBtn.blur(); });
if (muted) muteBtn.textContent = 'SOUND: OFF';

/* ---------------- 3D renderer bridge ----------------
   3d.html loads game3d.js, which reads live game state through
   this facade and installs window.M2049_RENDER in place of the
   2D canvas renderer. index.html never sets the hook, so the
   2D game is unaffected. */

window.M2049 = {
  TILE, W, H, SCARE_TIME,
  LEVELS, ITEM_TYPES, TP_COLORS,
  BOB_PAL, BOB_STAND, BOB_WALK1, BOB_WALK2, BOB_JUMP, BOB_CLIMB1, BOB_CLIMB2,
  MUT_PAL, MUT_SCARE, MUT_FLASH, MUT_A, MUT_B,
  pl, keys,
  get level() { return level; },
  get state() { return state; },
  get frame() { return frame; },
  get time() { return time; },
  get timeMax() { return timeMax; },
  get scareTimer() { return scareTimer; },
  get deathT() { return deathT; },
  get clearT() { return clearT; },
  get stationNum() { return stationNum; },
  get particles() { return particles; },
  get floaters() { return floaters; }
};

/* ---------------- main loop ---------------- */

let lastT = 0, acc = 0;
const STEP = 1000 / 60;

function loopFn(t) {
  requestAnimationFrame(loopFn);
  if (!lastT) lastT = t;
  acc += Math.min(t - lastT, 100);
  lastT = t;
  while (acc >= STEP) {
    update();
    acc -= STEP;
  }
  if (window.M2049_RENDER) window.M2049_RENDER();
  else render();
  renderHUD();
}

showMenu();
requestAnimationFrame(loopFn);
