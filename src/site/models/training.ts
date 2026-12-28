import * as THREE from 'three';
import { C, Kit, type Model } from '../kit';

function person(k: Kit, x: number, y: number, z: number, shirt: string, pants: string = C.dark, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(0.2, 0.72, 0.22, x - 0.14 * c, y, z + 0.14 * s, pants, 'matte', ry)
    .box(0.2, 0.72, 0.22, x + 0.14 * c, y, z - 0.14 * s, pants, 'matte', ry)
    .box(0.54, 0.68, 0.28, x, y + 0.72, z, shirt, 'matte', ry)
    .cyl(0.17, 0.17, 0.34, x, y + 1.42, z, C.skin, 'matte', 8);
}

function column(k: Kit, x: number, y: number, z: number, h: number, r = 0.24) {
  k.box(r * 2.7, 0.32, r * 2.7, x, y, z, C.cream)
    .cyl(r * 0.88, r, h - 0.62, x, y + 0.32, z, C.white, 'matte', 10)
    .box(r * 2.8, 0.3, r * 2.8, x, y + h - 0.3, z, C.cream);
}

function dormer(k: Kit, x: number, y: number, z: number, faceSign: 1 | -1) {
  const fz = z + faceSign * 0.95;
  k.box(1.9, 1.45, 2.0, x, y, z, C.cream)
    .gable(1.9, 0.85, 2.0, x, y + 1.45, z, C.roof, true, 0.2)
    .box(1.15, 0.95, 0.14, x, y + 0.24, fz + faceSign * 0.06, C.white)
    .box(0.9, 0.72, 0.12, x, y + 0.36, fz + faceSign * 0.12, C.warm, 'glow');
}

function goal(k: Kit, x: number, y: number, z: number, faceSign: 1 | -1) {
  const bz = z - faceSign * 0.85;
  k.cyl(0.06, 0.06, 1.45, x - 1.5, y, z, C.white, 'metal', 6)
    .cyl(0.06, 0.06, 1.45, x + 1.5, y, z, C.white, 'metal', 6)
    .box(3.12, 0.12, 0.12, x, y + 1.42, z, C.white, 'metal')
    .rod([x - 1.5, y + 1.45, z], [x - 1.5, y, bz], 0.05, C.silver, 'metal', 5)
    .rod([x + 1.5, y + 1.45, z], [x + 1.5, y, bz], 0.05, C.silver, 'metal', 5)
    .box(3.0, 0.06, 0.06, x, y + 0.05, bz, C.silver, 'metal');
}

function sportsField(k: Kit, x: number, z: number, w: number, d: number, stripes: number, goalsAlongZ: boolean) {
  const sw = (goalsAlongZ ? d : w) / stripes;
  for (let i = 0; i < stripes; i++) {
    const col = i % 2 === 0 ? C.grass : C.grassDark;
    if (goalsAlongZ) k.box(w, 0.05, sw, x, 0.05, z - d / 2 + (i + 0.5) * sw, col);
    else k.box(sw, 0.05, d, x - w / 2 + (i + 0.5) * sw, 0.05, z, col);
  }
  // White chalk touchlines & center circle (top 0.15)
  k.box(w - 0.5, 0.05, 0.16, x, 0.1, z - d / 2 + 0.35, C.paint)
    .box(w - 0.5, 0.05, 0.16, x, 0.1, z + d / 2 - 0.35, C.paint)
    .box(0.16, 0.05, d - 0.7, x - w / 2 + 0.35, 0.1, z, C.paint)
    .box(0.16, 0.05, d - 0.7, x + w / 2 - 0.35, 0.1, z, C.paint);
  if (goalsAlongZ) {
    k.box(w - 0.7, 0.05, 0.14, x, 0.1, z, C.paint);
    goal(k, x, 0.1, z - d / 2 + 0.4, 1);
    goal(k, x, 0.1, z + d / 2 - 0.4, -1);
  } else {
    k.box(0.14, 0.05, d - 0.7, x, 0.1, z, C.paint);
    // Mini goals facing along x
    for (const sx of [-1, 1]) {
      const gx = x + sx * (w / 2 - 0.4);
      k.cyl(0.06, 0.06, 1.35, gx, 0.1, z - 1.3, C.white, 'metal', 6)
        .cyl(0.06, 0.06, 1.35, gx, 0.1, z + 1.3, C.white, 'metal', 6)
        .box(0.12, 0.12, 2.72, gx, 1.42, z, C.white, 'metal');
    }
  }
  k.add(new THREE.TorusGeometry(1.45, 0.07, 5, 18).rotateX(Math.PI / 2).translate(x, 0.14, z), C.paint);
  // Corner flags in company colour
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const fx = x + cx * (w / 2 - 0.35), fz = z + cz * (d / 2 - 0.35);
    k.cyl(0.03, 0.03, 1.05, fx, 0.1, fz, C.white, 'metal', 5)
      .box(0.32, 0.22, 0.05, fx + 0.16, 0.92, fz, k.color, 'gloss');
  }
}

