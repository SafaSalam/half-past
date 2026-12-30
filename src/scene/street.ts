import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, C, cyl, glaze, lathe, mat, put } from './kit';

const TOP = -0.02;

/** The saucer and everything standing on it. */
export function buildStreet() {
  const g = new THREE.Group();
  const china = glaze('#fff8ec');
  put(g, lathe([[0, -0.75], [3.2, -0.75], [3.4, -0.6], [5.4, -0.42], [7.1, 0.28], [7.2, 0.36], [7.08, 0.4], [5.7, 0], [5.4, TOP], [0, TOP]], 128), china);
  for (const [r, w, col] of [[6.72, 0.13, C.red], [6.42, 0.05, C.red]] as const) {
    const y = (x: number) => 0 + ((x - 5.7) / 1.38) * 0.4 + 0.012;
    put(g, lathe([[r + w, y(r + w)], [r, y(r)]], 128), mat(col, { side: THREE.DoubleSide, roughness: 0.3 })).castShadow = false;
  }

  // Sugar cube seats
  const sugar = mat('#ffffff', { roughness: 1 });
  for (const [x, z, a] of [[-3.9, 3.1, 0.3], [-3.2, 3.75, 0.9], [-4.35, 2.3, 0.1]]) put(g, new RoundedBoxGeometry(0.5, 0.42, 0.5, 3, 0.05), sugar, x, 0.2, z).rotation.y = a;

  // A teaspoon to sit on
  const steel = mat('#e8ecee', { metalness: 0.9, roughness: 0.18 });
  const spoon = new THREE.Group();
  const bowl = put(spoon, new THREE.SphereGeometry(0.62, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel, 0, 0.3); bowl.scale.set(1.35, 0.42, 0.9);
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  put(spoon, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.8, 0.29], [1.2, 0.36], [2.2, 0.3], [3.3, 0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, 0.085, 12), steel).scale.z = 1.5;
  put(spoon, ball(0.2), steel, 3.35, 0.36).scale.set(1.3, 0.45, 1);
  spoon.position.set(0.9, 0, 4.95); spoon.rotation.y = 0.3;
  g.add(spoon);

  // Tables under umbrellas
  for (const [x, z, col] of [[-5.0, -0.3, C.butter], [5.0, 0.8, C.pink]] as const) {
    put(g, cyl(0.42, 0.42, 0.05), mat(C.white), x, 0.62, z); put(g, cyl(0.035, 0.035, 2.1), mat(C.woodDark), x, 1.05, z); put(g, cyl(0.22, 0.25, 0.05), mat(C.plum), x, 0.03, z);
    for (let i = 0; i < 8; i++) put(g, new THREE.ConeGeometry(1.05, 0.5, 4, 1, true, (i * Math.PI) / 4, Math.PI / 4), mat(i % 2 ? C.white : col, { side: THREE.DoubleSide }), x, 2.05, z);
    put(g, ball(0.06), mat(C.red), x, 2.33, z);
    for (const a of [0.6, 3.6]) { put(g, cyl(0.17, 0.17, 0.06), mat(C.red), x + Math.cos(a) * 0.75, 0.42, z + Math.sin(a) * 0.75); put(g, cyl(0.12, 0.16, 0.4), mat(C.redDeep), x + Math.cos(a) * 0.75, 0.2, z + Math.sin(a) * 0.75); }
    put(g, lathe([[0, 0], [0.05, 0], [0.08, 0.1], [0.07, 0.1], [0, 0.02]], 16), glaze(C.red), x + 0.2, 0.645, z + 0.12);
  }

  // Orange trees in tins
  for (const [x, z, s] of [[-3.7, -2.9, 1.15], [3.3, -3.6, 1], [0, -4.6, 1.3]]) {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s);
    put(t, cyl(0.3, 0.25, 0.42), glaze(C.teal), 0, 0.21); put(t, cyl(0.05, 0.07, 1), mat(C.woodDark), 0, 0.85);
    for (const [a, b, c, r] of [[0, 1.75, 0, 0.55], [0.38, 1.5, 0.12, 0.38], [-0.36, 1.55, -0.1, 0.4], [0.05, 1.5, 0.38, 0.36]]) put(t, new THREE.IcosahedronGeometry(r, 2), mat(C.leaf, { roughness: 0.95 }), a, b, c);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.35 + (i % 4) * 0.2; put(t, ball(0.07, 12), mat('#ff8a1c'), Math.cos(a) * 0.52, y, Math.sin(a) * 0.52); }
    g.add(t);
  }

  // Street lamps, with bulbs strung back to the rim
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff1c9', emissive: '#ffb95a', emissiveIntensity: 0 });
  const beads: THREE.Vector3[] = [];
  for (const [x, z] of [[-5.1, 1.7], [5.2, -1.2], [5.0, 2.7]] as const) {
    put(g, cyl(0.045, 0.07, 3.3), mat(C.plum, { roughness: 0.35 }), x, 1.65, z); put(g, cyl(0.16, 0.2, 0.12), mat(C.plum), x, 0.06, z);
    put(g, ball(0.19), bulb, x, 3.42, z).castShadow = false;
    const from = new THREE.Vector3(x, 3.2, z), d = Math.hypot(x, z), to = new THREE.Vector3((x / d) * 3.3, 4.38, (z / d) * 3.3);
    const mid = from.clone().lerp(to, 0.5); mid.y -= 0.55;
    const c = new THREE.QuadraticBezierCurve3(from, mid, to);
    put(g, new THREE.TubeGeometry(c, 20, 0.012, 5), mat(C.plum)).castShadow = false;
    for (let i = 1; i < 8; i++) beads.push(c.getPoint(i / 8));
  }
  const strung = new THREE.InstancedMesh(ball(0.055, 10), bulb, beads.length);
  beads.forEach((p, i) => strung.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y - 0.05, p.z)));
  g.add(strung);
  return { group: g, bulb };
}

