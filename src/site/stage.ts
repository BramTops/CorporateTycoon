// Renderer, light and camera for models: used by the site view, the product view and the gallery.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Model } from './kit';

const MAX_PUFFS = 160;
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 1, 1600);
  readonly controls: OrbitControls;
  readonly models = new Set<Model>();
  onFrame: ((t: number) => void) | null = null;
  private raf = 0;
  private sun = new THREE.DirectionalLight(0xfff0d6, 3.1);
  private puffs: THREE.InstancedMesh;
  private size: ResizeObserver;
  readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(readonly box: HTMLElement, reach: number, o: { alpha?: boolean; antialias?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: o.antialias ?? true, alpha: o.alpha ?? false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    box.appendChild(this.renderer.domElement);
    const pm = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04);
    this.scene.environment = env.texture; this.scene.environmentIntensity = 0.32; pm.dispose(); room.dispose();
    this.scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x8a8464, 1.25));
    this.sun.position.set(-reach * 0.75, reach * 1.25, reach * 0.8);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = reach * 0.0006;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });
    this.scene.add(this.sun, this.sun.target);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08 });
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false, roughness: 1 }), MAX_PUFFS);
    this.puffs.frustumCulled = false; this.puffs.count = 0; this.scene.add(this.puffs);
    this.size = new ResizeObserver(() => this.resize()); this.size.observe(box);
    this.resize();
    const loop = (now: number) => { this.raf = requestAnimationFrame(loop); this.frame(now / 1000); };
    this.raf = requestAnimationFrame(loop);
  }
  add(m: Model, x = 0, z = 0) { m.group.position.set(x, 0, z); this.scene.add(m.group); this.models.add(m); return m; }
  remove(m: Model) { this.scene.remove(m.group); this.models.delete(m); m.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
  private resize() { const w = this.box.clientWidth || 1, h = this.box.clientHeight || 1; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  private frame(t: number) {
    const time = this.still ? 0 : t, m4 = new THREE.Matrix4(), color = new THREE.Color();
    let n = 0;
    for (const m of this.models) {
      m.tick(time);
      if (m.group.visible) for (const s of m.smoke) for (let i = 0; i < 7 && n < MAX_PUFFS; i++) {
        const a = (time * 0.12 + i / 7) % 1, r = s.size * (0.35 + a * 1.5) * Math.min(1, (1 - a) * 3);
        m4.makeScale(r, r, r).setPosition(m.group.position.x + s.x + a * a * 5 * s.size + Math.sin(i * 9) * 0.3, m.group.position.y + s.y + a * 9 * s.size, m.group.position.z + s.z - a * 2 * s.size);
        this.puffs.setMatrixAt(n, m4); this.puffs.setColorAt(n++, color.set(s.color));
      }
    }
    this.puffs.count = n; this.puffs.instanceMatrix.needsUpdate = true; if (this.puffs.instanceColor) this.puffs.instanceColor.needsUpdate = true;
    this.onFrame?.(t);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    cancelAnimationFrame(this.raf); this.size.disconnect(); this.controls.dispose();
    for (const m of [...this.models]) this.remove(m);
    this.scene.environment?.dispose(); this.puffs.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
