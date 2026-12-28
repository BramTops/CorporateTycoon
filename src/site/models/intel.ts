import * as THREE from 'three';
import { C, Kit, type Model } from '../kit';

function blackVan(k: Kit, x: number, y: number, z: number, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  // Boxy unmarked matte/gloss black surveillance van with tinted windshield & sneaky roof stub
  k.round(2.15, 1.48, 4.6, x, y + 0.34, z, C.black, 0.18, 'gloss', ry)
    .box(1.96, 0.62, 1.35, x + 1.15 * s, y + 1.08, z + 1.15 * c, C.glassDark, 'glass', ry)
    .box(1.72, 0.18, 0.1, x + 2.3 * s, y + 0.62, z + 2.3 * c, C.warm, 'glow', ry)
    .cyl(0.04, 0.05, 0.95, x - 0.9 * s, y + 1.82, z - 0.9 * c, C.silver, 'metal', 6);
  for (const [lx, lz] of [[-0.98, 1.42], [0.98, 1.42], [-0.98, -1.42], [0.98, -1.42]]) {
    k.add(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 10).rotateZ(Math.PI / 2).rotateY(ry).translate(x + lx * c + lz * s, y + 0.35, z - lx * s + lz * c), C.dark);
  }
}

function dishShape(k: Kit, scale = 1, tilt = 0.55) {
  // Parabolic reflector dish built via LatheGeometry, tilted upward toward the sky
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0), new THREE.Vector2(0.65 * scale, 0.12 * scale),
    new THREE.Vector2(1.25 * scale, 0.42 * scale), new THREE.Vector2(1.65 * scale, 0.82 * scale),
    new THREE.Vector2(1.58 * scale, 0.88 * scale), new THREE.Vector2(0.01, 0.08 * scale),
  ];
  const bowl = new THREE.LatheGeometry(pts, 18).rotateX(Math.PI / 2 - tilt);
  k.add(bowl, C.white, 'gloss');
  // Feed horn mast & dark tripod struts
  const sy = Math.sin(tilt) * 1.45 * scale, sz = Math.cos(tilt) * 1.45 * scale;
  k.rod([0, 0.1 * scale, 0], [0, sy, sz], 0.07 * scale, C.dark, 'metal', 6)
    .ball(0.18 * scale, 0, sy, sz, C.silver, 'metal');
}

function securityFence(k: Kit, x1: number, x2: number, z1: number, z2: number, y0: number, gateX = 7) {
  const post = (px: number, pz: number, beacon = false) => {
    k.cyl(0.07, 0.08, 2.35, px, y0, pz, C.dark, 'metal', 6);
    if (beacon) k.ball(0.13, px, y0 + 2.45, pz, C.red, 'glow');
  };
  const seg = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), cx = (ax + bx) / 2, cz = (az + bz) / 2, ry = Math.atan2(bx - ax, bz - az);
    k.box(0.07, 0.08, len, cx, y0 + 2.1, cz, C.dark, 'metal', ry)
      .box(0.06, 0.06, len, cx, y0 + 1.15, cz, C.steel, 'metal', ry)
      .box(0.07, 0.08, len, cx, y0 + 0.35, cz, C.dark, 'metal', ry);
  };
  // Back, left, and right perimeter runs
  seg(x1, z1, x2, z1); seg(x1, z1, x1, z2); seg(x2, z1, x2, z2);
  // Front perimeter leaving a wide driveway opening around gateX
  seg(x1, z2, gateX - 4.2, z2); seg(gateX + 4.2, z2, x2, z2);
  for (let px = x1; px <= x2 + 0.1; px += 6.4) post(Math.min(px, x2), z1, px === x1 || px >= x2 - 0.5);
  for (let pz = z1 + 6.4; pz <= z2 + 0.1; pz += 6.4) {
    post(x1, Math.min(pz, z2), pz >= z2 - 0.5);
    post(x2, Math.min(pz, z2), pz >= z2 - 0.5);
  }
  post(gateX - 4.2, z2, true); post(gateX + 4.2, z2, true);
  // Striped security boom barrier across driveway
  k.box(0.55, 1.15, 0.55, gateX - 3.6, y0, z2 - 0.4, C.yellow, 'gloss');
  for (let i = 0; i < 6; i++) {
    k.box(1.1, 0.14, 0.14, gateX - 2.8 + i * 1.1, y0 + 0.98, z2 - 0.4, i % 2 === 0 ? C.yellow : C.black, 'gloss');
  }
}

