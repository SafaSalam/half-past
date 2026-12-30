import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DAY_END, DAY_START } from '../lib/time';
import { luminance, moodAt } from '../lib/palette';
import type { Recipe } from '../lib/drinks';
import { buildCafe, COFFEE_R, COFFEE_Y } from './cafe';
import { buildPeople, buildStreet } from './street';
import { buildGlass } from './glass';
import { buildLatte } from './latte';
import { ball, C, damp, glaze, lathe, mat, put, smooth } from './kit';

export type Spot = 'machine' | 'deck' | 'cat' | 'lamps';
type View = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; wide: [number, number]; tall: [number, number]; /** widen the shot on narrow screens */ fit: number };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// One continuous shot: street, bar, glass, up and out, roof.
const VIEWS: View[] = [
  { pos: v(3.4, 6.8, 23.8), look: v(0, 1.75, 0), fov: 32, wide: [0.205, 0.04], tall: [0, 0.17], fit: 0.98 },
  { pos: v(0.25, 1.95, 4.7), look: v(0, 1.45, -0.6), fov: 44, wide: [-0.25, 0], tall: [0, -0.28], fit: 0.72 },
  { pos: v(0.12, 1.42, 1.22), look: v(0, 1.24, 0), fov: 33, wide: [0.2, 0], tall: [0, -0.2], fit: 0.95 },
  { pos: v(0, 21.5, 0.9), look: v(0, 0, 0), fov: 34, wide: [-0.19, 0], tall: [0, -0.2], fit: 1.02 },
];
const LIFT = [v(0.1, 1.9, 6), v(0.5, 7.5, 13.5), v(0.2, 16, 9)];

