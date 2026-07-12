'use strict';
/* ============================================================
   MINER 2049ER — 2.5D renderer (three.js)
   game.js runs the whole simulation; this file reads live game
   state through window.M2049 and draws it as a 3D scene,
   installing window.M2049_RENDER in place of the 2D renderer.
   ============================================================ */

(() => {

const M = window.M2049;
const TILE = M.TILE, W = M.W, H = M.H;

/* game px → world units: X centered, Y flipped (up is up) */
const GX = x => x - W / 2;
const GY = y => H - y;

/* depth layout (z): platforms span -32..32, actors ride in front */
const PLAT_DEPTH = 64;
const ACTOR_Z = 14;

/* ---------------- renderer / scene / camera ---------------- */

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('gl'),
  antialias: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(W, H, false);
renderer.setClearColor(0x05070a);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x05070a, 950, 1900);

const camera = new THREE.PerspectiveCamera(50, W / H, 1, 4000);
let camX = 0, camY = 0;
camera.position.set(0, 335, 665);
camera.lookAt(0, 240, 0);

/* screen-space overlay (floaters, pause, station-clear flash) */
const ov = document.getElementById('overlay').getContext('2d');
const projV = new THREE.Vector3();
function project(gx, gy, gz) {
  projV.set(GX(gx), GY(gy), gz).project(camera);
  return { x: (projV.x + 1) / 2 * W, y: (1 - projV.y) / 2 * H };
}

/* ---------------- lights ---------------- */

const ambient = new THREE.AmbientLight(0x46586a, 0.6);
const hemi = new THREE.HemisphereLight(0x54708a, 0x0a0d10, 0.35);
const sun = new THREE.DirectionalLight(0xffe2b0, 0.55);
sun.position.set(240, 520, 460);
const lamp = new THREE.PointLight(0xf0a833, 1.3, 340, 2);   // follows Bob
scene.add(ambient, hemi, sun, lamp);

const AMBIENT_NORMAL = new THREE.Color(0x46586a);
const AMBIENT_SCARED = new THREE.Color(0x3a5a80);

/* ---------------- shared materials ---------------- */

const MAT = {
  tile:      new THREE.MeshStandardMaterial({ color: 0x243546, roughness: 0.85, metalness: 0.25 }),
  claimed:   new THREE.MeshStandardMaterial({ color: 0xc98a22, emissive: 0xb87413, emissiveIntensity: 0.8, roughness: 0.45 }),
  rail:      new THREE.MeshStandardMaterial({ color: 0x3d5164, roughness: 0.55, metalness: 0.55 }),
  rung:      new THREE.MeshStandardMaterial({ color: 0x54708a, roughness: 0.5, metalness: 0.55 }),
  slide:     new THREE.MeshStandardMaterial({ color: 0x5d7995, roughness: 0.25, metalness: 0.85 }),
  slideLip:  new THREE.MeshStandardMaterial({ color: 0x8aa6c0, roughness: 0.2, metalness: 0.9 }),
  elev:      new THREE.MeshStandardMaterial({ color: 0x8c2b20, roughness: 0.55 }),
  elevGlow:  new THREE.MeshStandardMaterial({ color: 0xf0a833, emissive: 0xf0a833, emissiveIntensity: 0.7 }),
  cannon:    new THREE.MeshStandardMaterial({ color: 0x4a6378, roughness: 0.4, metalness: 0.7 }),
  cannonRim: new THREE.MeshStandardMaterial({ color: 0x54708a, roughness: 0.35, metalness: 0.75 }),
  cannonBase:new THREE.MeshStandardMaterial({ color: 0x8c2b20, roughness: 0.55 }),
  railTrack: new THREE.MeshStandardMaterial({ color: 0x2e4152, roughness: 0.6, metalness: 0.4 }),
  hat:       new THREE.MeshStandardMaterial({ color: 0xc9402e, roughness: 0.6 }),
  hatBrim:   new THREE.MeshStandardMaterial({ color: 0xf0a833, roughness: 0.6 }),
  post:      new THREE.MeshStandardMaterial({ color: 0x3d5164, roughness: 0.5, metalness: 0.6 }),
  floor:     new THREE.MeshStandardMaterial({ color: 0x080c11, roughness: 0.95 })
};

/* ---------------- voxel sprites ----------------
   turns the 2D pixel maps from game.js into one InstancedMesh
   of little cubes (one draw call per sprite frame) */

function voxelSprite(map, pal, s, depth) {
  const h = map.length, w = map[0].length;
  const cells = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = map[r][c];
      if (ch === '.') continue;
      cells.push({
        x: (c - w / 2 + 0.5) * s,
        y: (h - r - 0.5) * s,
        col: new THREE.Color(pal[ch])
      });
    }
  }
  const geo = new THREE.BoxGeometry(s, s, depth || s * 3);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 });
  const im = new THREE.InstancedMesh(geo, mat, cells.length);
  const m4 = new THREE.Matrix4();
  cells.forEach((cell, i) => {
    m4.makeTranslation(cell.x, cell.y, 0);
    im.setMatrixAt(i, m4);
    im.setColorAt(i, cell.col);
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false;
  return im;
}

/* ---------------- Bounty Bob rig (built once) ---------------- */

const bobOuter = new THREE.Group();       // rotates around Bob's waist when dying
const bobInner = new THREE.Group();
bobInner.position.y = -16;
bobOuter.add(bobInner);
const bobFrames = {
  stand:  voxelSprite(M.BOB_STAND,  M.BOB_PAL, 2, 6),
  walk1:  voxelSprite(M.BOB_WALK1,  M.BOB_PAL, 2, 6),
  walk2:  voxelSprite(M.BOB_WALK2,  M.BOB_PAL, 2, 6),
  jump:   voxelSprite(M.BOB_JUMP,   M.BOB_PAL, 2, 6),
  climb1: voxelSprite(M.BOB_CLIMB1, M.BOB_PAL, 2, 6),
  climb2: voxelSprite(M.BOB_CLIMB2, M.BOB_PAL, 2, 6)
};
for (const k in bobFrames) { bobFrames[k].visible = false; bobInner.add(bobFrames[k]); }
bobOuter.visible = false;
scene.add(bobOuter);

function showBobFrame(key) {
  for (const k in bobFrames) bobFrames[k].visible = (k === key);
}

/* ---------------- static backdrop ---------------- */

function makeWallTexture(seedBase, name) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0d141d');
  grad.addColorStop(1, '#070a0e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  let seed = seedBase * 9973 + 77;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 700; i++) {
    const x = rnd() * 1024, y = rnd() * 512, r = rnd();
    g.fillStyle = r > 0.72 ? 'rgba(90,120,145,0.10)' : 'rgba(18,28,38,0.55)';
    g.fillRect(x, y, 2 + r * 4, 2 + r * 3);
  }
  if (name) {
    g.font = '700 64px "Cascadia Mono", Consolas, monospace';
    g.fillStyle = 'rgba(74,99,120,0.10)';
    g.textAlign = 'center';
    g.fillText(name, 512, 96);
  }
  return new THREE.CanvasTexture(c);
}

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(2600, 1300),
  new THREE.MeshBasicMaterial({ map: makeWallTexture(0, ''), fog: true })
);
wall.position.set(0, 420, -260);
scene.add(wall);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 900), MAT.floor);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -5, 120);
scene.add(ground);

