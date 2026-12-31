/** The spilled drink: a row of springs that rises with the scroll and rocks when pushed. */
export function createFlood(path: SVGPathElement) {
  const N = 56, h = new Float32Array(N), v = new Float32Array(N);
  let level = 0;
  const at = (x: number) => { const p = Math.min(N - 1.001, Math.max(0, x * (N - 1))), i = Math.floor(p); return h[i] + (h[i + 1] - h[i]) * (p - i); };
  /** The surface at x (0 to 1 across), in pixels from the top. */
  const surface = (x: number) => innerHeight * (1 - level) - at(x) * Math.min(1, level * 8);
  function draw() {
    const w = innerWidth, y = (i: number) => surface(i / (N - 1)).toFixed(1);
    let d = `M0 ${innerHeight + 2}L0 ${y(0)}`;
    for (let i = 1; i < N; i++) d += `L${((i / (N - 1)) * w).toFixed(1)} ${y(i)}`;
    path.setAttribute('d', level > 0.001 ? `${d}L${w} ${innerHeight + 2}Z` : '');
  }
  function push(x: number, force: number, spread = 2.5) {
    for (let i = 0; i < N; i++) { const d = i - x * (N - 1); v[i] += force * Math.exp(-(d * d) / (2 * spread * spread)); }
  }
  function rise(to: number) { if (to === level) return false; push(0.35, (to - level) * 900, 9); level = to; return true; }
  /** Returns true while the surface is still moving. */
  function update(dt: number, still: boolean) {
    if (still) { h.fill(0); v.fill(0); draw(); return false; }
    let most = 0;
    for (let step = 0; step < 3; step++) {
      const k = dt / 3;
      for (let i = 0; i < N; i++) { const l = h[Math.max(0, i - 1)], r = h[Math.min(N - 1, i + 1)]; v[i] += ((l + r - 2 * h[i]) * 900 - h[i] * 14 - v[i] * 1.5) * k; }
      for (let i = 0; i < N; i++) { h[i] = Math.max(-70, Math.min(70, h[i] + v[i] * k)); most = Math.max(most, Math.abs(h[i]) + Math.abs(v[i]) * 0.05); }
    }
    draw();
    return most > 0.4;
  }
  return { rise, push, update, surface, get level() { return level; } };
}
export type Flood = ReturnType<typeof createFlood>;
