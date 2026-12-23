import { DoubleSide, MeshStandardMaterial, type MeshPhysicalMaterial } from "three";

/** How solid a see-through surface looks when faced square on. Its edges are always more solid. */
const CLEAR_OPACITY = 0.08;
const GEL_OPACITY = 0.5;
const EDGE_OPACITY = 0.72;

/**
 * Stands in for the renderer's true refraction, which draws the whole scene a second time. Real glass
 * is clearest in the middle and brightest at its rim and highlights, so opacity simply follows those.
 */
export function createGlass(source: MeshPhysicalMaterial): MeshStandardMaterial {
  const { r, g, b } = source.color;
  const isClear = Math.min(r, g, b) > 0.85;
  const glass = new MeshStandardMaterial({ name: source.name, color: source.color, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, side: DoubleSide, envMapIntensity: 1.6 });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      /* glsl */ `
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);
        float shine = dot(totalSpecular, vec3(0.33));
        diffuseColor.a = clamp(mix(${(isClear ? CLEAR_OPACITY : GEL_OPACITY).toFixed(2)}, ${EDGE_OPACITY.toFixed(2)}, rim) + shine * 0.6, 0.0, 1.0);
        #include <opaque_fragment>`,
    );
  };
  glass.customProgramCacheKey = () => `glass-${isClear}`;
  return glass;
}