/* ---------------- particles ---------------- */

const MAXP = 600;
const ptGeo = new THREE.BufferGeometry();
ptGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
ptGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
ptGeo.setDrawRange(0, 0);
const points = new THREE.Points(ptGeo, new THREE.PointsMaterial({
  size: 5, vertexColors: true, transparent: true, opacity: 0.9,
  blending: THREE.AdditiveBlending, depthWrite: false
}));
points.frustumCulled = false;
scene.add(points);
const tmpColor = new THREE.Color();

/* ---------------- per-level scene ---------------- */

let built = null;        // level object the scene was built for
let lvlGroup = null;
let tiles = [];          // { p, i, wx, wy }
let tileFree = null, tileClaimed = null;
let mutantRigs = [], itemRigs = [], boothRigs = [], cannonRigs = [];
let elevRig = null;

const m4 = new THREE.Matrix4();
const v3 = new THREE.Vector3();
const quatI = new THREE.Quaternion();

function clearLevel() {
  if (!lvlGroup) return;
  scene.remove(lvlGroup);
  lvlGroup.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && !Object.values(MAT).includes(o.material)) o.material.dispose();
  });
  lvlGroup = null;
  tiles = []; mutantRigs = []; itemRigs = []; boothRigs = []; cannonRigs = [];
  elevRig = null; tileFree = null; tileClaimed = null;
}

