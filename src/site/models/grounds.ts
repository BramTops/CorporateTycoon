import * as THREE from 'three';
import { C, Kit, random, type Model } from '../kit';

export interface Place { lat: number; wealth: number; staff: number; seed: number }
type Biome = 'cold' | 'desert' | 'tropical' | 'temperate';

const SKY = '#b9d8ec'; // = background of SiteScene
const blend = (hex: string, k: number) => `#${new THREE.Color(hex).lerp(new THREE.Color(SKY), k).getHexString()}`;

function biomeOf(lat: number): Biome {
  const a = Math.abs(lat);
  if (a > 52) return 'cold';
  if (a < 15) return 'tropical';
  if (a <= 32) return 'desert';
  return 'temperate';
}

// Low-poly biome trees for the site rim & surrounding landscape (kept very light on triangles)
function conifer(k: Kit, x: number, y: number, z: number, s: number, snowy: boolean, fade = 0) {
  const fol = blend(snowy ? '#3b634b' : '#3d7444', fade);
  k.cyl(0.14 * s, 0.24 * s, 1.3 * s, x, y, z, blend(C.woodDark, fade), 'matte', 5)
    .cyl(0.05 * s, 1.65 * s, 3.0 * s, x, y + 1.1 * s, z, fol, 'matte', 6)
    .cyl(0.04 * s, 1.25 * s, 2.5 * s, x, y + 2.8 * s, z, snowy ? blend('#eef4f7', fade) : blend('#4c8750', fade), 'matte', 6);
}

function palm(k: Kit, x: number, y: number, z: number, s: number, lean: number, fade = 0) {
  const lx = Math.cos(lean) * 0.65 * s, lz = Math.sin(lean) * 0.65 * s, bark = blend('#917354', fade), topX = x + lx, topY = y + 4.7 * s, topZ = z + lz;
  k.rod([x, y, z], [x + lx * 0.45, y + 2.5 * s, z + lz * 0.45], 0.29 * s, bark, 'matte', 5).rod([x + lx * 0.45, y + 2.5 * s, z + lz * 0.45], [topX, topY, topZ], 0.22 * s, bark, 'matte', 5);
  k.add(new THREE.IcosahedronGeometry(0.65 * s, 0).translate(topX, topY, topZ), blend('#5c9150', fade));
  for (let i = 0; i < 7; i++) {
    // A frond: wide in the middle, folded along its length, first up and then hanging down
    const g = new THREE.BufferGeometry(), p = [[0, 0, 0.35], [0.55, 0.3, 1.2], [0.34, -0.12, 2.1], [0, -0.85, 2.8]].map(q => q.map(v => v * s)), v: number[] = [];
    for (let j = 0; j < 3; j++) for (const side of [-1, 1]) {
      const [w0, y0, z0] = p[j], [w1, y1, z1] = p[j + 1], a = [0, y0, z0], b = [0, y1, z1], c = [side * w0, y0 - w0 * 0.45, z0], d = [side * w1, y1 - w1 * 0.45, z1];
      for (const t of side > 0 ? [a, b, c, c, b, d] : [a, c, b, c, d, b]) v.push(...t);
      for (const t of side > 0 ? [a, c, b, c, d, b] : [a, b, c, c, b, d]) v.push(t[0], t[1] - 0.03 * s, t[2]);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    k.add(g.rotateY((i / 7) * Math.PI * 2 + lean).translate(topX, topY + 0.25 * s, topZ), blend(i % 2 ? '#4f8a4c' : '#649a55', fade));
  }
}

/** Uneven outline around a point, for lakes and fields. */
const blob = (rand: () => number, x: number, z: number, rx: number, rz: number, sides: number, rough: number, turn = 0) => Array.from({ length: sides }, (_, i): [number, number] => { const a = (i / sides) * Math.PI * 2 + turn, r = 1 - rough / 2 + rand() * rough; return [x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r]; });

function cactus(k: Kit, x: number, y: number, z: number, s: number, ry: number, fade = 0) {
  const col = blend('#5a8c4e', fade), sc = Math.cos(ry), ss = Math.sin(ry);
  k.cyl(0.3 * s, 0.34 * s, 3.4 * s, x, y, z, col, 'matte', 6);
  k.box(0.85 * s, 0.36 * s, 0.36 * s, x + 0.45 * s * sc, y + 1.5 * s, z - 0.45 * s * ss, col, 'matte', ry)
    .cyl(0.22 * s, 0.24 * s, 1.3 * s, x + 0.85 * s * sc, y + 1.6 * s, z - 0.85 * s * ss, col, 'matte', 5)
    .box(0.75 * s, 0.34 * s, 0.34 * s, x - 0.42 * s * sc, y + 2.0 * s, z + 0.42 * s * ss, col, 'matte', ry)
    .cyl(0.2 * s, 0.22 * s, 1.1 * s, x - 0.78 * s * sc, y + 2.1 * s, z + 0.78 * s * ss, col, 'matte', 5);
}

function simpleTree(k: Kit, x: number, y: number, z: number, s: number, col: string, fade = 0) {
  k.cyl(0.15 * s, 0.22 * s, 1.6 * s, x, y, z, blend(C.woodDark, fade), 'matte', 5)
    .add(new THREE.IcosahedronGeometry(1.55 * s, 0).translate(x, y + 2.85 * s, z), blend(col, fade));
}

function parkedCar(k: Kit, x: number, y: number, z: number, col: string, ry: number) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(1.9, 0.65, 3.8, x, y + 0.25, z, col, 'gloss', ry)
    .box(1.62, 0.52, 1.85, x - 0.15 * s, y + 0.9, z - 0.15 * c, C.glassDark, 'glass', ry)
    .box(1.48, 0.1, 1.5, x - 0.15 * s, y + 1.42, z - 0.15 * c, col, 'gloss', ry);
  for (const [lx, lz] of [[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]]) {
    k.box(0.22, 0.44, 0.55, x + lx * c + lz * s, y + 0.05, z - lx * s + lz * c, C.black, 'matte', ry);
  }
}

