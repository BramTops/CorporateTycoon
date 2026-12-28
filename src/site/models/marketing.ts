import { C, Kit, type Model } from '../kit';

function screen(k: Kit, x: number, y: number, z: number, s: number) {
  k.round(16 * s, 9 * s, 1, x, y, z, C.dark, .45);
  k.box(15 * s, 8 * s, .2, x, y + .5 * s, z + .55, '#ff7761', 'glow');
  k.rod([x + 3 * s, y + 5.3 * s, z + .65], [x + 3 * s, y + 5.3 * s, z + .77], 2.4 * s, C.yellow, 'glow', 32);
  k.profile([[-7.5*s, 0], [-7.5*s, 2*s], [-3*s, 5.6*s], [3*s, 0]], .15, x, y + .5*s, z + .85, '#803977');
  k.profile([[-7.5*s, 0], [s, 3*s], [4*s, 2*s], [7.5*s, 4*s], [7.5*s, 0]], .15, x, y + .5*s, z + 1.05, '#304571');
  for (const a of [-5, 5]) k.box(.55, 8.1*s, .5, x + a*s, y + .3*s, z - .55, C.steel);
}

export function marketing(level: number, color: string): Model {
  const k = new Kit(color), h = level * 3.5, x = level === 1 ? 0 : -4;
  k.box(34, .15, 34, 0, 0, 0, C.paving);
  k.round(18, h - .15, 17, x, .15, -3, C.cream, .8);
  for (let i = 0; i < level; i++) {
    k.round(18.3, 2.3, 17.4, x, .85 + 3.5 * i, -3, C.glassDark, .85, 'glass');
    k.round(18.6, .5, 18, x, 3.15 + 3.5 * i, -3, i % 2 && i < level - 1 ? color : C.white);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.box(.3, h, .4, x - 7.5 + 3*i, .15, -3 + s*8.7, C.white);
    k.tree(x + 8*s, 12, 1, .15);
  }
  k.round(9, 3.6, 4, x, .15, 7, C.glass, .6, 'glass');
  k.round(11, .65, 6, x, 3.6, 7, C.yellow).sign(7, 1.65, x, 3.4, 10.1);
  for (const a of [-4, 0, 4]) k.box(.3, 3.45, .35, x + a, .15, 9, C.dark);
  for (let i = 0; i < 6; i++) k.box(7, .07, .8, x, .15, 10 + i * 1.2, i % 2 ? C.white : color);
  const s = .54 + (level - 1) * .14;
  for (const a of [-5, 5]) k.box(.55, 1.5, .5, x + a*s, h + .15, 3.45, C.steel);
  screen(k, x, h + 1.65, 4, s);
  if (level > 1) {
    const roof = h * .75 + .15;
    k.round(9.4, roof - .15, 21, 10.3, .15, -2, '#c65443', .7);
    k.round(9.6, .6, 21.6, 10.3, roof, -2, C.white);
    if (level > 2) k.windows(7.4, roof - 5, 10.3, 4.6, 8.5, 0, 3, level - 2);
    if (level === 4) { // broadcast studio
      k.round(8.6, 4, 7.4, 10.3, roof + .6, 4.4, C.glassDark, .5, 'glass').round(9, .5, 7.8, 10.3, roof + 4.6, 4.4, C.yellow);
      for (const a of [-4, 0, 4]) k.box(.3, 4, .3, 10.3 + a, roof + .6, 8.05, C.white);
      k.lathe([[0, 0], [1.2, .3], [2.2, 1.1], [2.2, 1.3], [1.2, .5], [0, .2]], 12, roof + 6, 2.6, C.white).cyl(.3, .6, 1, 12, roof + 5.1, 2.6, C.steel).rod([12, roof + 6.2, 2.6], [12, roof + 8, 2.6], .1, C.red);
    }
    k.box(8, 4, .45, 10, .15, 8.5, C.dark).sign(6, 2, 10, 2, 8.85);
    for (let i = 0; i < 7; i++) k.box(.5, roof - 1, 1, 15, .55, -11 + i * 3, [C.yellow, '#ff7864', color][i % 3]);
    k.windows(8, roof - 1, 10, .6, -12.5, Math.PI, 3, level - 1);
    const mast = level * 4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      k.rod([10 + a*2, roof + .6, -6 + b*2], [10, roof + mast, -6], .21, C.red);
      for (let i = 0; i < 4; i++) {
        const d = 2 - i * .5;
        k.rod([10 + a*d, roof + .6 + i*(mast-.6)/4, -6 + b*d], [10 - a*(d-.5), roof + .6 + (i+1)*(mast-.6)/4, -6 + b*(d-.5)], .12, C.white);
      }
    }
    k.cyl(.16, .28, 4, 10, roof + mast, -6, C.red).ball(.46, 10, roof + mast + 4, -6, C.red, 'glow');
  }
  if (level >= 3) {
    const top = h + level * 4 + .95;
    k.cyl(5, 5, level * 4 + .8, -7, h + .15, -5, '#713563', 'matte', 32);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.box(.22, level * 4, .35, -7 + 5.2 * Math.sin(a), h + .5, -5 + 5.2 * Math.cos(a), C.white, 'matte', a); }
    for (let i = 0; i < level; i++) k.cyl(5.2, 5.2, 1.7, -7, h + 1 + i*4, -5, C.glass, 'glass', 32);
    k.cyl(5.5, 5.5, .55, -7, top, -5, C.white, 'matte', 32).cyl(5.25, 5.25, .25, -7, top + .55, -5, color, 'matte', 32).cyl(4.7, 4.7, .1, -7, top + .8, -5, C.roof, 'matte', 32);
    if (level === 4) {
      k.move(-7, top + .9, -5, f => {
        f.cyl(.4, .4, 3, 0, 0, 0, C.dark);
        for (const a of [0, Math.PI]) f.sign(9, 4, 0, 1, a ? -.21 : .21, a);
      }, (o, t) => { o.rotation.y = t * .45; });
    }
  }
  // Spotlight: in front on the wing, where the billboard does not hide it
  const [lx, ly, lz] = level === 1 ? [x + 5, h + .15, -4] : level === 4 ? [8.6, h * .75 + 5.25, 5.6] : [10.3, h * .75 + .75, 4.5];
  k.cyl(1, 1.4, 1, lx, ly, lz, C.steel);
  k.move(lx, ly + 1, lz, f => {
    f.cyl(.35, .45, .8, 0, 0, 0, C.dark);
    f.rod([0, .6, -1], [0, 1.6, 1], 1, C.dark, 'matte', 16);
    f.rod([0, 1.6, 1], [0, 1.7, 1.2], .85, C.warm, 'glow', 16);
  }, (o, t) => { o.rotation.y = Math.sin(t * .65) * 1.2; });
  return k.build();
}
