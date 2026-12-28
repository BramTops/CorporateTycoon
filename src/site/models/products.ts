import * as THREE from 'three';
import type { IndustryId } from '../../sim/data';
import { C, Kit, random, type Finish, type Model } from '../kit';

const pi = Math.PI;
const sides = [-1, 1];

// Cross sections along x, given as bottom, top and half-width after each x.
function shell(k: Kit, rows: [number, number, number, number][], color: string, f: Finish, power = 1, z = 0) {
  const pos = [], indices = [];
  const curve = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  for (const [x, low, high, width] of rows) {
    for (let i = 0; i < 32; i++) {
      const a = i * pi / 16, n = pos.length / 3, m = i === 31 ? n - 31 : n + 1;
      pos.push(x, (high + low + (high - low) * curve(Math.cos(a))) / 2, z + width * curve(Math.sin(a)));
      if (n >= 32) indices.push(n - 32, m - 32, n, n, m - 32, m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  k.add(g, color, f);
}

function wheel(k: Kit, x: number, z: number, r: number, spokes: number) {
  const s = Math.sign(z), d = r * (spokes === 14 ? .19 : .32);
  const disc = (radius: number, depth: number, color: string, finish: Finish) =>
    k.rod([x,r,z-s*depth], [x,r,z+s*depth], radius*r, color, finish, 32);
  disc(.87, d*.82, C.black, 'matte');
  for (const side of sides) {
    k.add(new THREE.TorusGeometry(.8*r, .2*r, 10, 32).translate(x,r,z+side*(d-.18*r)), C.black);
  }
  disc(.71, d*.87, C.silver, 'metal');
  disc(.61, d*.92, C.dark, 'metal');
  for (let i = 0; i < spokes; i++) {
    const a = 2*pi*i/spokes;
    k.add(new THREE.BoxGeometry(.61*r, r*(spokes === 14 ? .043 : .15), .065)
      .translate(.32*r,0,0).rotateZ(a).translate(x,r,z+s*d), C.silver, 'metal');
  }
  disc(.22, d+.065, k.color, 'gloss');
  disc(.12, d+.095, C.silver, 'metal');
}

function cars(k: Kit, gen: number) {
  const c = k.color, ev = gen === 2;
  if (!gen) {
    k.round(8.4,.48,3.2,0,.79,0,C.black,.15);
    k.round(4.6,1.56,3.42,-1.69,1.17,0,c,.29,'gloss');
    k.round(3.66,1.65,2.38,2.28,1.16,0,c,.27,'gloss');
    k.round(4.26,1.76,3.13,-1.57,2.63,0,C.glassDark,.19,'glass');
    k.round(4.86,.42,3.67,-1.59,4.23,0,C.black,.19);
    k.round(.35,1.98,2.35,4.06,1,0,C.silver,.14,'metal');
    k.box(.1,1.62,2,4.23,1.19,0,C.black);
    for (let i = -6; i <= 6; i++) k.box(.07,1.54,.045,4.31,1.22,i*.145,C.steel,'metal');
    k.box(.54,.22,4.4,4.32,.86,0,C.silver,'metal');
    k.box(.42,.22,3.8,-4.32,.86,0,C.silver,'metal');
    k.add(new THREE.TorusGeometry(.68,.18,10,24).rotateY(pi/2).translate(-4.2,2.05,0),C.black).rod([-4.05,2.05,0],[-4.25,2.05,0],.5,C.silver,'metal',24);
    for (const s of sides) {
      k.round(.16,.26,.26,-4.05,1.5,s*1.4,C.red,.05,'glow');
      for (const x of [-3.61,-1.67,.47]) k.round(.2,1.79,.24,x,2.59,s*1.52,c,.07,'gloss');
      for (const x of [-3.1,3.1]) {
        wheel(k,x,s*1.87,1,14);
        k.add(new THREE.TorusGeometry(1.13,.1,8,24,pi).scale(1,1,4.8).translate(x,1,s*1.81),C.black,'gloss');
        if (x<0) k.box(.43,.11,.12,-1.23,2.34,s*1.73,C.silver,'metal');
      }
      k.round(4.4,.18,.96,0,.85,s*1.8,C.dark,.08);
      for (let i = 0; i < 6; i++) k.box(.07,.68,.07,2.4+i*.19,1.82,s*1.19,C.dark);
      k.rod([3.89,1.93,s*1.06],[3.89,1.93,s*1.52],.1,C.silver,'metal');
      k.rod([3.68,1.93,s*1.52],[4.32,1.93,s*1.52],.39,C.silver,'metal',24);
      k.rod([4.3,1.93,s*1.52],[4.39,1.93,s*1.52],.31,C.warm,'glow',24);
    }
    return;
  }
  const trim = ev ? C.black : C.silver;
  shell(k,ev ? [[-4.9,1,1,0],[-4.8,.56,1.76,1.65],[-4,.4,2.01,2],[-3,.38,2.12,2.12],[0,.38,1.68,1.92],[2.94,.39,2.02,2.18],[4.62,.45,1.28,1.83],[4.94,.65,1.07,1.53],[5,.82,.82,0]]
    : [[-4.9,1.3,1.3,0],[-4.72,.76,1.92,1.64],[-4,.56,2.13,1.87],[-3,.54,2.23,1.96],[0,.51,2,1.86],[3,.54,2.09,1.96],[4.58,.7,1.88,1.76],[4.76,.91,1.68,1.59],[4.8,1.2,1.2,0]],c,'gloss',.47);
  const y = ev ? 1.49 : 1.83, roof = ev ? 2.85 : 3.48;
  shell(k,[[-3.72,y,y,0],[-3.19,y,y+.55,1.49],[-1.59,y,roof-.09,1.64],[-.96,y,roof,1.66],[.22,y,roof-.07,1.61],[2.34,y,y+.21,1.46],[2.49,y,y,0]],C.glassDark,'glass',.65);
  shell(k,[[-2.58,y+.2,roof-.56,.91],[-1.61,roof-.39,roof,1.21],[-.96,roof-.31,roof+.09,1.29],[.24,roof-.29,roof,1.19],[.48,roof-.24,roof-.14,1.08]],c,'gloss',.6);
  k.round(.52,.22,3.82,4.62,ev?.48:.75,0,trim,.1,'metal');
  k.round(.46,.21,3.77,-4.75,.74,0,trim,.09,'metal');
  k.round(.21,.42,2.48,4.74,ev?.56:1.13,0,C.black,.1);
  for (const s of sides) {
    for (const x of [-3,3]) {
      wheel(k,x,s*(ev&&x>0?1.76:1.9),ev?(x>0?.84:.94):.89,ev?5:8);
      if (ev) k.add(new THREE.TorusGeometry(1,.08,8,20,pi).scale(1,1,1.4).scale(x>0?.88:1,x>0?.88:1,1).translate(x,x>0?.84:.94,s*(x>0?1.93:2.06)),C.black);
    }
    k.rod([.29,roof-.1,s*1.22],[2.27,y+.16,s*1.58],.075,c,'gloss');
    k.round(.5,.09,.11,-.52,y-.25,s*1.86,trim,.04,'metal');
    k.round(4.57,.14,.32,0,.55,s*1.79,trim,.06,'metal');
    k.rod([1.13,y+.22,s*1.45],[1.13,y+.34,s*2],.062,C.black);
    k.round(.45,.23,.47,1.13,y+.26,s*2,c,.11,'gloss');
    k.round(.21,.19,ev?1.69:.74,-4.8,1.35,s*.92,C.red,.08,'glow');
    if (ev) {
      k.rod([4.91,1.03,s*.45],[4.47,1.26,s*1.72],.085,C.cyan,'glow');
      k.profile([[-2,.66],[-1.59,1.49],[-.78,1.43]],.13,0,0,s*1.95,C.black);
    } else {
      k.rod([4.39,1.48,s*1.4],[4.79,1.48,s*1.4],.34,C.silver,'metal',24);
      k.rod([4.76,1.48,s*1.4],[4.84,1.48,s*1.4],.27,C.warm,'glow',24);
      k.rod([-4.48,1.31,s*1.81],[4.46,1.31,s*1.81],.043,C.silver,'metal');
    }
  }
}

function aircraft(k: Kit, gen: number) {
  const c = k.color, jet = gen === 2, bi = !gen, y = bi ? 2.19 : 1.94;
  shell(k,[[-4.7,y,y,0],[-4.41,y-.14,y+.19,.15],[-2,y-.42,y+.42,.44],[.45,y-.74,y+.76,.77],[2.25,y-.74,y+.77,.78],
    ...(jet ? [[3.62,1.46,2.38,.54],[5.19,1.88,1.88,0]] : [[3.28,y-.61,y+.63,.63],[3.32,y,y,0]]) as [number,number,number,number][]],gen===1?C.silver:c,gen===1?'metal':'gloss');
  k.profile([[-4.47,0],[-4.41,1.69],[-4.19,1.84],[-3.88,1.84],[-2.25,0]],.16,0,y,0,c,'gloss');
  for (const s of sides) {
    k.profile([[-4.43,.88],[-4.42,1.12],[-3.25,1.12],[-2.99,.88]],.04,0,y,s*.09,C.white);
    k.slab([[-4.43,0],[-4.36,s*1.79],[-3.93,s*1.88],[-2.59,0]],y,.13,c,'gloss');
    if (!bi) {
      k.slab(jet ? [[-3.36,0],[-2.94,s*4.38],[-2.33,s*4.36],[3.28,0]]
        : [[-.71,0],[-1.42,s*4.19],[-1.18,s*4.44],[-.27,s*4.43],[2.11,0]],1.73,.19,jet?c:C.silver,jet?'gloss':'metal');
      k.rod([jet?-2.93:-1.19,1.84,s*4.33],[jet?-2.33:-.29,1.84,s*4.33],.112,s>0?C.red:C.green,'glow');
      if (jet) {
        shell(k,[[-3.77,1.36,2.22,.43],[-2.84,1.19,2.45,.63],[.24,1.27,2.39,.55],[1.13,1.48,2.16,.41]],C.dark,'metal',1,s*.84);
        for (const end of sides) {
          const x = end>0?1.13:-3.77;
          k.rod([x,1.82,s*.84],[x+end*.15,1.82,s*.84],.44,C.steel,'metal',24);
          k.rod([x,1.82,s*.84],[x+end*.19,1.82,s*.84],.35,end>0?C.black:C.cyan,end>0?'matte':'glow',24);
        }
      } else {
        k.slab([[-1.39,s*3.93],[-1.23,s*4.31],[-.17,s*4.31],[.05,s*3.93]],1.7,.25,c,'gloss');
      }
    } else {
      for (const x of [.16,1.78]) {
        k.rod([x,1.84,s*3.32],[x+.26,3.98,s*3.32],.056,C.woodDark);
        k.rod([x,2.5,s*.51],[x+.26,3.98,s*1.12],.051,C.dark);
      }
      k.rod([.16,1.85,s*3.32],[2.04,3.99,s*3.32],.024,C.steel,'metal');
    }
    const x = jet ? -.94 : 1.47;
    k.rod([x,1.61,s*.54],[x,.44,s*1.28],.097,C.steel,'metal');
    k.rod([x-.87,1.67,s*.57],[x,.44,s*1.28],.06,C.dark);
    k.rod([x,.44,s*1.14],[x,.44,s*1.42],.44,C.black,'matte',24);
    k.rod([x,.44,s*1.39],[x,.44,s*1.45],.24,c,'gloss',20);
  }
  const tail = jet ? 3.04 : -3.64;
  k.rod([tail,1.95,0],[tail,.28,0],.09,C.steel,'metal');
  k.rod([tail,.28,-.11],[tail,.28,.11],.28,C.black,'matte',20);
  if (bi) {
    for (const h of [1.71,3.91]) {
      const x = h>2?1.48:.91;
      k.round(2.36,.21,8.94,x,h,0,c,.1,'gloss');
      for (let j=-5;j<=5;j++) k.box(2.14,.055,.048,x,h+.19,j*.68,k.tone(.76),'gloss');
      for (const s of sides) k.box(2.25,.27,.39,x,h-.03,s*3.89,C.cream);
    }
    k.ball(.59,-1.12,2.64,0,C.woodDark,'gloss',.35);
    k.ball(.49,-1.12,2.7,0,C.black,'matte',.33);
    k.round(.2,.62,.7,-1.54,2.49,0,C.wood,.1);
    k.dome(.39,-.69,2.73,0,C.glass);
  } else {
    k.add(new THREE.SphereGeometry(1,28,16).scale(1.43,.71,.61).translate(jet?1.43:.21,2.54,0),C.glassDark,'glass');
  }
  if (!jet) {
    k.rod([2.47,y,0],[3.35,y,0],.78,bi?C.dark:c,'gloss',32);
    k.rod([3.31,y,0],[3.56,y,0],.7,C.steel,'metal',32);
    k.move(3.66,y,0,p=>{
      for (let i=0;i<(bi?2:3);i++) {
        const a = i*2*pi/(bi?2:3);
        p.add(new THREE.SphereGeometry(1,12,10).scale(.088,.91,.155).translate(0,.88,0).rotateX(a),bi?C.wood:C.black);
        p.add(new THREE.BoxGeometry(.115,.19,.16).translate(0,1.63,0).rotateX(a),C.yellow);
      }
      p.ball(.33,.09,0,0,c,'gloss');
    },(o,t)=>{ o.rotation.x = 6*t; });
  }
}

function computers(k: Kit, gen: number) {
  const add = k.add.bind(k);
  const c = k.color, old = !gen, slim = gen === 2;
  const x = gen===1?-1.27:0, y = old?2.54:slim?.78:1.75, w = old?4.6:slim?8.68:6.42;
  if (old) {
    k.round(7.92,1.52,4.76,0,0,-1.34,C.cream,.19);
    k.round(7.96,.21,4.79,0,.24,-1.34,c,.07,'gloss');
    for (const h of [.59,1.04]) {
      k.box(2.35,.37,.11,2.13,h,1.06,C.dark);
      k.box(1.74,.07,.07,2.09,h+.14,1.14,C.black);
    }
    for (let i=0;i<13;i++) k.box(.093,.59,.09,-3.39+i*.18,.67,1.05,C.roof);
    k.box(.38,.34,.14,-.51,.79,1.07,c);
    k.round(4.44,.45,3.35,0,1.51,-1.49,C.stone,.15);
    k.round(5.15,3.99,3.47,0,1.93,-2.14,C.cream,.52);
    k.round(6,4.67,1.45,0,1.86,-.76,C.cream,.35);
    k.round(5.13,3.89,.34,0,2.32,0,C.dark,.17);
    for (let i=0;i<8;i++) k.box(3.74,.065,.09,0,3.22+i*.27,-3.87,C.roof);
    k.box(1.04,.18,.12,1.84,2.01,-.02,c);
  } else if (!slim) {
    k.round(2.41,6.17,4.77,3.73,0,-1.24,c,.23,'gloss');
    k.round(2.09,5.74,.26,3.73,.19,1.12,C.black,.12);
    for (let i=0;i<3;i++) k.box(1.78,.41,.09,3.73,4.29+i*.48,1.28,C.dark);
    for (let i=0;i<10;i++) k.box(1.64,.073,.08,3.73,.57+i*.21,1.28,C.roof);
    k.rod([3.73,3.49,1.22],[3.73,3.49,1.39],.29,C.cyan,'glow',24);
    k.rod([3.73,3.49,1.36],[3.73,3.49,1.43],.2,C.dark,'metal',24);
    k.round(3.82,.26,2.36,x,0,-.87,C.dark,.12);
    k.round(.93,3.4,.62,x,.15,-.91,C.steel,.12,'metal');
    k.round(7,4.68,.67,x,1.19,-.37,C.dark,.18);
    k.round(6.76,.29,.12,x,1.31,-.03,c,.05,'gloss');
  } else {
    k.round(9.37,.42,5.94,0,0,0,c,.19,'gloss');
    k.round(3.06,.08,1.35,0,.39,2.03,k.tone(.58),.04,'metal');
    k.rod([-3.6,.35,-2.78],[3.6,.35,-2.78],.14,C.dark,'metal');
    // From here to the end of the chart: the lid, leaning back around its hinge
    const lean = new THREE.Matrix4().makeTranslation(0,.35,-2.78).multiply(new THREE.Matrix4().makeRotationX(-.22)).multiply(new THREE.Matrix4().makeTranslation(0,-.35,2.78));
    k.add = (g,paint,f) => add(g.applyMatrix4(lean),paint,f);
    [.45,.72,1].forEach((a,i)=>k.box(.24,a*1.1,.06,.36-i*.36,2.7,-2.97,C.white,'glow'));
    k.round(9.36,5.93,.35,0,.23,-2.78,c,.16,'gloss');
    k.round(9.14,5.62,.12,0,.44,-2.57,C.black,.06);
  }
  const z = slim?-2.45:old?.24:.04;
  k.round(w,old?3.37:slim?4.99:3.85,.19,x,y,z,old?'#102c29':slim?k.tone(.43):C.glassDark,.09,old?'glass':'glow');
  if (old) {
    [2.4,3.83,1.69,2.95,3.44,2.16,.33].forEach((a,i)=>k.box(a,.115,.06,-1.93+a/2,5.34-i*.38,z+.11,'#76ff9c','glow'));
  } else {
    const points = [.23,.4,.32,.49,.73,.61,.89];
    for (const [i,v] of points.entries()) {
      const px = x+(i-3)*w*.121, h = v*w*.51;
      k.box(w*.076,h,.06,px,y+.29,z+.11,i===6?C.warm:slim?C.cyan:c,'glow');
      if (i) k.rod([px-w*.121,y+.58+points[i-1]*w*.51,z+.14],[px,y+.58+h,z+.14],.053,C.white,'glow');
      k.ball(.098,px,y+.58+h,z+.14,C.white,'glow');
    }
  }
  k.add = add;
  const base = slim?.42:.26, kz = slim?-.54:2.72;
  if (!slim) {
    k.round(6.81,base,2.07,x,0,kz,old?C.cream:C.dark,.12);
    k.add(new THREE.SphereGeometry(1,20,12).scale(.52,.37,.78).translate(x+4.19,.37,kz),old?C.cream:C.dark,'gloss');
    k.round(.15,.16,.41,x+4.19,.65,kz-.27,c,.075);
  }
  const pitch = slim?.55:.436;
  for (let j=0;j<5;j++) for (let i=0;i<15;i++) {
    if (j===4 && i>4 && i<11) continue;
    const space = j===4 && i===4;
    k.box(pitch*(space?5.89:.88),.12,slim?.48:.31,x+((space?7:i)-7)*pitch,base,kz+(j-2)*(slim?.55:.38),
      i===14||!i&&!j?c:old?C.stone:slim?C.black:C.steel);
  }
}

function drinks(k: Kit, gen: number) {
  const c = k.color, slim = gen===2, r = slim?1.27:gen?1.93:1.39;
  if (!gen) {
    k.lathe([[0,0],[1.17,0],[r,.18],[r,.54],[1.29,.87],[1.31,3.61],[r,4],[1.33,4.46],[1.14,4.91],[.78,5.45],[.58,5.93],[.5,7.03],[.61,7.16],[.59,7.5],[0,7.5]],0,0,0,k.tone(.37),'glass',56);
    k.cyl(.68,.7,.27,0,7.42,0,c,'gloss',40);
    for (let i=0;i<24;i++) {
      const a = i*pi/12;
      k.box(.093,.21,.11,.68*Math.sin(a),7.4,.68*Math.cos(a),C.silver,'metal',a);
    }
    k.cyl(.56,.64,.65,0,5.97,0,C.cream,'gloss',40);
    k.cyl(1.38,1.38,2.53,0,1.01,0,c,'gloss',56);
  } else {
    const h = slim?7.46:6.42;
    k.lathe([[0,0],[r-.25,0],[r-.23,.16],[r,.39],[r,h-.43],[r-.19,h-.12],[r-.19,h],[0,h]],0,0,0,c,'gloss',64);
    for (const y of [.09,h]) k.add(new THREE.TorusGeometry(r-.2,.087,10,64).rotateX(pi/2).translate(0,y,0),C.silver,'metal');
    k.cyl(r-.24,r-.24,.08,0,h-.04,0,C.silver,'metal',64);
    k.add(new THREE.TorusGeometry(.36,.1,10,32).scale(.74,1.53,.61).rotateX(pi/2).translate(0,h+.1,-.13),C.dark,'metal');
    k.cyl(.12,.12,.14,0,h,.04,C.steel,'metal');
    const rnd = random(47);
    if (!slim) for (let i=0;i<74;i++) {
      const a = rnd()*2*pi, b = .033+.067*rnd();
      k.add(new THREE.SphereGeometry(b,8,6).scale(1,1.34,1).translate(r*Math.sin(a),.83+rnd()*4.69,r*Math.cos(a)),k.tone(1.43),'glass');
    }
  }
  for (const y of gen?[.58,slim?6.74:5.7]:[1.09,3.32])
    k.cyl(r+.031,r+.031,.13,0,y,0,slim?C.cyan:C.cream,slim?'glow':'gloss',64);
  if (slim) k.profile([[.12,1.5],[-.36,.62],[-.04,.62],[-.16,0],[.36,.86],[.04,.86]],.14,0,4.75,r,C.cyan,'glow');
  for (let i=0;i<3;i++) {
    const a = i*2*pi/3+.36, radius = gen?r:1.38;
    k.add(new THREE.TorusGeometry(radius+.033,.044,8,64).rotateX(pi/2).applyMatrix4(new THREE.Matrix4().makeShear(.31,0,0,0,0,0)).translate(0,(slim?3.55:gen?2.82:2.04)+i*(slim?.26:.19),0),slim?C.cyan:C.cream,slim?'glow':'gloss');
    if (!slim && !i) {
      const h = gen ? 3.9 : 2.23, d = gen ? .66 : .46;
      const slice = (size: number, offset: number, paint: string) =>
        k.add(new THREE.CylinderGeometry(size,size,.05,36).rotateX(pi/2)
          .translate(0,h,radius+offset).rotateY(a),paint,'gloss');
      slice(d,.02,C.cream);
      slice(d*.84,.045,C.yellow);
      for (let j=0;j<4;j++) k.add(new THREE.BoxGeometry(d*1.75,.043,.04)
        .rotateZ(j*pi/4).translate(0,h,radius+.06).rotateY(a),C.cream);
    }
    if (slim) {
      const x = 2.1*Math.sin(a), z = 2.1*Math.cos(a);
      k.ball(.85,x,.78,z,i===1?C.yellow:'#ff9233','gloss',.92);
      k.add(new THREE.SphereGeometry(1,14,8).scale(.57,.094,.24).rotateZ(.41).rotateY(a).translate(x+.27*Math.cos(a),1.62,z-.27*Math.sin(a)),C.leaf);
    }
  }
}

export function product(industry: IndustryId, gen: number, color: string): Model {
  const k = new Kit(color);
  ({ aircraft, computers, cars, drinks })[industry](k,gen);
  const model = k.build();
  model.group.rotation.y = industry === 'computers' ? .24 : industry === 'drinks' ? 0 : -.29;
  // The stage positions the outer group. Keep the product centred inside it.
  const box = new THREE.Box3().setFromObject(model.group);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(1, 11/size.x, 9/size.z, 8/size.y);
  model.group.scale.setScalar(scale);
  model.group.position.set(-(box.max.x+box.min.x)/2,-box.min.y,-(box.max.z+box.min.z)/2).multiplyScalar(scale);
  return { ...model, group: new THREE.Group().add(model.group) };
}