function streetLamp(k: Kit, x: number, y: number, z: number, armDir: number) {
  const s = Math.sin(armDir), c = Math.cos(armDir);
  k.cyl(0.08, 0.12, 5.2, x, y, z, C.dark, 'metal', 6)
    .box(0.12, 0.12, 1.1, x + 0.48 * s, y + 5.1, z + 0.48 * c, C.dark, 'metal', armDir)
    .box(0.36, 0.2, 0.48, x + 0.96 * s, y + 4.95, z + 0.96 * c, C.warm, 'glow', armDir);
}

function walker(k: Kit, x: number, y: number, z: number, shirt: string, ry: number) {
  k.box(0.34, 0.65, 0.24, x, y, z, C.dark, 'matte', ry)
    .box(0.48, 0.65, 0.26, x, y + 0.65, z, shirt, 'matte', ry)
    .box(0.28, 0.3, 0.28, x, y + 1.32, z, C.skin, 'matte', ry);
}

// Smooth closed campus road loop around x = ±96.5 and z = 1 / z = 58, curving gently around the central roundabout at (0, 1)
function loopSample(u: number, laneOffset: number): [number, number, number] {
  const t = ((u % 1) + 1) % 1;
  const rx = 96.5 + laneOffset, zTop = 1 - laneOffset, zBot = 58 + laneOffset;
  const wSeg = rx * 2, hSeg = zBot - zTop, perim = 2 * (wSeg + hSeg);
  let d = t * perim;
  let x = 0, z = 0;
  if (d < wSeg) {
    x = -rx + d; z = zBot;
  } else if ((d -= wSeg) < hSeg) {
    x = rx; z = zBot - d;
  } else if ((d -= hSeg) < wSeg) {
    x = rx - d; z = zTop;
  } else {
    d -= wSeg; x = -rx; z = zTop + d;
  }
  // Gentle S-curve bypass around central fountain island at (0, 1)
  if (Math.abs(z - zTop) < 3 && Math.abs(x) < 12) {
    const bump = Math.cos((x / 12) * Math.PI * 0.5);
    z += (laneOffset >= 0 ? -1 : 1) * bump * bump * 3.1;
  }
  return [x, z, 0];
}

function loopPose(u: number, laneOffset: number): [number, number, number] {
  const [x1, z1] = loopSample(u, laneOffset);
  const [x2, z2] = loopSample(u + 0.002, laneOffset);
  return [x1, z1, Math.atan2(x2 - x1, z2 - z1)];
}

