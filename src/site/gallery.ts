// Preview page for models: /gallery.html?show=factory (all its levels), products, grounds, works or vacant. &view=front|back|top|close, &level=3, &color=ff0000
import * as THREE from 'three';
import { BUILDINGS, INDUSTRIES, type BuildingKind, type IndustryId } from '../sim/data';
import type { Model } from './kit';
import { BUILDING_MODELS, grounds, product, vacant, works } from './models';
import { Stage } from './stage';

const q = new URLSearchParams(location.search), show = q.get('show') ?? 'factory', view = q.get('view') ?? 'front', only = Number(q.get('level') ?? -1), color = q.has('color') ? `#${q.get('color')}` : '#338ced';
const list: { name: string; m: Model }[] = [];
let gap = 42;
if (show === 'products') {
  gap = 15;
  for (const k of Object.keys(INDUSTRIES) as IndustryId[]) if (!q.has('industry') || q.get('industry') === k) for (const g of [0, 1, 2]) list.push({ name: `${k} ${g}`, m: product(k, g, color) });
} else if (show === 'grounds') list.push({ name: 'grounds', m: grounds(color, { lat: Number(q.get('lat') ?? 45), wealth: Number(q.get('wealth') ?? 0.6), staff: Number(q.get('staff') ?? 200), seed: Number(q.get('seed') ?? 7) }) });
else if (show === 'works') for (const p of [0.05, 0.35, 0.7, 0.95]) list.push({ name: `works ${p}`, m: works(color, p) });
else if (show === 'vacant') list.push({ name: 'vacant', m: vacant(color) });
else BUILDINGS[show as BuildingKind].levels.forEach((l, i) => { if (only < 0 || only === i + 1) list.push({ name: l.name, m: BUILDING_MODELS[show as BuildingKind](i + 1, color) }); });

const big = show === 'grounds', cols = show === 'products' && !q.has('industry') ? 6 : Math.min(5, list.length), rows = Math.ceil(list.length / cols), W = big ? 210 : cols * gap, D = big ? 130 : rows * gap;
const s = new Stage(document.getElementById('gallery')!, big ? 150 : Math.max(W, D) * 0.75);
s.scene.background = new THREE.Color('#b8d4e6');
if (!big) { const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2).translate(0, -0.05, 0), new THREE.MeshStandardMaterial({ color: show === 'products' ? '#8fa3b3' : '#86a869', roughness: 1 })); floor.receiveShadow = true; s.scene.add(floor); }
const info: string[] = [];
list.forEach(({ name, m }, i) => {
  s.add(m, ((i % cols) - (Math.min(cols, list.length) - 1) / 2) * gap, (Math.floor(i / cols) - (rows - 1) / 2) * gap);
  const b = new THREE.Box3().setFromObject(m.group).translate(m.group.position.clone().negate()); let tris = 0, calls = 0;
  m.group.traverse(o => { if (o instanceof THREE.Mesh) { tris += o.geometry.getAttribute('position').count / 3; calls++; } });
  info.push(`${name}: x ${b.min.x.toFixed(1)}..${b.max.x.toFixed(1)}, y ${b.min.y.toFixed(1)}..${b.max.y.toFixed(1)}, z ${b.min.z.toFixed(1)}..${b.max.z.toFixed(1)}, ${Math.round(tris)} triangles, ${calls} draw calls`);
});
document.getElementById('info')!.textContent = info.join('\n');
const dir = { front: [0.45, 0.62, 1], back: [-0.6, 0.6, -1], top: [0.01, 1, 0.02], close: [0.5, 0.3, 1] }[view] ?? [0.45, 0.62, 1], reach = Math.max(W, D * 1.7, 34 * Number(!big && show !== 'products')) * (view === 'close' ? 1.1 : 1.65);
s.controls.target.set(0, show === 'products' ? 2 : 6, 0); s.camera.position.set(dir[0], dir[1], dir[2]).setLength(reach).add(s.controls.target);
(window as unknown as { ready: boolean }).ready = true;
