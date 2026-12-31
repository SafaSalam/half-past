import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { POURS, GLASS_ML, volume, type Recipe } from '../lib/drinks';

const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };

const H = 0.33, RB = 0.082, RT = 0.115, MAX = 6;

const vert = /* glsl */ `
uniform float uLevel; uniform float uTime; uniform float uSlosh; uniform vec2 uLean;
varying float vH; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec3 p = position;
  // The surface stays level with the ground while the glass leans
  float lift = dot(position.xz, uLean) * mix(0.082, 0.115, uLevel) / 0.33;
  float f = p.y * clamp(uLevel + lift, 0., 1.);
  float r = mix(${RB.toFixed(3)}, ${RT.toFixed(3)}, f) - 0.006;
  p = vec3(p.x * r, f * ${H.toFixed(2)}, p.z * r);
  p.y += position.y * uSlosh * (sin(position.x * 3. + uTime * 9.) + cos(position.z * 4. - uTime * 7.)) * .004;
  vH = f - lift; vP = position;
  vN = normalize(normalMatrix * (position.y > .999 && length(position.xz) < .98 ? vec3(0., 1., 0.) : vec3(position.x, 0., position.z)));
  vec4 mv = modelViewMatrix * vec4(p, 1.); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const frag = /* glsl */ `
