import * as THREE from 'three';
import { ACTS, journey, smooth } from '../lib/day';
import type { Recipe } from '../lib/drinks';
import { buildBeans, buildCup, buildFloor, buildSpoon } from './objects';
import { buildGlass } from './glass';
import { buildPieces, buildTopping } from './topping';
import { buildLatte } from './latte';

export type Shot = 'day' | 'glass' | 'above';
type View = { pos: [number, number, number]; look: [number, number, number]; fov: number; wide: [number, number]; tall: [number, number]; /** width the shot must hold, against its height */ need: number };
const GLASS_X = -14, DAY_X = 14;
const VIEWS: Record<Shot, View> = {
  day: { pos: [DAY_X, 1.3, 5], look: [DAY_X, 0.8, 0], fov: 25, wide: [0, 0.02], tall: [0, 0], need: 0.72 },
  glass: { pos: [GLASS_X + 0.25, 1.95, 4.1], look: [GLASS_X, 0.56, 0], fov: 25, wide: [-0.2, 0], tall: [0, -0.26], need: 0.92 },
  above: { pos: [0, 4.6, 0.02], look: [0, 0.4, 0], fov: 25, wide: [0.225, 0.02], tall: [0, -0.18], need: 1.0 },
};
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

/** What the porcelain and steel reflect: a dim room with one tall window and a soft ceiling. */
function roomReflections(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.44, 0.41), side: THREE.BackSide }));
  room.add(box);
  const panel = (w: number, h: number, v: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  for (const z of [-3.2, 0, 3.2]) panel(2.7, 6, 7, -9, 2.5, z);
  panel(9, 9, 1.5, 0, 5.8, 0);
  panel(5, 6, 0.9, 9, 1, -2);
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(room, 0.015).texture;
  pm.dispose();
  return tex;
}

