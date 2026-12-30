import * as THREE from 'three';
import { COFFEE_R, COFFEE_Y } from './objects';

const N = 192, DYE = 512;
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
  const copy = pass('void main(){ gl_FragColor = texture2D(uA, v); }');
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

  const surface = new THREE.Mesh(new THREE.CircleGeometry(COFFEE_R, 96), new THREE.MeshPhysicalMaterial({ map: out.texture, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.18, envMapIntensity: 0.6 }));
  surface.rotation.x = -Math.PI / 2; surface.position.y = COFFEE_Y; surface.receiveShadow = true;

  let energy = 0;
  const show = () => { paint.uniforms.uA.value = dye.a.texture; run(paint, out); };

  function art(kind: 'heart' | 'rosetta' | 'plain') {
    const c = document.createElement('canvas'); c.width = c.height = DYE;
    const g = c.getContext('2d')!; g.translate(DYE / 2, DYE / 2); g.scale(DYE / 200, DYE / 200);
    g.fillStyle = '#fff'; g.filter = 'blur(4px)';
    // Pour the milk in bands, then draw a stroke through them, as a barista does
    const band = (y: number, w: number, h: number) => { g.beginPath(); g.ellipse(0, y, w, h, 0, 0, Math.PI * 2); g.fill(); };
    if (kind === 'heart') { [[14, 60, 46], [-2, 0, 0]].forEach(([y, w, h]) => w && band(y - 14, w, h)); g.globalCompositeOperation = 'destination-out'; band(-6, 44, 31); g.globalCompositeOperation = 'source-over'; band(-8, 36, 25); }
    if (kind === 'rosetta') for (let i = 0; i < 7; i++) {
      const f = i / 6, y = 46 - i * 15.5, w = 64 - 34 * f * f, h = 17 - f * 3;
      g.beginPath(); g.moveTo(-w, y - 9); g.bezierCurveTo(-w * 0.8, y + h, w * 0.8, y + h, w, y - 9); g.bezierCurveTo(w * 0.72, y + h - 13, -w * 0.72, y + h - 13, -w, y - 9); g.fill();
    }
    if (kind === 'rosetta') band(-60, 21, 14);
    const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace;
    guard(() => {
      copy.uniforms.uA.value = t; run(copy, dye.a);
      for (const r of [vel.a, vel.b, prs.a, prs.b]) { renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear(); }
      show();
    });
    t.dispose(); energy = 0;
    if (kind !== 'plain') {
      const from = kind === 'heart' ? 0.88 : 0.87, to = kind === 'heart' ? 0.3 : 0.2;
      for (let i = 0; i < 46; i++) { pour(0.5, from + ((to - from) * i) / 45, 0, kind === 'heart' ? -0.035 : -0.03, null); update(0.016); }
      for (let i = 0; i < 24; i++) { energy = 1; update(0.016); }
      energy = 0;
    }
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
    if (energy < 0.01) return;
    energy *= Math.exp(-dt * 0.5);
    guard(() => {
      const h = Math.min(dt, 0.033);
      advect.uniforms.dt.value = h; advect.uniforms.uV.value = vel.a.texture;
      advect.uniforms.uA.value = vel.a.texture; advect.uniforms.fade.value = Math.exp(-h * 1.7); run(advect, vel.b); vel.swap();
      diverge.uniforms.uV.value = vel.a.texture; run(diverge, div);
      for (let i = 0; i < 14; i++) { jacobi.uniforms.uA.value = prs.a.texture; run(jacobi, prs.b); prs.swap(); }
      project.uniforms.uV.value = vel.a.texture; project.uniforms.uA.value = prs.a.texture; run(project, vel.b); vel.swap();
      advect.uniforms.uV.value = vel.a.texture; advect.uniforms.uA.value = dye.a.texture; advect.uniforms.fade.value = 1; run(advect, dye.b); dye.swap();
      show();
    });
  }
  art('rosetta');
  return { surface, art, pour, update, radius: COFFEE_R };
}
