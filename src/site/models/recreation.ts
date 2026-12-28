import * as THREE from 'three';
import { C, Kit, type Model } from '../kit';

function person(k: Kit, x: number, y: number, z: number, shirt: string, pants: string = C.dark, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry), p = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  const [l1x, l1z] = p(-0.14, 0), [l2x, l2z] = p(0.14, 0);
  k.box(0.2, 0.72, 0.22, l1x, y, l1z, pants, 'matte', ry).box(0.2, 0.72, 0.22, l2x, y, l2z, pants, 'matte', ry);
  k.box(0.54, 0.68, 0.28, x, y + 0.72, z, shirt, 'matte', ry);
  k.cyl(0.17, 0.17, 0.34, x, y + 1.42, z, C.skin, 'matte', 8);
}

function umbrella(k: Kit, x: number, y: number, z: number, col1: string, col2: string) {
  k.cyl(0.06, 0.07, 2.35, x, y, z, C.silver, 'metal', 7);
  // Alternating colour canopy wedges using an 8-sided cone plus ribs
  k.cyl(0.08, 1.55, 0.62, x, y + 2.05, z, col1, 'matte', 8);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    k.add(new THREE.BoxGeometry(0.14, 0.08, 1.5).rotateX(0.38).translate(0, 0, 0.74).rotateY(a).translate(x, y + 2.38, z), col2, 'gloss');
  }
}

function lounger(k: Kit, x: number, y: number, z: number, cushion: string, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(0.82, 0.24, 1.9, x, y + 0.12, z, C.white, 'matte', ry);
  k.box(0.76, 0.12, 1.35, x + 0.2 * s, y + 0.36, z + 0.2 * c, cushion, 'matte', ry);
  k.add(new THREE.BoxGeometry(0.76, 0.12, 0.68).rotateX(-0.52).translate(0, 0.22, -0.74).rotateY(ry).translate(x, y + 0.34, z), cushion, 'matte');
}

function pool(k: Kit, x: number, z: number, w: number, d: number, y0: number) {
  const rim = 0.55;
  // Coping walls around the water basin (top at y0 + 0.40)
  k.box(w + rim * 2, 0.4, rim, x, y0, z + d / 2 + rim / 2, C.white)
    .box(w + rim * 2, 0.4, rim, x, y0, z - d / 2 - rim / 2, C.white)
    .box(rim, 0.4, d, x - w / 2 - rim / 2, y0, z, C.white)
    .box(rim, 0.4, d, x + w / 2 + rim / 2, y0, z, C.white);
  k.box(w, 0.26, d, x, y0 + 0.05, z, C.water, 'gloss');
  // Floating lane divider with crisp buoys
  const lanes = w >= 10 ? 2 : 1;
  for (let l = 1; l <= lanes; l++) {
    const lx = x - w / 2 + (w * l) / (lanes + 1);
    for (let i = 0; i < Math.floor(d / 1.1); i++) {
      const bz = z - d / 2 + 0.75 + i * 1.1;
      k.box(0.16, 0.14, 0.55, lx, y0 + 0.26, bz, i % 2 ? C.white : k.color, 'gloss');
    }
  }
  // Chrome diving board on the back edge
  k.box(0.55, 0.45, 0.55, x, y0 + 0.4, z - d / 2 - 0.55, C.silver, 'metal')
    .box(0.62, 0.1, 2.3, x, y0 + 0.85, z - d / 2 + 0.35, C.white, 'gloss');
}

