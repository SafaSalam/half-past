import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Act, Piece } from '../lib/day';
import { beanShape } from './objects';

const RIM = 0.375;

/** Radius of the piped cream at an angle and a height from 0 to 1. */
function creamAt(a: number, h: number) {
  const body = 0.121 * Math.pow(1 - h, 0.62) * (1 + 0.07 * Math.sin(h * Math.PI * 6 + 0.6));
  const ridge = Math.pow(Math.abs(Math.cos((a + h * 5.2) * 3.5)), 0.7);
  return Math.max(0.0005, body * (0.83 + 0.2 * ridge));
}
const CREAM_H = 0.17;

function cream() {
  const A = 112, H = 64, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const h = j / H, a = (i / A) * Math.PI * 2, r = creamAt(a, h), lean = 0.012 * h * h;
    pos.push(Math.cos(a) * r + lean, h * CREAM_H, Math.sin(a) * r);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** A thread of sauce, zigzagged over the cream. */
function drizzle(seed: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90, a = t * 19 + seed, h = 0.93 - t * 0.78 + Math.sin(t * 47 + seed) * 0.085, r = creamAt(a, h) + 0.0015;
    pts.push(new THREE.Vector3(Math.cos(a) * r + 0.012 * h * h, h * CREAM_H, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.0026, 6);
}

function straw() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d')!; g.fillStyle = '#fff8ee'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e8432d';
  for (const y of [-64, 0, 64]) { g.beginPath(); g.moveTo(0, y + 64); g.lineTo(64, y); g.lineTo(64, y + 30); g.lineTo(0, y + 94); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 7);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.36, 20, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, side: THREE.DoubleSide }));
  m.position.set(0.062, 0.14, -0.035); m.rotation.set(-0.1, 0, -0.24);
  return m;
}

const iceMaterial = () => new THREE.MeshStandardMaterial({ color: '#eef8ff', transparent: true, opacity: 0.62, roughness: 0.08, envMapIntensity: 1.7 });

/** Everything above the rim, lifted together when the drink opens. */
export function buildTopping(act: Act) {
  const g = new THREE.Group();
  g.position.y = RIM;
  if (act.top === 'cream') {
    const m = new THREE.Mesh(cream(), new THREE.MeshStandardMaterial({ color: '#fff7ea', roughness: 0.55, envMapIntensity: 0.75, side: THREE.DoubleSide })); m.position.y = -0.022;
    const sauce = new THREE.MeshStandardMaterial({ color: act.sauce, roughness: 0.18, envMapIntensity: 1.2 });
    for (const s of [0, 2.6]) { const d = new THREE.Mesh(drizzle(s), sauce); d.position.y = m.position.y; g.add(d); }
    // A closed base, seen only when the cream lifts away
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.112, 40, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 0.28, 1), m.material); base.position.y = -0.02;
    g.add(m, base);
  } else if (act.top === 'foam') {
    const pts = [[0, 0.024], [0.04, 0.0235], [0.08, 0.019], [0.102, 0.01], [0.11, -0.004], [0.108, -0.02], [0.09, -0.03], [0, -0.034]].reverse().map(([x, y]) => new THREE.Vector2(x, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 64), new THREE.MeshStandardMaterial({ color: '#f6e3c8', roughness: 0.6, side: THREE.DoubleSide })); m.position.y = -0.026;
    g.add(m);
    const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ color: '#5a2a14', roughness: 0.9 }), 150), o = new THREE.Object3D();
    for (let i = 0; i < 150; i++) { const a = i * 2.4, r = Math.sqrt(i / 150) * 0.062; o.position.set(Math.cos(a) * r, -0.0018 - 0.7 * r * r, Math.sin(a) * r); o.scale.setScalar(0.0006 + ((i * 7) % 5) * 0.0003); o.updateMatrix(); dust.setMatrixAt(i, o.matrix); }
    g.add(dust);
  } else {
    const mat = iceMaterial(), geo = new RoundedBoxGeometry(0.075, 0.075, 0.075, 3, 0.012);
    for (const [x, y, z, r] of [[-0.05, -0.005, 0.03, 0.5], [0.038, 0.002, 0.045, 1.4], [0.0, 0.0, -0.05, 2.2], [-0.008, 0.055, 0.012, 0.9]]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(r, r * 1.7, r * 0.6); m.renderOrder = 2; g.add(m); }
  }
  if (act.top !== 'foam') g.add(straw());
  return g;
}

