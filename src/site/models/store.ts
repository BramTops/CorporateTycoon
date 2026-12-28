import * as THREE from 'three';
import { C, Kit, type Model } from '../kit';

function person(k: Kit, x: number, y: number, z: number, shirt: string, bag: string, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(0.2, 0.72, 0.22, x - 0.14 * c, y, z + 0.14 * s, C.dark, 'matte', ry)
    .box(0.2, 0.72, 0.22, x + 0.14 * c, y, z - 0.14 * s, C.dark, 'matte', ry)
    .box(0.54, 0.68, 0.28, x, y + 0.72, z, shirt, 'matte', ry)
    .cyl(0.17, 0.17, 0.34, x, y + 1.42, z, C.skin, 'matte', 8);
  // Shopping bag in hand
  k.box(0.26, 0.44, 0.32, x + 0.42 * c, y + 0.45, z - 0.42 * s, bag, 'gloss', ry);
}

function stripedAwning(k: Kit, x: number, y: number, z: number, w: number, d: number, stripes: number, ry = 0) {
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const sx = -w / 2 + (i + 0.5) * sw;
    const g = new THREE.BoxGeometry(sw - 0.02, 0.14, d).rotateX(0.32).translate(sx, 0, d / 2).rotateY(ry).translate(x, y, z);
    k.add(g, i % 2 === 0 ? k.color : C.white, i % 2 === 0 ? 'gloss' : 'matte');
    // Scalloped front valence drop
    const v = new THREE.BoxGeometry(sw - 0.02, 0.34, 0.08).translate(sx, -d * 0.16 - 0.18, d * 0.96).rotateY(ry).translate(x, y, z);
    k.add(v, i % 2 === 0 ? k.color : C.white, i % 2 === 0 ? 'gloss' : 'matte');
  }
}

function cartCorral(k: Kit, x: number, y: number, z: number, count: number, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry), put = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  // Open steel shelter frame
  for (const [lx, lz] of [[-1.1, -1.6], [1.1, -1.6], [-1.1, 1.6], [1.1, 1.6]]) {
    const [px, pz] = put(lx, lz);
    k.cyl(0.06, 0.06, 1.8, px, y, pz, C.steel, 'metal', 6);
  }
  k.box(2.4, 0.12, 3.4, x, y + 1.8, z, k.color, 'gloss', ry);
  k.box(0.08, 0.08, 3.2, ...put(-1.1, 0).slice(0, 1) as [number], y + 0.9, put(-1.1, 0)[1], C.silver, 'metal', ry);
  k.box(0.08, 0.08, 3.2, put(1.1, 0)[0], y + 0.9, put(1.1, 0)[1], C.silver, 'metal', ry);
  // Nested metallic shopping carts
  for (let i = 0; i < count; i++) {
    const [cx, cz] = put(0, -1.05 + i * 0.56);
    k.box(0.76, 0.52, 0.72, cx, y + 0.34, cz, C.silver, 'metal', ry)
      .box(0.78, 0.1, 0.1, cx + 0.34 * s, y + 0.94, cz + 0.34 * c, k.color, 'gloss', ry)
      .box(0.68, 0.12, 0.65, cx, y + 0.12, cz, C.dark, 'matte', ry);
  }
}

function car(k: Kit, x: number, y: number, z: number, col: string, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.round(2.1, 0.78, 4.1, x, y + 0.28, z, col, 0.2, 'gloss', ry)
    .round(1.82, 0.66, 2.05, x - 0.18 * s, y + 1.0, z - 0.18 * c, C.glassDark, 0.16, 'glass', ry);
  // Roof cap on cabin
  k.box(1.66, 0.12, 1.65, x - 0.18 * s, y + 1.62, z - 0.18 * c, col, 'gloss', ry);
  for (const [lx, lz] of [[-0.95, 1.25], [0.95, 1.25], [-0.95, -1.25], [0.95, -1.25]]) {
    k.add(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10).rotateZ(Math.PI / 2).rotateY(ry).translate(x + lx * c + lz * s, y + 0.32, z - lx * s + lz * c), C.black);
  }
}

function displayStall(k: Kit, x: number, y: number, z: number, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(2.4, 0.86, 1.1, x, y, z, C.wood, 'matte', ry);
  // Colourful stacked boxes / produce displays on table
  const cols = [k.color, C.yellow, C.red, C.green, C.white];
  for (let i = 0; i < 4; i++) {
    const lx = -0.82 + i * 0.55;
    k.box(0.42, 0.34 + (i % 2) * 0.14, 0.44, x + lx * c, y + 0.86, z - lx * s, cols[i % cols.length], 'gloss', ry);
  }
  k.box(0.5, 0.28, 0.36, x - 0.2 * s, y + 1.24, z - 0.2 * c, cols[4], 'gloss', ry);
}