const LOOKS = [['#1f6fd0', '#6b3a22', '#1a1010'], ['#ffd05a', '#e8b08c', '#7a3014'], ['#ff9fb0', '#8d5532', '#241010'], ['#12685f', '#f2c7a5', '#d8a040'], ['#fff8ec', '#4d2a1a', '#100a0a'], ['#7a4bc0', '#c98a62', '#2a1610']];

function person([coat, skin, hair]: string[]) {
  const p = new THREE.Group();
  put(p, lathe([[0, 0.1], [0.2, 0.1], [0.23, 0.18], [0.17, 0.62], [0.1, 0.78], [0, 0.8]], 20), mat(coat, { roughness: 0.8 }));
  put(p, ball(0.155), mat(skin), 0, 0.93);
  const h = put(p, new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(hair, { roughness: 0.95 }), 0, 0.95, -0.015); h.rotation.x = -0.25;
  const feet = [-1, 1].map((s) => put(p, ball(0.07, 10), mat(C.plum), s * 0.09, 0.06, 0.03));
  for (const s of [-1, 1]) put(p, ball(0.055, 10), mat(skin), s * 0.21, 0.42, 0.06);
  for (const s of [-1, 1]) put(p, ball(0.016, 8), mat(C.plum), s * 0.055, 0.93, 0.146);
  const smile = put(p, new THREE.TorusGeometry(0.045, 0.008, 6, 14, Math.PI * 0.8), mat(C.plum), 0, 0.905, 0.142); smile.rotation.set(0.2, 0, Math.PI * 1.1); smile.castShadow = false;
  return { p, feet };
}

export function buildPeople(street: THREE.Object3D, cafe: THREE.Object3D) {
  const walkers = LOOKS.map((l, i) => { const w = person(l); street.add(w.p); return { ...w, r: 3.7 + (i % 3) * 0.17, a: i * 1.13, v: (i % 2 ? 1 : -1) * (0.09 + i * 0.012) }; });
  const barista = person(['#fff8ec', '#a8683f', '#2a1610']).p;
  put(barista, lathe([[0.215, 0.14], [0.235, 0.2], [0.185, 0.56]], 20, -1.1, 2.2), mat(C.red, { side: THREE.DoubleSide }));
  barista.position.set(1.05, 0, -0.95); barista.scale.setScalar(1.5);
  cafe.add(barista);
  const sit = person(LOOKS[1]).p; sit.position.set(-3.9, 0.36, 3.1); sit.rotation.y = -0.3; street.add(sit);
  const sit2 = person(LOOKS[3]).p; sit2.position.set(-3.2, 0.36, 3.75); sit2.rotation.y = -0.9; street.add(sit2);

  return (time: number, hour: number, calm: boolean) => {
    const busy = hour < 7 ? 1 : hour < 10 ? 6 : hour < 12 ? 4 : hour < 14 ? 6 : hour < 21 ? 5 : hour < 23 ? 3 : 1;
    walkers.forEach((w, i) => {
      w.p.visible = i < busy;
      const a = w.a + (calm ? 0 : time * w.v), step = calm ? 0 : Math.sin(time * 9 + i);
      w.p.position.set(Math.sin(a) * w.r, Math.abs(step) * 0.035, Math.cos(a) * w.r);
      w.p.rotation.y = a + (w.v > 0 ? Math.PI / 2 : -Math.PI / 2);
      w.p.rotation.z = step * 0.05;
      w.feet[0].position.z = 0.03 + step * 0.08; w.feet[1].position.z = 0.03 - step * 0.08;
    });
    sit.visible = hour >= 7 && hour < 23; sit2.visible = hour >= 8 && hour < 22;
    barista.position.x = 1.05 + (calm ? 0 : Math.sin(time * 0.5) * 0.18);
    barista.rotation.y = calm ? 0 : Math.cos(time * 0.5) * 0.4;
  };
}