function shape(p: Piece): [THREE.BufferGeometry, THREE.MeshStandardMaterial, number] {
  if (p === 'bean') return [beanShape(), new THREE.MeshStandardMaterial({ color: '#3d190c', roughness: 0.36, envMapIntensity: 0.9 }), 0.036];
  if (p === 'ice') return [new RoundedBoxGeometry(1.7, 1.7, 1.7, 3, 0.26), iceMaterial(), 0.028];
  if (p === 'chocolate') {
    // A square snapped off a bar: bevelled block on a wider base
    const geo = new THREE.CylinderGeometry(0.98, 1.3, 0.34, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); geo.computeVertexNormals();
    return [geo, new THREE.MeshStandardMaterial({ color: '#3a140c', roughness: 0.3, envMapIntensity: 1 }), 0.034];
  }
  // Two curls of bark rolled towards each other
  const roll = new THREE.Shape();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * 8.2, r = 0.42 - a * 0.026; roll[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 40; i >= 0; i--) { const a = i / 40 * 8.2, r = 0.35 - a * 0.026; roll.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  return [new THREE.ExtrudeGeometry(roll, { depth: 3.4, bevelEnabled: false }).translate(0, 0, -1.7), new THREE.MeshStandardMaterial({ color: '#a4522a', roughness: 0.75, side: THREE.DoubleSide }), 0.034];
}

/** Places for the first scene, as shares of half the view, clear of the words and the text in the corners; then depth. */
const HOMES: [number, number, number][] = [
  [-0.82, 0.62, -0.4], [0.5, 0.66, -0.8], [-0.46, 0.5, 0.2], [0.76, 0.5, 0.3], [-0.94, 0.02, 0.9], [0.95, 0.1, 0],
  [-0.3, -0.26, 0.1], [0.42, -0.42, 0.5], [-0.24, 0.66, -1.2], [0.64, -0.34, -0.6], [-0.74, -0.2, -0.7], [0.2, 0.6, -1.4],
];

/** The ingredients: spread around the first scene, then thrown out of the glass when it opens. */
export function buildPieces(act: Act) {
  const g = new THREE.Group(), all: { m: THREE.Mesh; home: THREE.Vector3 | null; out: THREE.Vector3; spin: number; size: number; px: number; py: number }[] = [];
  const kinds = act.pieces.map(shape), n = 18;
  for (let i = 0; i < n; i++) {
    const [geo, mat, size] = kinds[i % kinds.length], m = new THREE.Mesh(geo, mat), f = (i * 0.618) % 1, a = i * 2.4;
    all.push({ m, size: size * (0.85 + 0.4 * ((i * 0.37) % 1)), spin: i * 1.7,
      home: HOMES[i] ? new THREE.Vector3(...HOMES[i]) : null,
      out: new THREE.Vector3(Math.cos(a) * (0.06 + 0.16 * Math.sqrt(f)), RIM + 0.1 + 0.17 * ((i * 0.381) % 1), Math.sin(a) * 0.11), px: 0, py: 0 });
    m.renderOrder = 2; g.add(m);
  }
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  /** cup: the glass, for the burst. half: half the view in world units. at: the pointer in the same units. */
  function update(cup: THREE.Object3D, look: number, hw: number, hh: number, hero: number, open: number, spin: number, at: { x: number; y: number } | null, dt: number, afloat: number, water: (x: number) => number) {
    let moving = false;
    const k = cup.scale.x;
    all.forEach((b, i) => {
      if (afloat > 0) {
        b.m.visible = i < 8;
        const x = ((i * 0.618 + 0.08) % 1) * 1.8 - 0.9, slope = water(x + 0.03) - water(x - 0.03);
        b.m.position.set(x * hw, water(x) + (1 - afloat) * 0.6, 0.3 * ((i % 3) - 1)); b.m.rotation.set(b.spin, b.spin * 1.6, slope * 4); b.m.scale.setScalar(b.size * 2.5 * afloat);
        return;
      }
      const s = Math.max(b.home ? hero : 0, open); b.m.visible = s > 0.01;
      if (!b.m.visible) return;
      if (open > 0) { p.copy(b.out); p.x *= 0.3 + 0.9 * open; p.z *= open; p.y = 0.2 + (p.y - 0.2) * open; p.multiplyScalar(k).add(cup.position); }
      else {
        const home = b.home!, near = 1 - home.z / 5;
        p.set(home.x * hw * near, look + home.y * hh * near + (1 - hero) * hh * 1.1, home.z);
        let tx = 0, ty = 0;
        if (at) { const dx = p.x - at.x, dy = p.y - at.y, d = Math.hypot(dx, dy) + 0.001, f = Math.max(0, 1 - d / 0.7) * 0.4; tx = (dx / d) * f; ty = (dy / d) * f; }
        const e = 1 - Math.exp(-7 * dt); b.px += (tx - b.px) * e; b.py += (ty - b.py) * e;
        if (Math.abs(tx - b.px) + Math.abs(ty - b.py) > 0.004) moving = true;
        p.add(q.set(b.px, b.py, 0));
      }
      b.m.position.copy(p); b.m.rotation.set(b.spin + spin * 1.4 + b.py * 3, b.spin * 1.6 + spin, b.px * 3 + open * 1.5);
      b.m.scale.setScalar(b.size * (open > 0 ? k * 1.05 * open : 2.7 * hero));
    });
    return moving;
  }
  return { group: g, update };
}