export function grounds(color: string, place: Place): Model {
  const k = new Kit(color);
  const rand = random(place.seed * 7919 + Math.round(place.lat * 17) + Math.round(place.wealth * 100));
  const biome = biomeOf(place.lat);

  const pal = {
    cold: { turf: '#8ea886', ground: '#dce4e8', ground2: '#cbd7de', hill: '#aebfce', accent: '#c0d2dc' },
    desert: { turf: '#8fa35e', ground: '#dcc695', ground2: '#cfa972', hill: '#ba835a', accent: '#c99862' },
    tropical: { turf: '#83a269', ground: '#76965f', ground2: '#66865a', hill: '#5d8662', accent: '#3fa9d2' },
    temperate: { turf: '#7fa25f', ground: '#7a9d5f', ground2: '#698c54', hill: '#6c8f68', accent: '#c9ba72' },
  }[biome];

  // --- 1. TIDY ARCHITECTURAL SITE PLINTH (x -104..104, z -64..64, top strictly at y = 0) ---
  // Eight 40x40 lots at x ∈ {-69,-23,23,69}, z ∈ {-29,31} remain 100% empty and flat at y = 0!
  k.box(208, 1.2, 128, 0, -1.2, 0, pal.turf);
  // Crisp stone retaining plinth curb framing the site (top at y = -0.05 so zero z-fighting)
  k.box(210.4, 1.6, 1.2, 0, -1.65, -64.6, C.stone)
    .box(210.4, 1.6, 1.2, 0, -1.65, 64.6, C.stone)
    .box(1.2, 1.6, 128, -104.6, -1.65, 0, C.stone)
    .box(1.2, 1.6, 128, 104.6, -1.65, 0, C.stone);

  // --- 2. ON-SITE ROADS (top <= 0.10, zero coplanar overlaps), FOOTPATHS & CENTRAL ROUNDABOUT ---
  // Left & right full-depth perimeter connectors (x = ±96.5, width 6.2 -> ±93.4..±99.6)
  k.box(6.2, 0.05, 121.6, -96.5, 0, 1.2, C.asphalt)
    .box(6.2, 0.05, 121.6, 96.5, 0, 1.2, C.asphalt)
    // Main central road split cleanly around central roundabout (x -93.4..-7.4 and 7.4..93.4) + outer stubs (±99.6..±104)
    .box(86, 0.05, 10, -50.4, 0, 1, C.asphalt)
    .box(86, 0.05, 10, 50.4, 0, 1, C.asphalt)
    .box(4.4, 0.05, 10, -101.8, 0, 1, C.asphalt)
    .box(4.4, 0.05, 10, 101.8, 0, 1, C.asphalt)
    // Central roundabout octagon plaza (strictly x -7.4..7.4, z -6.4..8.4, zero overlap!)
    .slab([[-7.4, -4], [-4.4, -6.4], [4.4, -6.4], [7.4, -4], [7.4, 6], [4.4, 8.4], [-4.4, 8.4], [-7.4, 6]], 0, 0.05, C.asphalt)
    // Front road along z = 58 (split cleanly at perimeter connectors so zero overlap!)
    .box(186.8, 0.05, 8, 0, 0, 58, C.asphalt)
    .box(4.4, 0.05, 8, -101.8, 0, 58, C.asphalt)
    .box(4.4, 0.05, 8, 101.8, 0, 58, C.asphalt);
  // Dashed lane markings on main & front roads (y 0.05..0.09, <= 0.10)
  for (let x = -88; x <= 88; x += 9) {
    if (Math.abs(x) > 10) k.box(4.2, 0.04, 0.24, x, 0.05, 1, C.paint);
    k.box(4.2, 0.04, 0.24, x, 0.05, 58, C.paint);
  }
  // Footpaths (exact edge-to-edge, zero overlapping faces!)
  k.box(85.8, 0.04, 2.2, -50.5, 0, -5.8, C.paving)
    .box(85.8, 0.04, 2.2, 50.5, 0, -5.8, C.paving)
    .box(85.8, 0.04, 2.2, -50.5, 0, 7.8, C.paving)
    .box(85.8, 0.04, 2.2, 50.5, 0, 7.8, C.paving)
    .box(186.8, 0.04, 1.9, 0, 0, 52.7, C.paving);
  for (const ax of [-46, 0, 46]) {
    k.box(3.0, 0.04, 45.6, ax, 0, -29.7, C.paving)
      .box(3.0, 0.04, 42.8, ax, 0, 30.3, C.paving);
  }
  // Central Roundabout Fountain Island at (0, 1)
  k.cyl(2.85, 3.05, 0.35, 0, 0.05, 1, C.paving, 'matte', 18)
    .cyl(2.25, 2.35, 0.45, 0, 0.25, 1, C.stone, 'matte', 16)
    .cyl(1.85, 1.85, 0.25, 0, 0.38, 1, C.water, 'gloss', 16)
    .cyl(0.42, 0.58, 1.45, 0, 0.5, 1, C.white, 'matte', 10)
    .add(new THREE.OctahedronGeometry(0.68, 0).translate(0, 2.55, 1), k.color, 'gloss');

  // --- 3. GRAND FRONT ENTRANCE GATE WITH COMPANY SIGN (at x = 0, z = 52.8, facing +z) ---
  for (const gx of [-3.9, 3.9]) {
    k.box(1.35, 4.4, 1.35, gx, 0.04, 52.8, C.stone)
      .box(1.55, 0.32, 1.55, gx, 4.44, 52.8, C.cream)
      .box(0.55, 0.55, 0.55, gx, 4.76, 52.8, C.warm, 'glow');
  }
  k.box(9.6, 0.55, 1.4, 0, 4.35, 52.8, C.white)
    .box(9.2, 0.22, 1.55, 0, 4.9, 52.8, k.color, 'gloss');
  k.sign(7.4, 1.75, 0, 3.45, 53.55);
  // Flanking manicured entrance hedges
  k.box(6.5, 0.75, 0.9, -8.5, 0.04, 52.8, C.leaf).box(6.5, 0.75, 0.9, 8.5, 0.04, 52.8, C.leaf);

  // --- 4. BACK PARKING LOT (filled dynamically by `staff`, clear of back lots ending at z = -49!) ---
  k.box(186.8, 0.05, 8.6, 0, 0, -56.8, C.asphalt);
  const stalls: [number, number, number][] = [];
  for (let px = -80; px <= 80; px += 3.6) {
    if (Math.abs(px) < 4 || Math.abs(px - 46) < 3.5 || Math.abs(px + 46) < 3.5) continue;
    k.box(0.16, 0.04, 4.6, px - 1.8, 0.05, -58.2, C.paint);
    stalls.push([px, -58.2, 0]);
  }
  const carCount = Math.min(stalls.length, Math.max(4, Math.round(place.staff / 10)));
  const carCols = [C.white, C.silver, C.dark, C.red, C.cream, C.steel, k.color];
  // Shuffle stall indices deterministically so occupancy looks natural
  const idx = stalls.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  for (let i = 0; i < carCount; i++) {
    const [cx, cz, ry] = stalls[idx[i]];
    parkedCar(k, cx, 0.05, cz, carCols[Math.floor(rand() * carCols.length)], ry + (rand() > 0.5 ? Math.PI : 0));
  }

  // --- 5. STREET LIGHTS, HEDGES, CAMPUS TREES & WALKING PEOPLE ---
  for (let x = -84; x <= 84; x += 28) {
    if (Math.abs(x) < 8) continue;
    streetLamp(k, x, 0.04, -5.2, 0);
    streetLamp(k, x, 0.04, 7.2, Math.PI);
    streetLamp(k, x, 0.04, 53.3, 0);
  }
  // Perimeter trees along back edge (z = -62.4) & side edges (x = ±101.8), biome-matched!
  const edgeTree = (tx: number, tz: number, s: number) => {
    if (biome === 'cold') conifer(k, tx, 0, tz, s, true);
    else if (biome === 'tropical') palm(k, tx, 0, tz, s, rand() * 6.28);
    else if (biome === 'desert') rand() > 0.45 ? palm(k, tx, 0, tz, s * 0.9, rand() * 6.28) : cactus(k, tx, 0, tz, s * 0.8, rand() * 6.28);
    else k.tree(tx, tz, s, 0);
  };
  for (let x = -98; x <= 98; x += 14) edgeTree(x + (rand() - 0.5) * 3, -62.2, 0.85 + rand() * 0.3);
  for (let z = -50; z <= 48; z += 16) {
    if (Math.abs(z - 1) < 8) continue;
    edgeTree(-101.8, z + (rand() - 0.5) * 2, 0.8 + rand() * 0.25);
    edgeTree(101.8, z + (rand() - 0.5) * 2, 0.8 + rand() * 0.25);
  }
  // Low hedges framing the back-lot corners and central alleys
  for (const hx of [-69, -23, 23, 69]) {
    k.box(16, 0.65, 0.85, hx, 0, -51.0, C.leaf);
  }
  // Little people walking along sidewalks & alleys (more with staff)
  const peopleN = Math.min(30, Math.max(8, Math.round(place.staff / 14)));
  const shirts = [k.color, C.red, C.yellow, C.cyan, C.white, C.green, C.terracotta];
  for (let i = 0; i < peopleN; i++) {
    const lane = i % 3;
    const wx = lane === 0 ? (rand() - 0.5) * 170 : lane === 1 ? (rand() - 0.5) * 170 : [-46, 0, 46][i % 3] + (rand() - 0.5) * 1.4;
    const wz = lane === 0 ? -5.8 : lane === 1 ? 7.8 : -44 + rand() * 88;
    if (Math.abs(wx) < 5 && Math.abs(wz - 1) < 8) continue;
    walker(k, wx, 0.04, wz, shirts[i % shirts.length], rand() * Math.PI * 2);
  }

  // --- 6. MOVING VEHICLES ON SEAMLESS CLOSED CAMPUS LOOP (shuttle bus + 2 cars) ---
  // Corporate Shuttle Bus (white with company stripe)
  k.move(0, 0.06, 0, v => {
    v.box(2.35, 2.05, 6.4, 0, 0.38, 0, C.white, 'gloss')
      .box(2.42, 0.42, 6.46, 0, 1.05, 0, k.color, 'gloss')
      .box(2.15, 0.72, 4.8, 0, 1.55, 0.35, C.glassDark, 'glass')
      .box(1.9, 0.24, 0.1, 0, 0.65, 3.22, C.warm, 'glow');
    for (const [lx, lz] of [[-1.12, 1.9], [1.12, 1.9], [-1.12, -1.9], [1.12, -1.9]]) v.box(0.24, 0.55, 0.7, lx, 0.05, lz, C.black);
  }, (o, t) => {
    const [x, z, ry] = loopPose(t * 0.022 + 0.12, 1.6);
    o.position.set(x, 0.06, z); o.rotation.y = ry;
  });
  // Car 1 (outer lane)
  k.move(0, 0.06, 0, v => {
    v.box(1.9, 0.68, 3.85, 0, 0.25, 0, C.red, 'gloss')
      .box(1.62, 0.52, 1.85, 0, 0.9, -0.15, C.glassDark, 'glass')
      .box(1.48, 0.1, 1.5, 0, 1.42, -0.15, C.red, 'gloss')
      .box(1.5, 0.18, 0.1, 0, 0.48, 1.94, C.warm, 'glow');
  }, (o, t) => {
    const [x, z, ry] = loopPose(t * 0.032 + 0.58, 1.6);
    o.position.set(x, 0.06, z); o.rotation.y = ry;
  });
  // Car 2 (inner lane, opposite direction!)
  k.move(0, 0.06, 0, v => {
    v.box(1.9, 0.68, 3.85, 0, 0.25, 0, C.silver, 'gloss')
      .box(1.62, 0.52, 1.85, 0, 0.9, -0.15, C.glassDark, 'glass')
      .box(1.48, 0.1, 1.5, 0, 1.42, -0.15, C.silver, 'gloss')
      .box(1.5, 0.18, 0.1, 0, 0.48, 1.94, C.warm, 'glow');
  }, (o, t) => {
    const [x, z, ry] = loopPose(1 - (t * 0.028 + 0.35), -1.6);
    o.position.set(x, 0.06, z); o.rotation.y = ry + Math.PI;
  });

  // --- 7. SURROUNDING LANDSCAPE (out to ~690 m, smooth 16-band atmospheric fade toward SKY) ---
  // Backing disc below prevents any subpixel seam; matching 40-segment inner disc + 16 rings fade continuously to SKY
  k.add(new THREE.CircleGeometry(690, 40).rotateX(-Math.PI / 2).translate(0, -1.68, 0), SKY);
  k.add(new THREE.CircleGeometry(150, 40).rotateX(-Math.PI / 2).translate(0, -1.55, 0), pal.ground);
  const rings = 64, g1 = new THREE.Color(pal.ground), g2 = new THREE.Color(pal.ground2);
  for (let i = 0; i < rings; i++) {
    const r0 = 150 + (i / rings) * 540, r1 = 150 + ((i + 1) / rings) * 540;
    const t = (i + 0.5) / rings, smooth = t * t * (3 - 2 * t);
    const baseHex = `#${g1.clone().lerp(g2, Math.min(1, t * 1.4)).getHexString()}`;
    k.add(new THREE.RingGeometry(r0, r1, 40, 1).rotateX(-Math.PI / 2).translate(0, -1.55, 0), blend(baseHex, smooth * 0.96));
  }

  // Highway / approach road continuing cleanly left & right from the front road (z = 58), fading with distance
  for (const dir of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      const segLen = 96, cx = dir * (112 + s * segLen + segLen / 2);
      const fade = Math.min(0.88, (s * 0.22));
      k.box(segLen, 0.08, 8.0, cx, -1.52, 58, blend(C.asphalt, fade));
    }
  }
  // Short sloped entry ramps connecting plinth road (y = 0) to landscape road (y = -1.48)
  k.add(new THREE.BoxGeometry(10, 0.35, 8).rotateZ(0.14).translate(-108.8, -0.78, 58), C.asphalt)
    .add(new THREE.BoxGeometry(10, 0.35, 8).rotateZ(-0.14).translate(108.8, -0.78, 58), C.asphalt);

  // Biome water feature + exclusion helper so no tree, cottage, or field ever lands inside the water!
  const water = biome === 'tropical' ? { x: -245, z: -130, r: 86 }
    : biome === 'cold' ? { x: 225, z: -140, r: 62 }
    : biome === 'temperate' ? { x: -235, z: -120, r: 54 }
    : null;
  const inWater = (x: number, z: number, pad = 16) => water ? Math.hypot(x - water.x, z - water.z) < water.r + pad : false;
  if (water) {
    const shore = blob(rand, water.x, water.z, water.r, water.r * 0.8, 24, 0.2), beach = biome === 'tropical' ? 0.92 : 0.96;
    k.slab(shore, -1.6, 0.14, blend(biome === 'tropical' ? C.sand : pal.ground2, 0.16));
    k.slab(shore.map(([x, z], i) => { const b = beach + (i % 3) * 0.012; return [water.x + (x - water.x) * b, water.z + (z - water.z) * b]; }), -1.6, 0.2, blend(biome === 'cold' ? '#9fc8dc' : '#579fae', 0.16), 'gloss');
  }

  // Horizon hills & mesas (STRICTLY behind & to the sides: z < 35 so front view z > 64 is NEVER blocked!)
  for (let i = 0; i < 30; i++) {
    const a = Math.PI + (i / 29) * Math.PI * 1.16 - 0.08 * Math.PI;
    const dist = 390 + rand() * 210;
    const hx = Math.cos(a) * dist, hz = Math.sin(a) * dist;
    if (hz > 30) continue;
    const fade = Math.min(0.82, Math.max(0.32, (dist - 240) / 440));
    const hr = 54 + rand() * 62, hh = 18 + rand() * 34;
    if (biome === 'desert') {
      k.cyl(hr * 0.56, hr, hh * 0.75, hx, -1.6, hz, blend(pal.hill, fade), 'matte', 7)
        .cyl(hr * 0.4, hr * 0.56, hh * 0.35, hx, -1.6 + hh * 0.7, hz, blend('#d49e6a', fade), 'matte', 7);
    } else if (biome === 'cold') {
      k.cyl(hr * 0.08, hr, hh * 1.25, hx, -1.6, hz, blend('#8a9fae', fade), 'matte', 6)
        .cyl(hr * 0.04, hr * 0.46, hh * 0.55, hx, -1.6 + hh * 0.72, hz, blend('#eef5f9', fade), 'matte', 6);
    } else {
      k.cyl(hr * 0.35, hr, hh, hx, -1.6, hz, blend(pal.hill, fade), 'matte', 7);
    }
  }

  // Wealth-driven distant civilization: Rich = sleek glass skyline; Poor = patchwork farmland & small cottages
  if (place.wealth > 0.6) {
    const towerCount = Math.round(28 + (place.wealth - 0.6) * 55);
    const tCols = ['#62849e', '#7b9ab2', '#52708a', '#9ab0c0', '#6d8aa0'];
    for (let i = 0; i < towerCount; i++) {
      const tx = -320 + (i / Math.max(1, towerCount - 1)) * 640 + (rand() - 0.5) * 24;
      const tz = -290 - rand() * 150;
      const cluster = Math.exp(-Math.pow(tx / 190, 2));
      const tw = 9 + rand() * 11, td = 9 + rand() * 11;
      const th = (24 + rand() * 64) * (0.4 + 0.72 * cluster);
      const fade = Math.min(0.74, (-tz - 180) / 350);
      const col = blend(tCols[i % tCols.length], fade);
      k.box(tw, th, td, tx, -1.6, tz, col, i % 2 === 0 ? 'glass' : 'matte');
      if (th > 46) {
        // Stepped crown + thin architectural spire
        k.box(tw * 0.64, th * 0.2, td * 0.64, tx, -1.6 + th, tz, blend(C.silver, fade));
        if (i % 3 === 0) k.cyl(0.3, 0.5, 11, tx, -1.6 + th * 1.2, tz, blend(C.white, fade), 'metal', 5);
      }
    }
  } else {
    const fieldCols = biome === 'desert' ? ['#d4b278', '#c69e63', '#a89f63'] : biome === 'cold' ? ['#cfdbe2', '#b9cad4', '#94ab8c'] : ['#98a56b', '#b3a774', '#78915d', '#a08b69'], fields: [number, number, number][] = [];
    for (let i = 0; i < 60 && fields.length < 16; i++) {
      const fx = (rand() - 0.5) * 600, fz = (rand() - 0.5) * 420, w = 20 + rand() * 24, d = 15 + rand() * 18, r = Math.hypot(w, d) * 0.85;
      if ((Math.abs(fx) < 115 + w && Math.abs(fz) < 72 + d) || Math.abs(fz - 58) < 10 + d) continue; // the site and the road
      if ((fz > 75 && Math.abs(fx) < 190) || inWater(fx, fz, 42) || fields.some(([x, z, o]) => Math.hypot(fx - x, fz - z) < r + o)) continue;
      const dist = Math.hypot(fx, fz), fade = Math.min(0.74, Math.max(0.05, (dist - 150) / 480)), col = `#${new THREE.Color(fieldCols[i % fieldCols.length]).lerp(g1, 0.35).getHexString()}`;
      fields.push([fx, fz, r]); k.slab(blob(rand, fx, fz, w, d, 7, 0.22, 0.4 + rand()), -1.55, 0.1, blend(col, fade));
    }
    const houses = place.wealth > 0.35 ? 36 : 26;
    for (let i = 0; i < houses; i++) {
      const hx = (rand() - 0.5) * 480, hz = -100 - rand() * 220;
      if (inWater(hx, hz, 22)) continue;
      const dist = Math.hypot(hx, hz), fade = Math.min(0.68, Math.max(0.08, (dist - 140) / 420));
      const w = 6.5 + rand() * 5.5, d = 5.5 + rand() * 4.5, h = place.wealth > 0.42 ? 4.5 + rand() * 5.5 : 3.4 + rand() * 2.2;
      const wall = blend(i % 2 === 0 ? C.cream : C.white, fade);
      const roof = blend(i % 3 === 0 ? C.terracotta : C.roof, fade);
      k.box(w, h, d, hx, -1.5, hz, wall).gable(w, 2.2, d, hx, -1.5 + h, hz, roof, rand() > 0.5, 0.3);
    }
  }

  // Organic biome tree/flora groves around the mid-ground (avoiding plinth, highway, water & front z > 64!)
  const groves = biome === 'desert' ? 32 : 46;
  for (let g = 0; g < groves; g++) {
    const a = rand() * Math.PI * 2;
    const r = 142 + rand() * 240;
    const gx = Math.cos(a) * r * 1.18, gz = Math.sin(a) * r * 0.85;
    if (Math.abs(gx) < 124 && Math.abs(gz) < 82) continue;
    if (Math.abs(gz - 58) < 16) continue;
    if (gz > 64 && Math.abs(gx) < 230) continue; // keep front wide open!
    if (inWater(gx, gz, 24)) continue;
    const members = biome === 'desert' ? 2 + Math.floor(rand() * 3) : 3 + Math.floor(rand() * 4);
    for (let m = 0; m < members; m++) {
      const tx = gx + (rand() - 0.5) * 26, tz = gz + (rand() - 0.5) * 26;
      if (Math.abs(tx) < 116 && Math.abs(tz) < 74) continue;
      if (Math.abs(tz - 58) < 11 || inWater(tx, tz, 10)) continue;
      if (tz > 68 && Math.abs(tx) < 210) continue;
      const dist = Math.hypot(tx, tz), fade = Math.min(0.68, Math.max(0, (dist - 150) / 380));
      const sc = (1.55 + rand() * 0.95) * (tz > 60 ? 0.65 : 1);
      if (biome === 'cold') conifer(k, tx, -1.55, tz, sc, true, fade);
      else if (biome === 'tropical') palm(k, tx, -1.55, tz, sc * 1.05, rand() * 6.28, fade);
      else if (biome === 'desert') rand() > 0.3 ? cactus(k, tx, -1.55, tz, sc * 0.9, rand() * 6.28, fade) : palm(k, tx, -1.55, tz, sc * 0.95, rand() * 6.28, fade);
      else rand() > 0.35 ? simpleTree(k, tx, -1.55, tz, sc, (g + m) % 3 === 0 ? C.leafLight : C.leaf, fade) : conifer(k, tx, -1.55, tz, sc, false, fade);
    }
  }

  return k.build();
}