function clockFace(k: Kit, x: number, y: number, z: number, r: number, ry: number) {
  const put = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2).rotateY(ry).translate(x, y, z);
  k.add(put(new THREE.CylinderGeometry(r + 0.14, r + 0.14, 0.12, 16)), C.dark, 'metal');
  k.add(put(new THREE.CylinderGeometry(r, r, 0.16, 16)), C.warm, 'glow');
}

/** The same time on all four sides of a tower; `out`: from the middle to the hands. */
function clockHands(k: Kit, x: number, y: number, z: number, out: number, r: number) {
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const [len, w, speed, start] of [[0.85, 0.1, 0.4, 0], [0.55, 0.14, 0.4 / 12, 2.1]]) {
    k.move(x + Math.sin(ry) * out, y, z + Math.cos(ry) * out, h => h.box(w, len * r, 0.06, 0, -0.08, 0, C.black), (o, t) => o.rotation.set(0, ry, -t * speed - start));
  }
}

function monumentSign(k: Kit, x: number, y: number, z: number, w: number) {
  k.box(w + 1.6, 0.45, 1.2, x, y, z, C.stone)
    .box(0.75, 2.55, 0.95, x - w / 2 - 0.42, y + 0.45, z, C.brick)
    .box(0.75, 2.55, 0.95, x + w / 2 + 0.42, y + 0.45, z, C.brick)
    .box(0.95, 0.22, 1.15, x - w / 2 - 0.42, y + 3.0, z, C.cream)
    .box(0.95, 0.22, 1.15, x + w / 2 + 0.42, y + 3.0, z, C.cream);
  k.sign(w, 1.65, x, y + 0.95, z + 0.05);
}

