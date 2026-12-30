import * as THREE from 'three';

export const COFFEE_Y = 0.555;
export const COFFEE_R = 0.462;

const solid = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o; };

/** A smooth curve through the points, spun into a solid. Points run from the top centre outwards and back underneath. */
function turned(pts: [number, number][], steps = 120) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  return new THREE.LatheGeometry(curve.getPoints(steps).reverse().map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 128);
}

function random(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

/** Honed stone, with fine grain and a few soft clouds. */
export function buildTable() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!, r = random(11);
  g.fillStyle = '#aeb6a5'; g.fillRect(0, 0, n, n);
  const wrap = (x: number, y: number, s: number, f: (x: number, y: number) => void) => { for (const dx of [0, n, -n]) for (const dy of [0, n, -n]) if (x + dx > -s && x + dx < n + s && y + dy > -s && y + dy < n + s) f(x + dx, y + dy); };
  for (let i = 0; i < 90; i++) { const s = 60 + r() * 150, tone = r() > 0.5 ? '232,236,222' : '96,106,92'; wrap(r() * n, r() * n, s, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(${tone},.045)`); q.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }); }
  const d = g.getImageData(0, 0, n, n);
  for (let i = 0; i < d.data.length; i += 4) { const k = (r() - 0.5) * 11 + (r() > 0.997 ? -26 : 0) + (r() > 0.998 ? 20 : 0); d.data[i] += k; d.data[i + 1] += k; d.data[i + 2] += k; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); t.anisotropy = 16;
  const m = solid(new THREE.PlaneGeometry(56, 56), new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, envMapIntensity: 0.55 }));
  m.rotation.x = -Math.PI / 2; m.castShadow = false;
  return m;
}

/** Soft darkening where an object meets the table. */
export function contact(radius: number, strength: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { k: { value: strength } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d = length(v - .5) * 2.; gl_FragColor = vec4(.05, .06, .04, k * smoothstep(1., .45, d)); }',
  }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003;
  return m;
}

export function buildCup() {
  const g = new THREE.Group();
  const glaze = new THREE.MeshPhysicalMaterial({ color: '#f1efe8', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  g.add(contact(1.0, 0.5));
  g.add(solid(turned([[0, 0.05], [0.24, 0.05], [0.29, 0.058], [0.33, 0.075], [0.55, 0.098], [0.78, 0.142], [0.868, 0.168], [0.88, 0.162], [0.872, 0.15], [0.78, 0.118], [0.55, 0.07], [0.45, 0.045], [0.43, 0.004], [0.4, 0.002], [0.385, 0.03], [0, 0.03]], 200), glaze));
  const body = solid(turned([[0, 0.085], [0.2, 0.082], [0.225, 0.058], [0.245, 0.058], [0.262, 0.09], [0.345, 0.15], [0.425, 0.27], [0.468, 0.42], [0.492, 0.56], [0.502, 0.632], [0.497, 0.641], [0.488, 0.634], [0.474, 0.56], [0.448, 0.42], [0.405, 0.285], [0.32, 0.17], [0, 0.13]], 220), glaze);
  g.add(body);
  const path = new THREE.CatmullRomCurve3([[0.462, 0.52], [0.56, 0.548], [0.668, 0.52], [0.7, 0.42], [0.645, 0.315], [0.53, 0.25], [0.405, 0.225]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const handle = new THREE.TubeGeometry(path, 80, 0.03, 20);
  // Flatten the handle into a strap that widens where it joins the cup
  const pos = handle.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = Math.floor(i / 21) / 80; pos.setZ(i, pos.getZ(i) * (1.35 + 0.9 * Math.pow(Math.abs(t * 2 - 1), 4))); }
  handle.computeVertexNormals();
  const strap = solid(handle, glaze); g.add(strap);
  g.rotation.y = -0.5;
  return g;
}

export function buildSpoon() {
  const steel = new THREE.MeshPhysicalMaterial({ color: '#d6d8d6', metalness: 1, roughness: 0.2, side: THREE.DoubleSide });
  const g = new THREE.Group(), L = 1.35, seg = 90, ring = 14;
  const pos: number[] = [], idx: number[] = [];
  // One skin: bowl, neck, then a handle that broadens to its end
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, x = (t - 0.5) * L, inBowl = t < 0.27, b = t / 0.27;
    const neck = 0.021 + 0.034 * Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.5);
    const half = inBowl ? Math.max(0.001, 0.135 * Math.pow(Math.sin(Math.PI * Math.min(1, b * 0.93)), 0.62) + 0.02 * b) : t > 0.96 ? neck * Math.sqrt(Math.max(0.002, 1 - ((t - 0.96) / 0.04) ** 2)) : neck + 0.02 * Math.exp(-(t - 0.27) * 30);
    const dip = inBowl ? 0.055 * Math.sin(Math.PI * Math.min(1, b * 0.9)) : 0;
    const rise = 0.062 + (inBowl ? 0 : 0.075 * Math.sin(Math.PI * Math.min(1, (t - 0.27) * 1.25)) - 0.035 * Math.max(0, t - 0.6));
    for (let j = 0; j <= ring; j++) { const u = (j / ring) * 2 - 1; pos.push(x, rise - dip * (1 - u * u) + (inBowl ? 0 : 0.008 * (1 - u * u)), u * half); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  g.add(solid(geo, steel));
  return g;
}

/** Roasted beans, scattered in loose groups given as [x, z, spread]. */
export function buildBeans(count: number, seed: number, groups: [number, number, number][]) {
  const geo = new THREE.SphereGeometry(1, 40, 28), pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const seam = v.z - 0.13 * Math.sin(v.x * 2.6);
    let y = v.y > 0 ? v.y * 0.42 : v.y * 0.62;
    if (v.y > 0) y -= 0.26 * Math.exp(-(seam * seam) / 0.012) * (1 - v.x * v.x * 0.55);
    pos.setXYZ(i, v.x * (1 - 0.06 * v.z * v.z), y, v.z * 0.7);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 0.45 }), count);
  const r = random(seed), o = new THREE.Object3D(), tone = new THREE.Color(), placed: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const [gx, gz, spread] = groups[i % groups.length];
    let x = 0, z = 0;
    for (let k = 0; k < 40; k++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * spread * (1 + k * 0.03); x = gx + Math.cos(a) * d * 1.3; z = gz + Math.sin(a) * d; if (Math.hypot(x, z) > 0.98 && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 0.115)) break; }
    placed.push([x, z]);
    const down = r() < 0.45, s = 0.056 + r() * 0.01;
    o.position.set(x, s * (down ? 0.36 : 0.56), z); o.rotation.set((down ? Math.PI : 0) + (r() - 0.5) * 0.35, r() * 6.283, (r() - 0.5) * 0.25); o.scale.setScalar(s); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, tone.setHSL(0.052 + r() * 0.014, 0.52, 0.062 + r() * 0.03));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