function buildLevel(level) {
  clearLevel();
  built = level;
  if (!level) return;
  lvlGroup = new THREE.Group();
  scene.add(lvlGroup);

  const old = wall.material.map;
  wall.material.map = makeWallTexture(M.stationNum, level.name);
  wall.material.needsUpdate = true;
  if (old) old.dispose();

  /* platforms: two instanced meshes, tiles move between them on claim */
  const total = level.total;
  const tileGeo = new THREE.BoxGeometry(TILE - 1, 9, PLAT_DEPTH);
  tileFree = new THREE.InstancedMesh(tileGeo, MAT.tile, total);
  tileClaimed = new THREE.InstancedMesh(tileGeo, MAT.claimed, total);
  tileFree.frustumCulled = tileClaimed.frustumCulled = false;
  lvlGroup.add(tileFree, tileClaimed);
  for (const p of level.platforms) {
    for (let i = 0; i < p.w; i++) {
      tiles.push({
        p, i,
        wx: GX((p.x + i) * TILE + (TILE - 1) / 2),
        wy: GY(p.y * TILE + 4.5)
      });
    }
  }

  /* ladders: instanced rails + rungs */
  let railN = 0, rungN = 0;
  for (const lad of level.ladders) {
    railN += 2;
    for (let y = lad.y1 * TILE + 6; y < lad.y2 * TILE; y += 9) rungN++;
  }
  if (railN) {
    const rails = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 8), MAT.rail, railN);
    const rungs = new THREE.InstancedMesh(new THREE.BoxGeometry(13, 2.4, 3.2), MAT.rung, rungN);
    rails.frustumCulled = rungs.frustumCulled = false;
    let ri = 0, gi = 0;
    for (const lad of level.ladders) {
      const lx = lad.x * TILE, y0 = lad.y1 * TILE, y1 = lad.y2 * TILE;
      const midY = GY((y0 + y1) / 2), len = y1 - y0;
      for (const off of [4, 16]) {
        m4.compose(v3.set(GX(lx + off), midY, 0), quatI, new THREE.Vector3(1, len, 1));
        rails.setMatrixAt(ri++, m4);
      }
      for (let y = y0 + 6; y < y1; y += 9) {
        m4.makeTranslation(GX(lx + 10), GY(y), 0);
        rungs.setMatrixAt(gi++, m4);
      }
    }
    rails.instanceMatrix.needsUpdate = rungs.instanceMatrix.needsUpdate = true;
    lvlGroup.add(rails, rungs);
  }

  /* chutes: rotated metallic beams */
  for (const s of level.slides) {
    const grp = new THREE.Group();
    const len = s.len * Math.SQRT2 + 10;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, 7, 22), MAT.slide);
    beam.position.z = 8;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 2, 24), MAT.slideLip);
    lip.position.set(0, 4.5, 8);
    grp.add(beam, lip);
    grp.position.set(GX((s.topX + s.botX) / 2), GY((s.topY + s.botY) / 2 + 5), 0);
    grp.rotation.z = s.dir * -Math.PI / 4;
    lvlGroup.add(grp);
  }

  /* elevator */
  if (level.elevator) {
    const e = level.elevator;
    const ew = e.w * TILE;
    const grp = new THREE.Group();
    const plat = new THREE.Mesh(new THREE.BoxGeometry(ew, 9, 44), MAT.elev);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ew, 2, 44), MAT.elevGlow);
    strip.position.y = 3.5;
    grp.add(plat, strip);
    for (let k = 0; k < 5; k++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 46), MAT.elevGlow);
      win.position.x = -ew / 2 + 5 + k * 12;
      grp.add(win);
    }
    grp.position.x = GX(e.x * TILE + ew / 2);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), MAT.rail);
    cable.position.x = grp.position.x;
    cable.frustumCulled = false;
    lvlGroup.add(grp, cable);
    elevRig = { e, grp, cable };
  }

  /* transporter booths */
  for (const tp of level.transporters) {
    const col = new THREE.Color(M.TP_COLORS[tp.g % M.TP_COLORS.length]);
    const grp = new THREE.Group();
    const mkPost = dx => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(4, 42, 12), MAT.post);
      post.position.set(dx, GY(tp.rowY - 21), 6);
      return post;
    };
    grp.add(mkPost(-12), mkPost(12));
    const top = new THREE.Mesh(new THREE.BoxGeometry(28, 5, 14), MAT.post);
    top.position.set(0, GY(tp.rowY - 44.5), 6);
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(28, 2, 15),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9 }));
    topGlow.position.set(0, GY(tp.rowY - 47.5), 6);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(20, 42, 8),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false }));
    beam.position.set(0, GY(tp.rowY - 21), 6);
    grp.add(top, topGlow, beam);
    const bars = [];
    for (let k = 0; k < 3; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(16, 2, 9),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false }));
      bar.position.set(0, GY(tp.rowY - 10), 6);
      grp.add(bar);
      bars.push(bar);
    }
    grp.position.x = GX(tp.bx);
    lvlGroup.add(grp);
    boothRigs.push({ tp, beam, bars });
  }

  /* cannons */
  for (const c of level.cannons) {
    const railLen = (c.r1 - c.r0) + 24;
    const track = new THREE.Mesh(new THREE.BoxGeometry(railLen, 2.5, 6), MAT.railTrack);
    track.position.set(GX((c.r0 + c.r1) / 2), GY(c.rowY - 2), ACTOR_Z);
    lvlGroup.add(track);

    const grp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(28, 9, 22), MAT.cannonBase);
    base.position.y = GY(c.rowY - 5.5);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(8, 9.5, 31, 10), MAT.cannon);
    barrel.position.y = GY(c.rowY - 24.5);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 4, 10), MAT.cannonRim);
    rim.position.y = GY(c.rowY - 38);
    const hat = new THREE.Group();
    const crown = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 10), MAT.hat);
    crown.position.y = GY(c.rowY - 43.5);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 14), MAT.hatBrim);
    brim.position.y = GY(c.rowY - 41);
    hat.add(crown, brim);
    hat.visible = false;
    grp.add(base, barrel, rim, hat);
    grp.position.set(GX(c.cx), 0, ACTOR_Z);
    lvlGroup.add(grp);
    cannonRigs.push({ c, grp, hat });
  }

  /* items: voxel pickups */
  for (const it of level.items) {
    const def = M.ITEM_TYPES[it.t];
    const rig = voxelSprite(def.map, def.pal, 2, 5);
    rig.position.set(GX((it.x + 0.5) * TILE), GY(it.y * TILE - 2), ACTOR_Z);
    lvlGroup.add(rig);
    itemRigs.push(rig);
  }

  /* mutants: one voxel mesh per (frame × palette), toggled */
  for (const mut of level.mutants) {
    const grp = new THREE.Group();
    const frames = {
      n0: voxelSprite(M.MUT_A, M.MUT_PAL, 2, 6),   n1: voxelSprite(M.MUT_B, M.MUT_PAL, 2, 6),
      s0: voxelSprite(M.MUT_A, M.MUT_SCARE, 2, 6), s1: voxelSprite(M.MUT_B, M.MUT_SCARE, 2, 6),
      f0: voxelSprite(M.MUT_A, M.MUT_FLASH, 2, 6), f1: voxelSprite(M.MUT_B, M.MUT_FLASH, 2, 6)
    };
    for (const k in frames) { frames[k].visible = false; grp.add(frames[k]); }
    grp.position.z = ACTOR_Z;
    lvlGroup.add(grp);
    mutantRigs.push({ m: mut, grp, frames });
  }
}