uniform vec3 uCol[${MAX}]; uniform float uTop[${MAX}]; uniform float uSoft[${MAX}]; uniform float uTime; uniform vec3 uLight; uniform float uLevel;
varying float vH; varying vec3 vN; varying vec3 vV; varying vec3 vP;
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
void main() {
  float a = atan(vP.x, vP.z);
  // Where two pours meet they drift into each other
  float w = n2(vec2(a * 2.5, vH * 9. - uTime * .12)) * .6 + n2(vec2(a * 6. + 9., vH * 22. - uTime * .2)) * .4 - .5;
  bool lid = vP.y > .999 && length(vP.xz) < .98;
  vec3 c = uCol[0];
  float hh = lid ? uLevel - .002 : vH;
  for (int i = 1; i < ${MAX}; i++) {
    float s = lid ? .001 : uSoft[i];
    c = mix(c, uCol[i], smoothstep(-s, s, hh + (lid ? 0. : w * s * 2.4) - uTop[i - 1]));
  }
  if (lid) c *= .93 + .1 * n2(vP.xz * 9. + uTime * .1) + .06 * smoothstep(.8, 1., length(vP.xz));
  vec3 N = normalize(vN), V = normalize(vV);
  float d = (.72 + .4 * max(0., dot(N, normalize(vec3(-.45, .7, .6))))) * mix(.72, 1., smoothstep(0., .55, dot(N, V)));
  float spec = pow(max(0., dot(reflect(-V, N), normalize(vec3(-.5, .5, .7)))), 40.) * .3;
  gl_FragColor = vec4(c * d * uLight + spec, 1.);
  #include <colorspace_fragment>
}`;

/** The glass on the bar. Give it a recipe and it pours itself, layer by layer. */
export function buildGlass(print: string) {
  const g = new THREE.Group();
  const uniforms = {
    uLevel: { value: 0 }, uTime: { value: 0 }, uSlosh: { value: 0 }, uLean: { value: new THREE.Vector2() }, uLight: { value: new THREE.Color(1, 1, 1) },
    uCol: { value: Array.from({ length: MAX }, () => new THREE.Color()) },
    uTop: { value: new Array(MAX).fill(2) }, uSoft: { value: new Array(MAX).fill(0.03) },
  };
  const geo = new THREE.CylinderGeometry(1, 1, 1, 48, 24).translate(0, 0.5, 0);
  const liquid = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag }));
  liquid.position.y = 0.022; liquid.frustumCulled = false; liquid.visible = false;
  g.add(liquid);
  // The liquid is shaped in its shader, so a plain stand-in casts its shadow
  const caster = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.84, 1, 40).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  caster.position.y = 0.022; caster.castShadow = true; g.add(caster);

  const top = H + 0.045;
  const clear = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, roughness: 0.04, envMapIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false });
  // Clear face on, brighter towards the edges, as thin glass is
  clear.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(.05, .62, pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.));\n#include <opaque_fragment>'); };
  const wall = [[0, 0], [RB - 0.004, 0], [RB + 0.002, 0.004], [RB + 0.004, 0.012], [RT + 0.004, top - 0.002], [RT + 0.002, top], [RT, top - 0.002], [RB - 0.003, 0.026], [RB - 0.012, 0.021], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const shell = put(g, new THREE.LatheGeometry(wall, 64), clear); shell.castShadow = false;
  if (print) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const t = c.getContext('2d')!; t.fillStyle = print; t.textAlign = 'center'; t.textBaseline = 'middle'; t.font = "700 76px 'Instrument Sans Variable', sans-serif"; t.letterSpacing = '-4px';
    t.fillText('Half Past', 256, 68); t.fillText('Half Past', 768, 68);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const at = (y: number) => RB + 0.0055 + (RT - RB) * (y / top);
    const label = put(g, new THREE.CylinderGeometry(at(0.17), at(0.09), 0.08, 64, 1, true), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), 0, 0.13);
    label.rotation.y = Math.PI / 2; label.renderOrder = 3;
  }

  const iceMat = new THREE.MeshStandardMaterial({ color: '#f4fbff', transparent: true, opacity: 0.42, roughness: 0.12, envMapIntensity: 1.6 });
  const ice = Array.from({ length: 5 }, () => { const m = put(g, new RoundedBoxGeometry(0.062, 0.062, 0.062, 3, 0.012), iceMat); m.castShadow = false; m.renderOrder = 2; return m; });

  const streamMat = new THREE.MeshStandardMaterial({ roughness: 0.3 });
  const stream = put(g, new THREE.CylinderGeometry(0.0055, 0.004, 1, 16), streamMat); stream.castShadow = false;

  let recipe: Recipe = { pours: [], ice: false };
  let level = 0, target = 0, iceIn = 0;
  let layers: { top: number; color: THREE.Color }[] = [];

  function show(next: Recipe, fresh: boolean) {
    recipe = next;
    let y = 0;
    layers = next.pours.map(([p, ml]) => { y += ml / GLASS_ML; return { top: y, color: new THREE.Color(POURS[p].color) }; });
    // Milk poured over espresso takes on its colour; milk alone, or iced, stays pale
    next.pours.forEach(([p], i) => { if (p === 'milk' && !next.ice && next.pours.slice(0, i).some(([q]) => q === 'espresso' || q === 'chocolate')) layers[i].color.lerp(new THREE.Color('#a5643a'), 0.55); });
    next.pours.forEach(([p], i) => { if (p === 'milk' && next.pours.slice(0, i).some(([q]) => q === 'turmeric')) layers[i].color.lerp(new THREE.Color('#f2ac22'), 0.5); });
    target = (volume(next) + (next.ice && volume(next) ? 60 : 0)) / GLASS_ML;
    const k = volume(next) ? target / (volume(next) / GLASS_ML) : 1;
    for (let i = 0; i < MAX; i++) {
      const l = layers[Math.min(i, layers.length - 1)];
      if (l) uniforms.uCol.value[i].copy(l.color);
      uniforms.uTop.value[i] = i < layers.length - 1 ? (l.top *= k) : 9;
      uniforms.uSoft.value[i] = next.pours[i]?.[0] === 'foam' ? 0.008 : next.ice ? 0.07 : 0.045;
    }
    if (fresh) { level = 0; iceIn = 0; }
  }

  function update(time: number, dt: number, light: number, calm: boolean, fill?: number, tilt = 0, turn = 0, cap = 1) {
    const t = Math.tan(Math.max(-1.35, Math.min(1.35, tilt)));
    uniforms.uLean.value.set(-Math.cos(turn) * t, -Math.sin(turn) * t);
    if (fill !== undefined) level = target * fill;
    const diff = target - level;
    const pouring = !calm && (fill === undefined ? diff > 0.002 : fill > 0.01 && fill < 0.985);
    level = fill !== undefined ? level : calm ? target : level + Math.sign(diff) * Math.min(Math.abs(diff), dt * (diff > 0 ? 0.95 : 1.6));
    const held = Math.min(level, cap);
    uniforms.uLevel.value = Math.max(0.001, held);
    uniforms.uTime.value = calm ? 0 : time;
    uniforms.uSlosh.value += ((pouring ? 1 : 0) - uniforms.uSlosh.value) * Math.min(1, dt * 3);
    uniforms.uLight.value.setRGB(light, light * 0.97, light * 0.92);
    liquid.visible = caster.visible = held > 0.004;
    const wide = RB + (RT - RB) * held; caster.scale.set(wide, held * H, wide);
    const surface = 0.022 + held * H;
    stream.visible = pouring;
    if (pouring) {
      const now = layers.find((l) => level < l.top) ?? layers.at(-1);
      if (now) streamMat.color.copy(now.color);
      const from = fill === undefined ? 0.75 : 1;
      stream.scale.y = from - surface; stream.position.y = surface + (from - surface) / 2; stream.position.x = Math.sin(time * 5) * 0.012;
    }
    iceIn = fill !== undefined ? (recipe.ice ? Math.min(1, Math.max(0, fill * 2 - 0.9)) : 0) : iceIn + ((recipe.ice ? 1 : 0) - iceIn) * Math.min(1, dt * 5);
    ice.forEach((m, i) => {
      m.visible = iceIn > 0.02;
      const a = i * 2.51, bob = calm ? 0 : Math.sin(time * 1.6 + i * 2) * 0.004, deep = i > 2 ? 0.075 : 0.012;
      m.position.set(Math.cos(a) * 0.045, Math.max(0.055 + (i > 2 ? 0.06 : 0), surface - deep) + bob + (1 - iceIn) * 0.3, Math.sin(a) * 0.045);
      m.rotation.set(0.4 + i + bob * 12, a, 0.3 * i);
      m.scale.setScalar(iceIn);
    });
    // Still moving while it pours, settles, or the ice drops in
    const moving = !calm && (Math.abs(diff) > 0.002 || uniforms.uSlosh.value > 0.02 || Math.abs((recipe.ice ? 1 : 0) - iceIn) > 0.01);
    return moving;
  }
  g.scale.setScalar(3.4);
  return { group: g, show, update };
}
