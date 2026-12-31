import * as THREE from 'three';

/** A thread of liquid falling from the lip of the glass. */
export function buildStream() {
  const uniforms = { uFrom: { value: new THREE.Vector3() }, uDrop: { value: 1 }, uOut: { value: 0 }, uR: { value: 0.02 }, uTime: { value: 0 }, uCol: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 26, true), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uFrom; uniform float uDrop, uOut, uR, uTime; varying vec3 vN;
    void main(){ float u = .5 - position.y; float r = uR * (mix(1.5, .75, sqrt(u)) + .12 * sin(u * 26. - uTime * 22.));
      vec3 p = uFrom + vec3(-uOut * sqrt(u) + position.x * r, -uDrop * u, position.z * r);
      vN = normalize(normalMatrix * vec3(position.x, 0., position.z)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 uCol; varying vec3 vN;
    void main(){ vec3 N = normalize(vN); float d = .74 + .34 * max(0., dot(N, normalize(vec3(-.45, .7, .6)))); float s = pow(max(0., dot(N, normalize(vec3(-.35, .2, .9)))), 24.) * .28;
      gl_FragColor = vec4(uCol * d + s, 1.);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false; mesh.visible = false;
  return { mesh, uniforms };
}