/* ---------------- per-frame updates ---------------- */

function updateTiles() {
  let a = 0, b = 0;
  for (const t of tiles) {
    m4.makeTranslation(t.wx, t.wy, 0);
    if (t.p.claimed[t.i]) tileClaimed.setMatrixAt(b++, m4);
    else tileFree.setMatrixAt(a++, m4);
  }
  tileFree.count = a;
  tileClaimed.count = b;
  tileFree.instanceMatrix.needsUpdate = true;
  tileClaimed.instanceMatrix.needsUpdate = true;
}

function updateDynamic(level) {
  const pl = M.pl, st = M.state, frame = M.frame;

  updateTiles();

  /* elevator */
  if (elevRig) {
    const e = elevRig.e;
    elevRig.grp.position.y = GY(e.y + 4.5);
    const topY = GY(e.minY - 18);
    const len = Math.max(1, topY - GY(e.y));
    elevRig.cable.scale.y = len;
    elevRig.cable.position.y = GY(e.y) + len / 2;
  }

  /* transporter shimmer */
  for (const r of boothRigs) {
    r.beam.material.opacity = 0.14 + 0.08 * Math.sin(frame * 0.08 + r.tp.bx);
    r.bars.forEach((bar, k) => {
      bar.position.y = GY(r.tp.rowY - 4 - ((frame * 0.8 + k * 13) % 38));
    });
  }

  /* cannons roll along their rails; hat pokes out when boarded */
  for (const r of cannonRigs) {
    r.grp.position.x = GX(r.c.cx);
    r.hat.visible = (pl.inCannon === r.c);
  }

  /* items bob gently until taken */
  level.items.forEach((it, i) => {
    const rig = itemRigs[i];
    rig.visible = !it.taken;
    if (!it.taken) rig.position.y = GY(it.y * TILE - 2 + Math.sin(frame * 0.06 + it.x) * 1.5);
  });

  /* mutants */
  const wob = Math.floor(frame / 9) % 2;
  let palKey = 'n';
  if (M.scareTimer > 0) {
    palKey = (M.scareTimer < 120 && Math.floor(frame / 8) % 2) ? 'f' : 's';
  }
  const frameKey = palKey + wob;
  for (const r of mutantRigs) {
    r.grp.visible = !r.m.dead;
    if (r.m.dead) continue;
    for (const k in r.frames) r.frames[k].visible = (k === frameKey);
    r.grp.position.x = GX(r.m.x);
    r.grp.position.y = GY(r.m.y);
    r.grp.scale.x = r.m.dir;
  }

  /* scared tint on the room */
  ambient.color.copy(M.scareTimer > 0 ? AMBIENT_SCARED : AMBIENT_NORMAL);

  /* Bounty Bob */
  if (st === 'dying') {
    bobOuter.visible = Math.floor(M.deathT / 4) % 2 === 0;
    bobOuter.rotation.z = -M.deathT * 0.12;
    showBobFrame('stand');
  } else if (st !== 'menu' && !pl.inCannon) {
    bobOuter.visible = !(pl.invuln > 0 && Math.floor(frame / 4) % 2 === 0);
    bobOuter.rotation.z = 0;
    let key = 'stand';
    if (pl.climbing) key = Math.floor(pl.anim) % 2 ? 'climb1' : 'climb2';
    else if (pl.sliding || !pl.onGround) key = 'jump';
    else if (M.keys.left || M.keys.right) key = Math.floor(pl.anim) % 2 ? 'walk1' : 'walk2';
    showBobFrame(key);
  } else {
    bobOuter.visible = false;
  }
  bobOuter.position.set(GX(pl.px), GY(pl.py) + 16, ACTOR_Z);
  bobOuter.scale.x = pl.facing;

  /* headlamp follows Bob (or the cannon he's inside) */
  const lx = pl.inCannon ? pl.inCannon.cx : pl.px;
  const ly = pl.inCannon ? pl.inCannon.rowY - 20 : pl.py;
  lamp.position.set(GX(lx), GY(ly) + 50, 130);

  /* particles */
  const pts = M.particles;
  const n = Math.min(pts.length, MAXP);
  const pos = ptGeo.attributes.position, col = ptGeo.attributes.color;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    pos.setXYZ(i, GX(p.x), GY(p.y), ACTOR_Z + 6);
    tmpColor.set(p.col).multiplyScalar(Math.min(1, p.t / 20));
    col.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
  }
  ptGeo.setDrawRange(0, n);
  pos.needsUpdate = true;
  col.needsUpdate = true;
}

