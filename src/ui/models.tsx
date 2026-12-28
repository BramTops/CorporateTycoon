// The 3D models as React components.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { BuildingKind, IndustryId } from '../sim/data';
import type { Site } from '../sim/sim';
import { product } from '../site/models';
import type { Place } from '../site/models';
import { SiteScene } from '../site/SiteScene';
import { Stage } from '../site/stage';

export function SiteView({ site, place, color, sel, preview, aa, onSelect, onOpen }: { site: Site; place: Omit<Place, 'seed'>; color: string; sel: BuildingKind | null; preview: boolean; aa: boolean; onSelect(k: BuildingKind | null): void; onOpen(k: BuildingKind): void }) {
  const box = useRef<HTMLDivElement>(null), scene = useRef<SiteScene | null>(null), cb = useRef({ onSelect, onOpen });
  cb.current = { onSelect, onOpen };
  useEffect(() => {
    const s = (scene.current = new SiteScene(box.current!, color, { onSelect: k => cb.current.onSelect(k), onOpen: k => cb.current.onOpen(k) }, aa));
    return () => { s.dispose(); scene.current = null; };
  }, [color, aa]);
  useEffect(() => { scene.current?.update(site, place, sel, preview); }); // cheap when nothing changed
  return <div ref={box} className="site3d" role="group" aria-label="Company site" />;
}

const show = (s: Stage, id: IndustryId, tier: number, color: string) => {
  const m = s.add(product(id, tier >= 5 ? 2 : tier >= 3 ? 1 : 0, color)), b = new THREE.Box3().setFromObject(m.group), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()), r = Math.hypot(size.x, size.z) / 2, half = Math.tan(THREE.MathUtils.degToRad(s.camera.fov / 2)), up = 0.35;
  // Fits in the picture whichever way it is turned
  const dist = Math.max(r / half / s.camera.aspect, (size.y / 2 + r * up) / half) * 1.08 + r * 0.6;
  s.controls.target.copy(c); s.camera.position.set(0.55, up * 1.14, 1).setLength(dist).add(c);
  return m;
};
/** The product on a turntable. Drag to turn it yourself. */
export function Product({ id, tier, color }: { id: IndustryId; tier: number; color: string }) {
  const box = useRef<HTMLDivElement>(null), gen = tier >= 5 ? 5 : tier >= 3 ? 3 : 0;
  useEffect(() => {
    const s = new Stage(box.current!, 9, { alpha: true });
    show(s, id, gen, color);
    Object.assign(s.controls, { enableZoom: false, enablePan: false, maxPolarAngle: 1.5, autoRotate: !s.still, autoRotateSpeed: 1.6 });
    return () => s.dispose();
  }, [id, gen, color]);
  return <div ref={box} className="product" role="img" aria-label="Your product" />;
}
const pictures = new Map<string, string>();
/** A still picture of the product, for buttons. */
export function ProductPicture({ id, color }: { id: IndustryId; color: string }) {
  const [src, setSrc] = useState(pictures.get(id + color));
  useEffect(() => {
    if (src) return;
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-999px;width:240px;height:150px'; document.body.appendChild(box);
    const s = new Stage(box, 9, { alpha: true });
    show(s, id, 6, color); s.controls.update(); s.renderer.render(s.scene, s.camera);
    const url = s.renderer.domElement.toDataURL(); pictures.set(id + color, url); setSrc(url);
    s.dispose(); box.remove();
  }, [id, color, src]);
  return <img className="picture" src={src} alt="" />;
}
