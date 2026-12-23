import { Mesh, PlaneGeometry, ShaderMaterial } from "three";

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uStrength;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 p = vec2(vUv.x * 3.0 + sin(vUv.y * 4.0 + uTime * 0.5) * 0.35, vUv.y * 2.4 - uTime * 0.42);
    float wisps = smoothstep(0.42, 0.95, noise(p) * 0.65 + noise(p * 2.3) * 0.45);
    float edges = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y)) * (1.0 - smoothstep(0.12, 0.5, abs(vUv.x - 0.5)));
    gl_FragColor = vec4(1.0, 0.99, 0.995, wisps * edges * uStrength);
  }
`;

export interface Steam {
  object: Mesh;
  update: (time: number, strength: number) => void;
  dispose: () => void;
}

/** Steam over the vessel: one flat plane with drifting noise, facing the camera. */
export function createSteam(width: number, height: number): Steam {
  const geometry = new PlaneGeometry(width, height);
  const material = new ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } } });
  const object = new Mesh(geometry, material);
  object.renderOrder = 5;
  return {
    object,
    update(time, strength) {
      material.uniforms.uTime.value = time;
      material.uniforms.uStrength.value = strength;
      object.visible = strength > 0.01;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
