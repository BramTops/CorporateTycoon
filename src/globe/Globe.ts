// Presentation only: draws what it is given and reports clicks. Adapted from Orthodrome's globe: same world, camera and borders, with
// sales regions instead of countries, and travelling staff instead of an airline network.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { WorldAssets } from './world/ground';
import { World } from './world/World';
import { SalesReps } from './SalesRep';

/** A sales region: its shape, and where its markers stand. */
export interface Area { name: string; lat: number; lon: number; rings: number[][][] }
export interface Flight { id: number; from: number; to: number; leave: number; arrive: number /* days */; color: string }
export interface MapView {
  fills: ({ color: string; alpha: number } | null)[]; // per region
  known: boolean[]; // the others are drawn dim
  sel: number; // selected region, -1 = none
  markers: Map<number, string>; // HTML per region; elements with data-unit or data-site can be clicked
  flights: Flight[];
  gains: { from: number; to: number; color: string }[];
}
export interface GlobeCallbacks {
  onRegion(r: number): void;
  onEmpty(): void;
  /** Right click: send the selected staff there. */
  onSend(r: number): void;
  onUnit(id: number, add: boolean): void;
  onSite(id: number): void;
  /** HTML of the popup when pointing at a region. */
  describe(r: number): string;
}

/** Matches three.js SphereGeometry UVs, so equirectangular textures line up. */
const WHITE = new THREE.Color(1, 1, 1); // planes are lighter than the regions and routes in the same company colour
export function toVec(lat: number, lon: number, r = 1): THREE.Vector3 {
  const phi = ((lon + 180) * Math.PI) / 180, theta = ((90 - lat) * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * r, Math.cos(theta) * r, Math.sin(phi) * Math.sin(theta) * r);
}
export function toLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const n = v.clone().normalize();
  const lat = 90 - (Math.acos(n.y) * 180) / Math.PI;
  let lon = (Math.atan2(n.z, -n.x) * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

const ARC_SEGMENTS = 64;
const FLIGHT_MS = 1100;
const PLANE_FRAME_MS = 1000 / 30;
const FRAME_MARGIN = 48; // px kept free around framed points inside the free area
const MIN_DIST = 1.09;
const MOVE_KEYS: Record<string, [east: number, north: number]> = { KeyW: [0, 1], KeyA: [-1, 0], KeyS: [0, -1], KeyD: [1, 0] }; // by position, so also right on AZERTY
const MOVE_SPEED = 0.7, MOVE_MAX = 1.2; // radians per second: per globe radius of height, so the speed on screen is the same at every zoom level, and at most
const MOVE_EASE = 7; // higher = starts and stops faster
const FRAME_MIN_DIST = 1.18; // keep more context when automatically framing a selection
const MAX_TILT = 36 * Math.PI / 180, TILT_FROM = 2.1; // full tilt at FRAME_MIN_DIST and closer
const MODELS_FROM = 1.8, MODELS_FULL = 1.66; // camera distances between which plane models replace the flat icons
const FAR = 2.25; // markers show less from further away than this
const markerOffsets = [0, 10, 20, 32, 48].flatMap(distance =>
  Array.from({ length: distance ? 8 : 1 }, (_, i) => ({
    distance, dx: Math.round(distance * Math.cos(i * Math.PI / 4)), dy: Math.round(distance * Math.sin(i * Math.PI / 4)),
  })));
// Reused scratch objects so per-frame code does not allocate
const _c = new THREE.Color(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _s = new THREE.Spherical(), _m = new THREE.Matrix4(), _frustum = new THREE.Frustum();
const PLANE_PATH = 'M12 1.8c.9 0 1.5 1 1.5 2.2v5.3l8 4.6v2.1l-8-2.3v4.6l2.4 1.8v1.7L12 20.9l-3.9 1v-1.7l2.4-1.8v-4.6l-8 2.3V14l8-4.6V4c0-1.2.6-2.2 1.5-2.2z';
const STATUS_W = 4096, STATUS_H = 2048;
const OVERLAY_W = 2048, OVERLAY_H = 1024, ID_W = 2048, ID_H = 1024;
const BORDER_TOL_SQ = 0.00018 ** 2; // Douglas-Peucker tolerance (~1.1 km) for crisp close-up borders
const BORDER_COLS = 12, BORDER_ROWS = 6; // 72 spatial buckets so off-screen / far-side borders are tightly culled

/** Iterative Douglas-Peucker simplification on 3D globe points. */
function simplifyRing(pts: THREE.Vector3[], tolSq: number): THREE.Vector3[] {
  const n = pts.length;
  if (n <= 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: number[] = [0, n - 1];
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!;
    const A = pts[a], B = pts[b];
    const abx = B.x - A.x, aby = B.y - A.y, abz = B.z - A.z;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let best = -1, bestD2 = tolSq;
    for (let i = a + 1; i < b; i++) {
      const P = pts[i];
      const apx = P.x - A.x, apy = P.y - A.y, apz = P.z - A.z;
      const t = abLenSq > 1e-12 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq)) : 0;
      const dx = apx - t * abx, dy = apy - t * aby, dz = apz - t * abz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > bestD2) { bestD2 = d2; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push(a, best, best, b); }
  }
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

interface BorderBucket { mesh: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; sphere: THREE.Sphere }
interface Arc { flight: Flight; pts: THREE.Vector3[]; line: Line2; shadow: THREE.Mesh | null; color: THREE.Color }

export class Globe {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private rig: THREE.PerspectiveCamera; // what the player and fly-to move, always looking straight down
  private controls: OrbitControls;
  private earth: THREE.Mesh;
  private overlayCtx: CanvasRenderingContext2D;
  private overlayTex: THREE.CanvasTexture;
  private status: { map: OffscreenCanvas; tex: THREE.Texture }; // known regions
  private statusKey = '?';
  private overlayKey = '';
  private borderBuckets: BorderBucket[] = [];
  private borderMat: THREE.LineBasicMaterial;
  private borderRuns: [number, number, number][][] = []; // per region: [bucketIdx, startVert, endVert][]
  private outline: LineSegments2; // of the selected region
  private outlineOf = -1;
  private idMap: Uint8ClampedArray;
  private planeGeo = new THREE.BufferGeometry();
  private planeMat: THREE.ShaderMaterial;
  private arcs = new Map<number, Arc>();
  private markerLayer: HTMLDivElement;
  private reps?: SalesReps;
  private crossings = new Map<string, THREE.Vector3>();
  private arrows = new Map<string, { el: HTMLElement; from: number; to: number; point: THREE.Vector3; lane: number }>();
  private markers = new Map<number, { el: HTMLDivElement; html: string; pos: string }>();
  private tooltip: HTMLDivElement;
  private hovered = -1;
  private spots: THREE.Vector3[]; // where the markers of each region stand
  private fly: { fromDir: THREE.Vector3; toDir: THREE.Vector3; fromDist: number; toDist: number; fx: number; fy: number; tx: number; ty: number; start: number } | null = null;
  private offX = 0; private offY = 0; // px shift of the globe centre to the middle of the area between the panels
  private framed = false; // first framing snaps instead of flying
  private world: World;
  private needsRender = true; // scene and camera changes bypass the plane animation cap
  private renderedClock = 0;
  private planeFrame = -1;
  private moved = false; // the controls also move the camera between frames (mouse wheel), which their update() then no longer reports
  private viewDirty = true; // camera or label set changed, so HTML overlays must be repositioned
  private pendingHover: PointerEvent | null = null;
  private pointer: PointerEvent | null = null; // last one over the globe
  private keys = new Set<string>(); // held movement keys
  private velocity = new THREE.Vector2(); // east, north; 1 = full speed
  private far = false;
  private w = 1; private h = 1; // container size, cached so screen() never forces a layout
  private clock = 0; // game days incl. fraction, for plane animation
  private raf = 0;
  private down: { x: number; y: number } | null = null;

  constructor(private container: HTMLElement, private areas: Area[], private cb: GlobeCallbacks, private assets: WorldAssets, from: THREE.Vector3 | null, antialias = true) {
    // Keep the globe at one pixel per CSS pixel so fill-rate stays fast; MSAA is configured per WebGL context. HTML labels stay native resolution.
    this.renderer = new THREE.WebGLRenderer({ antialias, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.01, 200);
    this.camera.position.copy(from ?? toVec(30, 10, 3.2));
    this.framed = !!from;
    this.rig = this.camera.clone();
    this.scene.add(this.camera);
    this.controls = new OrbitControls(this.rig, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, minDistance: MIN_DIST, maxDistance: 9 });
    this.controls.addEventListener('start', () => (this.fly = null));
    this.controls.addEventListener('change', () => (this.moved = true));

    // Lighting follows the camera so the side you look at is always lit
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-1, 1, 1.5);
    this.camera.add(sun);

    // The 3D world is drawn first. Then its depth is replaced by this invisible smooth sphere, so mountains never hide
    // borders, routes or airports, while the far side of the globe still does.
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
    this.earth.renderOrder = 0.9;
    this.earth.onBeforeRender = r => r.clearDepth();
    this.scene.add(this.earth);
    const redraw = () => (this.needsRender = this.viewDirty = true);

    // Keep fills on the texture, but draw borders at one screen pixel at every zoom.
    const oc = document.createElement('canvas');
    oc.width = OVERLAY_W; oc.height = OVERLAY_H;
    this.overlayCtx = oc.getContext('2d')!;
    this.overlayTex = new THREE.CanvasTexture(oc);
    this.overlayTex.colorSpace = THREE.SRGBColorSpace;
    this.overlayTex.anisotropy = 1;
    const map = new OffscreenCanvas(STATUS_W, STATUS_H), tex = new THREE.CanvasTexture(map);
    tex.format = THREE.RGFormat; // red: status, green: ownership only (including mipmaps)
    tex.wrapS = THREE.RepeatWrapping;
    this.status = { map, tex };
    this.world = new World(this.renderer, this.scene, assets, this.overlayTex, tex, redraw); // colours the terrain itself with the overlay

    const bucketVerts: number[][] = Array.from({ length: BORDER_COLS * BORDER_ROWS }, () => []);
    this.borderMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    for (const country of areas) {
      const runs: [number, number, number][] = [];
      for (const ring of country.rings) {
        const raw = ring.map(([lon, lat]) => toVec(lat, lon, this.radiusAt(lat, lon)));
        const pts = simplifyRing(raw, BORDER_TOL_SQ);
        for (let k = 1; k < pts.length; k++) {
          const p0 = pts[k - 1], p1 = pts[k];
          const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5, mz = (p0.z + p1.z) * 0.5;
          const len = Math.hypot(mx, my, mz) || 1;
          const lat = 90 - (Math.acos(Math.max(-1, Math.min(1, my / len))) * 180) / Math.PI;
          let lon = (Math.atan2(mz, -mx) * 180) / Math.PI - 180;
          if (lon < -180) lon += 360;
          const row = Math.min(BORDER_ROWS - 1, Math.max(0, Math.floor((90 - lat) / (180 / BORDER_ROWS))));
          const col = Math.min(BORDER_COLS - 1, Math.max(0, Math.floor(((lon + 180) % 360) / (360 / BORDER_COLS))));
          const b = row * BORDER_COLS + col;
          const arr = bucketVerts[b];
          const start = arr.length / 3;
          arr.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
          const last = runs[runs.length - 1];
          if (last && last[0] === b && last[2] === start) last[2] = start + 2;
          else runs.push([b, start, start + 2]);
        }
      }
      this.borderRuns.push(runs);
    }
    for (const verts of bucketVerts) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array((verts.length / 3) * 4), 4, true));
      geometry.computeBoundingSphere();
      const mesh = new THREE.LineSegments(geometry, this.borderMat);
      mesh.renderOrder = 1.5;
      mesh.frustumCulled = false; // culled together with horizon test in loop()
      mesh.visible = verts.length > 0;
      this.scene.add(mesh);
      this.borderBuckets.push({ mesh, sphere: geometry.boundingSphere! });
    }

    // Hidden id map for country picking: each country filled with its index as colour
    const ic = document.createElement('canvas');
    ic.width = ID_W; ic.height = ID_H;
    const ictx = ic.getContext('2d', { willReadFrequently: true })!;
    ictx.imageSmoothingEnabled = false;
    areas.forEach((c, idx) => {
      ictx.fillStyle = `rgb(${(idx + 1) & 255},${(idx + 1) >> 8},0)`;
      this.tracePath(ictx, c, ID_W, ID_H);
      ictx.fill('evenodd');
    });
    this.idMap = ictx.getImageData(0, 0, ID_W, ID_H).data;

    // Stars
    const sp = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 40);
      sp.set([v.x, v.y, v.z], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.8 })));

    this.outline = new LineSegments2(new LineSegmentsGeometry(), new LineMaterial({ color: 0xffd166, linewidth: 3, transparent: true, depthWrite: false }));
    this.outline.renderOrder = 1.6; this.outline.frustumCulled = false; this.outline.visible = false;
    this.scene.add(this.outline);

    this.spots = areas.map(a => toVec(a.lat, a.lon, this.radiusAt(a.lat, a.lon)));

    const maxPlanes = 400;
    this.planeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPlanes * 3), 3));
    this.planeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxPlanes * 3).fill(1), 3));
    this.planeGeo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(maxPlanes).fill(0.02), 1));
    this.planeGeo.setAttribute('angle', new THREE.BufferAttribute(new Float32Array(maxPlanes), 1));
    this.planeGeo.setDrawRange(0, 0);
    this.planeMat = this.pointMaterial(PLANE_PATH, 11, 26);
    const planes = new THREE.Points(this.planeGeo, this.planeMat);
    planes.renderOrder = 4;
    planes.frustumCulled = false;
    this.scene.add(planes);

    this.markerLayer = document.createElement('div');
    this.markerLayer.className = 'globe-labels';
    container.appendChild(this.markerLayer);
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'globe-tooltip';
    container.append(this.tooltip);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', e => (this.down = { x: e.clientX, y: e.clientY }));
    el.addEventListener('pointercancel', () => (this.down = null));
    el.addEventListener('pointerup', e => {
      const click = this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 5;
      this.down = null;
      if (!click) return;
      const r = this.pickRegion(e.offsetX, e.offsetY);
      if (e.button === 2) { if (r >= 0) cb.onSend(r); }
      else if (r >= 0) cb.onRegion(r); else cb.onEmpty();
    });
    el.addEventListener('contextmenu', e => e.preventDefault());
    this.markerLayer.addEventListener('contextmenu', e => { e.preventDefault(); const r = this.markerRegion(e.target); if (r >= 0) cb.onSend(r); });
    this.markerLayer.addEventListener('click', e => {
      const t = e.target as HTMLElement, unit = t.closest<HTMLElement>('[data-unit]'), site = t.closest<HTMLElement>('[data-site]'), r = this.markerRegion(t);
      if (unit) cb.onUnit(+unit.dataset.unit!, e.shiftKey || e.ctrlKey); else if (site) cb.onSite(+site.dataset.site!); else if (r >= 0) cb.onRegion(r);
    });
    this.markerLayer.addEventListener('wheel', e => { e.preventDefault(); el.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); // zooming works on top of markers too
    el.addEventListener('pointermove', e => (this.pendingHover = this.pointer = e)); // picked once per frame in loop()
    el.addEventListener('pointerleave', () => { this.pendingHover = this.pointer = null; this.hovered = -1; this.tooltip.style.display = 'none'; });
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.releaseKeys);
    this.resize();
    this.loop();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.releaseKeys);
    this.world.dispose();
    this.reps?.dispose();
    for (const b of this.borderBuckets) b.mesh.geometry.dispose();
    for (const id of [...this.arcs.keys()]) this.dropArc(id);
    this.outline.geometry.dispose(); this.outline.material.dispose();
    this.borderMat.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // switching MSAA makes a new context; browsers allow only a few at once
    this.container.innerHTML = '';
  }

  /** Where the camera is, to continue there with a new globe. */
  get viewpoint(): THREE.Vector3 { return this.rig.position.clone(); }

  /** Radius for things lying on the ground: draped over the 3D terrain. */
  private radiusAt(lat: number, lon: number) { return 1.0004 + this.assets.riseAt(lat, lon); }

  private tilt(dist: number) { return MAX_TILT * (1 - THREE.MathUtils.smoothstep(dist, FRAME_MIN_DIST, TILT_FROM)); }

  /** Leans the drawn camera back around the ground point the rig looks at, keeping its distance to that point. */
  private lean() {
    const dist = this.rig.position.length(), a = this.tilt(dist) * (1 - this.introBlend);
    _v.set(1, 0, 0).applyQuaternion(this.rig.quaternion);
    _q.setFromAxisAngle(_v, a);
    this.camera.quaternion.copy(this.rig.quaternion).premultiply(_q);
    _v.copy(this.rig.position).divideScalar(dist);
    this.camera.position.copy(_v).multiplyScalar(dist - 1).applyQuaternion(_q).add(_v);
  }

  /** Icon texture: red = fill, green = dark outline (so icons read on any ground). */
  private iconTexture(path: string) {
    const n = 64, c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d')!, p = new Path2D(path);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, n, n);
    ctx.setTransform(n / 28, 0, 0, n / 28, (2 * n) / 28, (2 * n) / 28); // 24-grid plus 2 units margin for the outline
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = ctx.fillStyle = '#0f0';
    ctx.stroke(p); ctx.fill(p);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#f00'; ctx.fill(p);
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false; // gl_PointCoord runs top-down, like the canvas
    return tex;
  }

  /** Point sprites showing an icon, tinted per point; `angle` turns it clockwise on screen (radians, 0 = nose up). */
  private pointMaterial(path: string, minPx: number, maxPx: number) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { scale: { value: 1 }, show: { value: 1 }, map: { value: this.iconTexture(path) } },
      vertexShader: `attribute float size; attribute vec3 color; attribute float angle; varying vec3 vC; varying float vA; uniform float scale; uniform float show;
        void main(){ vC = color; vA = angle; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size <= 0.0 ? 0.0 : clamp(size * scale / -mv.z, ${minPx.toFixed(1)}, ${maxPx.toFixed(1)}) * show; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float s = sin(vA), k = cos(vA);
          vec4 t = texture2D(map, vec2(k * c.x + s * c.y, -s * c.x + k * c.y) + 0.5);
          float a = max(t.r, t.g); if (a < 0.03) discard;
          gl_FragColor = vec4(mix(vec3(0.02, 0.04, 0.08), vC, t.r / a), a); }`,
    });
  }

  private introCamera() {
    const dx = this.w * 0.65;
    const chord = Math.hypot(dx, this.h);
    const focal = this.h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const originalRadius = Math.min(chord * 1.6, this.h * 3.3);
    const distance = 1 + 2 * (Math.hypot(1, focal / originalRadius) - 1);
    const radius = focal / Math.sqrt(distance ** 2 - 1);

    // Keep the same Earth coverage as the lower orbit while looking farther down.
    // Sample horizontal strips to account for the more curved horizon at this altitude.
    const coverage = (r: number, offset: number) => {
      const cx = this.w * 0.395 + this.h * offset, cy = this.h / 2 + dx * offset;
      let area = 0;
      for (let i = 0; i < 64; i++) {
        const y = this.h * (i + 0.5) / 64 - cy;
        const half = Math.sqrt(Math.max(0, r * r - y * y));
        area += Math.max(0, Math.min(this.w, cx + half) - Math.max(0, cx - half));
      }
      return area;
    };
    const target = coverage(originalRadius, Math.sqrt((originalRadius / chord) ** 2 - 0.25));
    let low = 0, high = radius / chord;
    for (let i = 0; i < 16; i++) {
      const mid = (low + high) / 2;
      if (coverage(radius, mid) > target) low = mid;
      else high = mid;
    }
    const offset = (low + high) / 2;
    return { distance, x: this.h * offset - this.w * 0.105, y: dx * offset };
  }

  private resize = () => {
    const w = this.w = this.container.clientWidth, h = this.h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    const ins = this.insets();
    this.offX = (ins.left - ins.right) / 2; this.offY = (ins.top - ins.bottom) / 2;
    if (this.intro) {
      const { distance, x, y } = this.introCamera();
      this.fly = null;
      this.rig.position.setLength(distance);
      this.offX = x;
      this.offY = y;
    }
    this.applyOffset();
    const scale = (h * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.planeMat.uniforms.scale.value = scale;
    this.outline.material.resolution.set(w, h);
    for (const a of this.arcs.values()) a.line.material.resolution.set(w, h);
    this.needsRender = this.viewDirty = true;
  };

  private tracePath(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, c: Area, w: number, h: number) {
    ctx.beginPath();
    for (const ring of c.rings) {
      ring.forEach(([lon, lat], k) => {
        const x = ((lon + 180) / 360) * w, y = ((90 - lat) / 180) * h;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
  }

  /** Paints which regions are investigated (white); the rest is drawn dim. */
  private drawStatus(known: boolean[]) {
    const { map, tex } = this.status, ctx = map.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, STATUS_W, STATUS_H);
    ctx.lineJoin = 'round'; ctx.lineWidth = 5;
    for (const [fill, on] of [['#fff', true], ['#580000', false]] as const) {
      ctx.fillStyle = ctx.strokeStyle = fill;
      this.areas.forEach((a, r) => { if (!!known[r] === on) { this.tracePath(ctx, a, STATUS_W, STATUS_H); ctx.fill('evenodd'); if (on) ctx.stroke(); } });
    }
    tex.needsUpdate = true;
    this.world.setStatus((mask, w, h) => this.areas.forEach((a, r) => { if (known[r]) { this.tracePath(mask, a, w, h); mask.fill('evenodd'); mask.stroke(); } }));
    this.viewDirty = true;
  }

  /** The switches in world/fx.ts changed. */
  applyFx() { this.world.applyFx(); this.overlayKey = ''; this.needsRender = this.viewDirty = true; }

  // ---------- state sync ----------

  setClock(days: number) { this.clock = days; }

  // Use the shared border vertex closest to the midpoint. Sea links have no shared vertices.
  private crossing(from: number, to: number) {
    const key = [from, to].sort().join('/');
    const cached = this.crossings.get(key);
    if (cached) return cached;
    const vertices = new Set(this.areas[from].rings.flat().map(p => p.join()));
    const mid = this.spots[from].clone().add(this.spots[to]).normalize();
    let best = Infinity, point = mid;
    for (const ring of this.areas[to].rings) for (const p of ring) {
      if (!vertices.has(p.join())) continue;
      const v = toVec(p[1], p[0]), d = v.distanceToSquared(mid);
      if (d < best) { best = d; point = v.multiplyScalar(this.radiusAt(p[1], p[0])); }
    }
    this.crossings.set(key, point);
    return point;
  }

  private updateArrows(gains: MapView['gains']) {
    const lanes = new Map<THREE.Vector3, number>(), active = new Set<string>();
    for (const { from, to, color } of gains) {
      const key = `${from}/${to}/${color}`, point = this.crossing(from, to);
      active.add(key);
      const lane = lanes.get(point) ?? 0;
      lanes.set(point, lane + 1);
      let arrow = this.arrows.get(key);
      if (!arrow) {
        const el = document.createElement('div');
        el.className = 'share-arrow';
        el.innerHTML = `<svg viewBox="0 0 36 22" fill="${color}" stroke="white" stroke-width="1.5" stroke-linejoin="round"><path d="M2 7H18V1L34 11L18 21V15H2Z"/></svg>`;
        this.markerLayer.prepend(el);
        this.arrows.set(key, arrow = { el, from, to, point, lane });
        this.needsRender = this.viewDirty = true;
      }
      if (arrow.lane !== lane) { arrow.lane = lane; this.needsRender = this.viewDirty = true; }
    }
    for (const [key, a] of this.arrows) if (!active.has(key)) { a.el.remove(); this.arrows.delete(key); this.needsRender = this.viewDirty = true; }
  }

  update(v: MapView) {
    const skey = v.known.map(Number).join('');
    if (skey !== this.statusKey) { this.statusKey = skey; this.drawStatus(v.known); }
    const okey = `${skey}|${v.sel}|${v.fills.map(f => (f ? f.color + f.alpha.toFixed(2) : '')).join()}`;
    if (okey !== this.overlayKey) { this.overlayKey = okey; this.drawOverlay(v); }
    if (v.sel !== this.outlineOf) this.drawOutline(v.sel);
    this.updateArrows(v.gains);

    for (const [r, html] of v.markers) {
      let m = this.markers.get(r);
      if (!m) {
        const el = document.createElement('div');
        el.className = 'marker'; el.dataset.region = String(r);
        this.markerLayer.appendChild(el);
        this.markers.set(r, m = { el, html: '', pos: '?' });
        this.needsRender = this.viewDirty = true;
      }
      if (m.html !== html) {
        m.html = html; m.el.innerHTML = html;
        this.needsRender = this.viewDirty = true;
        if (html.includes('data-rep')) this.reps ??= new SalesReps();
      }
      if (m.el.classList.contains('sel') !== (r === v.sel)) {
        m.el.classList.toggle('sel', r === v.sel);
        this.needsRender = this.viewDirty = true;
      }
    }
    for (const [r, m] of this.markers) if (!v.markers.has(r)) { m.el.remove(); this.markers.delete(r); this.needsRender = this.viewDirty = true; }

    const alive = new Set(v.flights.map(f => f.id));
    for (const f of v.flights) { const a = this.arcs.get(f.id); if (a && a.flight.leave !== f.leave) this.dropArc(f.id); if (!this.arcs.has(f.id)) this.makeArc(f); }
    for (const id of this.arcs.keys()) if (!alive.has(id)) this.dropArc(id);
  }

  private drawOverlay(v: MapView) {
    const ctx = this.overlayCtx, tint = new THREE.Color(), attrs = this.borderBuckets.map(b => b.mesh.geometry.getAttribute('color') as THREE.BufferAttribute);
    ctx.clearRect(0, 0, OVERLAY_W, OVERLAY_H);
    this.areas.forEach((a, r) => {
      const f = v.fills[r], selected = r === v.sel;
      if (f) { this.tracePath(ctx, a, OVERLAY_W, OVERLAY_H); ctx.globalAlpha = Math.min(1, f.alpha + (selected ? 0.12 : 0)); ctx.fillStyle = f.color; ctx.fill('evenodd'); ctx.globalAlpha = 1; }
      tint.setHex(v.known[r] ? 0xf2f8ff : 0xb6c4d4);
      for (const [b, start, end] of this.borderRuns[r]) for (let k = start; k < end; k++) attrs[b].setXYZW(k, tint.r, tint.g, tint.b, v.known[r] ? 0.7 : 0.38);
    });
    for (const a of attrs) a.needsUpdate = true;
    this.overlayTex.needsUpdate = true;
    this.needsRender = true;
  }

  private drawOutline(r: number) {
    this.outlineOf = r;
    this.outline.visible = r >= 0;
    if (r >= 0) {
      const pos: number[] = [];
      for (const ring of this.areas[r].rings) {
        const pts = simplifyRing(ring.map(([lon, lat]) => toVec(lat, lon, this.radiusAt(lat, lon) + 0.0004)), BORDER_TOL_SQ);
        for (let k = 1; k < pts.length; k++) pos.push(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z, pts[k].x, pts[k].y, pts[k].z);
      }
      this.outline.geometry.dispose();
      this.outline.geometry = new LineSegmentsGeometry().setPositions(pos);
      this.outline.material.resolution.set(this.w, this.h);
    }
    this.needsRender = true;
  }

  private arcPoints(a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] {
    const ra = a.length(), rb = b.length();
    const A = a.clone().normalize(), Bv = b.clone().normalize();
    const w = A.angleTo(Bv), h = 0.004 + 0.22 * (w / Math.PI);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= ARC_SEGMENTS; k++) {
      const t = k / ARC_SEGMENTS;
      const p = w < 1e-6 ? A.clone()
        : A.clone().multiplyScalar(Math.sin((1 - t) * w)).add(Bv.clone().multiplyScalar(Math.sin(t * w))).divideScalar(Math.sin(w));
      pts.push(p.normalize().multiplyScalar(ra + (rb - ra) * t + h * Math.sin(Math.PI * t)));
    }
    return pts;
  }

  private makeArc(flight: Flight) {
    const pts = this.arcPoints(this.spots[flight.from], this.spots[flight.to]), color = new THREE.Color(flight.color);
    const line = new Line2(new LineGeometry().setPositions(pts.flatMap(p => [p.x, p.y, p.z])),
      new LineMaterial({ color, linewidth: 2.2, transparent: true, opacity: 0.8, depthWrite: false, resolution: new THREE.Vector2(this.w, this.h) }));
    line.renderOrder = 2.5;
    const shadow = this.world.symbols.routeShadow(pts);
    this.scene.add(line); if (shadow) this.scene.add(shadow);
    this.arcs.set(flight.id, { flight, pts, line, shadow, color });
    this.needsRender = true;
  }
  private dropArc(id: number) {
    const a = this.arcs.get(id)!;
    this.scene.remove(a.line); a.line.geometry.dispose(); a.line.material.dispose();
    if (a.shadow) { this.scene.remove(a.shadow); a.shadow.geometry.dispose(); }
    this.arcs.delete(id);
    this.needsRender = true;
  }

  // ---------- camera ----------

  private applyOffset() {
    this.camera.setViewOffset(this.w, this.h, -this.offX, -this.offY, this.w, this.h);
  }

  /** Free screen area between the HTML panels, read from the DOM so it follows the window size and the open screen. */
  private insets() {
    const c = this.container.getBoundingClientRect(), out = { left: 0, right: 0, top: 0, bottom: 0 };
    const edge = (sel: string, f: (r: DOMRect) => void) => document.querySelectorAll(sel).forEach(e => f(e.getBoundingClientRect()));
    edge('.screen, .setup', r => { if (r.width < c.width * 0.8) out.left = Math.max(out.left, r.right - c.left); });
    edge('.topbar', r => (out.top = r.bottom - c.top));
    edge('.console', r => (out.bottom = c.bottom - r.top));
    return out;
  }

  private flyTo(dir: THREE.Vector3, dist: number, ox: number, oy: number, instant: boolean) {
    this.fly = { fromDir: this.rig.position.clone().normalize(), toDir: dir.clone().normalize(), fromDist: this.rig.position.length(), toDist: dist,
      fx: this.offX, fy: this.offY, tx: ox, ty: oy, start: performance.now() };
    if (instant) { this.rig.position.copy(dir).setLength(dist); this.offX = ox; this.offY = oy; this.applyOffset(); this.fly = null; this.needsRender = this.viewDirty = true; }
  }

  /**
   * Camera that fits all points into the area between the panels. The camera keeps looking at the globe centre; the centre is
   * shifted to the middle of the free area with a view offset, and the distance is solved so every point projects inside it.
   */
  private frame(pts: THREE.Vector3[]) {
    if (!pts.length) return;
    const ins = this.insets();
    const hw = Math.max(60, (this.w - ins.left - ins.right) / 2 - FRAME_MARGIN), hh = Math.max(60, (this.h - ins.top - ins.bottom) / 2 - FRAME_MARGIN);
    const dir = new THREE.Vector3();
    for (const p of pts) dir.add(p);
    if (dir.lengthSq() < 1e-6) dir.copy(pts[0]);
    dir.normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(dir);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(dir, right);
    const f = (this.h / 2) / Math.tan((this.camera.fov * Math.PI) / 360); // px per unit at depth 1
    let dist = FRAME_MIN_DIST;
    for (const p of pts) dist = Math.max(dist, p.dot(dir) + Math.max((Math.abs(p.dot(right)) * f) / hw, (Math.abs(p.dot(up)) * f) / hh));
    // A leaning camera sees the points in perspective: step back until they all fit
    const outside = () => {
      const a = this.tilt(dist), c = Math.cos(a), s = Math.sin(a);
      return pts.some(p => {
        const y = p.dot(up), z = p.dot(dir) - 1, depth = dist - 1 - (z * c - y * s);
        return depth <= 0 || Math.abs(p.dot(right)) * f > hw * depth || Math.abs(y * c + z * s) * f > hh * depth;
      });
    };
    while (dist < this.controls.maxDistance && outside()) dist *= 1.01;
    dist = Math.min(this.controls.maxDistance, dist);
    const instant = !this.framed;
    this.framed = true;
    this.flyTo(dir, dist, (ins.left - ins.right) / 2, (ins.top - ins.bottom) / 2, instant);
  }
  /** Title scene: the world, large and slowly turning. */
  setIntro(on: boolean) {
    this.intro = on;
    this.borderMat.visible = !on;
    this.controls.autoRotate = on && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.controls.autoRotateSpeed = 0.18;
    this.markerLayer.hidden = on;
    if (on) {
      if (!this.framed) this.introBlend = 1;
      const o = this.introCamera();
      this.flyTo(toVec(25, 30, 1), o.distance, o.x, o.y, !this.framed);
      this.framed = true;
    }
  }
  frameRegions(rs: number[]) { this.frame(rs.map(r => this.spots[r])); }
  flyToPlace(lat: number, lon: number) { this.flyTo(toVec(lat, lon), Math.min(this.rig.position.length(), 2), this.offX, this.offY, false); }
  /** The panels changed: moves the middle of the globe to the middle of what is left. */
  recentre() {
    const i = this.insets(), x = (i.left - i.right) / 2, y = (i.top - i.bottom) / 2;
    if (!this.intro && (x !== this.offX || y !== this.offY)) this.flyTo(this.rig.position.clone(), this.rig.position.length(), x, y, false);
  }
  /** What the camera looks at, for the minimap. `span`: half the visible width in degrees. */
  get looking() { const { lat, lon } = toLatLon(this.rig.position), d = this.rig.position.length(); return { lat, lon, span: Math.min(80, ((d - 1) * 24 * this.w) / this.h) }; }

  // ---------- picking ----------

  private screen(v: THREE.Vector3) {
    const p = _v.copy(v).project(this.camera);
    return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h };
  }
  /** 0 = flat icons, 1 = 3D models. */
  private nearness(dist: number) { return 1 - THREE.MathUtils.smoothstep(dist, MODELS_FULL, MODELS_FROM); }
  private pointerRay(x: number, y: number) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.camera);
    return ray;
  }
  private pickRegion(x: number, y: number): number {
    const hit = this.pointerRay(x, y).intersectObject(this.earth)[0];
    if (!hit) return -1;
    const { lat, lon } = toLatLon(hit.point);
    const px = Math.min(ID_W - 1, Math.floor(((lon + 180) / 360) * ID_W)), py = Math.min(ID_H - 1, Math.floor(((90 - lat) / 180) * ID_H));
    const o = (py * ID_W + px) * 4;
    return this.idMap[o] + (this.idMap[o + 1] << 8) - 1;
  }
  private markerRegion(t: EventTarget | null) { return +((t as HTMLElement).closest<HTMLElement>('.marker')?.dataset.region ?? -1); }
  private hover(e: PointerEvent) {
    if (this.down || this.intro) return;
    const x = e.offsetX, y = e.offsetY, r = this.pickRegion(x, y);
    this.renderer.domElement.style.cursor = r >= 0 ? 'pointer' : 'grab';
    this.tooltip.style.display = r >= 0 ? 'block' : 'none';
    if (r < 0) { this.hovered = -1; return; }
    if (r !== this.hovered) { this.hovered = r; this.tooltip.innerHTML = this.cb.describe(r); }
    this.tooltip.style.transform = `translate(${Math.min(x + 14, this.w - this.tooltip.offsetWidth - 6)}px, ${y + 14}px)`;
  }

  // ---------- keyboard ----------

  private keyDown = (e: KeyboardEvent) => {
    if (!(e.code in MOVE_KEYS) || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).matches?.('input, select, textarea')) return;
    this.keys.add(e.code);
  };
  private keyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private releaseKeys = () => this.keys.clear(); // the key-up goes to another window

  /** Moves the camera with the held keys, or lets it slow down after them. Returns whether it moved. */
  private steer(dt: number, dist: number): boolean {
    let east = 0, north = 0;
    if (!this.container.inert) for (const k of this.keys) { east += MOVE_KEYS[k][0]; north += MOVE_KEYS[k][1]; }
    const v = this.velocity, len = Math.hypot(east, north) || 1; // not faster diagonally
    if (east || north) this.fly = null;
    else if (this.fly) v.set(0, 0);
    v.set(THREE.MathUtils.damp(v.x, east / len, MOVE_EASE, dt), THREE.MathUtils.damp(v.y, north / len, MOVE_EASE, dt));
    if (!east && !north && v.length() < 0.005) v.set(0, 0);
    if (!v.x && !v.y) return false;
    const speed = MOVE_SPEED * (dist - 1);
    _s.setFromVector3(this.rig.position);
    _s.theta += v.x * Math.min(MOVE_MAX, speed / Math.max(0.01, Math.sin(_s.phi))) * dt; // meridians are closer together near the poles
    _s.phi -= v.y * Math.min(MOVE_MAX, speed) * dt;
    this.rig.position.setFromSpherical(_s.makeSafe());
    this.pendingHover ??= this.pointer; // the map moves under a still pointer
    return true;
  }

  // ---------- frame ----------

  private layoutMarkers(dist: number) {
    if ((dist > FAR) !== this.far) { this.far = dist > FAR; this.markerLayer.classList.toggle('far', this.far); }
    const occupied: DOMRect[] = [];
    const free = (x: number, y: number, w: number, h: number) =>
      !occupied.some(b => x < b.right + 8 && x + w > b.left - 8 && y < b.bottom + 8 && y + h > b.top - 8);

    // Measure both rows before writing any transforms. A wide name can fit above a neighbouring unit.
    const candidates = Array.from(this.markers, ([r, m]) => {
      const v = this.spots[r], { x, y } = this.screen(v), el = m.el;
      const visible = v.dot(this.camera.position) > 1.04 && x >= 0 && x <= this.w && y >= 0 && y <= this.h;
      const priority = el.classList.contains('sel') ? 4 : el.querySelector('.on') ? 3 :
        el.querySelector('.own, .m-look') ? 2 : el.querySelector('.m-row, .res') ? 1 : 0;
      const boxes: DOMRect[] = [];
      if (visible) {
        const origin = el.getBoundingClientRect();
        for (const child of el.children) {
          const b = child.getBoundingClientRect();
          if (b.width) boxes.push(new DOMRect(x + b.left - origin.left, y + b.top - origin.top, b.width, b.height));
        }
      }
      return { m, x, y, boxes, priority };
    }).sort((a, b) => b.priority - a.priority);

    for (const { m, x, y, boxes, priority } of candidates) {
      const offset = boxes.length && markerOffsets.find(({ dx, dy, distance }) =>
        (priority >= 2 || distance <= 20) && boxes.every(b => free(b.x + dx, b.y + dy, b.width, b.height)));
      const pos = offset ? `translate(${(x + offset.dx).toFixed(1)}px, ${(y + offset.dy).toFixed(1)}px)` : '';
      if (offset) for (const b of boxes) { b.x += offset.dx; b.y += offset.dy; occupied.push(b); }
      if (pos === m.pos) continue;
      m.pos = pos;
      m.el.hidden = !pos;
      if (pos) m.el.style.transform = pos;
    }

    for (const { el, point, from, to, lane } of this.arrows.values()) {
      const a = this.screen(this.spots[from]), b = this.screen(this.spots[to]);
      const dx = b.x - a.x, dy = b.y - a.y, angle = Math.atan2(dy, dx);
      const p = this.screen(point), offset = (from < to ? 1 : -1) * lane * 31;
      const x = p.x - Math.sin(angle) * offset, y = p.y + Math.cos(angle) * offset;
      // Include the travel of the pulse, even at the ends of its animation.
      const w = 29 * Math.abs(Math.cos(angle)) + 11 * Math.abs(Math.sin(angle));
      const h = 29 * Math.abs(Math.sin(angle)) + 11 * Math.abs(Math.cos(angle));
      el.hidden = point.dot(this.camera.position) <= 1.04 || Math.hypot(dx, dy) < 52 || !free(x - w, y - h, 2 * w, 2 * h);
      if (el.hidden) continue;
      occupied.push(new DOMRect(x - w, y - h, 2 * w, 2 * h));
      el.style.transform = `translate(${x}px,${y}px) rotate(${angle}rad)`;
    }
  }

  private intro = false;
  private introBlend = 0;
  private previousFrame = performance.now();

  paused = false; // covered by something else
  private loop = (now = performance.now()) => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.paused) return;
    const flying = !!this.fly;
    if (this.fly) {
      const f = this.fly;
      const t = Math.min(1, Math.max(0, (now - f.start) / FLIGHT_MS));
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      _q.setFromUnitVectors(f.fromDir, f.toDir);
      const dir = _v.copy(f.fromDir).applyQuaternion(_q2.identity().slerp(_q, e));
      // Arc out a little mid-flight for long hops
      const lift = Math.sin(Math.PI * e) * Math.min(1.2, f.fromDir.angleTo(f.toDir) * 0.6);
      this.rig.position.copy(dir.multiplyScalar(f.fromDist + (f.toDist - f.fromDist) * e + lift));
      this.offX = f.fx + (f.tx - f.fx) * e; this.offY = f.fy + (f.ty - f.fy) * e;
      this.applyOffset();
      this.needsRender = this.viewDirty = true;
      if (t >= 1) this.fly = null;
    }
    const dist = this.rig.position.length();
    this.controls.rotateSpeed = Math.min(1, (dist - 1) * 0.5);
    this.controls.zoomSpeed = 0.8;
    const dt = Math.min(0.1, (now - this.previousFrame) / 1000);
    this.previousFrame = now;
    const steering = this.steer(dt, dist);
    this.controls.update(dt);
    const target = this.intro ? 1 : 0;
    if (this.introBlend !== target) {
      this.introBlend = THREE.MathUtils.damp(this.introBlend, target, 8, dt);
      if (Math.abs(this.introBlend - target) < 0.001) this.introBlend = target;
      this.needsRender = this.viewDirty = true;
    }
    if (this.moved || flying || steering) {
      this.moved = false;
      this.needsRender = this.viewDirty = true;
    }
    if (this.viewDirty) { this.lean(); this.camera.rotateZ(-THREE.MathUtils.degToRad(16) * this.introBlend); this.camera.updateMatrixWorld(); }
    if (this.pendingHover) { this.hover(this.pendingHover); this.pendingHover = null; }
    this.reps?.draw(now, this.markerLayer);

    const frame = Math.floor(now / PLANE_FRAME_MS), animated = this.arcs.size > 0 && this.clock !== this.renderedClock;
    if (!this.needsRender && (!animated || frame === this.planeFrame)) return;
    this.planeFrame = frame;
    this.renderedClock = this.clock;
    this.needsRender = false;

    const near = this.nearness(dist), models = this.world.symbols.planes;
    const pos = this.planeGeo.getAttribute('position') as THREE.BufferAttribute, col = this.planeGeo.getAttribute('color') as THREE.BufferAttribute, ang = this.planeGeo.getAttribute('angle') as THREE.BufferAttribute;
    for (const m of Object.values(models)) m.clear();
    let n = 0;
    for (const a of this.arcs.values()) {
      const t = (this.clock - a.flight.leave) / (a.flight.arrive - a.flight.leave);
      if (t < 0 || t >= 1 || n >= pos.count) continue;
      const f = t * (a.pts.length - 1), i = Math.floor(f);
      _v.copy(a.pts[i]).lerp(a.pts[i + 1], f - i);
      pos.setXYZ(n, _v.x, _v.y, _v.z);
      _w.copy(a.pts[i + 1]).sub(a.pts[i]);
      models.arrow.add(_v, _w, a.color, 0.4);
      const s0 = this.screen(a.pts[i]), x0 = s0.x, y0 = s0.y, s1 = this.screen(a.pts[i + 1]);
      ang.setX(n, Math.atan2(s1.x - x0, -(s1.y - y0)));
      _c.copy(a.color).lerp(WHITE, 0.55); _c.convertLinearToSRGB(); // the icon shader skips this step
      col.setXYZ(n, _c.r, _c.g, _c.b);
      n++;
    }
    for (const m of Object.values(models)) m.flush();
    this.planeGeo.setDrawRange(0, n);
    pos.needsUpdate = col.needsUpdate = ang.needsUpdate = n > 0;

    if (this.viewDirty) this.world.update(this.camera, this.h, dist, this.introBlend);
    this.world.setTime(now / 1000);
    this.world.symbols.setView(this.planeMat.uniforms.scale.value, near);
    this.planeMat.uniforms.show.value = 1 - near;
    if (this.viewDirty) {
      _frustum.setFromProjectionMatrix(_m.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
      const camLen = this.camera.position.length();
        for (const b of this.borderBuckets) {
          b.mesh.visible = b.mesh.geometry.attributes.position.count > 0
            && b.sphere.center.dot(this.camera.position) + b.sphere.radius * camLen > 1.0
            && _frustum.intersectsSphere(b.sphere);
        }
      this.layoutMarkers(dist);
    }
    this.viewDirty = false;
    this.renderer.render(this.scene, this.camera);
  };
}
