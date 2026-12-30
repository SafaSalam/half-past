import * as THREE from 'three';
import { COFFEE_R, COFFEE_Y } from './cafe';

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
      vec3 coffee = mix(vec3(.13, .035, .008), vec3(.36, .13, .03), k * .55 + smoothstep(.55, 1., r) * .5);
      float a = clamp(d.a, 0., 1.); vec3 milk = d.a > .001 ? d.rgb / d.a : vec3(1.);
      gl_FragColor = vec4(mix(coffee, milk, smoothstep(.06, .8, a)), 1.); }`);

  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); mesh.frustumCulled = false; scene.add(mesh);
  const run = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => { mesh.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const guard = (f: () => void) => { const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; f(); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = sh; };

  const surface = new THREE.Mesh(new THREE.CircleGeometry(COFFEE_R, 96), new THREE.MeshPhysicalMaterial({ map: out.texture, roughness: 0.32, clearcoat: 0.25, clearcoatRoughness: 0.25, envMapIntensity: 0.25 }));
  surface.rotation.x = -Math.PI / 2; surface.position.y = COFFEE_Y; surface.receiveShadow = true;

  let energy = 0;
  const show = () => { paint.uniforms.uA.value = dye.a.texture; run(paint, out); };

  function art(kind: 'heart' | 'fern' | 'plain') {
    const c = document.createElement('canvas'); c.width = c.height = DYE;
    const g = c.getContext('2d')!; g.translate(DYE / 2, DYE / 2); g.scale(DYE / 200, DYE / 200);
    const heart = (s: number, y: number) => { g.save(); g.translate(0, y); g.scale(s, s); g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(-18, 40, -68, 18, -58, -20); g.bezierCurveTo(-50, -48, -14, -46, 0, -22); g.bezierCurveTo(14, -46, 50, -48, 58, -20); g.bezierCurveTo(68, 18, 18, 40, 0, 60); g.fill(); g.restore(); };
    g.fillStyle = '#fff'; g.filter = 'blur(2.4px)';
    if (kind === 'heart') [1.18, 0.98, 0.82, 0.62, 0.48].forEach((s, i) => { g.globalCompositeOperation = i % 2 ? 'destination-out' : 'source-over'; heart(s, 2 + i * 1.5); });
    if (kind === 'fern') {
      for (let i = 0; i < 8; i++) { const s = 0.98 - i * 0.095, y = 24 - i * 13; g.globalCompositeOperation = 'source-over'; heart(s, y); g.globalCompositeOperation = 'destination-out'; heart(s * 0.8, y - 6); }
      g.globalCompositeOperation = 'source-over'; heart(0.22, -76); g.beginPath(); g.moveTo(-2.4, -70); g.lineTo(0, 86); g.lineTo(2.4, -70); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace;
    guard(() => {
      copy.uniforms.uA.value = t; run(copy, dye.a);
      for (const r of [vel.a, vel.b, prs.a, prs.b]) { renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear(); }
      show();
    });
    t.dispose(); energy = 0;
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
  art('heart');
  return { surface, art, pour, update };
}