function court(k: Kit, x: number, z: number, w: number, d: number, surf: string) {
  k.box(w, 0.09, d, x, 0.05, z, surf);
  // Crisp white chalk lines (offset +0.05 above court surface)
  k.box(w - 0.6, 0.04, 0.16, x, 0.14, z - d / 2 + 0.4, C.paint)
    .box(w - 0.6, 0.04, 0.16, x, 0.14, z + d / 2 - 0.4, C.paint)
    .box(0.16, 0.04, d - 0.8, x - w / 2 + 0.4, 0.14, z, C.paint)
    .box(0.16, 0.04, d - 0.8, x + w / 2 - 0.4, 0.14, z, C.paint)
    .box(w - 0.8, 0.04, 0.14, x, 0.14, z, C.paint);
  // Tennis net & posts across middle
  k.cyl(0.08, 0.08, 1.15, x - w / 2 + 0.25, 0.1, z, C.dark, 'metal', 8)
    .cyl(0.08, 0.08, 1.15, x + w / 2 - 0.25, 0.1, z, C.dark, 'metal', 8)
    .box(w - 0.5, 0.72, 0.06, x, 0.26, z, C.concrete)
    .box(w - 0.5, 0.12, 0.1, x, 0.98, z, C.white);
  // Low corner backstop frames so it stays airy and readable
  for (const sz of [-1, 1]) {
    const fz = z + sz * (d / 2 + 0.2);
    for (const px of [-w / 2, 0, w / 2]) k.cyl(0.06, 0.06, 2.2, x + px, 0.05, fz, C.dark, 'metal', 6);
    k.box(w, 0.08, 0.08, x, 2.18, fz, C.dark, 'metal').box(w, 0.06, 0.06, x, 1.15, fz, C.steel, 'metal');
  }
}

function bench(k: Kit, x: number, y: number, z: number, ry = 0) {
  k.box(2.1, 0.12, 0.58, x, y + 0.42, z, C.wood, 'matte', ry)
    .box(2.1, 0.42, 0.1, x - Math.sin(ry) * 0.25, y + 0.54, z - Math.cos(ry) * 0.25, C.wood, 'matte', ry)
    .box(0.14, 0.42, 0.52, x - Math.cos(ry) * 0.82, y, z + Math.sin(ry) * 0.82, C.dark, 'metal', ry)
    .box(0.14, 0.42, 0.52, x + Math.cos(ry) * 0.82, y, z - Math.sin(ry) * 0.82, C.dark, 'metal', ry);
}

function flowerbed(k: Kit, x: number, z: number, w: number, d: number, y0: number) {
  k.box(w, 0.28, d, x, y0, z, C.stone).box(w - 0.36, 0.2, d - 0.36, x, y0 + 0.16, z, C.soil);
  const cols = [C.red, C.yellow, C.white, k.color];
  for (let i = 0; i < Math.max(3, Math.floor(w * 1.1)); i++) {
    const fx = x - w / 2 + 0.55 + (i * (w - 1.1)) / Math.max(1, Math.floor(w * 1.1) - 1);
    k.box(0.42, 0.26, 0.42, fx, y0 + 0.34, z + (i % 2 ? 0.15 : -0.15), C.leaf);
    k.box(0.24, 0.18, 0.24, fx, y0 + 0.58, z + (i % 2 ? 0.15 : -0.15), cols[i % cols.length], 'gloss');
  }
}

