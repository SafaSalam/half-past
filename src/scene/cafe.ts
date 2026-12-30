import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ball, C, canvasTexture, cyl, glaze, lathe, mat, put, wall } from './kit';

export const CUP_H = 4.4;
export const COFFEE_Y = 4.05;
export const COFFEE_R = 3.06;
const R = (y: number) => 2.35 + 0.95 * Math.pow(Math.max(0, y) / CUP_H, 0.75);
const GAP = 0.98; // half the angle of the open shopfront
const REST = Math.PI * 2 - GAP * 2;
const DOOR_TOP = 2.95;

/** The building: a giant red cup, cut open at the front so you can walk in. */
export function buildCafe() {
  const g = new THREE.Group();
  const red = glaze(C.red);
  wall(g, red, R, 0, DOOR_TOP, 0.2, GAP, REST);
  wall(g, red, R, DOOR_TOP, CUP_H, 0.2);
  // White lining, seen through the opening
  put(g, lathe(Array.from({ length: 12 }, (_, i) => { const y = 3.75 * (1 - i / 11); return [R(y) - 0.21, y] as [number, number]; }), 80, GAP, REST), mat(C.mint, { roughness: 0.9 })).castShadow = false;
  put(g, cyl(R(3.8) - 0.2, R(3.7) - 0.2, 0.1, 64), mat(C.white), 0, 3.8);

  // Handle
  const curve = new THREE.CatmullRomCurve3([[2.95, 3.5], [3.7, 3.7], [4.45, 3.2], [4.45, 2.2], [3.85, 1.35], [2.7, 0.95]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const handle = put(g, new THREE.TubeGeometry(curve, 48, 0.25, 18), red);
  handle.scale.z = 1.35;
  handle.rotation.y = 0.12;

  // Doorframe
  const cream = mat(C.white, { roughness: 0.45 });
  for (const a of [GAP, -GAP]) {
    const top = new THREE.Vector3(Math.sin(a) * (R(DOOR_TOP) - 0.08), DOOR_TOP, Math.cos(a) * (R(DOOR_TOP) - 0.08));
    const bot = new THREE.Vector3(Math.sin(a) * (R(0) - 0.05), 0, Math.cos(a) * (R(0) - 0.05));
    put(g, new THREE.TubeGeometry(new THREE.LineCurve3(bot, top), 1, 0.12, 12), cream);
  }

  // Awning
  const n = 16, a0 = -GAP - 0.12, step = (GAP + 0.12) * 2 / n;
  const stripes = [mat(C.butter, { side: THREE.DoubleSide }), mat(C.white, { side: THREE.DoubleSide })];
  for (let i = 0; i < n; i++) {
    const m = stripes[i % 2], s = a0 + i * step;
    put(g, lathe([[4.05, 2.72], [3.7, 2.98], [3.12, 3.2]], 4, s, step), m);
    const drop = new THREE.Shape();
    const w = 4.05 * step / 2;
    drop.moveTo(-w, 0); drop.lineTo(-w, -0.12); drop.absarc(0, -0.12, w, Math.PI, 0, false); drop.lineTo(w, 0);
    const f = put(g, new THREE.ShapeGeometry(drop), m, Math.sin(s + step / 2) * 4.03, 2.73, Math.cos(s + step / 2) * 4.03);
    f.rotation.y = s + step / 2;
  }

  // Name on the rim
  const sign = canvasTexture(2048, 256, (c) => {
    c.fillStyle = C.white; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "900 215px 'Anybody Variable', 'Arial Black', sans-serif";
    (c as any).fontStretch = 'ultra-expanded';
    c.fillText('Half Past', 1024, 136, 1980);
  });
  const signGeo = new THREE.CylinderGeometry(R(4.2) + 0.025, R(3.4) + 0.025, 0.8, 64, 1, true, -0.95, 1.9);
  const signMat = new THREE.MeshStandardMaterial({ map: sign.t, transparent: true, emissive: '#ffffff', emissiveMap: sign.t, emissiveIntensity: 0, roughness: 0.5 });
  put(g, signGeo, signMat, 0, 3.8).castShadow = false;

  const room = buildRoom(g);
  return { group: g, signMat, redrawSign: sign.redraw, ...room };
}

function buildRoom(g: THREE.Group) {
  const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
  const wood = mat(C.wood), dark = mat(C.woodDark), white = glaze(C.white), steel = mat(C.steel, { metalness: 0.85, roughness: 0.22 });

  const tiles = canvasTexture(1024, 1024, (c) => {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) { c.fillStyle = (x + y) % 2 ? '#fff3df' : '#e0584a'; c.fillRect(x * 64, y * 64, 64, 64); }
  });
  const floor = put(g, new THREE.CircleGeometry(2.3, 64), new THREE.MeshStandardMaterial({ map: tiles.t, roughness: 0.5 }), 0, 0.03);
  floor.rotation.x = -Math.PI / 2;

  // Counter, fluted front
  put(g, box(3.5, 0.92, 0.55), mat(C.teal), 0, 0.48, 0);
  for (let i = 0; i < 29; i++) put(g, cyl(0.05, 0.05, 0.8, 10), mat(C.teal, { roughness: 0.4 }), -1.68 + i * 0.12, 0.46, 0.28);
  put(g, box(3.7, 0.08, 0.76, 0.035), white, 0, 0.98, 0.02);

  // Back shelves
  for (const y of [1.35, 1.95]) {
    put(g, box(2.7, 0.06, 0.34), wood, 0, y, -1.72);
    for (let i = 0; i < 9; i++) {
      const x = -1.15 + i * 0.29, col = [C.red, C.butter, C.white, C.pink, C.teal][(i * 3 + Math.round(y)) % 5];
      if ((i + Math.round(y * 2)) % 3) put(g, lathe([[0, 0], [0.065, 0], [0.1, 0.15], [0.09, 0.15], [0.055, 0.02], [0, 0.02]], 20), glaze(col), x, y + 0.03, -1.7);
      else { put(g, box(0.17, 0.27, 0.1, 0.02), mat(col), x, y + 0.165, -1.7); put(g, box(0.11, 0.09, 0.105, 0.01), mat(C.white), x, y + 0.15, -1.696); }
    }
  }

  // Clock that keeps the page's time
  const clock = new THREE.Group();
  clock.position.set(0, 2.62, -1.98); clock.rotation.x = 0.1;
  put(clock, cyl(0.33, 0.33, 0.07, 40), mat(C.red)).rotation.x = Math.PI / 2;
  put(clock, cyl(0.28, 0.28, 0.08, 40), mat(C.white)).rotation.x = Math.PI / 2;
  const hand = (len: number, w: number) => { const p = new THREE.Group(); p.position.z = 0.05; put(p, box(w, len, 0.015, 0.006), mat(C.plum), 0, len / 2 - 0.02); clock.add(p); return p; };
  const hour = hand(0.15, 0.035), minute = hand(0.23, 0.022);
  g.add(clock);

  // Espresso machine
  const machine = new THREE.Group();
  machine.position.set(-1.12, 1.02, 0);
  put(machine, box(0.78, 0.13, 0.5), glaze(C.red), 0, 0.09);
  put(machine, box(0.78, 0.24, 0.44, 0.06), glaze(C.red), 0, 0.5, -0.02);
  put(machine, box(0.7, 0.3, 0.12), steel, 0, 0.28, -0.14);
  put(machine, box(0.66, 0.02, 0.3), steel, 0, 0.16, 0.08);
  for (const x of [-0.18, 0.18]) {
    put(machine, cyl(0.065, 0.065, 0.08), steel, x, 0.36, 0.1);
    put(machine, cyl(0.02, 0.025, 0.2), dark, x, 0.34, 0.24).rotation.x = Math.PI / 2.1;
    put(machine, lathe([[0, 0], [0.035, 0], [0.055, 0.08], [0.045, 0.08], [0, 0.015]], 18), white, x, 0.17, 0.1);
    put(machine, cyl(0.045, 0.045, 0.02), white, x, 0.52, 0.21).rotation.x = Math.PI / 2;
  }
  put(machine, cyl(0.012, 0.012, 0.26), steel, 0.42, 0.33, 0.12).rotation.z = 0.2;
  for (let i = 0; i < 4; i++) put(machine, lathe([[0, 0], [0.045, 0], [0.065, 0.08], [0.055, 0.08], [0, 0.015]], 16), glaze(i % 2 ? C.butter : C.white), -0.27 + i * 0.18, 0.62, -0.02);
  const shots = [-0.18, 0.18].map((x) => { const s = put(machine, cyl(0.007, 0.007, 0.13, 8), mat('#5a2a12'), x, 0.26, 0.1); s.visible = false; return s; });
  g.add(machine);

  // Grinder with beans
  const grinder = new THREE.Group();
  grinder.position.set(-0.55, 1.02, -0.02);
  put(grinder, box(0.2, 0.32, 0.24), mat(C.plum, { roughness: 0.3 }), 0, 0.17);
  put(grinder, cyl(0.12, 0.06, 0.2), mat('#ffffff', { transparent: true, opacity: 0.25, roughness: 0.05 }), 0, 0.43).castShadow = false;
  put(grinder, cyl(0.1, 0.055, 0.13), mat('#4a2412'), 0, 0.4);
  put(grinder, cyl(0.125, 0.125, 0.025), mat(C.plum), 0, 0.54);
  g.add(grinder);

  // Turntable
  const deck = new THREE.Group();
  deck.position.set(0.68, 1.02, 0);
  put(deck, box(0.48, 0.09, 0.4), wood, 0, 0.05);
  const record = put(deck, cyl(0.17, 0.17, 0.014, 40), mat('#151015', { roughness: 0.25 }), -0.04, 0.11);
  put(record, cyl(0.06, 0.06, 0.018, 24), mat(C.butter), 0, 0.002);
  put(record, box(0.03, 0.005, 0.03, 0.002), mat(C.red), 0.035, 0.014);
  const arm = new THREE.Group(); arm.position.set(0.18, 0.14, -0.13);
  put(arm, cyl(0.025, 0.025, 0.06), steel); put(arm, box(0.012, 0.012, 0.23, 0.005), steel, 0, 0.02, 0.11);
  deck.add(arm); g.add(deck);

  // Cake dome
  const cakes = new THREE.Group();
  cakes.position.set(1.32, 1.02, 0);
  put(cakes, cyl(0.24, 0.24, 0.03), white, 0, 0.1); put(cakes, cyl(0.05, 0.09, 0.09), white, 0, 0.045);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, c = put(cakes, new THREE.TorusGeometry(0.055, 0.032, 10, 18, Math.PI * 1.3), mat('#d98a3a', { roughness: 0.45 }), Math.cos(a) * 0.12, 0.145, Math.sin(a) * 0.12);
    c.rotation.set(Math.PI / 2, 0, a);
  }
  put(cakes, new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffffff', { transparent: true, opacity: 0.18, roughness: 0.03, side: THREE.DoubleSide }), 0, 0.115).castShadow = false;
  put(cakes, ball(0.03), mat(C.red), 0, 0.35);
  g.add(cakes);

  // Stools, and the cat who has one of them
  for (const [x, z] of [[-1.25, 0.95], [-0.45, 1.0], [1.3, 0.95]]) {
    put(g, cyl(0.2, 0.2, 0.07), mat(C.butter), x, 0.62, z);
    put(g, cyl(0.03, 0.03, 0.58), dark, x, 0.31, z); put(g, cyl(0.15, 0.17, 0.04), dark, x, 0.05, z);
  }
  const cat = new THREE.Group();
  cat.position.set(1.3, 0.655, 0.95);
  const fur = mat('#f08a2c', { roughness: 0.95 });
  const body = put(cat, ball(0.15), fur, 0, 0.1); body.scale.set(1.15, 0.72, 0.95);
  const head = new THREE.Group(); head.position.set(-0.13, 0.18, 0.07);
  put(head, ball(0.085), fur);
  for (const s of [-1, 1]) { put(head, new THREE.ConeGeometry(0.032, 0.06, 4), fur, s * 0.045, 0.08, 0); put(head, ball(0.01, 8), mat(C.plum), s * 0.032, 0.012, 0.078); }
  put(head, ball(0.012, 8), mat(C.pink), 0, -0.012, 0.085);
  cat.add(head);
  const tail = put(cat, new THREE.TorusGeometry(0.13, 0.026, 10, 20, 2.3), fur, 0.06, 0.05, 0.02); tail.rotation.set(Math.PI / 2, 0, -0.9);
  g.add(cat);

  // Pendant lamps
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffc56b', emissiveIntensity: 1 });
  for (const x of [-1.1, 0, 1.1]) {
    put(g, cyl(0.008, 0.008, 0.75, 6), mat(C.plum), x, 3.4, 0.25);
    put(g, lathe([[0.03, 0.2], [0.09, 0.17], [0.22, 0], [0.21, 0], [0.08, 0.155], [0, 0.18]], 28), mat(C.butter, { side: THREE.DoubleSide }), x, 2.84, 0.25);
    put(g, ball(0.075), bulbMat, x, 2.87, 0.25).castShadow = false;
  }
  const lamp = new THREE.PointLight('#ffbe70', 0, 9, 1.6);
  lamp.position.set(0, 2.5, 0.9);
  g.add(lamp);

  // Pots by the door
  for (const s of [-1, 1]) {
    const x = s * 2.35, z = 2.15;
    put(g, lathe([[0, 0], [0.2, 0], [0.28, 0.4], [0.24, 0.4], [0.2, 0.34], [0, 0.34]], 28), glaze(C.butter), x, 0, z);
    for (let i = 0; i < 7; i++) { const a = i * 2.4; put(g, ball(0.17 - i * 0.008, 12), mat(C.leaf, { roughness: 0.9 }), x + Math.cos(a) * 0.13, 0.5 + i * 0.07, z + Math.sin(a) * 0.13); }
  }
  return { hour, minute, machine, shots, record, arm, cat, head, tail, bulbMat, lamp, deck };
}