function planter(k: Kit, x: number, y: number, z: number, s = 1) {
  k.box(1.6 * s, 0.62, 1.6 * s, x, y, z, C.stone)
    .box(1.25 * s, 0.2, 1.25 * s, x, y + 0.52, z, C.soil)
    .add(new THREE.IcosahedronGeometry(0.75 * s, 1).translate(x, y + 1.15, z), C.leaf);
}

/** Company Store: 1 Company Store, 2 Company Mall. */
export function store(level: number, color: string): Model {
  const k = new Kit(color);

  if (level <= 1) {
    // Base paving (top 0.05) + raised sidewalk around shop (top 0.10) + parking asphalt bay (top 0.10)
    k.box(36, 0.05, 36, 0, 0, 0, C.grass)
      .box(34, 0.05, 34, 0, 0.05, 0, C.paving)
      .box(25, 0.05, 22, -4, 0.1, -2.5, C.white)
      .box(8.75, 0.08, 18, 12.87, 0.05, 7, C.asphalt);
    // Parking bay white stripes (top 0.15 -> offset +0.05 above asphalt)
    for (let i = 0; i < 4; i++) k.box(4.6, 0.07, 0.18, 13.6, 0.1, 0.2 + i * 4.4, C.paint);

    // Main Company Store building (warm cream + terracotta brick trim, ~7.6 m + sign parapet ~9.2 m)
    k.round(21, 6.8, 15, -4, 0.15, -4.5, C.cream, 0.25)
      .box(21.4, 1.1, 15.4, -4, 0.15, -4.5, C.brick) // brick base plinth
      .box(21.6, 0.55, 15.6, -4, 6.9, -4.5, C.white)
      .box(20.4, 0.3, 14.4, -4, 7.45, -4.5, C.roofLight);
    // Raised central architectural pediment/fascia for sign
    k.round(11.6, 2.5, 1.4, -4, 7.1, 2.55, C.cream, 0.18)
      .box(12.1, 0.35, 1.7, -4, 9.55, 2.55, k.color, 'gloss');
    k.sign(9.4, 1.85, -4, 7.4, 3.45);

    // Recessed glowing storefront windows & grand entrance across +z
    k.box(4.2, 3.4, 0.4, -4, 0.15, 3.05, C.dark)
      .box(3.4, 3.0, 0.3, -4, 0.15, 3.3, C.glassDark, 'glass');
    // Left & right big display windows with bright warm showcase trim
    for (const wx of [-10.2, 2.2]) {
      k.box(6.6, 3.1, 0.24, wx, 1.25, 3.05, C.white)
        .box(6.0, 2.6, 0.2, wx, 1.5, 3.16, C.glass, 'glass')
        .box(5.6, 0.22, 0.45, wx, 1.22, 3.32, C.warm, 'glow');
    }
    // Striped awnings along the whole front & wrapping right corner!
    stripedAwning(k, -10.2, 4.75, 3.1, 7.0, 2.2, 7, 0);
    stripedAwning(k, 2.2, 4.75, 3.1, 7.0, 2.2, 7, 0);
    k.box(4.8, 0.28, 2.4, -4, 4.35, 4.2, k.color, 'gloss');
    // Side & rear windows + rear service dock (finished back!)
    k.windows(11, 2.4, 6.5, 3.8, -4.5, Math.PI / 2, 4, 1, { frame: C.white, lit: 0.25 })
      .windows(11, 2.4, -14.5, 3.8, -4.5, -Math.PI / 2, 4, 1, { frame: C.white })
      .windows(9, 2.4, -8.5, 3.8, -12.0, Math.PI, 3, 1, { frame: C.white });
    // Rear loading dock with roll-up door & stacked delivery crates
    k.box(4.6, 3.2, 0.35, 1.8, 0.15, -12.05, C.steel, 'metal')
      .box(5.2, 0.85, 2.2, 1.8, 0.15, -13.1, C.concrete)
      .box(1.1, 0.9, 1.1, 0.4, 1.0, -13.1, C.wood)
      .box(0.95, 0.85, 0.95, 1.7, 1.0, -13.3, C.terracotta)
      .box(0.8, 0.7, 0.8, 0.8, 1.9, -13.15, C.woodDark);
    // Rooftop HVAC & skylights
    k.box(3.4, 1.2, 2.4, -9.5, 7.75, -7.2, C.steel, 'metal')
      .box(4.6, 0.3, 2.2, -1.5, 7.75, -6.5, C.glass, 'glass');

    // Outdoor merchandise displays, shopping cart corral, parked cars, shoppers & street totem
    displayStall(k, -10.2, 0.15, 5.1, 0);
    displayStall(k, 2.2, 0.15, 5.1, 0);
    cartCorral(k, 5.4, 0.15, 11.2, 4, 0);
    car(k, 13.4, 0.1, 2.4, C.red, -Math.PI / 2);
    car(k, 13.4, 0.1, 11.2, C.white, -Math.PI / 2);

    // Street-side brand totem pylon (front-left) with spinning logo topper (moving part 1)
    k.box(1.5, 4.4, 0.65, -14.2, 0.1, 13.2, C.dark)
      .box(1.2, 3.2, 0.72, -14.2, 0.8, 13.2, k.color, 'gloss');
    k.move(-14.2, 5.5, 13.2, t => {
      t.round(1.35, 1.35, 1.35, 0, -0.68, 0, k.color, 0.15, 'gloss');
      t.box(1.48, 0.36, 0.36, 0, -0.18, 0, C.white, 'glow').box(0.36, 0.36, 1.48, 0, -0.18, 0, C.white, 'glow');
    }, (o, t) => { o.rotation.y = t * 0.75; });

    // Gently waving promo banners on front parapet (moving part 2)
    k.move(-13.8, 7.6, 3.2, f => {
      f.cyl(0.08, 0.1, 2.6, 0, -0.2, 0, C.silver, 'metal', 6)
        .box(1.6, 0.9, 0.08, 0.88, 1.3, 0, k.color, 'gloss');
    }, (o, t) => { o.rotation.y = Math.sin(t * 1.6) * 0.25; });

    // Planters, trees & happy shoppers
    planter(k, -7.2, 0.15, 5.6, 0.9);
    planter(k, -0.8, 0.15, 5.6, 0.9);
    person(k, -5.2, 0.15, 7.6, C.cyan, k.color, 0.3);
    person(k, -2.5, 0.15, 8.9, C.yellow, C.red, -0.8);
    person(k, 2.8, 0.15, 8.2, C.green, k.color, 1.9);
    for (const [tx, tz] of [[-15.8, -14.6], [-15.8, 6.2], [15.4, -14.5], [-10.5, 14.5]]) k.tree(tx, tz, 0.85, 0.1);
    return k.build();
  }

  // Level 2 — Company Mall: grand two-storey multi-wing mall with soaring vaulted glass atrium (~18 m)!
  k.box(36, 0.05, 36, 0, 0, 0, C.grass)
    .box(35, 0.05, 35, 0, 0.05, 0, C.paving)
    .box(26, 0.05, 11, 0, 0.1, 12, C.white); // grand tiled entrance plaza

  // Left & Right 2-Storey Retail Wings (warm cream + stone cornice + terracotta accents, height 10.6 m)
  for (const sx of [-1, 1]) {
    const wx = sx * 10.2;
    k.round(11.6, 10.2, 21.5, wx, 0.1, -4.2, C.cream, 0.26)
      .box(12.0, 1.0, 21.9, wx, 0.1, -4.2, C.stone)
      .box(12.2, 0.55, 22.1, wx, 10.25, -4.2, C.white)
      .box(11.2, 0.35, 21.1, wx, 10.8, -4.2, C.roofLight);
    // Front display windows + second-floor rhythmic windows
    k.box(9.2, 3.2, 0.25, wx, 1.2, 6.62, C.white)
      .box(8.6, 2.7, 0.2, wx, 1.45, 6.72, C.glass, 'glass');
    stripedAwning(k, wx, 4.95, 6.65, 9.6, 2.1, 8, 0);
    k.windows(9.6, 3.6, wx, 5.8, 6.6, 0, 4, 1, { frame: C.white, lit: 0.3 });
    // Outer side facades (finished + striped ground awnings!)
    const ox = sx * 16.0;
    k.windows(18, 3.6, ox, 5.8, -4.2, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 6, 1, { frame: C.white, lit: 0.25 });
    k.windows(16, 2.8, ox, 1.6, -4.2, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 5, 1, { frame: C.dark, glass: C.glassDark });
    stripedAwning(k, ox, 4.85, -4.2, 16.4, 1.5, 12, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
    // Back facades finished
    k.windows(9.6, 7.6, wx, 1.8, -14.95, Math.PI, 4, 2, { frame: C.white, lit: 0.15 });
    // Rooftop skylight pyramids & terraces
    k.box(5.6, 0.45, 10.5, wx, 11.15, -4.2, C.white)
      .box(4.8, 0.4, 9.6, wx, 11.55, -4.2, C.glass, 'glass');
  }

  // Soaring Central Glass Atrium Hall (connecting wings, arched barrel-vault roof up to 17.5 m!)
  k.box(9.6, 12.2, 23.2, 0, 0.1, -4.0, C.white)
    .box(8.8, 11.4, 23.6, 0, 0.6, -4.0, C.glass, 'glass');
  // Barrel-vault glass roof spanning front-to-back
  k.add(new THREE.CylinderGeometry(4.8, 4.8, 23.8, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 12.2, -4.0), C.glass, 'glass');
  // Crisp structural white arch ribs along the vault + front/back arch mullions
  for (let i = 0; i < 7; i++) {
    const az = -15.6 + i * 3.86;
    k.add(new THREE.TorusGeometry(4.88, 0.22, 8, 24, Math.PI).translate(0, 12.2, az), C.white, 'metal');
  }
  // Horizontal transom ribs across the front & back glazed curtain walls
  for (const tz of [7.85, -15.85]) {
    for (const ty of [4.8, 8.6, 12.2]) k.box(9.4, 0.28, 0.34, 0, ty, tz, C.white, 'metal');
    for (const tx of [-2.4, 2.4]) k.box(0.24, 11.6, 0.32, tx, 0.6, tz, C.white, 'metal');
  }
  // Grand Entrance Canopy & Overhanging Company Sign perched cleanly on canopy front
  k.box(10.6, 0.55, 4.2, 0, 4.8, 9.6, k.color, 'gloss')
    .box(10.2, 0.25, 3.8, 0, 4.55, 9.6, C.warm, 'glow');
  for (const px of [-4.6, 4.6]) k.cyl(0.22, 0.26, 4.7, px, 0.1, 11.2, C.white, 'metal', 10);
  k.sign(9.6, 2.0, 0, 5.35, 11.45);

  // Open Revolving Entrance Door / Showcase Carousel under the canopy (moving part 1)
  k.move(0, 0.15, 8.6, d => {
    d.cyl(1.9, 1.9, 0.12, 0, 0, 0, C.silver, 'metal', 16)
      .cyl(1.9, 1.9, 0.14, 0, 3.4, 0, C.silver, 'metal', 16)
      .cyl(0.16, 0.16, 3.4, 0, 0.1, 0, C.silver, 'metal', 8);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      d.add(new THREE.BoxGeometry(1.72, 3.2, 0.08).translate(0.86, 1.7, 0).rotateY(a), C.glass, 'glass');
      d.add(new THREE.BoxGeometry(1.76, 0.14, 0.12).translate(0.88, 1.7, 0).rotateY(a), k.color, 'gloss');
    }
  }, (o, t) => { o.rotation.y = t * 0.65; });

  // Landmark Mall Beacon Tower on the atrium crown (moving part 2, reaches ~19.5 m)
  k.cyl(0.32, 0.45, 2.0, 0, 16.8, 5.4, C.silver, 'metal', 10);
  k.move(0, 18.6, 5.4, b => {
    b.add(new THREE.OctahedronGeometry(1.15, 0), k.color, 'gloss');
    b.add(new THREE.TorusGeometry(1.45, 0.1, 6, 18).rotateX(Math.PI / 2), C.white, 'glow');
  }, (o, t) => { o.rotation.y = t * 0.85; });

  // Waving festive mall flags on both sides of the front plaza (moving part 3)
  for (const fx of [-12.5, 12.5]) {
    k.cyl(0.09, 0.12, 6.2, fx, 0.1, 15.8, C.silver, 'metal', 8);
    k.move(fx, 5.1, 15.8, f => {
      f.box(2.1, 1.1, 0.08, 1.1, 0, 0, k.color, 'gloss');
    }, (o, t) => { o.rotation.y = Math.sin(t * 1.6 + fx) * 0.25; });
  }

  // Rear service dock & delivery crates
  k.box(5.6, 0.75, 2.0, 0, 0.1, -16.4, C.concrete)
    .box(1.2, 0.9, 1.0, -1.6, 0.85, -16.4, C.wood)
    .box(1.0, 0.85, 1.0, 1.4, 0.85, -16.4, C.terracotta);

  // Forecourt retail kiosks, cart corral, planters, trees & bustling shoppers
  displayStall(k, -9.8, 0.15, 10.6, 0);
  displayStall(k, 9.8, 0.15, 10.6, 0);
  cartCorral(k, 14.5, 0.1, 12.2, 4, -Math.PI / 2);
  planter(k, -6.2, 0.15, 14.2, 1.05);
  planter(k, 6.2, 0.15, 14.2, 1.05);
  planter(k, -14.8, 0.15, 9.2, 0.9);
  person(k, -3.6, 0.15, 12.8, C.red, k.color, 0.4);
  person(k, 3.8, 0.15, 13.4, C.cyan, C.yellow, -0.7);
  person(k, -8.4, 0.15, 13.8, C.yellow, k.color, 1.2);
  person(k, 8.2, 0.15, 13.0, C.green, C.white, -1.4);
  person(k, 0.6, 0.15, 15.4, k.color, C.white, 0.1);
  for (const [tx, tz] of [[-16.4, 15.6], [-16.4, -15.8], [16.4, -15.8], [16.4, 16.0]]) k.tree(tx, tz, 0.88, 0.1);
  return k.build();
}
