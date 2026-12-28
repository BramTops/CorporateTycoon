import { C, Kit, type Model } from '../kit';

function dock(k: Kit, x: number, z: number, truck: boolean) {
  k.box(5, 4.5, .5, x, .15, z, C.dark).box(4.3, 4, .3, x, .15, z + .3, C.steel);
  for (let i = 1; i < 8; i++) k.box(4.3, .07, .12, x, i * .5, z + .46, C.roof);
  k.box(5.5, .35, 1.8, x, 4.6, z + .7, k.color);
  for (const a of [-2.7, 2.7]) k.cyl(.16, .16, 1.3, x + a, .15, z + 1, C.yellow);
  if (!truck) return;
  k.box(3, 3, 5, x, 1, z + 3, C.cream).box(3.1, .6, 4.9, x, 2, z + 3, k.color);
  k.round(3, 2.7, 2.7, x, .75, z + 7, C.red).round(3.1, 1, 2.5, x, 2, z + 7.2, C.glassDark, .2, 'glass');
  k.box(3, .35, .3, x, .8, z + 8.4, C.steel);
  for (const s of [-1, 1]) {
    k.box(.55, .35, .2, x + s, 1.3, z + 8.35, C.warm, 'glow');
    for (const d of [1.5, 4.8, 7]) k.rod([x + s, .73, z + d], [x + 1.6 * s, .73, z + d], .58, C.black, 'matte', 12);
  }
}

