import * as THREE from 'three';

export const C = {
  red: '#d8301f', redDeep: '#a81f18', butter: '#ffd05a', mint: '#8fd6bd', teal: '#12685f',
  plum: '#240a1f', white: '#fff8ec', wood: '#c98348', woodDark: '#7a4424', leaf: '#3f9a4f', pink: '#ff9fb0', steel: '#d4d9dc',
};

export function mat(color: string, o: THREE.MeshPhysicalMaterialParameters = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.65, ...o });
}
export const glaze = (color: string) => mat(color, { roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12 });

/** A mesh, placed, casting and receiving shadow. */
export function put(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}

export const cyl = (rTop: number, rBot: number, h: number, seg = 32) => new THREE.CylinderGeometry(rTop, rBot, h, seg);
export const ball = (r: number, seg = 20) => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7));

/** Spin [radius, height] points around the y axis. Angle 0 faces the front (+z). */
export function lathe(pts: [number, number][], seg = 64, start = 0, len = Math.PI * 2) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, start, len);
}

/** A wall with thickness that follows a radius profile, with closed ends when it is not a full ring. */
export function wall(parent: THREE.Object3D, m: THREE.Material, r: (y: number) => number, y0: number, y1: number, thick: number, start = 0, len = Math.PI * 2) {
  const pts: [number, number][] = [];
  const n = 14, e = Math.min(0.05, thick / 3);
  for (let i = 0; i <= n; i++) { const y = y0 + e + ((y1 - y0 - 2 * e) * i) / n; pts.push([r(y), y]); }
  pts.push([r(y1) - e, y1], [r(y1) - thick + e, y1]);
  for (let i = n; i >= 0; i--) { const y = y0 + e + ((y1 - y0 - 2 * e) * i) / n; pts.push([r(y) - thick, y]); }
  pts.push([r(y0) - thick + e, y0], [r(y0) - e, y0], pts[0]);
  put(parent, lathe(pts, 96, start, len), m);
  if (len < Math.PI * 2 - 0.001) {
    const side = m.clone(); side.side = THREE.DoubleSide;
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const a of [start, start + len]) put(parent, new THREE.ShapeGeometry(shape), side).rotation.y = a - Math.PI / 2;
  }
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { t, redraw: () => { g.clearRect(0, 0, w, h); draw(g); t.needsUpdate = true; } };
}

export const smooth = (a: number, b: number, x: number) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