function cctvPole(k: Kit, x: number, y: number, z: number, ry: number) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.cyl(0.08, 0.1, 4.4, x, y, z, C.dark, 'metal', 6)
    .box(0.32, 0.28, 0.72, x + 0.32 * s, y + 4.18, z + 0.32 * c, C.silver, 'metal', ry)
    .ball(0.08, x + 0.68 * s, y + 4.3, z + 0.68 * c, C.red, 'glow');
}

function spyBush(k: Kit, x: number, y: number, z: number) {
  // "Completely normal" shrub with a tiny chrome periscope sticking out
  k.add(new THREE.IcosahedronGeometry(1.15, 1).scale(1.1, 0.85, 1.1).translate(x, y + 0.98, z), C.leaf);
  k.cyl(0.07, 0.07, 1.05, x, y + 1.38, z, C.silver, 'metal', 7)
    .box(0.22, 0.22, 0.38, x, y + 2.3, z + 0.12, C.dark, 'metal')
    .ball(0.08, x, y + 2.4, z + 0.32, C.cyan, 'glow');
}

function trenchAgent(k: Kit, x: number, y: number, z: number, ry = 0) {
  k.cyl(0.24, 0.34, 1.18, x, y + 0.15, z, C.dark, 'matte', 8) // trench coat
    .cyl(0.16, 0.16, 0.3, x, y + 1.35, z, C.skin, 'matte', 8)
    .cyl(0.32, 0.32, 0.06, x, y + 1.62, z, C.black, 'matte', 10) // fedora brim
    .cyl(0.18, 0.2, 0.22, x, y + 1.68, z, C.black, 'matte', 10);
  // Tiny dark sunglasses bar
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(0.28, 0.08, 0.1, x + 0.15 * s, y + 1.48, z + 0.15 * c, C.black, 'gloss', ry);
}

function commsTower(k: Kit, x: number, y: number, z: number, h: number, baseW: number) {
  const hw = baseW / 2, topW = hw * 0.28;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    k.rod([x + sx * hw, y, z + sz * hw], [x + sx * topW, y + h, z + sz * topW], 0.1, C.steel, 'metal', 6);
  }
  const levels = Math.max(3, Math.floor(h / 2.2));
  for (let i = 1; i <= levels; i++) {
    const t = i / levels, ly = y + t * h, r = hw * (1 - t) + topW * t;
    k.box(r * 2, 0.1, 0.1, x, ly, z - r, C.steel, 'metal')
      .box(r * 2, 0.1, 0.1, x, ly, z + r, C.steel, 'metal')
      .box(0.1, 0.1, r * 2, x - r, ly, z, C.steel, 'metal')
      .box(0.1, 0.1, r * 2, x + r, ly, z, C.steel, 'metal');
  }
  k.cyl(0.05, 0.12, 2.2, x, y + h, z, C.silver, 'metal', 6)
    .ball(0.18, x, y + h + 2.25, z, C.red, 'glow');
}