export function createWorld(canvas: HTMLCanvasElement, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.75);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 160);

  const key = new THREE.DirectionalLight('#fff', 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  key.shadow.normalBias = 0.035; key.shadow.radius = 4;
  const fill = new THREE.HemisphereLight('#fff', '#fff', 1);
  scene.add(key, key.target, fill);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.ShadowMaterial({ color: '#240a1f', opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.76; ground.receiveShadow = true;
  scene.add(ground);

  const model = new THREE.Group();
  const cafe = buildCafe(), street = buildStreet(), glass = buildGlass(), latte = buildLatte(renderer);
  model.add(cafe.group, street.group, latte.surface);
  glass.group.position.set(0, 1.021, 0.06);
  model.add(glass.group);
  scene.add(model);
  const people = buildPeople(street.group, cafe.group);

  // Milk jug that follows the pointer over the roof
  const jug = new THREE.Group();
  const china = glaze(C.white); china.side = THREE.DoubleSide;
  put(jug, lathe([[0, 0], [0.42, 0], [0.5, 0.3], [0.36, 0.8], [0.44, 1], [0.41, 1], [0.32, 0.8], [0.45, 0.3], [0, 0.05]], 36), china);
  put(jug, new THREE.TorusGeometry(0.27, 0.06, 10, 24, Math.PI), china, 0.45, 0.5).rotation.z = -Math.PI / 2;
  const jugMilk = put(jug, new THREE.CircleGeometry(0.36, 32), mat('#ffffff'), 0, 0.86); jugMilk.rotation.x = -Math.PI / 2;
  const drip = put(scene, new THREE.CylinderGeometry(0.05, 0.035, 1, 10), mat('#ffffff')); drip.visible = false;
  jug.visible = false; scene.add(jug);

  // The sun, which turns into the moon
  const orbMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const orb = new THREE.Mesh(ball(1.25, 40), orbMat);
  const craterMat = new THREE.MeshBasicMaterial({ color: '#98a3e0', transparent: true, opacity: 0, toneMapped: false });
  for (const [x, y, r] of [[-0.4, 0.35, 0.26], [0.35, -0.2, 0.36], [0.1, 0.7, 0.15], [-0.35, -0.5, 0.17]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 24), craterMat); c.position.set(x, y, 1.27); orb.add(c); }
  const haloMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; void main(){ float d = length(v - .5) * 2.; gl_FragColor = vec4(c, pow(max(0., 1. - d), 2.2) * .75); }' });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), haloMat); halo.position.z = -0.1; orb.add(halo);
  scene.add(orb);

  // Stars
  const sp: number[] = [];
  for (let i = 0; i < 420; i++) sp.push((Math.random() - 0.5) * 120, Math.random() * 60 - 14, -45 - Math.random() * 15);
  const starMat = new THREE.PointsMaterial({ color: '#fff3d8', size: 0.22, transparent: true, opacity: 0, toneMapped: false });
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), starMat);
  scene.add(stars);

  // Steam off the roof, and off the machine
  const steamMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, o: { value: 0 }, s: { value: 0 } },
    vertexShader: 'varying vec2 v; uniform float t, s; void main(){ v = uv; vec3 p = position; p.x += sin(uv.y * 5. - t * 1.1 + s) * .28 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: `varying vec2 v; uniform float t, o, s; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float a = n(vec2(v.x * 3. + s, v.y * 2.6 - t * .5)) * .65 + n(vec2(v.x * 7., v.y * 6. - t * .9 + s)) * .35;
      a = smoothstep(.38, .85, a) * smoothstep(0., .18, v.y) * smoothstep(1., .35, v.y) * smoothstep(0., .35, v.x) * smoothstep(1., .65, v.x); gl_FragColor = vec4(1., .98, .95, a * o); }`,
  });
  const steams = [-1.1, 0.2, 1.3].map((x, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.4, 1, 20), steamMat()); m.position.set(x, 5.7, (i - 1) * 0.7); (m.material as THREE.ShaderMaterial).uniforms.s.value = i * 7; scene.add(m); return m; });
  const hiss = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1, 1, 12), steamMat()); hiss.position.set(-1, 1.85, 0.3); cafe.group.add(hiss);

  const S = { t: 12, hour: 12, p: 0, view: 0, spin: 0.0, spinV: 0, w: 1, h: 1, playing: false, lampsOn: null as boolean | null, shot: 0, hop: 0, heroOut: 0, pourHeld: false };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let onMood: (css: ReturnType<typeof moodAt>) => void = () => {};

  const wide = () => S.w / S.h > 0.95 && S.w >= 800;
  const at = v(0, 0, 0), look = v(0, 0, 0), dir = v(0, 0, 0);
  const place = (vw: View) => { const k = Math.max(1, vw.fit / (S.w / S.h) * (wide() ? 1.35 : 1)); return at.copy(vw.pos).sub(vw.look).multiplyScalar(k).add(vw.look).clone(); };

  function moveCamera() {
    const i = Math.min(VIEWS.length - 2, Math.floor(S.view)), f = smooth(0, 1, S.view - i);
    const a = VIEWS[i], b = VIEWS[i + 1];
    const pa = place(a), pb = place(b);
    if (i === 2) camera.position.copy(new THREE.CatmullRomCurve3([pa, ...LIFT, pb], false, 'centripetal').getPoint(f));
    else if (i === 0) camera.position.copy(new THREE.QuadraticBezierCurve3(pa, v(1.2, 2.2, 10), pb).getPoint(f));
    else camera.position.lerpVectors(pa, pb, f);
    look.lerpVectors(a.look, b.look, i === 2 ? smooth(0, 0.8, f) : f);
    camera.position.x += pointer.sx * (0.02 + 0.35 * (1 - Math.min(1, S.view)));
    camera.position.y += pointer.sy * 0.05 * (S.view < 2.5 ? 1 : 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = a.fov + (b.fov - a.fov) * f;
    const sa = wide() ? a.wide : a.tall, sb = wide() ? b.wide : b.tall;
    const sx = sa[0] + (sb[0] - sa[0]) * f, sy = sa[1] + (sb[1] - sa[1]) * f;
    camera.aspect = S.w / S.h;
    camera.setViewOffset(S.w, S.h, -sx * S.w, -sy * S.h, S.w, S.h);
    camera.updateMatrixWorld();
  }

  // The orb travels an arc drawn on the screen, so it can always be reached
  const arc = () => (wide() ? { x: 0.42, y: -0.12, rx: 0.5, ry: 0.84 } : { x: 0, y: -0.42, rx: 0.78, ry: 0.68 });
  const angle = (t: number) => Math.PI * (1 - (t - DAY_START) / (DAY_END - DAY_START));
  const orbNDC = (t: number) => { const a = arc(), th = 0.1 + angle(t) * (1 - 0.2 / Math.PI); return [a.x + Math.cos(th) * a.rx, a.y + Math.sin(th) * a.ry] as const; };
  const px = (x: number, y: number) => ({ x: (x * 0.5 + 0.5) * S.w, y: (0.5 - y * 0.5) * S.h });

  function resize() {
    S.w = innerWidth; S.h = canvas.clientHeight || innerHeight;
    renderer.setSize(S.w, S.h, false);
  }
  resize(); addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / S.w) * 2 - 1; pointer.y = (e.clientY / S.h) * 2 - 1; }, { passive: true });

  const clock = { last: performance.now(), time: 0, slow: 0 };
  let covered = false;

  function step(dt: number) {
    const time = (clock.time += dt);
    S.hour = calm ? S.t : damp(S.hour, S.t, 5, dt);
    S.view = calm ? Math.round(S.p) : damp(S.view, S.p, 4.2, dt);
    pointer.sx = calm ? 0 : damp(pointer.sx, pointer.x, 3, dt); pointer.sy = calm ? 0 : damp(pointer.sy, -pointer.y, 3, dt);

    const hero = 1 - smooth(0, 0.6, S.view), roof = smooth(2.6, 3, S.view), inside = smooth(0.4, 1, S.view) * (1 - smooth(2.2, 2.5, S.view));
    const m = moodAt(S.hour);
    onMood(m);
    const lamps = S.lampsOn === null ? m.lamps : S.lampsOn ? Math.max(0.8, m.lamps) : 0;

    const th = angle(S.hour);
    key.position.set(Math.cos(th) * 10, 6 + Math.sin(th) * 8, 9.5);
    key.color.setRGB(...m.sun, THREE.SRGBColorSpace); key.intensity = m.key;
    fill.color.setRGB(...m.top, THREE.SRGBColorSpace).lerp(new THREE.Color('#fff'), 0.45); fill.groundColor.setRGB(...m.bottom, THREE.SRGBColorSpace);
    fill.intensity = m.fill * 1.5;
    scene.environmentIntensity = 0.18 + m.fill * 0.42;
    cafe.lamp.intensity = lamps * 13 + inside * 3 * (S.lampsOn === false ? 0 : 1);
    cafe.bulbMat.emissiveIntensity = lamps * 2.4; street.bulb.emissiveIntensity = m.lamps * 2.2;
    cafe.signMat.emissiveIntensity = m.lamps * 0.75;

    // Turn by dragging; settle back to the front once you head inside
    S.spin += S.spinV * dt; S.spinV *= Math.exp(-dt * 3);
    if (hero < 0.98) { S.spin = damp(S.spin, Math.round(S.spin / (Math.PI * 2)) * Math.PI * 2, 5, dt); S.spinV = 0; }
    model.rotation.y = S.spin + (calm ? 0 : Math.sin(time * 0.25) * 0.05 * hero);

    moveCamera();

    const [ox, oy] = orbNDC(S.hour);
    dir.set(ox, oy, 0.5).unproject(camera).sub(camera.position).normalize();
    const depth = 32 * Math.max(1, VIEWS[0].fit / (S.w / S.h));
    orb.position.copy(camera.position).addScaledVector(dir, depth);
    orb.quaternion.copy(camera.quaternion);
    orb.scale.setScalar(Math.max(0.001, hero) * depth / 32); orb.visible = hero > 0.02;
    const moon = smooth(18.5, 20, S.hour);
    orbMat.color.set('#ffd43a').lerp(new THREE.Color(S.hour < 9 || S.hour > 16 ? '#ff7a3c' : '#fff0a0'), S.hour < 9 ? smooth(9, 6, S.hour) || (9 - S.hour) / 3 : Math.min(1, Math.max(0, (S.hour - 16) / 2.7))).lerp(new THREE.Color('#e4e8ff'), moon);
    craterMat.opacity = moon * 0.55; haloMat.uniforms.c.value.copy(orbMat.color);
    starMat.opacity = smooth(19, 21, S.hour) * hero;

    const h = S.hour % 12;
    cafe.hour.rotation.z = -(h / 12) * Math.PI * 2; cafe.minute.rotation.z = -(S.hour % 1) * Math.PI * 2;
    cafe.arm.rotation.y = damp(cafe.arm.rotation.y, S.playing ? -0.75 : 0, 5, dt);
    if (S.playing && !calm) cafe.record.rotation.y -= dt * 3.4;
    S.shot = Math.max(0, S.shot - dt); cafe.shots.forEach((s) => (s.visible = S.shot > 0.6));
    const hm = hiss.material as THREE.ShaderMaterial; hm.uniforms.t.value = time * 2; hm.uniforms.o.value = damp(hm.uniforms.o.value, S.shot > 0 ? 0.9 : 0, 3, dt); hiss.visible = hm.uniforms.o.value > 0.01;
    S.hop = Math.max(0, S.hop - dt * 1.4);
    cafe.cat.position.y = 0.655 + Math.sin(S.hop * Math.PI) * 0.35; cafe.cat.rotation.y = S.hop > 0 ? S.hop * Math.PI * 2 : 0;
    cafe.cat.scale.y = 1 + (calm ? 0 : Math.sin(time * 1.8) * 0.025); cafe.head.rotation.y = calm ? 0 : pointer.sx * 0.7 + 0.2; cafe.tail.rotation.z = -0.9 + (calm ? 0 : Math.sin(time * 1.3) * 0.12);
    people(time, S.hour, calm);

    steams.forEach((s) => { const u = (s.material as THREE.ShaderMaterial).uniforms; u.t.value = calm ? 3 : time; u.o.value = 0.75 * hero; s.visible = hero > 0.02; s.rotation.y = Math.atan2(camera.position.x, camera.position.z); });
    const pouring = glass.update(time, dt, 0.42 + m.fill * 0.62 + lamps * 0.12, calm);
    latte.update(dt);
    if (roof < 0.9) { jug.visible = false; }
    drip.visible = jug.visible && S.pourHeld;
    return pouring;
  }

  let onPour: (on: boolean) => void = () => {}, wasPouring = false;
  function frame(now: number) {
    const raw = (now - clock.last) / 1000; clock.last = now;
    if (document.hidden || covered) return;
    const on = step(Math.min(0.05, raw));
    if (on !== wasPouring) onPour((wasPouring = on));
    renderer.render(scene, camera);
    // Drop resolution if the device cannot keep up
    clock.slow = raw > 0.03 && raw < 0.5 ? clock.slow + 1 : Math.max(0, clock.slow - 1);
    if (clock.slow > 50 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); renderer.setPixelRatio(ratio); resize(); clock.slow = 0; }
  }

  const SPOTS: Record<Spot, THREE.Vector3> = { machine: v(-1.12, 1.78, 0.1), deck: v(0.68, 1.36, 0.1), cat: v(1.3, 0.98, 1), lamps: v(1.1, 2.62, 0.25) };
  const tmp = v(0, 0, 0);
  return {
    start: () => renderer.setAnimationLoop(frame),
    redrawSign: cafe.redrawSign,
    dark: () => luminance(moodAt(S.t).top) < 0.2,
    setTime: (t: number) => { S.t = t; }, jumpTo: (t: number) => { S.t = S.hour = t; },
    setProgress: (p: number) => { S.p = p; },
    get view() { return S.view; },
    set covered(on: boolean) { covered = on; },
    onMood: (f: typeof onMood) => { onMood = f; }, onPour: (f: typeof onPour) => { onPour = f; },
    showDrink: (r: Recipe, fresh = false) => glass.show(r, fresh),
    spinBy: (d: number, dt: number) => { S.spin += d; S.spinV = Math.max(-4, Math.min(4, d / Math.max(dt, 0.008))); },
    hitsSun: (x: number, y: number) => { const s = px(...orbNDC(S.hour)); return S.view < 0.3 && Math.hypot(x - s.x, y - s.y) < Math.max(56, S.h * 0.085); },
    sunTime: (x: number, y: number) => {
      const a = arc(), nx = ((x / S.w) * 2 - 1 - a.x) / a.rx, ny = (1 - (y / S.h) * 2 - a.y) / a.ry;
      let th = Math.atan2(ny, nx); if (th < 0) th = nx < 0 ? Math.PI : 0;
      return DAY_START + (1 - th / Math.PI) * (DAY_END - DAY_START);
    },
    project: (s: Spot) => { tmp.copy(SPOTS[s]).project(camera); return px(tmp.x, tmp.y); },
    /** Where the coffee sits on screen, for the pouring pad. */
    roofCircle: () => { const c = px(...(tmp.set(0, COFFEE_Y, 0).project(camera).toArray().slice(0, 2) as [number, number])); const e = px(...(tmp.set(COFFEE_R, COFFEE_Y, 0).project(camera).toArray().slice(0, 2) as [number, number])); return { x: c.x, y: c.y, r: Math.abs(e.x - c.x) }; },
    latte,
    jugAt: (x: number, y: number, color: string | null, held: boolean) => {
      jug.visible = !!color; S.pourHeld = held && !!color;
      const wx = (x - 0.5) * 2 * COFFEE_R, wz = (0.5 - y) * 2 * COFFEE_R;
      jug.position.set(wx + 0.62, COFFEE_Y + 1, wz - 0.1); jug.rotation.z = held ? 0.95 : 0.35;
      if (color) { jugMilk.material = mat(color); (drip.material as THREE.MeshPhysicalMaterial).color.set(color); }
      drip.position.set(wx, COFFEE_Y + 0.75, wz); drip.scale.y = 1.5;
    },
    hideJug: () => { jug.visible = false; S.pourHeld = false; },
    act: (s: Spot) => {
      if (s === 'machine') S.shot = 3.2;
      if (s === 'cat') S.hop = 1;
      if (s === 'deck') S.playing = !S.playing;
      if (s === 'lamps') S.lampsOn = S.lampsOn === null ? moodAt(S.t).lamps < 0.3 : !S.lampsOn;
      return s === 'deck' ? S.playing : s === 'lamps' ? !!S.lampsOn : true;
    },
  };
}
export type World = ReturnType<typeof createWorld>;