function ferrisWheel(k: Kit, x: number, z: number) {
  const hubY = 10.6, r = 7.4;
  // Concrete base pad and A-frame steel legs
  k.cyl(2.6, 3, 0.35, x, 0.1, z, C.paving, 'matte', 16);
  for (const sz of [-1.25, 1.25]) {
    k.rod([x - 3.6, 0.4, z + sz * 1.5], [x, hubY, z + sz], 0.22, C.white, 'metal', 8)
      .rod([x + 3.6, 0.4, z + sz * 1.5], [x, hubY, z + sz], 0.22, C.white, 'metal', 8)
      .rod([x - 2.3, 4.2, z + sz * 1.3], [x + 2.3, 4.2, z + sz * 1.3], 0.12, C.steel, 'metal', 6);
  }
  // Boarding platform with steps
  k.box(5.6, 0.9, 3.6, x, 0.1, z, C.stone).box(5.8, 0.14, 3.8, x, 1, z, C.wood)
    .box(2.4, 0.45, 0.7, x, 0.1, z + 2.15, C.paving);
  // Slowly turning wheel with sleek enclosed bubble capsules
  k.move(x, hubY, z, w => {
    w.add(new THREE.CylinderGeometry(0.95, 0.95, 2.7, 14).rotateX(Math.PI / 2), k.color, 'gloss');
    w.add(new THREE.CylinderGeometry(0.45, 0.45, 3, 12).rotateX(Math.PI / 2), C.white, 'glow');
    for (const rimZ of [-0.72, 0.72]) {
      w.add(new THREE.TorusGeometry(r, 0.16, 8, 32).translate(0, 0, rimZ), C.white, 'metal');
      w.add(new THREE.TorusGeometry(r * 0.62, 0.1, 6, 24).translate(0, 0, rimZ), C.silver, 'metal');
    }
    const pods = 10, cols = [k.color, C.yellow, C.red, C.cyan, C.green];
    for (let i = 0; i < pods; i++) {
      const a = (i / pods) * Math.PI * 2, px = Math.cos(a) * r, py = Math.sin(a) * r;
      w.rod([0, 0, -0.72], [px, py, -0.72], 0.08, C.silver, 'metal', 6)
        .rod([0, 0, 0.72], [px, py, 0.72], 0.08, C.silver, 'metal', 6)
        .rod([px, py, -0.82], [px, py, 0.82], 0.09, C.dark, 'metal', 6);
      // Capsule gondola (looks crisp at every wheel angle)
      w.add(new THREE.SphereGeometry(0.86, 12, 10).scale(0.92, 0.92, 1.05).translate(px, py, 0), C.glass, 'glass');
      w.add(new THREE.TorusGeometry(0.84, 0.15, 6, 14).translate(px, py, 0), cols[i % cols.length], 'gloss');
    }
  }, (o, t) => { o.rotation.z = t * 0.22; });
}

function fountain(k: Kit, x: number, y: number, z: number) {
  k.cyl(2.6, 2.8, 0.55, x, y, z, C.stone, 'matte', 18)
    .cyl(2.25, 2.25, 0.35, x, y + 0.12, z, C.water, 'gloss', 18)
    .cyl(0.45, 0.62, 1.5, x, y + 0.2, z, C.white, 'matte', 12)
    .cyl(1.15, 0.45, 0.35, x, y + 1.3, z, C.white, 'matte', 14);
  k.move(x, y + 1.7, z, f => {
    f.cyl(0.14, 0.28, 1.15, 0, 0, 0, C.cyan, 'glow', 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      f.ball(0.2, Math.cos(a) * 0.65, 0.55, Math.sin(a) * 0.65, C.white, 'gloss', 0.8);
    }
  }, (o, t) => {
    o.rotation.y = t * 0.9;
    const s = 0.88 + Math.sin(t * 3.4) * 0.14;
    o.scale.set(1, s, 1);
  });
}