/** Training: 1 Training Center, 2 Corporate Academy. */
export function training(level: number, color: string): Model {
  const k = new Kit(color);
  // Manicured campus lawn (top 0.05)
  k.box(36, 0.05, 36, 0, 0, 0, C.grass);

  if (level <= 1) {
    // Paved front courtyard & entry walk (top 0.10)
    k.box(18.5, 0.05, 13, -5.8, 0.05, 9.5, C.paving)
      .box(5.4, 0.05, 5, -5.8, 0.05, 15.5, C.paving);

    // Main Collegiate Brick Hall (left-back, walls 6.8 m + gable roof to 9.5 m + clock cupola to 12.6 m)
    const bx = -5.8, bz = -4.2;
    k.round(18.4, 6.7, 12.4, bx, 0.1, bz, C.brick, 0.2)
      .box(18.8, 1.05, 12.8, bx, 0.1, bz, C.cream) // limestone plinth
      .box(19.0, 0.45, 13.0, bx, 6.75, bz, C.cream) // classical cornice
      .gable(18.4, 2.7, 12.4, bx, 7.2, bz, C.roof, false, 0.55);
    // Limestone corner pilasters
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      k.box(0.8, 5.7, 0.8, bx + sx * 9.0, 1.15, bz + sz * 6.0, C.cream);
    }
    // Windows on all 4 walls (split left/right on front so portico sits clean)
    k.windows(5.4, 4.6, bx - 5.6, 1.6, bz + 6.22, 0, 2, 2, { frame: C.white, lit: 0.3 })
      .windows(5.4, 4.6, bx + 5.6, 1.6, bz + 6.22, 0, 2, 2, { frame: C.white, lit: 0.25 })
      .windows(9.6, 4.6, bx + 9.22, 1.6, bz, Math.PI / 2, 4, 2, { frame: C.white, lit: 0.2 })
      .windows(9.6, 4.6, bx - 9.22, 1.6, bz, -Math.PI / 2, 4, 2, { frame: C.white })
      .windows(15.2, 4.6, bx, 1.6, bz - 6.22, Math.PI, 6, 2, { frame: C.white, lit: 0.2 });
    // Roof dormers on front and back slopes
    for (const dx of [-5.2, 5.2]) {
      dormer(k, bx + dx, 7.75, bz + 3.6, 1);
      dormer(k, bx + dx, 7.75, bz - 3.6, -1);
    }

    // Classical Columned Front Portico
    k.box(6.6, 0.55, 3.2, bx, 0.1, bz + 7.6, C.cream)
      .box(5.6, 0.28, 1.2, bx, 0.1, bz + 9.4, C.paving);
    for (const cx of [-2.5, -0.9, 0.9, 2.5]) column(k, bx + cx, 0.65, bz + 8.75, 4.95, 0.22);
    k.box(6.8, 0.65, 3.3, bx, 5.6, bz + 7.6, C.cream)
      .box(5.4, 0.26, 0.16, bx, 5.8, bz + 9.25, k.color, 'gloss')
      .gable(6.6, 1.5, 3.1, bx, 6.25, bz + 7.6, C.roof, true, 0.3);
    // Double oak entry doors & rear door
    k.box(2.5, 3.1, 0.32, bx, 0.65, bz + 6.28, C.woodDark)
      .box(2.2, 0.65, 0.24, bx, 3.85, bz + 6.32, C.warm, 'glow');
    k.box(2.0, 2.7, 0.3, bx, 0.1, bz - 6.28, C.woodDark);

    // Roof Clock Cupola (on ridge, rising to 12.8 m)
    k.box(3.4, 1.1, 3.4, bx, 8.9, bz, C.cream)
      .box(2.8, 2.1, 2.8, bx, 10.0, bz, C.white)
      .cyl(0.18, 1.95, 1.75, bx, 12.1, bz, C.copper, 'metal', 8)
      .cyl(0.06, 0.08, 0.75, bx, 13.7, bz, C.yellow, 'metal', 6);
    clockFace(k, bx, 11.05, bz + 1.44, 0.78, 0);
    clockFace(k, bx, 11.05, bz - 1.44, 0.78, Math.PI);
    clockFace(k, bx + 1.44, 11.05, bz, 0.78, Math.PI / 2);
    clockFace(k, bx - 1.44, 11.05, bz, 0.78, -Math.PI / 2);
    clockHands(k, bx, 11.05, bz, 1.56, 0.78);

    // Campus Lawn Monument Sign + Waving Flag (moving part 2)
    monumentSign(k, -10.8, 0.1, 13.6, 5.2);
    k.cyl(0.09, 0.13, 7.6, -1.2, 0.1, 13.6, C.silver, 'metal', 8);
    k.move(-1.2, 6.4, 13.6, f => {
      f.box(2.3, 1.25, 0.08, 1.2, 0, 0, k.color, 'gloss');
    }, (o, t) => { o.rotation.y = Math.sin(t * 1.5) * 0.26; });

    // Outdoor Sports Pitch (right side)
    sportsField(k, 10.6, -1.0, 11.4, 24.0, 6, true);
    k.ball(0.24, 10.6, 0.34, -0.8, C.white, 'gloss');
    person(k, 9.2, 0.15, 2.2, k.color, C.white, 0.3);
    person(k, 11.8, 0.15, -4.4, C.yellow, C.dark, Math.PI);
    person(k, 10.8, 0.15, -9.8, C.red, C.dark, 0.1);

    // Hedges, campus trees, trainees strolling
    k.box(4.8, 0.85, 0.9, -12.6, 0.1, 5.2, C.leaf).box(4.8, 0.85, 0.9, 0.4, 0.1, 5.2, C.leaf);
    person(k, -6.2, 0.1, 9.2, C.cyan, C.dark, 0.5);
    person(k, -4.6, 0.1, 10.4, k.color, C.dark, -1.1);
    for (const [tx, tz, ts] of [[-15.6, -13.6, 1.0], [-15.6, 8.8, 0.9], [2.4, -14.8, 0.95], [15.4, 14.5, 0.9]]) {
      k.tree(tx, tz, ts, 0.05);
    }
    return k.build();
  }

  // Level 2 — Corporate Academy: Grand Hall + Iconic 22m Clock Tower + Domed Lecture Hall Rotunda + Campus Quad & Pitch!
  // Paved symmetrical campus quad (top 0.10)
  k.box(20, 0.05, 16, -5.5, 0.05, 7.5, C.paving)
    .box(7.5, 0.05, 5.8, -4.5, 0.05, 15.0, C.paving)
    .box(14, 0.05, 14, 9.5, 0.05, -2.5, C.paving);

  // Grand Main Academic Hall (back center, 2 storeys ~11.6 m)
  const hx = -1.2, hz = -10.4;
  k.round(21.6, 8.2, 10.6, hx, 0.1, hz, C.brick, 0.22)
    .box(22.0, 1.1, 11.0, hx, 0.1, hz, C.cream)
    .box(22.2, 0.4, 11.2, hx, 4.4, hz, C.cream) // mid-storey stone string course
    .box(22.4, 0.5, 11.4, hx, 8.25, hz, C.cream)
    .gable(21.6, 2.9, 10.6, hx, 8.75, hz, C.roof, false, 0.6);
  k.windows(6.0, 6.2, hx - 6.8, 1.6, hz + 5.32, 0, 3, 2, { frame: C.white, lit: 0.3 })
    .windows(6.0, 6.2, hx + 6.8, 1.6, hz + 5.32, 0, 3, 2, { frame: C.white, lit: 0.25 })
    .windows(8.0, 6.2, hx + 10.82, 1.6, hz, Math.PI / 2, 3, 2, { frame: C.white, lit: 0.2 })
    .windows(8.0, 6.2, hx - 10.82, 1.6, hz, -Math.PI / 2, 3, 2, { frame: C.white })
    .windows(18.0, 6.2, hx, 1.6, hz - 5.32, Math.PI, 7, 2, { frame: C.white, lit: 0.2 });
  for (const dx of [-7.2, 0, 7.2]) {
    if (dx !== 0) dormer(k, hx + dx, 9.35, hz + 3.0, 1);
    dormer(k, hx + dx, 9.35, hz - 3.0, -1);
  }
  // Grand 6-Column Classical Portico
  k.box(8.8, 0.7, 3.6, hx, 0.1, hz + 6.9, C.cream)
    .box(7.8, 0.35, 1.3, hx, 0.1, hz + 9.0, C.paving);
  for (const cx of [-3.6, -2.2, -0.8, 0.8, 2.2, 3.6]) column(k, hx + cx, 0.8, hz + 8.2, 6.4, 0.23);
  k.box(9.0, 0.72, 3.8, hx, 7.2, hz + 6.9, C.cream)
    .box(7.4, 0.28, 0.18, hx, 7.42, hz + 8.8, k.color, 'gloss')
    .gable(8.8, 1.85, 3.6, hx, 7.9, hz + 6.9, C.roof, true, 0.3);
  k.box(3.2, 3.6, 0.34, hx, 0.8, hz + 5.38, C.woodDark)
    .box(2.8, 0.75, 0.24, hx, 4.5, hz + 5.42, C.warm, 'glow');

  // Iconic Collegiate Brick & Limestone Clock Tower (left wing, rising to 22.8 m!)
  const tx = -12.6, tz = -3.0;
  k.round(4.9, 15.4, 4.9, tx, 0.1, tz, C.brick, 0.18)
    .box(5.4, 1.3, 5.4, tx, 0.1, tz, C.cream)
    .box(5.3, 0.42, 5.3, tx, 7.4, tz, C.cream)
    .box(5.4, 0.48, 5.4, tx, 11.4, tz, C.cream)
    .box(5.6, 0.55, 5.6, tx, 15.4, tz, C.cream);
  // Corner limestone quoins on tower
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box(0.65, 14.2, 0.65, tx + sx * 2.35, 1.3, tz + sz * 2.35, C.cream);
  }
  // Vertical slit windows on shaft
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const ox = Math.sin(ry) * 2.48, oz = Math.cos(ry) * 2.48;
    k.windows(1.4, 4.2, tx + ox, 2.4, tz + oz, ry, 1, 2, { frame: C.cream, lit: 0.3 });
    k.windows(1.4, 2.4, tx + ox, 8.4, tz + oz, ry, 1, 1, { frame: C.cream, lit: 0.4 });
  }
  // 4 Large Illuminated Clock Faces at y = 13.5 m 
  clockFace(k, tx, 13.5, tz + 2.52, 1.25, 0);
  clockFace(k, tx, 13.5, tz - 2.52, 1.25, Math.PI);
  clockFace(k, tx + 2.52, 13.5, tz, 1.25, Math.PI / 2);
  clockFace(k, tx - 2.52, 13.5, tz, 1.25, -Math.PI / 2);
  clockHands(k, tx, 13.5, tz, 2.66, 1.25);
  // Copper belfry lantern & stepped spire up to 22.4 m
  k.box(3.8, 1.5, 3.8, tx, 15.95, tz, C.cream)
    .box(3.2, 1.1, 3.9, tx, 16.15, tz, C.dark)
    .box(3.9, 1.1, 3.2, tx, 16.15, tz, C.dark)
    .cyl(0.24, 2.55, 4.3, tx, 17.45, tz, C.copper, 'metal', 8)
    .cyl(0.08, 0.14, 1.0, tx, 21.6, tz, C.yellow, 'metal', 6);
  // Slowly spinning golden weathervane atop the spire (moving part 2)
  k.move(tx, 22.5, tz, v => {
    v.box(1.5, 0.1, 0.1, 0, 0, 0, C.yellow, 'metal')
      .box(0.35, 0.35, 0.08, -0.65, 0, 0, k.color, 'gloss');
  }, (o, t) => { o.rotation.y = Math.sin(t * 0.6) * 0.9 + t * 0.2; });

  // Prestigious Domed Rotunda Lecture Hall (right wing, x = 10.0, z = -1.0)
  const rx = 10.0, rz = -0.8;
  k.cyl(5.9, 6.1, 1.05, rx, 0.1, rz, C.cream, 'matte', 16)
    .cyl(5.75, 5.75, 6.2, rx, 1.15, rz, C.brick, 'matte', 16)
    .cyl(6.05, 6.05, 0.55, rx, 7.35, rz, C.cream, 'matte', 16)
    .dome(5.65, rx, 7.85, rz, C.copper, 'matte', 0.68)
    .cyl(1.45, 1.55, 1.1, rx, 11.2, rz, C.glass, 'glass', 12)
    .cyl(0.12, 1.65, 0.75, rx, 12.3, rz, C.copper, 'metal', 12);
  // Radial stone pilasters & glowing lecture windows wrapping the drum
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = rx + Math.sin(a) * 5.82, pz = rz + Math.cos(a) * 5.82;
    k.box(0.45, 6.1, 0.45, px, 1.15, pz, C.cream, 'matte', a);
    const wa = a + Math.PI / 12;
    const wx = rx + Math.sin(wa) * 5.78, wz = rz + Math.cos(wa) * 5.78;
    k.box(1.35, 3.8, 0.18, wx, 2.3, wz, C.white, 'matte', wa)
      .box(1.05, 3.3, 0.18, wx + Math.sin(wa) * 0.06, 2.55, wz + Math.cos(wa) * 0.06, i % 3 === 0 ? C.warm : C.glass, i % 3 === 0 ? 'glow' : 'glass', wa);
  }
  // Covered brick colonnade linking Main Hall to Lecture Hall & Clock Tower
  k.box(5.0, 4.4, 3.6, 5.0, 0.1, -6.2, C.brick).box(5.2, 0.4, 3.8, 5.0, 4.5, -6.2, C.cream);
  k.box(4.6, 4.4, 3.6, -12.2, 0.1, -7.8, C.brick).box(4.8, 0.4, 3.8, -12.2, 4.5, -7.8, C.cream);

  // Compact Campus Sports Pitch + Mini Bleachers (front-right)
  sportsField(k, 9.6, 11.4, 12.6, 8.4, 5, false);
  // 3-tier wooden bleachers along the pitch
  for (let i = 0; i < 3; i++) {
    k.box(5.8, 0.35 + i * 0.38, 0.55, 9.6, 0.1, 6.5 - i * 0.52, i === 2 ? k.color : C.wood, i === 2 ? 'gloss' : 'matte');
  }
  k.ball(0.22, 9.6, 0.32, 11.4, C.white, 'gloss');
  person(k, 7.6, 0.15, 11.0, k.color, C.white, 1.5);
  person(k, 11.4, 0.15, 11.8, C.red, C.dark, -1.5);

  // Formal Campus Quad: central sundial obelisk, grand Monument Sign, waving Academy flag (moving part 3)
  k.cyl(2.1, 2.4, 0.45, -4.4, 0.1, 5.8, C.cream, 'matte', 12)
    .cyl(0.55, 0.72, 1.7, -4.4, 0.55, 5.8, C.stone, 'matte', 8)
    .add(new THREE.OctahedronGeometry(0.62, 0).translate(-4.4, 2.85, 5.8), C.copper, 'metal');
  monumentSign(k, -4.4, 0.1, 14.8, 6.6);
  k.cyl(0.1, 0.14, 8.6, -13.8, 0.1, 13.6, C.silver, 'metal', 8);
  k.move(-13.8, 7.2, 13.6, f => {
    f.box(2.6, 1.35, 0.08, 1.35, 0, 0, k.color, 'gloss');
  }, (o, t) => { o.rotation.y = Math.sin(t * 1.55) * 0.25; });

  // Trimmed quad hedges, campus trees & students
  k.box(4.6, 0.85, 0.9, -9.8, 0.1, 11.4, C.leaf).box(4.6, 0.85, 0.9, 1.0, 0.1, 11.4, C.leaf);
  person(k, -7.2, 0.1, 7.8, C.cyan, C.dark, 0.6);
  person(k, -1.8, 0.1, 8.2, C.yellow, C.dark, -0.9);
  person(k, -4.6, 0.1, 10.6, k.color, C.dark, 0.2);
  person(k, 1.8, 0.1, 3.4, C.green, C.dark, 1.3);
  for (const [tx, tz, ts] of [[-15.6, -15.0, 1.0], [-15.8, 4.8, 0.9], [-15.6, 14.8, 0.9], [15.4, -15.0, 1.0], [16.0, -10.0, 0.85], [15.8, 14.8, 0.85]]) {
    k.tree(tx, tz, ts, 0.05);
  }
  return k.build();
}
