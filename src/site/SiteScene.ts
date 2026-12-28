// The company site: grounds, eight lots with buildings that grow, and a camera that goes to the lot you pick.
import * as THREE from 'three';
import { BUILDINGS, KINDS, type BuildingKind } from '../sim/data';
import type { Site } from '../sim/sim';
import { C, Kit, type Model } from './kit';
import { BUILDING_MODELS, grounds, vacant, works, type Place } from './models';
import { Stage } from './stage';

/** Middle of every lot. The tall departments stand at the back. */
export const LOTS: Record<BuildingKind, [number, number]> = { factory: [-69, -29], lab: [-23, -29], marketing: [23, -29], sales: [69, -29], recreation: [-69, 31], training: [-23, 31], store: [23, 31], intel: [69, 31] };
const HOME = { x: 0, z: 2, dist: 285 }, FOCUS = 135;
const GHOST = new THREE.MeshStandardMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.42, roughness: 0.4, emissive: '#2aa8d8', emissiveIntensity: 0.25 });

interface Lot { kind: BuildingKind; key: string; parts: Model[]; ghost: Model | null; ghostLevel: number; ghostTop: number; label: HTMLButtonElement; hit: THREE.Mesh; top: number; born: number }

export class SiteScene {
  private stage: Stage;
  private lots = new Map<BuildingKind, Lot>();
  private land: Model | null = null; private landKey = '';
  private labels = document.createElement('div');
  private ring: THREE.Mesh; private glow: THREE.Mesh;
  private sel: BuildingKind | null = null; private hover: BuildingKind | null = null; private site = -1;
  private fly: { from: THREE.Vector3; to: THREE.Vector3; d0: number; d1: number; start: number } | null = null;
  private down: { x: number; y: number } | null = null;

