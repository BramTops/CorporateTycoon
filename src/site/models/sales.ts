import { C, Kit, type Model } from '../kit';

function office(k: Kit, x: number, z: number, w: number, d: number, y: number, floors: number, tower = false) {
  const h = floors * 3.2;
  k.box(w, h, d, x, y, z, tower ? C.glassDark : C.cream, tower ? 'glass' : 'matte');
  const trim = { fill: tower ? .91 : .7, frame: tower ? C.dark : C.white, lit: .1 };
  for (const s of [-1, 1]) {
    k.windows(w - 1, h, x, y, z + s * d / 2, s > 0 ? 0 : Math.PI, Math.floor(w / 2.5), floors, trim);
    k.windows(d - 1, h, x + s * w / 2, y, z, s * Math.PI / 2, Math.floor(d / 2.5), floors, trim);
    for (const a of [-1, 1]) k.box(.65, h, .65, x + s * (w / 2 - .2), y, z + a * (d / 2 - .2), C.white);
  }
  for (let i = 1; i < floors; i++) k.box(w + .6, .22, d + .6, x, y + i * 3.2 - .1, z, C.silver);
  k.box(w + 1, .55, d + 1, x, y + h, z, C.white).box(w - .6, .25, d - .6, x, y + h + .55, z, C.roof);
  return y + h + .8;
}

export function sales(level: number, color: string): Model {
  const k = new Kit(color), w = level === 1 ? 18 : 28;
  k.box(34, .15, 34, 0, 0, 0, C.paving);
  const y = office(k, 0, -4, w, 18, .15, level === 1 ? 2 : 3);
  k.box(7, 6, 3, 0, .15, 6, C.glassDark, 'glass').box(8, .45, 4, 0, 6, 6, C.white);
  for (const x of [-3, 0, 3]) k.box(.28, 5.85, .3, x, .15, 7.55, C.silver);
  k.box(9, .4, 4, 0, 3.9, 8, C.dark).sign(7, 1.65, 0, 4.2, 9.9);
  for (const s of [-1, 1]) {
    k.box(.35, 3.75, .35, 4 * s, .15, 9.5, C.white);
    k.box(4, .45, 9, 7 * s, .15, 11, C.cream).box(3.6, .2, 8.6, 7 * s, .6, 11, C.grass);
    for (const z of [8.8, 13]) k.tree(7 * s, z, .95, .8);
    k.cyl(.1, .15, 8, 5.4 * s, .15, 14.8, C.steel);
    k.move(5.4 * s, 7.9, 14.8, f => f.box(2.6, 1.6, .1, 1.3, -1.6, 0, color).box(2.6, .2, .14, 1.3, -.5, 0, C.white),
      (o, t) => { o.rotation.y = Math.sin(t * 1.6 + s) * .28; });
    k.box(6.6, .08, 10, s * 13, .15, 12, C.asphalt);
    for (const x of [10, 13, 16]) k.box(.12, .06, 6, s * x, .23, 10, C.paint);
    for (const a of level > 1 ? [11.5, 14.5] : [11.5]) {
      const x = a * s;
      k.round(2.4, 1, 4.8, x, .52, 10, s < 0 ? C.red : C.white).round(2.1, .85, 2.9, x, 1.35, 9.8, C.glassDark, .4, 'glass');
      for (const z of [8.6, 11.4]) k.rod([x - 1.25, .65, z], [x + 1.25, .65, z], .42, C.black);
    }
  }
  if (level >= 2) {
    const top = office(k, -4, -5, 16, 14, y, [0, 0, 2, 5, 8][level], true);
    k.box(2, top - y - .3, 1, -9, y, 2.15, color).sign(5, 2, -4, top - 3.4, 2.4);
    if (level >= 3) {
      office(k, 8, -6, 8, 11, y, level === 3 ? 2 : 5, true);
      for (const x of [6.4, 9, 11.6]) k.box(1.8, .5, 1.8, x, y, 2.6, C.cream).tree(x, 2.6, .55, y + .5); // roof terrace
      k.cyl(2.5, 2.6, .55, 0, .15, 13.2, C.white, 'matte', 32).cyl(2.2, 2.2, .1, 0, .65, 13.2, C.water, 'gloss', 32).cyl(.9, 1.1, 1, 0, .7, 13.2, C.white).cyl(.8, .8, .1, 0, 1.65, 13.2, C.water, 'gloss').ball(.55, 0, 2.2, 13.2, color, 'gloss');
    }
    if (level === 4) {
      k.cyl(6, 6, .35, -4, top, -5, C.yellow).cyl(5.6, 5.6, .15, -4, top + .35, -5, C.asphalt);
      for (const x of [-6, -2]) k.box(.6, .08, 6, x, top + .5, -5, C.paint);
      k.box(4, .08, .6, -4, top + .5, -5, C.paint);
      for (const x of [-5, -3]) k.box(.2, .65, 4, x, top + .58, -5, C.dark);
      k.round(3, 2.5, 5, -4, top + 1, -5, color, 1).round(2.8, 1.8, 3, -4, top + 1.5, -3.7, C.glassDark, .8, 'glass');
      k.box(.55, .55, 5, -4, top + 2, -9, C.white).box(.3, 2, 1, -4, top + 2, -11, color);
      k.cyl(.18, .18, 1, -4, top + 3.4, -5, C.dark);
      k.move(-4, top + 4.4, -5, f => f.box(10, .12, .35, 0, 0, 0, C.black), (o, t) => { o.rotation.y = t * 5; });
    }
  }
  if (level < 3) for (const z of [-8, -4]) {
    const x = level === 1 ? 4 : 9;
    k.box(4, 1.4, 3, x, y, z, C.steel).cyl(1, 1, .2, x, y + 1.4, z, C.dark);
  }
  return k.build();
}
