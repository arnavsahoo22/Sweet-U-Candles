import { Color, CylinderGeometry, Mesh, ShaderMaterial, Vector3, type ColorRepresentation } from "three";

const VERTEX_SHADER = /* glsl */ `
  uniform vec3 uFrom;
  uniform vec3 uTo;
  uniform float uHead;
  uniform float uTail;
  varying vec3 vNormalView;
  void main() {
    // The tube's own height runs along the stream; it leaves the lip sideways and bends into a fall.
    float t = mix(uHead, uTail, position.y + 0.5);
    float sideways = 1.0 - (1.0 - t) * (1.0 - t);
    vec3 centre = vec3(mix(uFrom.x, uTo.x, sideways), mix(uFrom.y, uTo.y, pow(t, 1.5)), mix(uFrom.z, uTo.z, sideways));
    float radius = mix(0.095, 0.065, t);
    vNormalView = normalize(normalMatrix * vec3(position.x, 0.0, position.z));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(centre + vec3(position.x, 0.0, position.z) * radius, 1.0);
  }
`;
const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormalView;
  void main() {
    float light = 0.72 + 0.35 * max(0.0, dot(normalize(vNormalView), normalize(vec3(-0.5, 0.4, 0.8))));
    float shine = pow(max(0.0, dot(normalize(vNormalView), normalize(vec3(-0.45, 0.0, 0.9)))), 24.0);
    gl_FragColor = vec4(uColor * light + shine * 0.22, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface Stream {
  object: Mesh;
  setColor: (color: ColorRepresentation) => void;
  update: (from: Vector3, to: Vector3, head: number, tail: number) => void;
  dispose: () => void;
}

/** The oil falling from a bottle's lip into the wax. */
export function createStream(): Stream {
  const geometry = new CylinderGeometry(1, 1, 1, 10, 20, true);
  const uniforms = { uFrom: { value: new Vector3() }, uTo: { value: new Vector3() }, uHead: { value: 0 }, uTail: { value: 0 }, uColor: { value: new Color() } };
  const material = new ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, uniforms });
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  return {
    object,
    setColor: (color) => uniforms.uColor.value.set(color),
    update(from, to, head, tail) {
      object.visible = head > tail;
      uniforms.uFrom.value.copy(from);
      uniforms.uTo.value.copy(to);
      uniforms.uHead.value = head;
      uniforms.uTail.value = tail;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
