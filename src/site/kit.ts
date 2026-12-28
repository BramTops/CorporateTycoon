// Shared parts for everything on the company site and for the products. Units are metres, y is up, the front faces +z.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** One palette for all models. Company colour comes on top of it (Kit.color). */
export const C = {
  white: '#f3f4f0', cream: '#e9dfc9', concrete: '#c3c5c0', stone: '#a9aaa5', dark: '#3a444f', black: '#20262d', steel: '#9aa6b1', silver: '#d3dae0',
  brick: '#b0674a', brickDark: '#8a4c38', terracotta: '#cf8660', wood: '#a97b4f', woodDark: '#74512f', roof: '#59646f', roofLight: '#8b97a1', copper: '#5fa08c',
  asphalt: '#50565e', paving: '#b9b4a8', paint: '#f7f5e8', grass: '#76a052', grassDark: '#5a8542', leaf: '#4f8a45', leafLight: '#7bae52', soil: '#8b6a48', sand: '#dcc695', water: '#3fa9d2',
  glass: '#5d8fae', glassDark: '#2f526b', warm: '#ffd48a', red: '#e0453a', yellow: '#f5bd2f', green: '#4fbf6b', cyan: '#5fe3f2', skin: '#d9a47c',
} as const;

export type Finish = 'matte' | 'metal' | 'glass' | 'gloss' | 'glow';
const finish = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
/** Shared by all models, never disposed. */
export const MATERIALS: Record<Finish, THREE.MeshStandardMaterial> = {
  matte: finish({ roughness: 0.9 }), metal: finish({ roughness: 0.38, metalness: 0.75 }), glass: finish({ roughness: 0.08, metalness: 0.55, envMapIntensity: 1.6 }),
  gloss: finish({ roughness: 0.22, metalness: 0.1 }), glow: finish({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.55 }),
};
MATERIALS.glow.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; // glows in its own colour

export interface Smoke { x: number; y: number; z: number; size: number; color: string }
/** What a model function returns: put `group` in a scene, call `tick(seconds)` every frame. */
export interface Model { group: THREE.Group; tick(t: number): void; smoke: Smoke[] }
type V3 = [number, number, number];

export class Kit {
  private parts = new Map<Finish, THREE.BufferGeometry[]>();
  private moving: { obj: THREE.Object3D; move(o: THREE.Object3D, t: number): void }[] = [];
  private kids: Model[] = [];
  private puffs: Smoke[] = [];
  constructor(readonly color: string) {}
  /** The company colour, lighter (k > 1) or darker (k < 1). */
  tone(k: number) { const c = new THREE.Color(this.color); if (k > 1) c.lerp(new THREE.Color('#fff'), k - 1); else c.multiplyScalar(k); return `#${c.getHexString()}`; }