function hardHatWorker(k: Kit, x: number, y: number, z: number, ry: number) {
  k.box(0.32, 0.68, 0.24, x, y, z, C.dark, 'matte', ry)
    .box(0.5, 0.68, 0.28, x, y + 0.68, z, '#e87a24', 'gloss', ry) // hi-vis vest
    .cyl(0.16, 0.16, 0.26, x, y + 1.36, z, C.skin, 'matte', 7)
    .cyl(0.22, 0.24, 0.16, x, y + 1.56, z, C.yellow, 'gloss', 8); // hard hat
}

function scaffolding(k: Kit, x: number, y0: number, z: number, w: number, h: number, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  const cols = Math.max(2, Math.round(w / 3.2)), tiers = Math.max(1, Math.round(h / 2.8));
  for (let i = 0; i <= cols; i++) {
    const lx = -w / 2 + (i / cols) * w;
    for (const lz of [-0.45, 0.45]) {
      k.cyl(0.05, 0.05, h + 0.8, x + lx * c + lz * s, y0, z - lx * s + lz * c, C.steel, 'metal', 5);
    }
  }
  for (let t = 1; t <= tiers; t++) {
    const ty = y0 + (t / tiers) * h;
    k.box(w, 0.12, 0.85, x, ty, z, C.wood, 'matte', ry)
      .box(w, 0.08, 0.08, x + 0.45 * s, ty + 0.9, z + 0.45 * c, C.yellow, 'gloss', ry);
  }
}

