import { C, Kit, type Model } from '../kit';

function drum(k: Kit, x: number, z: number, r: number, floors: number) {
  k.cyl(r, r, floors * 4, x, .15, z, C.glass, 'glass', 40);
  for (let i = 0; i <= floors; i++) k.cyl(r + .45, r + .45, 1, x, .15 + i * 4, z, C.white, 'matte', 40);
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10;
    k.box(.2, floors * 4, .35, x + r * Math.sin(a), .3, z + r * Math.cos(a), C.silver, 'matte', a);
  }
  const y = floors * 4 + 1.15;
  k.cyl(r - .2, r - .2, .35, x, y, z, k.color, 'gloss', 40);
  return y + .35;
}

export function lab(level: number, color: string): Model {
  const k = new Kit(color), x = level === 1 ? 0 : -5, r = level === 1 ? 7 : 9;
  k.box(34, .15, 34, 0, 0, 0, C.concrete);
  const y = drum(k, x, -4, r, [0, 1, 2, 4, 6][level]);
  k.dome(r - 1, x, y, -4, C.glassDark, 'glass', .5);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 6;
    for (let j = 0; j < 10; j++) {
      const point = (t: number): [number, number, number] => {
        const d = (r - 1) * Math.cos(t);
        return [x + d * Math.cos(a), y + (r - 1) * .5 * Math.sin(t), -4 + d * Math.sin(a)];
      };
      k.rod(point(j * Math.PI / 10), point((j + 1) * Math.PI / 10), .12, C.white);
    }
  }
  const z = r - 2;
  k.round(8, 4, 5, x, .15, z, C.white, .65).box(6, 3.4, .4, x, .15, z + 2.4, C.glassDark, 'glass');
  k.box(.2, 3.4, .25, x, .15, z + 2.65, C.silver).sign(6, 1.6, x, 3.1, z + 2.7);
  k.box(6, .08, 14.5 - z, x, .15, (19.5 + z) / 2, C.white);
  for (const s of [-1, 1]) {
    k.box(2.6, .4, 6, x + s * 5, .15, 13, C.white).box(2.25, .15, 5.6, x + s * 5, .55, 13, C.water, 'gloss');
    k.tree(x + s * 5.9, 9.2, .8, .15);
  }
  if (level > 1) {
    const h = level * 3;
    k.round(12, h, 14, 9, .15, -7, C.white, .9);
    for (let i = 0; i < level; i++) {
      k.round(12.3, 1.8, 14.3, 9, 1 + i * 3, -7, C.glass, .6, 'glass');
    }
    k.round(12.6, .7, 14.6, 9, h + .15, -7, C.white);
    if (level === 2) k.dome(4, 9, h + .85, -7, C.glassDark);
    else {
      const base = drum(k, 10, 6, 5, level - 2);
      k.dome(4.5, 10, base, 6, C.white, 'matte');
      k.rod([10, base + 2, 6], [14, base + 6, 9], 1, C.steel, 'metal');
      k.rod([14, base + 6, 9], [14.3, base + 6.3, 9.225], 1.2, C.glassDark, 'glass');
      for (const d of [-11, -4]) k.box(6, 2.4, 2, 9, h + .85, d, C.steel);
      k.rod([9, h + 3.85, -12], [9, h + 3.85, -2], 2.7, C.silver, 'metal', 24).rod([9, h + 3.85, -12.3], [9, h + 3.85, -11.8], 2.85, C.steel, 'matte', 24).rod([9, h + 3.85, -12.4], [9, h + 3.85, -12.3], 2.45, C.dark, 'matte', 24);
      k.rod([9, h + 3.85, -2], [9, h + 3.85, -1.5], 2.9, color, 'matte', 24);
      k.rod([9, h + 3.85, -1.5], [9, h + 3.85, -1.4], 2.5, C.dark, 'matte', 24);
      k.move(9, h + 3.85, -1.25, f => {
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 4;
          f.rod([-2.2 * Math.cos(a), -2.2 * Math.sin(a), 0], [2.2 * Math.cos(a), 2.2 * Math.sin(a), 0], .22, C.white);
        }
      }, (o, t) => { o.rotation.z = t * 2; });
    }
  }
  if (level === 4) {
    // Cantilevered observation deck and a glazed bridge to the telescope.
    k.cyl(11, 10, .8, x, 20.15, -4, C.white, 'matte', 40);
    k.cyl(10.6, 10.6, 2.8, x, 20.95, -4, C.glassDark, 'glass', 40);
    k.cyl(11, 11, .65, x, 23.6, -4, C.white, 'matte', 40);
    k.box(12, .5, 3.4, 1, 4.15, 4, C.white).box(12, 3.1, 3, 1, 4.65, 4, C.glass, 'glass').box(12, .45, 3.4, 1, 7.75, 4, C.white);
    for (const a of [1.5, 4]) k.cyl(.25, .25, 4, a, .15, 4, C.white);
    for (const a of [0, 2, 4, 6]) k.box(.2, 3.1, 3.2, a, 4.65, 4, C.silver);
  }
  const a = level < 3 ? 11 : x, b = level < 3 ? 4 : -4, base = level < 3 ? .15 : y + 3.7;
  k.cyl(.75, 1.6, 3, a, base, b, C.white).cyl(1, 1, .6, a, base + 3, b, color);
  k.move(a, base + 3.6, b, f => {
    f.lathe([[0, 0], [1.8, .45], [3.6, 1.8], [3.6, 2.1], [1.8, .75], [0, .35]], 0, 0, 0, C.white);
    for (const s of [-1, 1]) f.rod([s * 3.4, 1.9, 0], [0, 3.6, 0], .09, C.steel);
    f.ball(.45, 0, 3.6, 0, color);
  }, (o, t) => { o.rotation.set(.55, t * .38, 0, 'YXZ'); });
  return k.build();
}