  /** Any geometry, already moved into place. All other methods end here. */
  add(g: THREE.BufferGeometry, color: string, f: Finish = 'matte') {
    const p = g.index ? g.toNonIndexed() : g, n = p.getAttribute('position').count, c = new THREE.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k);
    p.setAttribute('color', new THREE.BufferAttribute(a, 3));
    p.clearGroups();
    if (!this.parts.has(f)) this.parts.set(f, []);
    this.parts.get(f)!.push(p);
    return this;
  }
  /** Box standing on height y, centred on x, z. `ry` turns it. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, f: Finish = 'matte', ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), color, f); }
  /** Same with rounded edges, for anything seen from close by. */
  round(w: number, h: number, d: number, x: number, y: number, z: number, color: string, r = 0.3, f: Finish = 'matte', ry = 0) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)).rotateY(ry).translate(x, y + h / 2, z), color, f); }
  /** Upright cylinder or cone standing on y. */
  cyl(top: number, bottom: number, h: number, x: number, y: number, z: number, color: string, f: Finish = 'matte', sides = 20) { return this.add(new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color, f); }
  /** Bar between two points. */
  rod(a: V3, b: V3, r: number, color: string, f: Finish = 'matte', sides = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    return this.add(new THREE.CylinderGeometry(r, r, len, sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(len))).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color, f);
  }
  ball(r: number, x: number, y: number, z: number, color: string, f: Finish = 'matte', squash = 1) { return this.add(new THREE.SphereGeometry(r, 20, 14).scale(1, squash, 1).translate(x, y, z), color, f); }
  /** Half ball standing on y. */
  dome(r: number, x: number, y: number, z: number, color: string, f: Finish = 'glass', squash = 1) { return this.add(new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, squash, 1).translate(x, y, z), color, f); }
  /** Outline [x, z] raised from y to y + h. */
  slab(outline: [number, number][], y: number, h: number, color: string, f: Finish = 'matte') { return this.add(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2).translate(0, y, 0), color, f); }
  /** Side view [across, up] made `d` deep, centred on x, z. Not turned: seen from the front (+z). ry = PI / 2: seen from the side. */
  profile(outline: [number, number][], d: number, x: number, y: number, z: number, color: string, f: Finish = 'matte', ry = 0) { return this.add(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(p => new THREE.Vector2(...p))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2).rotateY(ry).translate(x, y, z), color, f); }
  /** Body turned around the y axis: [radius, height] stations, smooth. */
  lathe(stations: [number, number][], x: number, y: number, z: number, color: string, f: Finish = 'matte', sides = 32) { return this.add(toCreasedNormals(new THREE.LatheGeometry(stations.map(p => new THREE.Vector2(...p)), sides), 0.7).translate(x, y, z), color, f); }
  /** Gable roof on height y; the ridge runs along x, or along z with `turn`. */
  gable(w: number, h: number, d: number, x: number, y: number, z: number, color: string, turn = false, over = 0.5) { const s = (turn ? w : d) / 2 + over; return this.profile([[-s, 0], [s, 0], [0, h]], (turn ? d : w) + over * 2, x, y, z, color, 'matte', turn ? 0 : Math.PI / 2); }
  /** Grid of windows with frames on a wall. x, z: middle of the wall surface; ry: 0 = front (+z), PI / 2 = right (+x), PI = back, -PI / 2 = left. w, h: the wall field to fill. */
  windows(w: number, h: number, x: number, y: number, z: number, ry: number, cols: number, rows: number, o: { frame?: string; glass?: string; fill?: number; lit?: number } = {}) {
    const cw = w / cols, ch = h / rows, k = o.fill ?? 0.62, pw = cw * k, ph = ch * k, put = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, y, z);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = (c + 0.5) * cw - w / 2, b = (r + 0.5) * ch, lit = random(r * 7919 + c * 104729 + Math.round(x * 71 + z * 131 + ry * 311))() < (o.lit ?? 0.15);
      this.add(put(new THREE.BoxGeometry(pw + 0.24, ph + 0.24, 0.14).translate(a, b, 0.03)), o.frame ?? C.white);
      this.add(put(new THREE.BoxGeometry(pw, ph, 0.1).translate(a, b, 0.09)), lit ? C.warm : o.glass ?? C.glass, lit ? 'glow' : 'glass');
    }
    return this;
  }
  /** Board in the company colour with a white mark (three bars). ry as with windows. */
  sign(w: number, h: number, x: number, y: number, z: number, ry = 0) {
    const put = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, y + h / 2, z);
    this.add(put(new RoundedBoxGeometry(w, h, 0.4, 2, 0.12)), this.color, 'gloss');
    const u = Math.min(h * 0.62, w * 0.3);
    [0.45, 0.72, 1].forEach((k, i) => this.add(put(new THREE.BoxGeometry(u * 0.22, u * k, 0.14).translate(-w / 2 + h * 0.2 + u * (0.11 + i * 0.32), (u * k - u) / 2, 0.24)), C.white, 'glow'));
    if (w > h * 1.8) this.add(put(new THREE.BoxGeometry(w - u - h * 0.75, h * 0.16, 0.14).translate((u + h * 0.2) / 2, 0, 0.24)), C.white, 'glow');
    return this;
  }
  /** Small round tree; `s` = size, 1 is about 5 m high. */
  tree(x: number, z: number, s = 1, y = 0) {
    this.cyl(0.16 * s, 0.24 * s, 1.8 * s, x, y, z, C.woodDark, 'matte', 7);
    return this.add(new THREE.IcosahedronGeometry(1.7 * s, 1).translate(x, y + 3 * s, z), C.leaf).add(new THREE.IcosahedronGeometry(1.15 * s, 1).translate(x + 0.6 * s, y + 4.1 * s, z + 0.3 * s), C.leafLight);
  }
  /** Place where smoke or steam rises. */
  smoke(x: number, y: number, z: number, size = 1, color = '#dfe5ea') { this.puffs.push({ x, y, z, size, color }); return this; }
  /** Moving part: built around its own origin, which stands at x, y, z. `move` gets the object and the time in seconds. */
  move(x: number, y: number, z: number, build: (k: Kit) => void, move: (o: THREE.Object3D, t: number) => void) {
    const k = new Kit(this.color); build(k);
    const m = k.build(), obj = new THREE.Group(); obj.position.set(x, y, z); obj.add(m.group);
    this.moving.push({ obj, move }); this.kids.push(m);
    return this;
  }
  build(): Model {
    const group = new THREE.Group();
    for (const [f, list] of this.parts) {
      const g = mergeGeometries(list); for (const p of list) p.dispose();
      const m = new THREE.Mesh(g, MATERIALS[f]); m.castShadow = m.receiveShadow = true; group.add(m);
    }
    for (const m of this.moving) group.add(m.obj);
    const { moving, kids } = this;
    return { group, smoke: this.puffs, tick: t => { for (const m of moving) m.move(m.obj, t); for (const k of kids) k.tick(t); } };
  }
}
/** Same numbers for the same seed, for scattered details. */
export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