/** Building work on a lot (within 36 x 36): `progress` 0..1. */
export function works(color: string, progress: number): Model {
  const k = new Kit(color);
  const p = Math.max(0, Math.min(1, progress));

  // Compacted construction yard ground pad (top 0.10) + neat grass margin (top 0.05)
  k.box(36, 0.05, 36, 0, 0, 0, C.grass)
    .box(34, 0.05, 34, 0, 0.05, 0, p > 0.85 ? C.paving : C.soil);

  // Safety perimeter fencing with company-coloured accent panels & wide front vehicle gate
  for (const [ax, az, bx, bz] of [[-16.5, -16.5, 16.5, -16.5], [-16.5, -16.5, -16.5, 16.5], [16.5, -16.5, 16.5, 16.5], [-16.5, 16.5, -5.5, 16.5], [5.5, 16.5, 16.5, 16.5]]) {
    const len = Math.hypot(bx - ax, bz - az), cx = (ax + bx) / 2, cz = (az + bz) / 2, ry = Math.atan2(bx - ax, bz - az);
    k.box(0.14, 1.45, len, cx, 0.1, cz, C.concrete, 'matte', ry)
      .box(0.18, 0.24, len, cx, 1.15, cz, k.color, 'gloss', ry);
  }
  // Orange safety cones by entrance
  for (const cx of [-5.2, 5.2]) k.cyl(0.06, 0.28, 0.72, cx, 0.1, 15.8, '#eb6826', 'gloss', 7);

  // Portable site office container (front-left)
  k.box(5.6, 2.55, 2.6, -12.4, 0.1, 12.6, C.white)
    .box(5.7, 0.34, 2.7, -12.4, 2.35, 12.6, k.color, 'gloss')
    .box(1.4, 0.95, 0.12, -11.4, 1.2, 13.92, C.glass, 'glass')
    .box(0.95, 1.9, 0.12, -13.8, 0.2, 13.92, C.dark);

  // Material piles (shrink slightly as building nears completion)
  if (p < 0.88) {
    // Stacked timber & steel I-beams (front-right)
    for (let i = 0; i < 3; i++) k.box(4.2, 0.28, 0.32, 11.5, 0.1 + i * 0.3, 11.4 + (i % 2) * 0.4, C.wood);
    for (let i = 0; i < 3; i++) k.box(4.6, 0.22, 0.24, 11.5, 0.1 + i * 0.24, 13.2, C.steel, 'metal');
    // Red brick pallets & gravel mound
    k.box(1.6, 1.1, 1.4, 13.4, 0.1, 7.2, C.brick).box(1.6, 0.9, 1.4, 13.4, 0.1, 5.2, C.brickDark);
    k.cyl(0.4, 2.4, 1.45, -12.4, 0.1, 5.8, C.sand, 'matte', 9);
  }

  // Slowly rotating yellow Tower Crane (back-left corner, pulled in so counter-jib stays strictly inside -18..18!)
  const crX = -10.0, crZ = -9.8, crH = 17.6;
  k.box(3.4, 0.8, 3.4, crX, 0.1, crZ, C.concrete);
  // Crisp lattice mast
  for (const [sx, sz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) {
    k.cyl(0.08, 0.08, crH, crX + sx, 0.9, crZ + sz, C.yellow, 'gloss', 5);
  }
  for (let y = 2.4; y <= crH; y += 2.2) {
    k.box(1.38, 0.1, 0.1, crX, y, crZ - 0.65, C.yellow, 'gloss').box(1.38, 0.1, 0.1, crX, y, crZ + 0.65, C.yellow, 'gloss')
      .box(0.1, 0.1, 1.38, crX - 0.65, y, crZ, C.yellow, 'gloss').box(0.1, 0.1, 1.38, crX + 0.65, y, crZ, C.yellow, 'gloss');
  }
  k.move(crX, crH + 0.9, crZ, j => {
    // Operator cab, spire peak, jib, counter-jib, concrete ballast & hoisted load
    j.box(1.5, 1.65, 1.5, 1.1, -1.2, 0.6, C.yellow, 'gloss').box(1.1, 0.95, 1.56, 1.35, -0.9, 0.6, C.glassDark, 'glass');
    j.cyl(0.12, 0.85, 2.8, 0, 0.5, 0, C.yellow, 'gloss', 4);
    j.box(16.2, 0.72, 0.85, 6.2, 0, 0, C.yellow, 'gloss');
    j.box(4.8, 0.65, 0.85, -3.5, 0, 0, C.yellow, 'gloss');
    j.box(1.8, 1.15, 1.4, -4.9, -0.25, 0, C.concrete);
    // Suspension stay cables
    j.rod([0, 3.2, 0], [12.4, 0.65, 0], 0.05, C.steel, 'metal', 5)
      .rod([0, 3.2, 0], [-5.4, 0.65, 0], 0.05, C.steel, 'metal', 5);
    // Trolley & hanging hoisted steel/crate load
    const drop = 5.4 - p * 2.2;
    j.box(1.1, 0.35, 0.95, 9.8, -0.35, 0, C.dark, 'metal')
      .cyl(0.04, 0.04, drop, 9.8, -0.35 - drop, 0, C.steel, 'metal', 5)
      .box(2.8, 0.65, 1.1, 9.8, -0.95 - drop, 0, p > 0.8 ? C.steel : C.wood, p > 0.8 ? 'metal' : 'matte');
  }, (o, t) => { o.rotation.y = -0.65 + Math.sin(t * 0.26) * 0.55; });

  // --- BUILDING UNDER CONSTRUCTION (centered at bx = 2.6, bz = -1.6, 17 x 13 footprint) ---
  const bx = 2.6, bz = -1.6, bw = 17.2, bd = 13.2;

  if (p < 0.22) {
    // Stage 1 (~0.05): Foundation excavation pit, poured footings, wooden formwork & mini-excavator
    k.box(bw + 1.6, 0.35, bd + 1.6, bx, 0.1, bz, C.concrete)
      .box(bw, 0.3, bd, bx, 0.2, bz, '#5c4632'); // dark excavated pit bed
    // Concrete footing pads & vertical rebar stubs
    for (const gx of [-6.4, -2.1, 2.1, 6.4]) for (const gz of [-4.6, 0, 4.6]) {
      k.box(1.6, 0.55, 1.6, bx + gx, 0.45, bz + gz, C.concrete);
      k.cyl(0.05, 0.05, 1.2, bx + gx - 0.35, 1.0, bz + gz - 0.35, C.brickDark, 'metal', 5)
        .cyl(0.05, 0.05, 1.2, bx + gx + 0.35, 1.0, bz + gz + 0.35, C.brickDark, 'metal', 5);
    }
    // Wooden formwork shuttering along back edge
    k.box(bw - 1.2, 0.9, 0.22, bx, 0.45, bz - bd / 2 + 0.4, C.wood);
    // Cute yellow mini-excavator parked next to pit
    k.box(1.8, 0.48, 2.6, -8.5, 0.1, 0.8, C.dark)
      .box(1.75, 1.25, 1.9, -8.5, 0.58, 0.6, C.yellow, 'gloss')
      .box(1.2, 0.75, 1.0, -8.8, 1.15, 0.9, C.glassDark, 'glass')
      .rod([-7.8, 1.35, 1.2], [-5.8, 3.1, 0.6], 0.16, C.yellow, 'gloss', 6)
      .rod([-5.8, 3.1, 0.6], [-4.5, 1.5, 0.2], 0.14, C.yellow, 'gloss', 6)
      .box(0.85, 0.65, 0.95, -4.4, 1.0, 0.2, C.dark, 'metal');
  } else if (p < 0.55) {
    // Stage 2 (~0.35): Poured ground slab, concrete elevator core, 3-storey steel girder skeleton!
    const floors = 3, fh = 3.2;
    k.box(bw + 0.8, 0.5, bd + 0.8, bx, 0.1, bz, C.concrete);
    // Concrete elevator core shaft rising ahead of the steel frame
    k.box(4.2, floors * fh + 1.4, 4.0, bx - 3.6, 0.6, bz - 1.2, C.concrete);
    // Structural steel columns (orange primer / steel) & horizontal girders
    const xs = [-8.2, -2.7, 2.7, 8.2], zs = [-6.2, 0, 6.2];
    for (const gx of xs) for (const gz of zs) {
      k.box(0.36, floors * fh, 0.36, bx + gx, 0.6, bz + gz, '#c85a32', 'metal');
    }
    for (let f = 1; f <= floors; f++) {
      const fy = 0.6 + f * fh;
      for (const gz of zs) k.box(bw, 0.32, 0.32, bx, fy - 0.16, bz + gz, '#c85a32', 'metal');
      for (const gx of xs) k.box(0.32, 0.32, bd, bx + gx, fy - 0.16, bz, '#c85a32', 'metal');
      // Poured deck slab on floor 1 and half of floor 2
      if (f === 1) k.box(bw - 0.3, 0.3, bd - 0.3, bx, fy - 0.15, bz, C.concrete);
      if (f === 2) k.box(bw * 0.55, 0.28, bd - 0.3, bx - bw * 0.2, fy - 0.15, bz, C.concrete);
    }
    scaffolding(k, bx, 0.6, bz + bd / 2 + 0.95, bw - 2, fh * 2, 0);
  } else if (p < 0.85) {
    // Stage 3 (~0.70): Full 4-storey slabs, cream/brick facade cladding rising up 2.5 floors, heavy scaffolding!
    const floors = 4, fh = 3.2, totH = floors * fh;
    k.box(bw + 0.8, 0.5, bd + 0.8, bx, 0.1, bz, C.concrete);
    // Lower cladded walls (2.5 storeys finished with windows)
    k.box(bw, fh * 2.5, bd, bx, 0.6, bz, C.cream)
      .box(bw + 0.3, 1.0, bd + 0.3, bx, 0.6, bz, C.stone);
    k.windows(bw - 2.6, fh * 1.9, bx, 1.7, bz + bd / 2 + 0.02, 0, 5, 2, { frame: C.white, lit: 0.1 })
      .windows(bd - 2.4, fh * 1.9, bx + bw / 2 + 0.02, 1.7, bz, Math.PI / 2, 4, 2, { frame: C.white })
      .windows(bw - 2.6, fh * 1.9, bx, 1.7, bz - bd / 2 - 0.02, Math.PI, 5, 2, { frame: C.white });
    // Upper exposed floors 3 & 4 concrete slabs + steel columns
    for (const gx of [-8.2, -2.7, 2.7, 8.2]) for (const gz of [-6.2, 6.2]) {
      k.box(0.4, fh * 1.5, 0.4, bx + gx, 0.6 + fh * 2.5, bz + gz, C.concrete);
    }
    k.box(bw, 0.35, bd, bx, 0.6 + fh * 3, bz, C.concrete)
      .box(bw, 0.35, bd, bx, 0.6 + totH, bz, C.concrete)
      .box(4.6, 1.8, 4.2, bx - 3.4, 0.6 + totH, bz - 1.4, C.concrete);
    // Extensive scaffolding wrapping front & right facades + company banner tarp!
    scaffolding(k, bx, 0.6, bz + bd / 2 + 1.0, bw, totH - 0.5, 0);
    scaffolding(k, bx + bw / 2 + 1.0, 0.6, bz, bd, totH - 1.2, Math.PI / 2);
    k.box(6.2, 2.4, 0.1, bx - 2.2, 0.6 + fh * 2.3, bz + bd / 2 + 1.55, k.color, 'gloss');
  } else {
    // Stage 4 (~0.95): Nearly complete 4-storey building (~14.2 m), windows fitted, remaining corner scaffold, fresh trees!
    const totH = 13.4;
    k.round(bw, totH, bd, bx, 0.1, bz, C.cream, 0.22)
      .box(bw + 0.4, 1.1, bd + 0.4, bx, 0.1, bz, C.stone)
      .box(bw + 0.6, 0.55, bd + 0.6, bx, totH + 0.05, bz, C.white)
      .box(bw - 0.8, 0.35, bd - 0.8, bx, totH + 0.6, bz, C.roofLight)
      .box(bw + 0.65, 0.3, 0.2, bx, totH + 0.18, bz + bd / 2 + 0.32, k.color, 'gloss');
    k.windows(bw - 2.4, 10.6, bx, 1.9, bz + bd / 2 + 0.02, 0, 5, 3, { frame: C.white, lit: 0.25 })
      .windows(bd - 2.2, 10.6, bx + bw / 2 + 0.02, 1.9, bz, Math.PI / 2, 4, 3, { frame: C.white, lit: 0.2 })
      .windows(bd - 2.2, 10.6, bx - bw / 2 - 0.02, 1.9, bz, -Math.PI / 2, 4, 3, { frame: C.white })
      .windows(bw - 2.4, 10.6, bx, 1.9, bz - bd / 2 - 0.02, Math.PI, 5, 3, { frame: C.white });
    k.box(4.6, 3.2, 0.4, bx, 0.1, bz + bd / 2 + 0.1, C.dark)
      .box(3.8, 2.8, 0.3, bx, 0.1, bz + bd / 2 + 0.35, C.glassDark, 'glass')
      .box(6.2, 0.35, 2.4, bx, 3.5, bz + bd / 2 + 1.2, k.color, 'gloss');
    // Final light scaffolding section on right upper corner + rooftop HVAC being finished
    scaffolding(k, bx + 5.6, 0.1, bz + bd / 2 + 0.95, 6.2, totH - 1.5, 0);
    k.box(3.4, 1.4, 2.4, bx - 3.6, totH + 0.95, bz - 2.0, C.steel, 'metal');
    k.tree(13.6, 12.6, 0.8, 0.1);
  }

  // Hard-hat workers active around site
  hardHatWorker(k, -4.5, 0.1, 10.2, 0.5);
  hardHatWorker(k, 4.2, 0.1, 9.6, -0.7);
  hardHatWorker(k, 10.8, 0.1, 2.4, -1.6);
  return k.build();
}

/** A lot without a building (38 x 38): mown lawn, low corner fence, surveyor stakes & "for building" board. */
export function vacant(color: string): Model {
  const k = new Kit(color);
  // Mown lawn with subtle alternating turf stripes (top at 0.09, zero z-fighting)
  k.box(38, 0.05, 38, 0, 0, 0, C.grass);
  for (let i = 0; i < 6; i++) {
    k.box(37.4, 0.04, 3.1, 0, 0.05, -15.5 + i * 6.2, '#80ab59');
  }
  // Low white/wood corner fence sections framing the 4 corners, leaving wide inviting front access
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * 17.6, cz = sz * 17.6;
    k.cyl(0.11, 0.12, 1.15, cx, 0.05, cz, C.white, 'matte', 6)
      .cyl(0.1, 0.11, 1.05, cx - sx * 5.2, 0.05, cz, C.white, 'matte', 6)
      .cyl(0.1, 0.11, 1.05, cx, 0.05, cz - sz * 5.2, C.white, 'matte', 6);
    for (const ry of [0.42, 0.86]) {
      k.box(5.2, 0.1, 0.08, cx - sx * 2.6, ry, cz, C.white)
        .box(0.08, 0.1, 5.2, cx, ry, cz - sz * 2.6, C.white);
    }
  }
  // Surveyor stakes with bright company-coloured ribbon flags marking the building envelope
  for (const [sx, sz] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [0, 0]]) {
    k.cyl(0.05, 0.06, 1.35, sx, 0.05, sz, C.wood, 'matte', 5)
      .box(0.55, 0.24, 0.06, sx + 0.3, 1.12, sz, k.color, 'gloss');
  }
  // Inviting "for building" architectural signboard (no text: company colour + crisp white bars)
  const bx = 9.2, bz = 13.6, ry = -0.32;
  const s = Math.sin(ry), c = Math.cos(ry);
  k.cyl(0.09, 0.1, 3.2, bx - 1.5 * c, 0.05, bz + 1.5 * s, C.woodDark, 'matte', 6)
    .cyl(0.09, 0.1, 3.2, bx + 1.5 * c, 0.05, bz - 1.5 * s, C.woodDark, 'matte', 6)
    .box(3.8, 2.0, 0.2, bx, 1.4, bz, C.white, 'matte', ry)
    .box(3.4, 1.6, 0.24, bx, 1.6, bz, k.color, 'gloss', ry)
    .box(1.0, 0.9, 0.28, bx - 0.85 * c, 1.95, bz + 0.85 * s, C.white, 'glow', ry)
    .box(1.4, 0.22, 0.28, bx + 0.65 * c, 2.55, bz - 0.65 * s, C.white, 'glow', ry)
    .box(1.1, 0.22, 0.28, bx + 0.5 * c, 2.1, bz - 0.5 * s, C.white, 'glow', ry);
  return k.build();
}
