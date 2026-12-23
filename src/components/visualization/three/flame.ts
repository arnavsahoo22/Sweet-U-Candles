// A small stylised candle flame: one camera-facing plane with a teardrop drawn in the shader.

import * as THREE from "three";

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uSize;
  void main() {
    vUv = uv;
    // Keep the plane upright but always facing the camera.
    vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float worldScale = length(modelMatrix[1].xyz);
    vec3 offset = vec3(1.0, 0.0, 0.0) * position.x * uSize.x + up * (position.y + 0.32) * uSize.y;
    gl_Position = projectionMatrix * vec4(centre.xyz + offset * worldScale, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uStrength;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float height = clamp((p.y + 0.64) / 1.35, 0.0, 1.0);
    p.x += sin(uTime * 5.0 + p.y * 4.0) * 0.05 * height + sin(uTime * 11.0) * 0.02 * height;

    // Teardrop: round at the wick, drawn out to a point.
    float width = 0.34 * sqrt(height) * pow(1.0 - height, 0.75) * 1.9;
    float edge = smoothstep(width, width * 0.35, abs(p.x)) * step(0.001, height) * step(height, 0.999);

    vec3 outer = vec3(1.0, 0.45, 0.10);
    vec3 middle = vec3(1.0, 0.76, 0.30);
    vec3 core = vec3(1.0, 0.97, 0.86);
    float heat = smoothstep(width, 0.0, abs(p.x)) * (1.0 - height * 0.55);
    vec3 color = mix(mix(outer, middle, smoothstep(0.05, 0.45, heat)), core, smoothstep(0.4, 0.8, heat));

    float glow = exp(-dot(p * vec2(1.25, 1.0), p * vec2(1.25, 1.0)) * 3.4) * 0.42;
    float alpha = max(edge * 0.96, glow) * uStrength;
    gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.42), color, edge), alpha);
    #include <colorspace_fragment>
  }
`;

export interface Flame {
  object: THREE.Mesh;
  /** strength 0 = out, 1 = burning; time in seconds drives the flicker. */
  update: (time: number, strength: number) => void;
  dispose: () => void;
}

export function createFlame(height = 0.42): Flame {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 1 }, uSize: { value: new THREE.Vector2(height, height * 1.35) } },
  });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = 2;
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