  constructor(box: HTMLElement, private color: string, cb: { onSelect(k: BuildingKind | null): void; onOpen(k: BuildingKind): void }, antialias = true) {
    const s = (this.stage = new Stage(box, 150, { antialias }));
    s.scene.background = new THREE.Color('#b9d8ec'); s.scene.fog = new THREE.Fog('#b9d8ec', 420, 900);
    Object.assign(s.controls, { minDistance: 55, maxDistance: 380, maxPolarAngle: 1.36, minPolarAngle: 0.25, screenSpacePanning: false });
    s.controls.addEventListener('start', () => (this.fly = null));
    s.controls.target.set(HOME.x, 4, HOME.z); s.camera.position.set(0.5, 0.72, 1).setLength(HOME.dist).add(s.controls.target);
    this.labels.className = 'site-labels'; box.appendChild(this.labels);
    const frame = (w: number) => { const o = new THREE.Shape([[-20, -20], [20, -20], [20, 20], [-20, 20]].map(p => new THREE.Vector2(...(p as [number, number])))), i = 20 - w; o.holes.push(new THREE.Path([[-i, -i], [-i, i], [i, i], [i, -i]].map(p => new THREE.Vector2(...(p as [number, number]))))); return new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2); };
    this.ring = new THREE.Mesh(frame(0.9), new THREE.MeshBasicMaterial({ color: '#ffd166', toneMapped: false })); this.glow = new THREE.Mesh(frame(0.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));
    this.ring.position.y = this.glow.position.y = 0.35; this.ring.visible = this.glow.visible = false; s.scene.add(this.ring, this.glow);
    for (const kind of KINDS) {
      const [x, z] = LOTS[kind], label = document.createElement('button'), hit = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 40), new THREE.MeshBasicMaterial());
      label.onclick = () => cb.onSelect(kind); label.ondblclick = () => cb.onOpen(kind); this.labels.appendChild(label);
      hit.position.set(x, 0.5, z); hit.updateMatrixWorld();
      this.lots.set(kind, { kind, key: '', parts: [], ghost: null, ghostLevel: 0, ghostTop: 0, label, hit, top: 4, born: 0 });
    }
    const el = s.renderer.domElement;
    el.addEventListener('pointerdown', e => (this.down = { x: e.clientX, y: e.clientY }));
    el.addEventListener('pointermove', e => { this.hover = this.down ? null : this.pick(e); el.style.cursor = this.hover ? 'pointer' : 'grab'; });
    el.addEventListener('pointerleave', () => (this.hover = null));
    el.addEventListener('pointerup', e => { const d = this.down; this.down = null; if (d && e.button === 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) cb.onSelect(this.pick(e)); });
    el.addEventListener('dblclick', e => { const k = this.pick(e); if (k) cb.onOpen(k); });
    s.onFrame = t => this.frame(t);
  }
  private pick(e: PointerEvent | MouseEvent): BuildingKind | null {
    const c = this.stage.renderer.domElement, ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.offsetX / c.clientWidth) * 2 - 1, 1 - (e.offsetY / c.clientHeight) * 2), this.stage.camera);
    const hit = ray.intersectObjects([...this.lots.values()].map(l => l.hit))[0];
    return hit ? [...this.lots.values()].find(l => l.hit === hit.object)!.kind : null;
  }

  update(site: Site, place: Omit<Place, 'seed'>, sel: BuildingKind | null, preview: boolean) {
    const moved = site.id !== this.site; this.site = site.id;
    const staff = place.staff < 60 ? 30 : place.staff < 250 ? 150 : place.staff < 700 ? 450 : 1000, land = `${site.id}|${staff}`; // the grounds only change with big steps of staff
    if (land !== this.landKey) { this.landKey = land; if (this.land) this.stage.remove(this.land); this.land = this.stage.add(grounds(this.color, { ...place, staff, seed: site.id * 7 + site.region })); }
    let focus = false;
    for (const l of this.lots.values()) {
      const b = site.b[l.kind], next = BUILDINGS[l.kind].levels[b.level], done = b.left && next ? 1 - b.left / next.weeks : -1, step = done < 0 ? -1 : [0.05, 0.35, 0.7, 0.95][Math.min(3, Math.floor(done * 4))], key = `${site.id}|${b.level}|${step}`;
      if (key !== l.key) {
        const grew = !moved && l.key !== '' && b.level > +l.key.split('|')[1];
        l.key = key; for (const m of l.parts) this.stage.remove(m);
        const [x, z] = LOTS[l.kind], put = (m: Model) => { l.parts.push(this.stage.add(m, x, z)); return m; };
        l.parts = []; l.top = 5;
        if (b.level) { const h = new THREE.Box3().setFromObject(put(BUILDING_MODELS[l.kind](b.level, this.color)).group).max.y; l.top = h; if (step >= 0) put(scaffold(this.color, h, step)); }
        else if (step >= 0) { put(works(this.color, step)); l.top = 14; } else put(vacant(this.color));
        l.born = grew ? performance.now() / 1000 : 0;
        l.hit.scale.y = l.top; l.hit.position.y = l.top / 2; l.hit.updateMatrixWorld();
      }
      // What could stand here: always on an empty picked lot, on a built one when asked
      const want = l.kind === sel && next && !b.left && !site.opens && (!b.level || preview) ? b.level + 1 : 0;
      if (want !== l.ghostLevel) {
        l.ghostLevel = want; if (l.ghost) { this.stage.remove(l.ghost); l.ghost = null; }
        if (want) { l.ghost = this.stage.add(BUILDING_MODELS[l.kind](want, this.color), ...LOTS[l.kind]); if (!b.level) { l.ghost.smoke = []; l.ghost.group.traverse(o => { if (o instanceof THREE.Mesh) { o.material = GHOST; o.castShadow = false; } }); } }
        l.ghostTop = l.ghost ? new THREE.Box3().setFromObject(l.ghost.group).max.y : 0; focus ||= l.kind === sel;
      }
      if (l.parts[0]) l.parts[0].group.visible = !(want && b.level);
      const name = b.level ? BUILDINGS[l.kind].levels[b.level - 1].name : BUILDINGS[l.kind].name, text = b.left ? `${name} · ${b.left} wk` : want && b.level ? `Preview: ${next!.name}` : name, cls = `site-label${l.kind === sel ? ' sel' : ''}${b.level || b.left ? '' : ' empty'}${b.left ? ' busy' : ''}`;
      if (l.label.textContent !== text) l.label.textContent = text;
      if (l.label.className !== cls) l.label.className = cls;
    }
    if (moved) this.look(HOME.x, HOME.z, HOME.dist);
    if (sel !== this.sel || (sel && focus)) {
      this.sel = sel;
      if (sel) { const l = this.lots.get(sel)!, top = Math.max(l.top, l.ghostTop); this.look(...LOTS[sel], FOCUS + Math.max(0, top - 14) * 2.6, top * 0.42); } else this.look(HOME.x, HOME.z, HOME.dist);
    }
  }
  private look(x: number, z: number, dist: number, y = 6) { const c = this.stage.controls.target; this.fly = { from: c.clone(), to: new THREE.Vector3(x, y, z), d0: this.stage.camera.position.distanceTo(c), d1: dist, start: performance.now() }; }

  private frame(t: number) {
    const { camera, controls, box } = this.stage, f = this.fly;
    if (f) {
      const k = this.stage.still ? 1 : Math.min(1, (performance.now() - f.start) / 900), e = k * k * (3 - 2 * k), dir = camera.position.clone().sub(controls.target).normalize();
      controls.target.lerpVectors(f.from, f.to, e); camera.position.copy(controls.target).addScaledVector(dir, f.d0 + (f.d1 - f.d0) * e);
      if (k === 1) this.fly = null;
    }
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -100, 100); controls.target.z = THREE.MathUtils.clamp(controls.target.z, -60, 60); controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 30);
    // The middle of the picture is the middle of what the panels leave free
    const w = box.clientWidth, h = box.clientHeight, side = document.querySelector('.site-side')?.getBoundingClientRect(), con = document.querySelector('.console')?.getBoundingClientRect(), bar = document.querySelector('.topbar')?.getBoundingClientRect();
    camera.setViewOffset(w, h, side && side.width < w * 0.6 ? (w - side.left) / 2 : 0, con ? (h - con.top - (bar?.height ?? 0)) / 2 : 0, w, h);
    const mark = (m: THREE.Mesh, k: BuildingKind | null) => { m.visible = !!k; if (k) { m.position.x = LOTS[k][0]; m.position.z = LOTS[k][1]; } };
    mark(this.ring, this.sel); mark(this.glow, this.hover === this.sel ? null : this.hover);
    GHOST.opacity = 0.42 + (this.stage.still ? 0 : Math.sin(t * 2.5) * 0.08);
    const v = new THREE.Vector3();
    for (const l of this.lots.values()) {
      // A finished building jumps up out of the ground
      if (l.born && l.parts[0]) { const a = Math.min(1, (performance.now() / 1000 - l.born) / 0.9), s = this.stage.still || a >= 1 ? 1 : 1 - Math.cos(a * 7) * Math.exp(-a * 5); l.parts[0].group.scale.set(1, Math.max(0.02, s), 1); if (a >= 1) l.born = 0; }
      const [x, z] = LOTS[l.kind];
      v.set(x, (l.ghostLevel ? l.ghostTop : l.top) + 4, z).project(camera);
      const show = v.z < 1; l.label.style.visibility = show ? 'visible' : 'hidden';
      if (show) l.label.style.transform = `translate(-50%, -100%) translate(${(((v.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - v.y) / 2) * h).toFixed(1)}px)`;
    }
  }
  dispose() { this.stage.dispose(); this.labels.remove(); }
}

/** Scaffold on the front and right side of a building that is being upgraded; it rises with the work. */
function scaffold(color: string, height: number, progress: number): Model {
  const k = new Kit(color), top = Math.max(5, height * (0.35 + progress * 0.6)), floors = Math.max(2, Math.ceil(top / 3.2)), wall = (at: (a: number, y: number, out: number) => [number, number, number]) => {
    for (let i = 0; i <= 5; i++) for (const out of [18.2, 19.6]) k.rod(at(-16 + i * 6.4, 0, out), at(-16 + i * 6.4, floors * 3.2, out), 0.1, C.yellow, 'matte', 5);
    for (let f = 1; f <= floors; f++) for (const out of [18.2, 19.6]) k.rod(at(-16, f * 3.2, out), at(16, f * 3.2, out), 0.08, C.steel, 'matte', 5);
  };
  wall((a, y, o) => [a, y, o]); wall((a, y, o) => [o, y, a]);
  for (let f = 1; f <= floors; f++) k.box(32, 0.12, 1.3, 0, f * 3.2 - 0.2, 18.9, C.wood).box(1.3, 0.12, 32, 18.9, f * 3.2 - 0.2, 0, C.wood);
  return k.build();
}
