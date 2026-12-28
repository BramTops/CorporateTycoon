import * as THREE from 'three';
import { Kit } from '../site/kit';

function salesRep(skin: string, hair: string, tie: string) {
  const suit = '#233657', k = new Kit(suit);
  for (const side of [-1, 1]) {
    k.round(.28, .85, .34, side * .17, .08, 0, suit);
    k.round(.32, .19, .5, side * .18, 0, .08, '#101725');
  }
  k.move(0, .83, 0, body => {
    body.round(.86, .91, .54, 0, 0, 0, suit, .16);
    body.round(.35, .63, .08, 0, .25, .25, '#ffffff', .04);
    body.box(.13, .57, .06, 0, .24, .31, tie);
    body.move(0, .89, 0, head => {
      head.round(1, .95, .87, 0, 0, 0, skin, .32);
      head.round(1.05, .43, .93, 0, .69, -.04, hair, .2);
      head.round(.55, .25, .35, -.22, .59, .29, hair, .12);
      for (const side of [-1, 1]) {
        head.ball(.11, side * .48, .36, 0, skin, 'matte', 1.3);
        head.ball(.065, side * .19, .43, .43, '#191628', 'matte', 1.45);
      }
      head.move(0, .21, .433, mouth => mouth.round(.24, .09, .04, 0, -.045, 0, '#632833'),
        (o, t) => { o.scale.y = .45 + Math.abs(Math.sin(12 * t) + .4 * Math.sin(17 * t)); });
    }, (o, t) => o.rotation.set(.13 * Math.sin(6 * t), .4 * Math.sin(2 * t), .08 * Math.cos(3 * t)));
    for (const side of [-1, 1]) {
      body.move(side * .39, .73, 0, arm => {
        arm.round(.26, .5, .29, 0, -.39, 0, suit);
        arm.move(0, -.34, 0, fore => {
          fore.round(.24, .39, .25, 0, -.35, 0, suit);
          fore.cyl(.116, .116, .08, 0, -.39, 0, '#ffffff');
          fore.ball(.16, 0, -.48, 0, skin);
          fore.ball(.08, -side * .13, -.44, .04, skin);
        }, (o, t) => { o.rotation.x = -1.65 - .85 * Math.sin(4 * t + side * 1.5); });
      }, (o, t) => { o.rotation.z = side * (.64 + .43 * Math.sin(3 * t + side)); });
    }
  }, (o, t) => { o.rotation.y = .29 * Math.sin(2 * t); o.position.y = .83 + .04 * Math.sin(6 * t); });
  return k.build();
}

// Render the three poses together, independent of how many clickable markers are on screen.
export class SalesReps {
  private renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-4.8, 4.8, 3.15, -.05, .1, 10);
  private models = [salesRep('#ffbe89', '#42271f', '#ff483c'), salesRep('#a96644', '#1d1824', '#ffd440'), salesRep('#edaa75', '#83391d', '#27d8c8')];
  private last = -Infinity;
  private still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    this.renderer.setSize(288, 96);
    this.camera.position.z = 5;
    const key = new THREE.DirectionalLight(0xfff4df, 2.2);
    key.position.set(-3, 5, 6);
    this.scene.add(key, new THREE.HemisphereLight(0xffffff, 0xffe2d0, 1.8));
    this.models.forEach((m, i) => { m.group.position.x = (i - 1) * 3.2; this.scene.add(m.group); });
  }

  draw(now: number, labels: HTMLElement) {
    if (labels.hidden || now - this.last < 1000 / 20) return;
    this.last = now;
    const targets = labels.querySelectorAll<HTMLCanvasElement>('.marker:not([hidden]) canvas[data-rep]');
    if (!targets.length) return;
    this.models.forEach((m, i) => m.tick((this.still.matches ? 0 : now / 1000) + i * 1.7));
    this.renderer.render(this.scene, this.camera);
    for (const canvas of targets) {
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 96, 96);
      ctx.drawImage(this.renderer.domElement, Number(canvas.dataset.rep) % 3 * 96, 0, 96, 96, 0, 0, 96, 96);
    }
  }

  dispose() {
    this.scene.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
