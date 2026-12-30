import * as THREE from 'three';
import heart from '../img/heart.webp';
import rosetta from '../img/rosetta.webp';
import { COFFEE_R, COFFEE_Y } from './objects';

const N = 128, DYE = 512;
const quad = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const head = 'precision highp float; varying vec2 v; uniform sampler2D uV; uniform sampler2D uA; uniform vec2 px; ';

/** The roof is a pool of coffee. A small fluid solver carries whatever you pour on it. */
export function buildLatte(renderer: THREE.WebGLRenderer) {
  const make = (n: number, filter: THREE.MagnificationTextureFilter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, minFilter: filter, magFilter: filter, depthBuffer: false });
  const pair = (n: number) => ({ a: make(n), b: make(n), swap() { [this.a, this.b] = [this.b, this.a]; } });
  const vel = pair(N), prs = pair(N), dye = pair(DYE), div = make(N), out = make(DYE);
  out.texture.generateMipmaps = false;

  const pass = (body: string, u: Record<string, unknown> = {}) => new THREE.ShaderMaterial({
    vertexShader: quad, fragmentShader: head + body, depthTest: false, depthWrite: false,
    uniforms: { uV: { value: null }, uA: { value: null }, px: { value: new THREE.Vector2(1 / N, 1 / N) }, ...Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])) },
  });
  const advect = pass('uniform float dt, fade; void main(){ vec2 p = v - dt * texture2D(uV, v).xy; vec4 c = texture2D(uA, p); float e = fade < 1. ? smoothstep(.5, .47, length(v - .5)) : 1.; gl_FragColor = c * fade * e; }', { dt: 0.016, fade: 1 });
  const splat = pass('uniform vec2 at; uniform vec4 col; uniform float r, add; void main(){ vec4 c = texture2D(uA, v); float g = smoothstep(r, r * .55, length(v - at)); float s = exp(-dot(v - at, v - at) / (r * r)); gl_FragColor = add > .5 ? c + col * s : mix(c, col, g * col.a); }', { at: new THREE.Vector2(), col: new THREE.Vector4(), r: 0.03, add: 0 });
  const diverge = pass('void main(){ gl_FragColor = vec4(.5 * (texture2D(uV, v + vec2(px.x, 0.)).x - texture2D(uV, v - vec2(px.x, 0.)).x + texture2D(uV, v + vec2(0., px.y)).y - texture2D(uV, v - vec2(0., px.y)).y)); }');
  const jacobi = pass('uniform sampler2D uD; void main(){ gl_FragColor = vec4(.25 * (texture2D(uA, v + vec2(px.x, 0.)).x + texture2D(uA, v - vec2(px.x, 0.)).x + texture2D(uA, v + vec2(0., px.y)).x + texture2D(uA, v - vec2(0., px.y)).x - texture2D(uD, v).x)); }', { uD: div.texture });
  const project = pass('void main(){ vec2 g = .5 * vec2(texture2D(uA, v + vec2(px.x, 0.)).x - texture2D(uA, v - vec2(px.x, 0.)).x, texture2D(uA, v + vec2(0., px.y)).x - texture2D(uA, v - vec2(0., px.y)).x); gl_FragColor = vec4(texture2D(uV, v).xy - g, 0., 1.); }');
  const stamp = pass('void main(){ float a = texture2D(uA, v).r; gl_FragColor = vec4(vec3(1., .92, .8) * a, a); }');
  const paint = pass(`float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec4 d = texture2D(uA, v); float r = length(v - .5) * 2.;
      float k = n(v * 9.) * .5 + n(v * 34.) * .3 + n(v * 120.) * .2;
      vec3 coffee = mix(vec3(.07, .024, .009), vec3(.19, .078, .029), k * .7 + smoothstep(.8, .97, r) * .6);
      float a = clamp(d.a, 0., 1.); vec3 milk = d.a > .001 ? d.rgb / d.a : vec3(1.);
      milk *= .84 + .05 * n(v * 260.);
      vec3 c = mix(coffee, mix(coffee, milk, .42), smoothstep(.02, .4, a));
      gl_FragColor = vec4(mix(c, milk, smoothstep(.38, .82, a)), 1.); }`);

  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); mesh.frustumCulled = false; scene.add(mesh);
  const run = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => { mesh.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const guard = (f: () => void) => { const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; f(); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = sh; };

  const surface = new THREE.Mesh(new THREE.CircleGeometry(COFFEE_R, 64), new THREE.MeshStandardMaterial({ map: out.texture, roughness: 0.36, envMapIntensity: 0.55 }));
  surface.rotation.x = -Math.PI / 2; surface.position.y = COFFEE_Y; surface.receiveShadow = true;

  let energy = 0;
  const show = () => { paint.uniforms.uA.value = dye.a.texture; run(paint, out); };

  function start(t: THREE.Texture | null) {
    guard(() => {
      if (t) { stamp.uniforms.uA.value = t; run(stamp, dye.a); }
      for (const r of [vel.a, vel.b, prs.a, prs.b, ...(t ? [] : [dye.a])]) { renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear(); }
      show();
    });
    energy = 0;
  }

  /** Finished pours, saved as images of how much milk lies where. */
  const saved = new Map<string, Promise<THREE.Texture>>();
  let latest = '';
  async function art(kind: 'heart' | 'rosetta' | 'plain') {
    latest = kind;
    if (kind === 'plain') return start(null);
    if (!saved.has(kind)) saved.set(kind, new THREE.TextureLoader().loadAsync(kind === 'heart' ? heart : rosetta));
    const t = await saved.get(kind)!;
    if (latest === kind) start(t);
  }

  /** x and y run 0 to 1 across the cup. */
  function pour(x: number, y: number, dx: number, dy: number, color: string | null) {
    if (Math.hypot(x - 0.5, y - 0.5) > 0.47) return;
    const c = new THREE.Color(color ?? '#fff');
    guard(() => {
      const u = splat.uniforms; u.at.value.set(x, y);
      if (color) { u.uA.value = dye.a.texture; u.col.value.set(c.r, c.g, c.b, 1); u.r.value = 0.026; u.add.value = 0; run(splat, dye.b); dye.swap(); }
      const cap = (n: number) => Math.max(-0.9, Math.min(0.9, n * 9));
      u.uA.value = vel.a.texture; u.col.value.set(cap(dx), cap(dy), 0, 0); u.r.value = color ? 0.045 : 0.03; u.add.value = 1; run(splat, vel.b); vel.swap();
    });
    energy = 1;
  }

  function update(dt: number) {
    if (energy < 0.05) return false;
    energy *= Math.exp(-dt * 0.9);
    guard(() => {
      const h = Math.min(dt, 0.033);
      advect.uniforms.dt.value = h; advect.uniforms.uV.value = vel.a.texture;
      advect.uniforms.uA.value = vel.a.texture; advect.uniforms.fade.value = Math.exp(-h * 1.7); run(advect, vel.b); vel.swap();
      diverge.uniforms.uV.value = vel.a.texture; run(diverge, div);
      for (let i = 0; i < 10; i++) { jacobi.uniforms.uA.value = prs.a.texture; run(jacobi, prs.b); prs.swap(); }
      project.uniforms.uV.value = vel.a.texture; project.uniforms.uA.value = prs.a.texture; run(project, vel.b); vel.swap();
      advect.uniforms.uV.value = vel.a.texture; advect.uniforms.uA.value = dye.a.texture; advect.uniforms.fade.value = 1; run(advect, dye.b); dye.swap();
      show();
    });
    return true;
  }
  start(null);
  const ready = art('rosetta');
  return { ready, surface, art, pour, update, radius: COFFEE_R };
}