/** Intelligence: 1 Intelligence Desk, 2 Intelligence Bureau, 3 Deep Intelligence. */
export function intel(level: number, color: string): Model {
  const k = new Kit(color);
  // Subtle dark perimeter & asphalt compound pad (top 0.10)
  k.box(36, 0.05, 36, 0, 0, 0, C.grassDark)
    .box(34, 0.05, 34, 0, 0.05, 0, C.asphalt);

  if (level <= 1) {
    // Discreet Brutalist Outpost (~6.2 m building + 11.4 m comms mast)
    const bx = -3.8, bz = -3.6;
    k.round(16.4, 5.8, 12.8, bx, 0.1, bz, C.dark, 0.18)
      .box(17.0, 0.85, 13.4, bx, 0.1, bz, C.stone)
      .box(17.2, 0.5, 13.6, bx, 5.85, bz, C.concrete)
      .box(15.8, 0.25, 12.2, bx, 6.35, bz, C.roof);
    // Narrow tinted horizontal slit windows on all 4 walls + subtle cyan ops glow
    k.windows(12.8, 1.5, bx, 3.6, bz + 6.42, 0, 5, 1, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(9.6, 1.5, bx + 8.22, 3.6, bz, Math.PI / 2, 4, 1, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(9.6, 1.5, bx - 8.22, 3.6, bz, -Math.PI / 2, 4, 1, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(12.8, 1.5, bx, 3.6, bz - 6.42, Math.PI, 5, 1, { frame: C.black, glass: C.glassDark, lit: 0 });
    k.box(1.4, 0.85, 0.14, bx - 3.6, 3.9, bz + 6.52, C.cyan, 'glow')
      .box(1.4, 0.85, 0.14, bx + 3.6, 3.9, bz + 6.52, C.cyan, 'glow');
    // Armored entrance door with glowing green keypad & subtle company stripe canopy
    k.box(3.4, 3.1, 0.5, bx, 0.1, bz + 6.5, C.concrete)
      .box(2.2, 2.7, 0.35, bx, 0.1, bz + 6.72, C.steel, 'metal')
      .box(0.24, 0.35, 0.16, bx + 1.35, 1.45, bz + 6.78, C.green, 'glow')
      .box(4.8, 0.3, 1.8, bx, 3.35, bz + 7.2, C.dark)
      .box(4.8, 0.12, 0.16, bx, 3.52, bz + 8.12, k.color, 'gloss');
    // Concrete sign monolith near entrance (understated)
    k.box(5.6, 2.3, 0.75, -10.4, 0.1, 10.6, C.concrete);
    k.sign(4.8, 1.35, -10.4, 0.58, 11.08);

    // Rooftop HVAC, tall comms mast, scanning dish (moving part 1), radar bar (moving part 2)
    k.box(3.0, 1.0, 2.2, bx - 4.8, 6.6, bz - 3.4, C.steel, 'metal');
    commsTower(k, bx - 5.2, 6.6, bz + 2.4, 4.2, 1.6);
    k.cyl(0.45, 0.65, 1.1, bx + 3.8, 6.6, bz - 1.2, C.stone, 'matte', 10);
    k.move(bx + 3.8, 7.85, bz - 1.2, d => { dishShape(d, 1.15, 0.5); }, (o, t) => { o.rotation.y = Math.sin(t * 0.65) * 1.15; });
    k.cyl(0.28, 0.36, 0.9, bx + 4.4, 6.6, bz + 3.6, C.dark, 'metal', 8);
    k.move(bx + 4.4, 7.65, bz + 3.6, r => {
      r.box(2.4, 0.24, 0.34, 0, 0, 0, C.white, 'gloss');
    }, (o, t) => { o.rotation.y = t * 1.7; });

    // Security fence, boom barrier, CCTV, unmarked black van & sneaky periscope bush!
    securityFence(k, -16.2, 16.2, -16.2, 15.8, 0.1, 8.6);
    cctvPole(k, -15.4, 0.1, 14.8, 0.6);
    cctvPole(k, 15.4, 0.1, -15.2, -2.5);
    blackVan(k, 9.2, 0.1, 4.8, 0.15);
    spyBush(k, 13.6, 0.1, 12.2);
    return k.build();
  }

  if (level === 2) {
    // Intelligence Bureau: Fortified 2-storey Brutalist Agency HQ (~17 m at comms tower)
    const bx = -1.8, bz = -4.2;
    k.round(21.6, 9.6, 16.4, bx, 0.1, bz, C.dark, 0.2)
      .box(22.6, 1.35, 17.4, bx, 0.1, bz, C.stone) // heavy armored plinth
      .box(22.4, 0.55, 17.2, bx, 9.65, bz, C.concrete)
      .box(20.6, 0.3, 15.4, bx, 10.2, bz, C.roof);
    // Bold vertical brutalist concrete buttress fins on front and back
    for (let i = -3; i <= 3; i++) {
      k.box(0.75, 8.5, 0.85, bx + i * 3.1, 1.3, bz + 8.35, C.concrete)
        .box(0.75, 8.5, 0.85, bx + i * 3.1, 1.3, bz - 8.35, C.concrete);
    }
    // Dark smoked-glass bands on all 4 facades + subtle glowing cyan ops rooms
    k.windows(18.0, 6.2, bx, 2.2, bz + 8.22, 0, 6, 2, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(12.8, 6.2, bx + 10.82, 2.2, bz, Math.PI / 2, 4, 2, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(12.8, 6.2, bx - 10.82, 2.2, bz, -Math.PI / 2, 4, 2, { frame: C.black, glass: C.glassDark, lit: 0 })
      .windows(18.0, 6.2, bx, 2.2, bz - 8.22, Math.PI, 6, 2, { frame: C.black, glass: C.glassDark, lit: 0 });
    for (const cx of [-6.2, 0, 6.2]) k.box(1.8, 1.1, 0.16, bx + cx, 6.2, bz + 8.34, C.cyan, 'glow');
    // Armored recessed entrance canopy + subtle company color accent stripe
    k.box(6.4, 3.6, 2.2, bx, 0.1, bz + 9.1, C.concrete)
      .box(3.4, 3.0, 0.35, bx, 0.1, bz + 10.15, C.glassDark, 'glass')
      .box(6.8, 0.22, 2.4, bx, 3.7, bz + 9.2, k.color, 'gloss');
    // Entrance sign monolith
    k.box(6.6, 2.5, 0.8, -10.8, 0.1, 10.8, C.concrete);
    k.sign(5.6, 1.45, -10.8, 0.65, 11.32);

    // Rooftop Geodesic Listening Radome + PentHouse + Tall Lattice Comms Tower (~17.2 m)
    k.cyl(2.4, 2.7, 1.4, bx - 6.2, 10.5, bz - 2.2, C.concrete, 'matte', 10)
      .add(new THREE.IcosahedronGeometry(2.65, 1).translate(bx - 6.2, 13.6, bz - 2.2), C.white);
    k.box(6.2, 2.2, 5.4, bx + 1.2, 10.5, bz - 3.6, C.dark);
    commsTower(k, bx + 1.2, 12.7, bz - 3.6, 4.4, 2.0);

    // Two scanning satellite dishes (moving parts 1 & 2) + spinning tower radar (moving part 3)
    k.cyl(0.55, 0.78, 1.2, bx + 6.8, 10.5, bz + 3.2, C.stone, 'matte', 10);
    k.move(bx + 6.8, 11.9, bz + 3.2, d => { dishShape(d, 1.4, 0.48); }, (o, t) => { o.rotation.y = Math.sin(t * 0.55) * 1.25; });
    k.cyl(0.45, 0.62, 1.0, bx - 6.4, 10.5, bz + 4.4, C.stone, 'matte', 10);
    k.move(bx - 6.4, 11.7, bz + 4.4, d => { dishShape(d, 1.05, 0.58); }, (o, t) => { o.rotation.y = t * 0.55; });
    k.move(bx + 1.2, 17.3, bz - 3.6, r => {
      r.box(3.0, 0.26, 0.38, 0, 0, 0, C.white, 'gloss');
    }, (o, t) => { o.rotation.y = t * 1.6; });

    // Perimeter fence, guardhouse booth, boom barrier, CCTV, 2 black vans, trench-coat agent & periscope bush!
    securityFence(k, -16.4, 16.4, -16.4, 16.0, 0.1, 7.2);
    k.box(2.8, 2.8, 2.4, 12.8, 0.1, 13.6, C.concrete)
      .box(2.4, 1.1, 2.5, 12.8, 1.35, 13.6, C.glassDark, 'glass')
      .box(3.2, 0.25, 2.8, 12.8, 2.9, 13.6, k.color, 'gloss');
    cctvPole(k, -15.6, 0.1, 15.0, 0.7);
    cctvPole(k, 15.6, 0.1, -15.2, -2.4);
    blackVan(k, 12.4, 0.1, 2.5, -Math.PI / 2);
    blackVan(k, 12.4, 0.1, 7.6, -Math.PI / 2);
    trenchAgent(k, -5.8, 0.1, 11.2, 0.3);
    spyBush(k, -14.0, 0.1, 12.2);
    return k.build();
  }

  // Level 3 — Deep Intelligence: Shadow-Agency Citadel + Landscaped Bunker + Giant Deep-Space Dish + Stealth Helipad!
  // Octagonal Brutalist Command Citadel (right-back, rising to 14.8 m + spire to 24.4 m)
  const cx = 5.4, cz = -5.6;
  k.cyl(8.8, 9.6, 1.4, cx, 0.1, cz, C.stone, 'matte', 8)
    .cyl(8.2, 8.6, 8.8, cx, 1.5, cz, C.dark, 'matte', 8)
    // Cantilevered upper tactical command deck with glowing cyan horizon band
    .cyl(9.2, 8.4, 3.6, cx, 10.3, cz, C.dark, 'matte', 8)
    .cyl(9.35, 9.35, 0.9, cx, 11.7, cz, C.glassDark, 'glass', 8)
    .cyl(9.42, 9.42, 0.22, cx, 12.05, cz, C.cyan, 'glow', 8)
    .cyl(9.45, 9.45, 0.42, cx, 13.9, cz, C.concrete, 'matte', 8)
    .cyl(8.6, 8.6, 0.25, cx, 14.32, cz, C.roof, 'matte', 8);
  // Vertical brutalist concrete fins & obsidian glass windows wrapping all 8 citadel faces
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const fx = cx + Math.sin(a) * 8.45, fz = cz + Math.cos(a) * 8.45;
    k.box(0.85, 9.0, 0.95, fx, 1.4, fz, C.concrete, 'matte', a);
    const wa = a + Math.PI / 8;
    const wx = cx + Math.sin(wa) * 7.85, wz = cz + Math.cos(wa) * 7.85;
    k.box(3.4, 6.2, 0.2, wx, 2.8, wz, C.glassDark, 'glass', wa);
  }
  // Entrance
  k.box(5.6, 4.2, 3.4, cx, 0.1, cz + 8.5, C.concrete).box(3.6, 3.2, 0.2, cx, 0.1, cz + 10.15, C.black).box(3, 2.9, 0.1, cx, 0.1, cz + 10.28, C.glassDark, 'glass')
    .box(5, 0.3, 1.6, cx, 3.5, cz + 10.8, C.dark).box(5, 0.1, 0.08, cx, 3.6, cz + 11.62, C.cyan, 'glow');
  // Soaring Lattice Communications Spire (reaches ~24.4 m) + Golf-Ball Radome & roof skylights
  commsTower(k, cx, 14.55, cz, 7.6, 2.8);
  k.cyl(2.3, 2.6, 1.2, cx + 4.4, 14.55, cz - 2.6, C.concrete, 'matte', 10)
    .add(new THREE.IcosahedronGeometry(2.85, 1).translate(cx + 4.4, 17.6, cz - 2.6), C.white)
    .box(3.4, 0.55, 2.2, cx - 3.6, 14.55, cz + 2.6, C.dark)
    .box(2.8, 0.25, 1.6, cx - 3.6, 15.1, cz + 2.6, C.glassDark, 'glass');
  // Spinning high-altitude radar bar on spire (moving part 1)
  k.move(cx, 22.3, cz, r => {
    r.box(3.8, 0.28, 0.42, 0, 0, 0, C.white, 'gloss');
  }, (o, t) => { o.rotation.y = t * 1.5; });

  // Reinforced Landscaped Underground Bunker (left side, earth-covered concrete mound with blast doors!)
  const ux = -9.6, uz = -2.2;
  // Sloped turf-covered bunker mound
  k.profile([[-5.8, 0], [5.8, 0], [3.8, 4.8], [-3.8, 4.8]], 13.2, ux, 0.1, uz, C.grassDark, 'matte', 0);
  // Heavy recessed concrete blast-door portal facing +z
  k.box(7.2, 4.4, 1.4, ux, 0.1, uz + 6.2, C.concrete)
    .box(4.6, 3.4, 0.45, ux, 0.1, uz + 6.82, C.steel, 'metal')
    .box(0.18, 3.4, 0.52, ux, 0.1, uz + 6.86, C.black) // blast door seam
    .box(7.2, 0.35, 0.25, ux, 4.15, uz + 6.9, C.yellow, 'gloss')
    .box(1.4, 0.35, 0.28, ux - 2.0, 4.15, uz + 6.92, C.black)
    .box(1.4, 0.35, 0.28, ux + 2.0, 4.15, uz + 6.92, C.black);
  // Bunker concrete air-exhaust stacks with subtle rising steam
  for (const ez of [-1.8, 1.4]) {
    k.cyl(0.52, 0.62, 1.8, ux - 2.2, 4.8, uz + ez, C.concrete, 'matte', 8)
      .cyl(0.42, 0.42, 0.25, ux - 2.2, 6.6, uz + ez, C.dark, 'metal', 8);
  }
  k.smoke(ux - 2.2, 6.9, uz - 1.8, 0.55, '#dfe5ea');

  // Giant Deep-Space Listening Dish perched atop the back-left bunker hill (moving part 2!)
  k.cyl(1.4, 1.8, 2.4, ux + 0.6, 4.8, uz - 3.6, C.concrete, 'matte', 10);
  k.move(ux + 0.6, 7.7, uz - 3.6, d => { dishShape(d, 2.35, 0.52); }, (o, t) => { o.rotation.y = Math.sin(t * 0.4) * 1.15 - 0.3; });

  // Stealth Helipad (front-right) + Parked Matte-Black Mini Stealth Chopper (moving part 3!)
  const px = 9.4, pz = 9.4;
  k.cyl(5.2, 5.4, 0.05, px, 0.1, pz, C.dark, 'matte', 20);
  k.add(new THREE.TorusGeometry(4.65, 0.16, 5, 24).rotateX(Math.PI / 2).translate(px, 0.16, pz), C.yellow, 'gloss');
  // Crisp white H marking
  k.box(0.45, 0.05, 3.6, px - 1.2, 0.15, pz, C.paint)
    .box(0.45, 0.05, 3.6, px + 1.2, 0.15, pz, C.paint)
    .box(2.4, 0.05, 0.45, px, 0.15, pz, C.paint);
  // Stealth chopper body sitting on the pad
  k.round(1.75, 1.15, 4.2, px, 0.72, pz, C.black, 0.22, 'gloss', -0.4)
    .box(1.5, 0.62, 1.6, px - 0.45, 1.15, pz + 0.9, C.glassDark, 'glass', -0.4)
    .box(0.36, 0.45, 3.4, px + 1.15, 1.05, pz - 2.5, C.black, 'gloss', -0.4)
    .box(0.14, 1.1, 0.75, px + 1.75, 1.2, pz - 3.7, C.dark, 'metal', -0.4)
    .box(0.14, 0.12, 3.4, px - 0.85, 0.25, pz + 0.3, C.steel, 'metal', -0.4)
    .box(0.14, 0.12, 3.4, px + 0.75, 0.25, pz - 0.3, C.steel, 'metal', -0.4)
    .cyl(0.14, 0.18, 0.55, px, 1.85, pz, C.dark, 'metal', 8);
  // Slowly idling stealth chopper rotor blades
  k.move(px, 2.42, pz, r => {
    r.box(6.4, 0.06, 0.26, 0, 0, 0, C.dark, 'metal')
      .box(0.26, 0.06, 6.4, 0, 0, 0, C.dark, 'metal');
  }, (o, t) => { o.rotation.y = t * 2.8; });

  // Fleet of 3 unmarked black vans, entrance monolith sign, security fence, guardhouse & humorous spies!
  blackVan(k, -11.6, 0.1, 9, 0.05);
  blackVan(k, -8.4, 0.1, 9, 0.05);
  blackVan(k, -5.2, 0.1, 9, 0.05);
  k.box(6.8, 2.6, 0.85, -9, 0.1, 14.6, C.concrete)
    .box(6.8, 0.22, 0.9, -9, 2.7, 14.6, k.color, 'gloss');
  k.sign(5.8, 1.5, -9, 0.65, 15.15);

  securityFence(k, -16.8, 16.8, -16.8, 16.4, 0.1, -1.6);
  k.box(2.6, 2.7, 2.2, -14.8, 0.1, 14.0, C.concrete)
    .box(2.2, 1.05, 2.3, -14.8, 1.3, 14.0, C.glassDark, 'glass')
    .box(3.0, 0.24, 2.6, -14.8, 2.8, 14.0, k.color, 'gloss');
  cctvPole(k, 16.0, 0.1, 15.6, -0.7);
  cctvPole(k, -16.0, 0.1, -15.8, 2.4);
  trenchAgent(k, 3.6, 0.1, 11.4, -0.4);
  spyBush(k, 14.8, 0.1, 13.6);
  return k.build();
}