/* ---------------- camera ---------------- */

function updateCamera() {
  const playing = M.level && M.state !== 'menu';
  const tx = playing ? GX(M.pl.px) * 0.18 : 0;
  const ty = playing ? (GY(M.pl.py) - 270) * 0.10 : 0;
  camX += (tx - camX) * 0.05;
  camY += (ty - camY) * 0.05;
  camera.position.set(camX, 335 + camY, 665);
  camera.lookAt(camX * 0.5, 240 + camY * 0.7, 0);
}

/* ---------------- screen-space overlay ---------------- */

function drawOverlay() {
  ov.clearRect(0, 0, W, H);
  const st = M.state;

  if (M.scareTimer > 0 && (st === 'playing' || st === 'paused')) {
    ov.fillStyle = 'rgba(74,144,217,0.85)';
    ov.fillRect(0, 0, W * (M.scareTimer / M.SCARE_TIME), 3);
  }

  ov.font = '700 13px "Cascadia Mono", Consolas, monospace';
  ov.textAlign = 'center';
  for (const f of M.floaters) {
    const p = project(f.x, f.y, ACTOR_Z + 8);
    ov.globalAlpha = Math.min(1, f.t / 24);
    ov.fillStyle = f.col;
    ov.fillText(f.txt, p.x, p.y);
  }
  ov.globalAlpha = 1;

  if (st === 'clear' && Math.floor(M.clearT / 8) % 2 === 0) {
    ov.font = '800 34px "Cascadia Mono", Consolas, monospace';
    ov.fillStyle = '#3ECF8E';
    ov.fillText('STATION SECURED!', W / 2, H / 2 - 20);
  }

  if (st === 'paused') {
    ov.fillStyle = 'rgba(4,7,10,0.6)';
    ov.fillRect(0, 0, W, H);
    ov.font = '800 30px "Cascadia Mono", Consolas, monospace';
    ov.fillStyle = '#F0A833';
    ov.fillText('PAUSED', W / 2, H / 2);
    ov.font = '13px "Cascadia Mono", Consolas, monospace';
    ov.fillStyle = '#78899A';
    ov.fillText('press P to resume', W / 2, H / 2 + 28);
  }
}

/* ---------------- render hook ---------------- */

window.M2049_RENDER = function () {
  const level = M.level;
  if (level !== built) buildLevel(level);
  if (level) updateDynamic(level);
  else bobOuter.visible = false;
  updateCamera();
  renderer.render(scene, camera);
  drawOverlay();
};

/* smoke-test hook: 3d.html#play starts a shift immediately */
if (location.hash === '#play') document.getElementById('modalBtn').click();

})();