export function createStage(canvas: HTMLCanvasElement, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  renderer.setClearColor(0, 0);
  scene.environment = roomReflections(renderer);
  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 80);

  scene.environmentIntensity = 0.62;
  const sun = new THREE.SpotLight('#fff3e0', 4.2, 0, 0.3, 0.6, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.normalBias = 0.008; sun.shadow.camera.near = 4; sun.shadow.camera.far = 24;
  renderer.shadowMap.autoUpdate = false;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#fff', '#d8b9a0', 0.9));

  const floor = buildFloor();
  const cup = buildCup(), latte = buildLatte(renderer), glass = buildGlass();
  cup.add(latte.surface);
  const spoon = buildSpoon(); spoon.position.set(0.5, 0, 1.08); spoon.rotation.y = 0.2;
  const near = new THREE.Group(); near.add(cup, spoon, buildBeans(24, 7, [[-0.7, 1.12, 0.2], [1.25, -0.62, 0.26]]));
  glass.group.position.x = GLASS_X;
  const far = new THREE.Group(); far.add(glass.group);
  const farBeans = buildBeans(15, 3, [[-0.98, 0.1, 0.26]]); farBeans.position.x = GLASS_X; far.add(farBeans);
  const day = new THREE.Group();
  day.position.x = DAY_X;
  const drinks = ACTS.map((a) => {
    const d = buildGlass(a.print), top = buildTopping(a), pieces = buildPieces(a);
    d.show(a.show, true); d.group.add(top); day.add(d.group, pieces.group);
    return { ...d, top, pieces, base: a.top === 'foam' ? 3.3 : 2.65, tall: a.top === 'foam' ? 0.4 : 0.6 };
  });
  /** The chosen drink, the one leaving, and how far the change has got. */
  let chosen = 0, leaving = -1, swap = 1;
  scene.add(floor, near, far, day);

  let shot: Shot = 'day', drift = 0, s = 0, shown = 0, w = 1, h = 1, active = true;
  let hover = false;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const look = new THREE.Vector3(), base = new THREE.Vector3();
  const wide = () => w >= 860 && w / h > 1.05;

  function resize() { w = innerWidth; h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); }
  resize(); addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / w) * 2 - 1; pointer.y = (e.clientY / h) * 2 - 1; hover = e.pointerType === 'mouse' && !calm; }, { passive: true });

  function aim(dt: number) {
    const v = VIEWS[shot], aspect = w / h, free = wide() && shot !== 'day' ? aspect * 0.56 : aspect;
    look.set(...v.look);
    base.set(...v.pos).sub(look).multiplyScalar(Math.max(1, v.need / free));
    pointer.sx = calm ? 0 : damp(pointer.sx, pointer.x, 2.5, dt); pointer.sy = calm ? 0 : damp(pointer.sy, pointer.y, 2.5, dt);
    if (shot !== 'above' && !calm) {
      // A slow lean with the pointer, and a rise as the section scrolls away
      base.applyAxisAngle(new THREE.Vector3(0, 1, 0), pointer.sx * 0.09);
      base.y += drift * 0.9 - pointer.sy * 0.1; base.z -= drift * 0.5;
    }
    camera.position.copy(look).add(base);
    camera.lookAt(look);
    camera.fov = v.fov; camera.aspect = aspect;
    const [sx, sy] = wide() ? v.wide : v.tall;
    camera.setViewOffset(w, h, -sx * w, -sy * h, w, h);
    camera.updateMatrixWorld();
  }

  let clock = performance.now(), seconds = 0, slow = 0, running = false, dirty = true, relight = true;
  let onFrame = () => {};

  function light() {
    const x = shot === 'glass' ? GLASS_X : shot === 'day' ? DAY_X : 0;
    sun.position.set(x - 4.6, 8.5, 3.2); sun.target.position.set(x, 0.3, 0);
    near.visible = shot === 'above'; far.visible = shot === 'glass'; day.visible = shot === 'day'; floor.visible = shot !== 'day';
    renderer.shadowMap.needsUpdate = shot !== 'day';
  }

  /** Places the drink for the scroll position. Returns true while anything is still moving. */
  function play(dt: number) {
    const hh = Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(look), hw = hh * (w / h), j = journey(shown, wide());
    swap = calm ? 1 : Math.min(1, swap + dt / 1.15);
    if (swap === 1) leaving = -1;
    const at = hover ? { x: pointer.sx * hw, y: look.y - pointer.sy * hh } : null;
    let moving = swap < 1;
    drinks.forEach((d, i) => {
      const on = i === chosen, off = on ? 1 - smooth(0, 0.7, swap) : i === leaving ? -smooth(0, 0.6, swap) : 2;
      d.group.visible = d.pieces.group.visible = Math.abs(off) < 0.995;
      if (!d.group.visible) return;
      const size = d.base * j.size;
      d.group.scale.setScalar(size);
      d.group.position.set((j.x + off * 1.5) * hw, look.y + j.y * hh - (d.tall * size) / 2, 0);
      const haste = Math.max(-1, Math.min(1, s - shown));
      d.group.rotation.set(pointer.sy * 0.1 * (1 - j.open), j.turn + off * 2.4 + pointer.sx * 0.5, -off * 0.5 + haste * 0.35 - pointer.sx * 0.05);
      d.update(seconds, dt, 0.98, calm, on ? smooth(0.3, 0.9, swap) : 1);
      const settled = on ? smooth(0.78, 1, swap) : 1;
      d.top.visible = settled > 0; d.top.scale.setScalar(Math.max(0.01, settled)); d.top.position.y = 0.375 + j.open * 0.33 + (1 - settled) * 0.25; d.top.rotation.y = j.open * 0.8;
      if (d.pieces.update(d.group, look.y, hw, hh, j.hero * (1 - Math.abs(off)), j.open, shown + off, at, dt)) moving = true;
    });
    return moving;
  }

  /** Draws only while something is moving, then stops until woken. */
  function frame(now: number) {
    const raw = (now - clock) / 1000; clock = now;
    if (document.hidden || !active) { running = false; return; }
    const dt = Math.min(0.05, raw); seconds += dt;
    let moving = false;
    if (shown !== s) { shown = calm ? s : damp(shown, s, 10, dt); if (Math.abs(s - shown) < 0.001) shown = s; else moving = true; }
    if (relight) { light(); relight = false; }
    if (!calm && shot !== 'above' && Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > 0.004) moving = true;
    aim(dt);
    if (shot === 'glass') {
      if (glass.update(seconds, dt, 0.95, calm)) { moving = true; renderer.shadowMap.needsUpdate = true; }
    }
    if (shot === 'day' && play(dt)) moving = true;
    if (latte.update(dt)) moving = true;
    onFrame();
    renderer.render(scene, camera);
    // Trade sharpness for speed if frames run long
    slow = raw > 0.024 && raw < 0.6 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 12 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); slow = 0; }
    if (moving || dirty) { dirty = false; requestAnimationFrame(frame); } else running = false;
  }
  function wake() { dirty = true; if (!running && started) { running = true; clock = performance.now() - 16; requestAnimationFrame(frame); } }
  let started = false;
  addEventListener('pointermove', () => { if (shot !== 'above' && !calm) wake(); }, { passive: true });
  addEventListener('resize', () => { relight = true; wake(); }); document.addEventListener('visibilitychange', wake);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), p = new THREE.Vector3();
  return {
    /** Prepares everything off the main path, then shows the first frame. */
    start: async () => {
      shown = s; light(); aim(0.016); near.visible = far.visible = day.visible = true;
      drinks.forEach((d) => { d.group.visible = d.pieces.group.visible = d.top.visible = true; d.update(0, 0.016, 1, calm, 0.5); });
      await Promise.all([renderer.compileAsync(scene, camera), latte.ready]);
      relight = true; started = true; wake();
    },
    wake,
    onFrame: (f: () => void) => { onFrame = f; },
    /** How far the page has scrolled, in screens. */
    choose: (i: number, now = false) => { if (i === chosen) return; leaving = now ? -1 : chosen; chosen = i; swap = now ? 1 : 0; wake(); },
    setDay: (to: number) => { if (to === s) return; s = to; wake(); },
    setShot: (s: Shot, d: number) => { if (s === shot && d === drift) return; if (s !== shot) relight = true; shot = s; drift = d; wake(); },
    set active(on: boolean) { if (on !== active) { active = on; if (on) wake(); } },
    showDrink: (r: Recipe, fresh = false) => { glass.show(r, fresh); wake(); },
    pour: (...a: Parameters<typeof latte.pour>) => { latte.pour(...a); wake(); },
    art: async (kind: Parameters<typeof latte.art>[0]) => { await latte.art(kind); wake(); },
    /** Where on the coffee a screen point lands, from 0 to 1 each way, or null. */
    coffeeAt: (sx: number, sy: number) => {
      ndc.set((sx / w) * 2 - 1, 1 - (sy / h) * 2); ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(latte.surface)[0]?.uv;
      return hit ? { x: hit.x, y: hit.y } : null;
    },
    /** The coffee's circle on screen when seen from above. */
    circle: () => {
      const at = (dx: number) => { latte.surface.getWorldPosition(p); p.x += dx; p.project(camera); return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h }; };
      const c = at(0), e = at(latte.radius); return { ...c, r: e.x - c.x };
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
