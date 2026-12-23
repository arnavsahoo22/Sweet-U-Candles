import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, type Vector3 } from "three";

const COUNT = 90;
const GRAVITY = 5.2;
const BURST = 60;

const VERTEX_SHADER = /* glsl */ `
  attribute float aLife;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aLife > 0.0 ? (1.2 + 1.8 * aLife) * projectionMatrix[1][1] * 60.0 / -view.z : 0.0;
    gl_Position = projectionMatrix * view;
  }
`;
const FRAGMENT_SHADER = /* glsl */ `
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = 1.0 - smoothstep(0.0, 1.0, d);
    vec3 color = mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.93, 0.62), smoothstep(0.35, 0.9, glow));
    gl_FragColor = vec4(color, glow * smoothstep(0.0, 0.3, vLife));
    #include <colorspace_fragment>
  }
`;

export interface Sparks {
  object: Points;
  burst: (at: Vector3) => void;
  update: (delta: number) => void;
  dispose: () => void;
}

/** Warm sparks on short arcs. One fixed pool, drawn in a single call and skipped while empty. */
export function createSparks(): Sparks {
  const positions = new BufferAttribute(new Float32Array(COUNT * 3), 3);
  const lives = new BufferAttribute(new Float32Array(COUNT), 1);
  const velocities = new Float32Array(COUNT * 3);
  const geometry = new BufferGeometry().setAttribute("position", positions).setAttribute("aLife", lives);
  const material = new ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false });
  const object = new Points(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  object.renderOrder = 4;
  let next = 0;

  return {
    object,
    burst(at) {
      for (let i = 0; i < BURST; i++) {
        const angle = Math.random() * Math.PI * 2;
        const out = 0.3 + Math.random() * 0.9;
        positions.setXYZ(next, at.x, at.y, at.z);
        velocities.set([Math.cos(angle) * out, 2.4 + Math.random() * 3.2, Math.sin(angle) * out], next * 3);
        lives.setX(next, 0.55 + Math.random() * 0.45);
        next = (next + 1) % COUNT;
      }
      object.visible = true;
    },
    update(delta) {
      if (!object.visible) return;
      let alive = false;
      for (let i = 0; i < COUNT; i++) {
        const life = lives.getX(i) - delta * 0.8;
        lives.setX(i, Math.max(0, life));
        if (life <= 0) continue;
        alive = true;
        velocities[i * 3 + 1] -= GRAVITY * delta;
        positions.setXYZ(i, positions.getX(i) + velocities[i * 3] * delta, positions.getY(i) + velocities[i * 3 + 1] * delta, positions.getZ(i) + velocities[i * 3 + 2] * delta);
      }
      object.visible = alive;
      positions.needsUpdate = lives.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