export function factory(level: number, color: string): Model {
  const k = new Kit(color), n = level - 1, h = (n ? 5.6 : 5) + n * 1.5;
  k.box(34, .15, 34, 0, 0, 0, C.asphalt);
  if (!n) {
    k.box(15, 5, 14, -2, .15, -2, C.brick).gable(15, 3, 14, -2, 5.15, -2, C.roof, true);
    for (const s of [-1, 1]) {
      k.windows(7, 3, -2 + s * 7.5, 1.4, .9, s * Math.PI / 2, 4, 1);
      k.rod([-2, 8.15, 5.5], [-2 + s * 8, 5.15, 5.5], .18, C.cream);
    }
    k.windows(13, 3, -2, 1, -9, Math.PI, 5, 1);
    dock(k, -5, 5, false);
    k.box(2.5, 3.6, .3, 2, .15, 5, C.woodDark).windows(2, 1.6, 2, 1.8, 5.16, 0, 1, 1);
    for (const a of [-7.3, -2.7]) k.box(.13, .07, 10, a, .15, 11, C.paint);
    k.box(5, 1.4, .6, -2, 5.5, 5.25, C.dark).sign(5, 1.4, -2, 5.5, 5.65);
    for (const x of [8, 10, 12]) k.box(1.9, 2, 2, x, .15, 2, C.wood).box(.25, 2.1, 2.1, x, .15, 2, C.woodDark);
    k.tree(-13, -7, 1.4, .15).tree(12, -9, 1, .15);
  } else {
    const bays = Math.min(n + 1, 4), w = bays * 6, x = -14 + w / 2;
    k.box(w, h, 17, x, .15, -3.5, C.brick);
    for (let i = 0; i < bays; i++) {
      const a = -11 + i * 6;
      k.profile([[-3, 0], [3, 0], [3, 3]], 17, a, h + .15, -3.5, C.terracotta);
      k.profile([[-3, 0], [3, 3], [3, 3.4], [-3, .4]], 18, a, h + .15, -3.5, C.roof);
      k.windows(16, 2.4, a + 3, h + .5, -3.5, Math.PI / 2, 7, 1, { fill: .82, lit: 0 });
      k.windows(5, h - 1, a, 1, -12, Math.PI, 2, n + 1);
      dock(k, a, 5, i === 0 || (n > 2 && i === 2));
      k.box(.45, h, .55, a - 2.8, .2, 5, C.brickDark);
      for (const s of [-1, 1]) k.box(.13, .07, 10, a + s * 2, .15, 11, C.paint);
    }
    k.windows(16, h - 1, -14, 1, -3.5, -Math.PI / 2, 6, n + 1);
    k.box(10.2, 1.95, .45, x, h - 1.9, 5.16, C.dark).sign(10, 1.9, x, h - 1.85, 5.5);
    const b = -14 + w, height = 8 + n * 6;
    for (let i = 0; i < Math.min(n, 3); i++) {
      const a = b - 2 - i * 5, y = height - i * 3;
      k.cyl(1, 1.65, y, a, .15, -14, C.brickDark);
      for (const d of [2, 5]) k.cyl(1.3, 1.3, 1.4, a, y - d, -14, C.cream);
      k.cyl(1.25, 1.25, .6, a, y, -14, C.dark).smoke(a, y + .6, -14, 1.3);
    }
    for (let i = 0; i < Math.min(n, 3); i++) {
      const z = 2 - i * 6, y = h + i * 2;
      k.cyl(2.45, 2.45, y, b + 3, .15, z, C.silver, 'metal').dome(2.45, b + 3, y + .15, z, C.steel, 'metal', .48);
      for (const d of [1, y - 2]) k.cyl(2.55, 2.55, .6, b + 3, d, z, color);
      // Over the silo and down into the wall, under the roof windows
      k.rod([b + 3, y + 1, z], [b + 3, y + 1.8, z], .32, C.yellow).rod([b + 3, y + 1.8, z], [b + .4, y + 1.8, z], .32, C.yellow);
      k.rod([b + .4, y + 1.8, z], [b + .4, h - .6, z], .32, C.yellow).rod([b + .4, h - .6, z], [b - .3, h - .6, z], .32, C.yellow);
    }
    if (n < 3) {
      for (const a of [10, 13]) for (const z of [8, 11, 14]) {
        const height = a === 10 ? 2 : 4;
        k.box(2.8, height, 2.8, a, .15, z, C.wood);
        for (const d of [-.8, .8]) k.box(.16, height + .1, 2.95, a + d, .15, z, C.woodDark);
      }
      if (n === 1) k.tree(13, -12, 1.4, .15);
      k.tree(13, -7, 1.1, .15);
    }
    if (n > 2) for (const [z, y] of [[11.4, .15], [14.4, .15], [12.9, 3.05]]) k.box(2.8, 2.8, 2.8, 14, y, z, y > 1 ? C.wood : color).box(2.95, .2, 2.95, 14, y + 1.3, z, C.woodDark);
    if (n === 4) {
      for (const s of [-1, 1]) k.rod([s * 14.8, 11, 8], [s * 11, 14.8, 8], .3, C.dark);
      for (const a of [-15, 15]) k.box(1, 14.5, 1, a, .15, 8, C.yellow);
      k.box(32, 1.4, 1.6, 0, 14.5, 8, C.yellow);
      k.move(0, 14.5, 8, f => {
        f.box(3, 2, 2, 0, -.3, 0, C.dark).box(3, 2, 2, 0, -5, 0, C.wood);
        for (const a of [-1, 1]) f.box(.1, 4, .1, a, -3.2, 0, C.black);
      }, (o, t) => { o.position.x = 11 * Math.sin(t * .28); });
    }
  }
  if (n > 1) { // the wall fan would be hidden behind the silos
    const x = n > 2 ? 12.6 : 13, z = n > 2 ? 7.2 : -12;
    k.box(3.2, 3, 3.2, x, .15, z, C.steel).cyl(1.5, 1.5, .3, x, 3.15, z, C.dark, 'matte', 24);
    k.move(x, 3.5, z, f => f.box(2.6, .1, .4, 0, 0, 0, C.silver).box(.4, .1, 2.6, 0, 0, 0, C.silver), (o, t) => { o.rotation.y = t * 3; });
    return k.build();
  }
  const a = n ? -14 + 6 * Math.min(n + 1, 4) : 5.5;
  const vent = n ? -6.8 : -6;
  k.box(.4, 3, 3, a, 1, vent, C.dark);
  k.move(a + .35, 2.5, vent, f => {
    f.box(.2, .36, 2.6, 0, -.18, 0, C.silver).box(.18, 2.6, .36, 0, -1.3, 0, C.silver);
  }, (o, t) => { o.rotation.x = t * 3; });
  return k.build();
}
