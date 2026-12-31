import * as THREE from 'three';
import { ACTS, smooth, tipping, travel, type Stops } from '../lib/day';
import type { Recipe } from '../lib/drinks';
import type { Flood } from '../flood';
import { buildBeans, buildCup, buildSpoon, contact } from './objects';
import { buildGlass } from './glass';
import { buildLatte } from './latte';
import { buildStream } from './stream';
import { buildPieces, buildTopping } from './topping';

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const LOOK = 0.8, FAR = 5, RIM_R = 0.119, RIM_Y = 0.375;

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

export function createStage(canvas: HTMLCanvasElement, calm: boolean, flood: Flood) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene();
  scene.environment = roomReflections(renderer);
  scene.environmentIntensity = 0.62;
  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 40);
  const sun = new THREE.SpotLight('#fff3e0', 4.2, 0, 0.3, 0.6, 0);
  sun.castShadow = true; sun.position.set(-4.6, 8.5, 3.2); sun.target.position.set(0, 0.6, 0);
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.normalBias = 0.01; sun.shadow.camera.near = 4; sun.shadow.camera.far = 20;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#fff', '#d8b9a0', 0.9));

  const drinks = ACTS.map((a) => {
    const d = buildGlass(a.print), top = buildTopping(a), pieces = buildPieces(a);
    d.show(a.show, true); d.group.rotation.order = 'ZXY'; scene.add(d.group, top, pieces.group);
    return { ...d, act: a, top, pieces, base: a.top === 'foam' ? 3.3 : 2.65, mid: a.top === 'foam' ? 0.2 : 0.3 };
  });
  /** The chosen drink, the one leaving, and how far the change has got. */
  let chosen = 0, leaving = -1, swap = 1;
  /** Something other than the signature drink in the glass, or null. */
  let content: Recipe | null = null, topped = 1;

  // The latte-art cup, stood on its side so we look straight down into it
  const cup = buildCup(), latte = buildLatte(renderer); cup.add(latte.surface);
  const spoon = buildSpoon(); spoon.position.set(0.5, 0, 1.08); spoon.rotation.y = 0.2;
  const tray = new THREE.Group(); tray.add(cup, spoon, buildBeans(24, 7, [[-0.7, 1.12, 0.2], [1.25, -0.62, 0.26]])); tray.rotation.x = Math.PI / 2 - 0.1;
  const shade = contact(0.5, 0.4), shadeK = (shade.material as THREE.ShaderMaterial).uniforms.k;
  const stream = buildStream();
  scene.add(tray, shade, stream.mesh);

  let s = 0, shown = 0, w = 1, h = 1, cut = 0.5, cutShown = 0.5, hover = false;
  let stops: Stops = { menu: [5, 5], make: [6, 6], place: [7, 7], art: [8, 8], visit: [9, 10] };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  /** The glass as a milk jug: over the cup or not, pouring or not. */
  const jug = { over: false, down: false, k: 0, x: 0, y: 0, tilt: 0 };
  const wide = () => w >= 860 && w / h > 1.05;

  function resize() { w = innerWidth; h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); }
  resize();
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / w) * 2 - 1; pointer.y = (e.clientY / h) * 2 - 1; hover = e.pointerType === 'mouse' && !calm; wake(); }, { passive: true });

  function aim(dt: number) {
    const aspect = w / h, far = FAR * Math.max(1, 0.72 / aspect);
    pointer.sx = calm ? 0 : damp(pointer.sx, pointer.x, 3, dt); pointer.sy = calm ? 0 : damp(pointer.sy, pointer.y, 3, dt);
    camera.position.set(0, LOOK + far * 0.1, far); camera.lookAt(0, LOOK, 0);
    camera.aspect = aspect; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return far;
  }

  const at = new THREE.Vector3(), q = new THREE.Quaternion(), flat = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

  /** Places everything for the scroll position. Returns true while anything is still moving. */
  function play(dt: number, far: number) {
    const hh = Math.tan((camera.fov * Math.PI) / 360) * far, hw = hh * (w / h), big = wide(), j = travel(shown, stops, big, cutShown), near = j.near;
    const spill = tipping(j.spill, big), water = (x: number) => LOOK + hh * (1 - (2 * flood.surface((x + 1) / 2)) / h);
    let moving = false;
    swap = calm ? 1 : Math.min(1, swap + dt / 1.15);
    if (swap === 1) leaving = -1; else moving = true;
    const mouse = hover ? { x: pointer.sx * hw, y: LOOK - pointer.sy * hh } : null;
    stream.mesh.visible = false;

    // The cup scrolls with its section
    const away = shown - stops.art[0], tray_ = big ? { x: 0.46, y: 0, size: 0.9 } : { x: 0, y: 0.34, size: 0.62 };
    tray.visible = Math.abs(away) < 1.3;
    if (tray.visible) { tray.position.set(tray_.x * hw, LOOK + (tray_.y + away * 2) * hh, 0); tray.scale.setScalar(tray_.size * (big ? Math.min(1, hw / 1.7) : 1)); sun.target.position.set(tray.position.x, tray.position.y, 0); sun.position.set(tray.position.x - 3.2, tray.position.y + 4, 8); }
    else { sun.target.position.set(0, 0.6, 0); sun.position.set(-4.6, 8.5, 3.2); }
    renderer.shadowMap.needsUpdate = tray.visible;

    const jugOn = near.art > 0.9 && jug.over ? 1 : 0;
    jug.k = damp(jug.k, jugOn, 9, dt); jug.tilt = damp(jug.tilt, jug.down ? 1 : 0.35, 12, dt);
    const px = pointer.x * hw * 0.86, py = LOOK - pointer.y * hh * 0.86 + 0.07;
    jug.x = damp(jug.x, px, 18, dt); jug.y = damp(jug.y, py, 18, dt);
    if (jug.k > 0.01 && (jugOn - jug.k > 0.01 || jugOn < 0.5 || jug.down || Math.abs(jug.x - px) + Math.abs(jug.y - py) > 0.003 || Math.abs(jug.tilt - 0.35) > 0.01)) moving = true;

    drinks.forEach((d, i) => {
      const on = i === chosen, off = on ? 1 - smooth(0, 0.7, swap) : i === leaving ? -smooth(0, 0.6, swap) : 2;
      d.group.visible = d.pieces.group.visible = d.top.visible = Math.abs(off) < 0.995;
      if (!d.group.visible) return;
      const size = d.base * j.size, mid = d.mid + (0.19 - d.mid) * Math.max(near.make, near.art, spill.fall), haste = Math.max(-1, Math.min(1, s - shown));
      let tilt = -off * 0.5 + haste * 0.3 - pointer.sx * 0.05 * (1 - near.place) + spill.tilt, x = (j.x + off * 1.5) * hw, y = LOOK + j.y * hh, z = 0;
      if (jug.k > 0.001) {
        // Hold the lip of the glass over the pointer
        const lean = tilt + (jug.tilt * 1.02 - tilt) * jug.k, c = Math.cos(lean), n = Math.sin(lean), lx = -RIM_R * size, ly = (RIM_Y - mid) * size;
        x += (jug.x - (lx * c - ly * n) - x) * jug.k; y += (jug.y - (lx * n + ly * c) - y) * jug.k; z = 0.7 * jug.k; tilt = lean;
      }
      const turn = j.turn + off * 2.4 + pointer.sx * 0.5 * (1 - near.art);
      d.group.scale.setScalar(size); d.group.rotation.set(pointer.sy * 0.08 * (1 - j.open), turn, tilt);
      d.group.position.set(x + Math.sin(tilt) * mid * size, y - Math.cos(tilt) * mid * size, z);
      // Once it leans this far, whatever stands above the lip has already run out
      const steep = Math.max(jug.k * jug.tilt, j.spill > 0 ? 1 : 0), cap = steep > 0.02 ? Math.max(0, 1 - (RIM_R / 0.33) * Math.tan(Math.min(1.35, Math.max(0, tilt)))) : 1;
      const filling = d.update(seconds, dt, 0.98, calm, on && swap < 1 ? smooth(0.3, 0.9, swap) : undefined, tilt, turn, cap);
      if (filling) moving = true;

      // The topping rides on the rim, comes off when the glass holds something else, and falls in when it tips
      if (on) { const want = content || (swap === 1 && filling) ? 0 : 1; topped = calm ? want : damp(topped, want, 8, dt); if (Math.abs(topped - want) > 0.01) moving = true; else topped = want; }
      const landed = on ? topped * smooth(0.78, 1, swap) : 1;
      d.top.visible = landed > 0.01;
      at.set(0, RIM_Y + j.open * 0.33 + (1 - landed) * 0.25, 0).applyQuaternion(d.group.quaternion).multiplyScalar(size).add(d.group.position);
      q.copy(d.group.quaternion);
      if (spill.fall > 0) {
        const fx = big ? -0.12 : -0.42, slope = water(fx + 0.05) - water(fx - 0.05), f = spill.fall;
        at.x += (fx * hw - at.x) * f; at.y += (water(fx) - 0.02 - at.y) * f * f; q.slerp(flat.setFromAxisAngle(Z, 0.3 + slope * 3 + (1 - f) * 3), f);
      }
      d.top.position.copy(at); d.top.quaternion.copy(q); d.top.rotateY(j.open * 0.8); d.top.scale.setScalar(size * Math.max(0.01, landed));
      if (d.pieces.update(d.group, LOOK, hw, hh, j.hero * (1 - Math.abs(off)), j.open, shown + off, mouse, dt, spill.fall, water)) moving = true;
      if (!on) return;

      const flow = Math.max(spill.flow, near.art > 0.9 && jug.down ? jug.k : 0);
      if (flow > 0.02) {
        const c = Math.cos(tilt), n = Math.sin(tilt), lx = -RIM_R * size, ly = (RIM_Y - mid) * size, u = stream.uniforms, pouring = spill.flow > 0;
        u.uFrom.value.set(x + lx * c - ly * n, y + lx * n + ly * c, z); u.uOut.value = pouring ? 0.22 * flow : 0.015;
        const end = pouring ? water((u.uFrom.value.x - 0.22) / hw) - 0.03 : u.uFrom.value.y - 0.1;
        u.uDrop.value = Math.max(0.02, u.uFrom.value.y - end); u.uR.value = (pouring ? 0.05 : 0.016) * flow; u.uTime.value = seconds;
        u.uCol.value.set(pouring ? d.act.spilled[0] : '#fbeeda'); stream.mesh.visible = true;
        if (pouring && !calm) { flood.push(((u.uFrom.value.x - 0.22) / hw + 1) / 2, (Math.sin(seconds * 17) * 60 - 45) * flow * dt * 20, 1.6); moving = true; }
      }
      const standing = smooth(0.7, 1, shown) * (1 - j.open) * (1 - near.art) * Math.max(0, 1 - Math.abs(tilt) * 3) * (1 - (near.visit > 0.5 ? 1 : 0));
      shade.visible = standing > 0.01; shade.position.set(x, y - mid * size - 0.01, 0); shade.scale.setScalar(size / 2.65); shadeK.value = 0.42 * standing;
    });
    if (near.visit > 0 || flood.level > 0) { if (flood.rise(spill.level)) moving = true; if (flood.update(dt, calm)) moving = true; }
    return moving;
  }

  let clock = 0, seconds = 0, slow = 0, running = false, dirty = true, started = false, onFrame = () => {};
  /** Draws only while something is moving, then stops until woken. */
  function frame(now: number) {
    const raw = (now - clock) / 1000; clock = now;
    if (document.hidden) { running = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, raw)); seconds += dt;
    let moving = false;
    if (shown !== s) { shown = calm ? s : damp(shown, s, 10, dt); if (Math.abs(s - shown) < 0.001) shown = s; else moving = true; }
    if (cutShown !== cut) { cutShown = calm ? cut : damp(cutShown, cut, 16, dt); if (Math.abs(cut - cutShown) < 0.0008) cutShown = cut; else moving = true; }
    if (!calm && Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > 0.004) moving = true;
    if (play(dt, aim(dt))) moving = true;
    if (latte.update(dt)) moving = true;
    onFrame();
    renderer.render(scene, camera);
    // Trade sharpness for speed if frames run long
    slow = raw > 0.024 && raw < 0.6 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 12 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); slow = 0; }
    if (moving || dirty) { dirty = false; requestAnimationFrame(frame); } else running = false;
  }
  function wake() { dirty = true; if (!running && started) { running = true; clock = performance.now() - 16; requestAnimationFrame(frame); } }
  addEventListener('resize', () => { resize(); wake(); }); document.addEventListener('visibilitychange', wake);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), p = new THREE.Vector3();
  return {
    /** Prepares everything off the main path, then shows the first frame. */
    start: async () => {
      shown = s; aim(0.016);
      drinks.forEach((d) => { d.group.visible = d.pieces.group.visible = d.top.visible = true; d.update(0, 0.016, 1, calm, 0.5); });
      stream.mesh.visible = true;
      await Promise.all([renderer.compileAsync(scene, camera), latte.ready]);
      started = true; wake();
    },
    wake, jug,
    onFrame: (f: () => void) => { onFrame = f; },
    /** How far the page has scrolled, in screens. */
    setDay: (to: number) => { if (to === s) return; s = to; wake(); },
    setStops: (to: Stops) => { stops = to; wake(); },
    setCut: (to: number) => { cut = to; wake(); },
    get cut() { return cutShown; },
    choose: (i: number, now = false) => {
      if (i === chosen) return;
      leaving = now ? -1 : chosen; chosen = i; swap = now ? 1 : 0; content = null; topped = 1;
      drinks[i].show(ACTS[i].show, true); if (now) drinks[i].update(0, 0.016, 1, true);
      wake();
    },
    /** Puts something else in the glass, or the signature drink back when given null. */
    fill: (r: Recipe | null, fresh: boolean) => { if (r === content) return; content = r; drinks[chosen].show(r ?? ACTS[chosen].show, fresh); wake(); },
    pour: (...a: Parameters<typeof latte.pour>) => { latte.pour(...a); wake(); },
    art: async (kind: Parameters<typeof latte.art>[0]) => { await latte.art(kind); wake(); },
    /** Where on the coffee a screen point lands, from 0 to 1 each way, or null. */
    coffeeAt: (sx: number, sy: number) => {
      ndc.set((sx / w) * 2 - 1, 1 - (sy / h) * 2); ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(latte.surface)[0]?.uv;
      return hit ? { x: hit.x, y: hit.y } : null;
    },
    /** The coffee's circle on screen. */
    circle: () => {
      const on = (dx: number) => { latte.surface.getWorldPosition(p); p.x += dx; p.project(camera); return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h }; };
      const c = on(0), e = on(latte.radius * tray.scale.x); return { ...c, r: e.x - c.x };
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