/** Recreation: 1 Recreation Center, 2 Leisure Park. */
export function recreation(level: number, color: string): Model {
  const k = new Kit(color);
  // Base lawn plate (top 0.05)
  k.box(36, 0.05, 36, 0, 0, 0, C.grass);

  if (level <= 1) {
    // Paved deck & walkways (top 0.10)
    k.box(16, 0.05, 19, 8.5, 0.05, 6.5, C.paving)
      .box(16, 0.05, 9, -8, 0.05, 10, C.paving)
      .box(6, 0.05, 6, 0, 0.05, 14, C.paving)
      .box(4.6, 0.05, 5.5, -8.5, 0.05, 2.75, C.paving);

    // Sports Hall / Clubhouse (back-left, ~7.6 m tall)
    k.round(15, 6.4, 13, -8.5, 0.1, -6.5, C.cream, 0.28)
      .box(15.6, 0.55, 13.6, -8.5, 6.45, -6.5, C.wood)
      .gable(15.2, 2.1, 13.2, -8.5, 7, -6.5, C.copper, false, 0.6);
    // Clerestory warm timber band & glass walls on all 4 sides
    k.windows(12.5, 4.4, -8.5, 1.3, 0.0, 0, 5, 2, { frame: C.woodDark, lit: 0.25 })
      .windows(10.5, 4.4, -1.0, 1.3, -6.5, Math.PI / 2, 4, 2, { frame: C.woodDark, lit: 0.2 })
      .windows(10.5, 4.4, -16.0, 1.3, -6.5, -Math.PI / 2, 4, 2, { frame: C.woodDark })
      .windows(12.5, 4.4, -8.5, 1.3, -13.0, Math.PI, 5, 2, { frame: C.woodDark });
    // Front entrance canopy, doors & company sign (cleanly mounted atop canopy fascia, no window overlap)
    k.box(4.6, 3.2, 0.5, -8.5, 0.1, 0.15, C.dark)
      .box(3.8, 2.8, 0.3, -8.5, 0.1, 0.45, C.glassDark, 'glass')
      .box(7.8, 0.38, 3.1, -8.5, 3.55, 1.55, k.color, 'gloss');
    for (const px of [-11.8, -5.2]) k.cyl(0.14, 0.16, 3.45, px, 0.1, 2.8, C.white, 'metal', 8);
    k.sign(7.2, 1.55, -8.5, 3.92, 2.9);
    // Clerestory roof skylight lantern straddling the ridge cleanly + HVAC behind
    k.box(7.4, 0.9, 2.4, -8.5, 8.75, -6.5, C.white)
      .box(6.8, 0.72, 2.6, -8.5, 8.85, -6.5, C.glass, 'glass')
      .box(7.8, 0.22, 2.8, -8.5, 9.65, -6.5, C.copper);
    k.box(2.2, 1.0, 1.6, -13.5, 7.6, -9.2, C.steel, 'metal');

    // Outdoor Swimming Pool (front-right)
    pool(k, 8.2, 6.2, 9.2, 11.4, 0.1);
    // Loungers & striped umbrellas along pool deck
    lounger(k, 14.8, 0.1, 3.2, k.color, -Math.PI / 2);
    lounger(k, 14.8, 0.1, 6.4, C.yellow, -Math.PI / 2);
    lounger(k, 14.8, 0.1, 9.6, k.color, -Math.PI / 2);
    umbrella(k, 14.8, 0.1, 4.8, k.color, C.white);
    umbrella(k, 14.8, 0.1, 8.2, C.yellow, C.white);
    // Gently bobbing pool float ring (moving part 1)
    k.move(7.5, 0.46, 7.5, f => {
      f.add(new THREE.TorusGeometry(0.68, 0.24, 8, 16).rotateX(Math.PI / 2), C.yellow, 'gloss');
      f.ball(0.32, 1.6, 0.15, -1.8, k.color, 'gloss');
    }, (o, t) => {
      o.position.x = 7.5 + Math.sin(t * 0.7) * 0.9;
      o.position.z = 7.5 + Math.cos(t * 0.55) * 1.1;
      o.rotation.y = t * 0.5;
    });

    // Tennis Court (back-right)
    court(k, 8.6, -9.2, 12.8, 11.2, C.terracotta);
    person(k, 6.2, 0.15, -6.4, k.color, C.white, 0.2);
    person(k, 10.8, 0.15, -11.8, C.red, C.white, Math.PI);

    // Front garden courtyard, benches, flowerbeds, trees, pennant flagpole (moving part 2)
    flowerbed(k, -12.5, 14.2, 5.2, 1.6, 0.1);
    flowerbed(k, -3.2, 14.2, 4.2, 1.6, 0.1);
    bench(k, -13.2, 0.1, 6.2, 0.2);
    bench(k, -3.4, 0.1, 7.2, -0.35);
    person(k, -8.2, 0.1, 5.2, C.cyan, C.dark, 0.4);
    person(k, -6.5, 0.1, 5.8, C.yellow, C.dark, -1.8);
    person(k, 2.2, 0.1, 8.5, C.green, C.dark, 1.1);
    k.cyl(0.1, 0.14, 7.8, -15.4, 0.05, 14.4, C.silver, 'metal', 8);
    k.move(-15.4, 6.5, 14.4, f => {
      f.profile([[0, -0.8], [2.8, -0.25], [2.8, 0.25], [0, 0.8]], 0.1, 0, 0, 0, k.color, 'gloss');
    }, (o, t) => { o.rotation.y = Math.sin(t * 1.7) * 0.28; });
    for (const [tx, tz, ts] of [[-15.2, 3.2, 0.95], [-15.4, -14.8, 1.05], [-0.2, -15.2, 0.9], [15.8, -15.2, 0.85], [15.5, 14.8, 0.9]]) {
      k.tree(tx, tz, ts, 0.05);
    }
    return k.build();
  }

  // Level 2 — Leisure Park: grand 2-storey recreation pavilion, resort pool with spiral slide, tennis court, fountain & turning Ferris wheel!
  // Paved promenade & resort terraces (top 0.10)
  k.box(34, 0.05, 10, 0, 0.05, 12, C.paving)
    .box(16, 0.05, 16, -8.5, 0.05, 3, C.paving)
    .box(15, 0.05, 14, 9, 0.05, -8, C.paving);

  // Grand 2-Storey Recreation Pavilion (back-left, vaulted timber & glass atrium ~11.8 m high)
  k.round(16.5, 8.6, 12.5, -8.2, 0.1, -9.8, C.cream, 0.3)
    .box(17.1, 0.5, 13.1, -8.2, 8.65, -9.8, C.white)
    .box(16.1, 0.35, 12.1, -8.2, 9.15, -9.8, C.roofLight);
  // Vaulted copper-ribbed glass skylight dome across pavilion roof (ribs aligned cleanly along z!)
  k.add(new THREE.CylinderGeometry(3.5, 3.5, 11.4, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(-8.2, 9.3, -9.8), C.glass, 'glass');
  for (let i = -2; i <= 2; i++) {
    k.add(new THREE.TorusGeometry(3.58, 0.16, 6, 18, Math.PI).translate(-8.2, 9.3, -9.8 + i * 2.75), C.copper, 'metal');
  }
  // Pavilion windows on all 4 faces + rooftop sun-terrace
  k.windows(14, 6.8, -8.2, 1.4, -3.55, 0, 6, 2, { frame: C.woodDark, lit: 0.3 })
    .windows(10, 6.8, 0.05, 1.4, -9.8, Math.PI / 2, 4, 2, { frame: C.woodDark, lit: 0.25 })
    .windows(10, 6.8, -16.45, 1.4, -9.8, -Math.PI / 2, 4, 2, { frame: C.woodDark })
    .windows(14, 6.8, -8.2, 1.4, -16.05, Math.PI, 6, 2, { frame: C.woodDark, lit: 0.2 });
  // Bold front canopy & sign perched cleanly atop the canopy lip (zero window overlap)
  k.box(5.6, 3.6, 0.5, -8.2, 0.1, -3.4, C.dark)
    .box(4.6, 3.2, 0.3, -8.2, 0.1, -3.1, C.glassDark, 'glass')
    .box(9.2, 0.45, 3.4, -8.2, 4.1, -1.8, k.color, 'gloss');
  for (const px of [-12.2, -4.2]) k.cyl(0.16, 0.18, 4.0, px, 0.1, -0.4, C.white, 'metal', 8);
  k.sign(8.2, 1.75, -8.2, 4.55, -0.35);
  // Rooftop café parasols on front terrace edge
  umbrella(k, -14.2, 9.5, -5.2, k.color, C.white);
  umbrella(k, -2.2, 9.5, -5.2, C.yellow, C.white);

  // Resort Swimming Pool (front-left) with water slide!
  pool(k, -8.2, 6.8, 11.4, 9.6, 0.1);
  // Water slide tower & bright turquoise chute curving into pool
  k.cyl(0.14, 0.16, 4.6, -15.2, 0.1, 3.8, C.silver, 'metal', 8)
    .cyl(0.14, 0.16, 4.6, -13.8, 0.1, 3.8, C.silver, 'metal', 8)
    .box(1.9, 0.22, 1.9, -14.5, 4.5, 3.8, C.wood)
    .box(1.9, 0.85, 0.12, -14.5, 4.72, 2.9, C.silver, 'metal');
  // Slide ladder steps
  for (let s = 0; s < 6; s++) k.box(0.85, 0.12, 0.35, -14.5, 0.65 + s * 0.68, 2.3 + s * 0.22, C.steel, 'metal');
  // Curved slide chute segments
  const slidePts: [number, number, number][] = [
    [-14.3, 4.6, 4.2], [-13.2, 3.9, 5.6], [-11.8, 2.9, 6.2], [-10.7, 1.8, 5.7], [-9.9, 0.85, 4.8],
  ];
  for (let i = 0; i < slidePts.length - 1; i++) {
    k.rod(slidePts[i], slidePts[i + 1], 0.44, k.color, 'gloss', 10);
    if (i === 1 || i === 2) k.cyl(0.1, 0.12, slidePts[i][1] - 0.1, slidePts[i][0], 0.1, slidePts[i][2], C.silver, 'metal', 6);
  }
  // Loungers & umbrellas on the pool promenade
  lounger(k, -14.8, 0.1, 9.2, k.color, -Math.PI / 2);
  lounger(k, -14.8, 0.1, 12.2, C.yellow, -Math.PI / 2);
  umbrella(k, -14.8, 0.1, 10.7, k.color, C.white);
  umbrella(k, -1.6, 0.1, 3.4, C.red, C.white);
  umbrella(k, -1.6, 0.1, 8.2, C.yellow, C.white);

  // Full Tennis Court (front-right)
  court(k, 9.4, 7.8, 12.8, 10.6, C.grassDark);
  // Umpire chair beside the net
  k.box(0.8, 1.6, 0.8, 2.4, 0.1, 7.8, C.white).box(0.7, 0.7, 0.15, 2.4, 1.7, 7.45, k.color, 'gloss');
  person(k, 7.2, 0.15, 10.4, k.color, C.white, 0.1);
  person(k, 11.4, 0.15, 5.1, C.yellow, C.white, Math.PI);

  // Iconic Ferris Wheel (back-right, moving part 1!)
  ferrisWheel(k, 9.4, -8.2);

  // Central Animated Fountain Plaza (front-center, moving part 2!)
  fountain(k, -0.4, 0.1, 13.6);

  // Bobbing inflatable float in the resort pool (moving part 3!)
  k.move(-6.8, 0.46, 8.2, f => {
    f.add(new THREE.TorusGeometry(0.68, 0.24, 8, 16).rotateX(Math.PI / 2), C.yellow, 'gloss');
    f.ball(0.34, -2.1, 0.16, -2.0, C.red, 'gloss');
  }, (o, t) => {
    o.position.x = -6.8 + Math.sin(t * 0.65) * 1.1;
    o.position.z = 8.2 + Math.cos(t * 0.5) * 0.9;
    o.rotation.y = t * 0.45;
  });

  // Park details: benches, flowerbeds, happy staff & lush trees
  flowerbed(k, -10.5, 15.6, 6.2, 1.5, 0.1);
  flowerbed(k, 10.2, 15.6, 6.2, 1.5, 0.1);
  bench(k, -4.4, 0.1, 14.8, 0.4);
  bench(k, 3.6, 0.1, 14.8, -0.4);
  person(k, -2.6, 0.1, 12.2, k.color, C.dark, 0.7);
  person(k, 2.1, 0.1, 11.6, C.cyan, C.dark, -1.2);
  person(k, -0.2, 0.1, 5.2, C.red, C.dark, 0.2);
  person(k, 1.4, 0.1, 4.6, C.yellow, C.dark, -2.1);
  person(k, 5.4, 0.1, -2.4, C.green, C.dark, 0.9);
  for (const [tx, tz, ts] of [[-16.2, -16.0, 1.05], [-16.2, -2.2, 0.9], [-16.0, 15.5, 0.95], [1.4, -15.6, 1.0], [16.2, -15.6, 1.0], [16.4, -0.6, 0.85], [16.2, 15.4, 0.9]]) {
    k.tree(tx, tz, ts, 0.05);
  }
  return k.build();
}
