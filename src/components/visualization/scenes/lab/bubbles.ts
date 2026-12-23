import { InstancedMesh, MeshPhysicalMaterial, Object3D, SphereGeometry, Vector3 } from "three";
import { createGlass } from "../../three/glass";

const COUNT = 36;
const FOAM = 14;
const RISING = 9;
/** How far from the middle of the vessel bubbles may form, inside its wall. */
const SPREAD = 1.25;

interface Bubble {
  /** Seconds until it appears, then counts down its life below zero. */
  delay: number;
  age: number;
  life: number;
  size: number;
  /** 0 stays on the wax; anything else floats up at this speed. */
  rise: number;
  phase: number;
  x: number;
  z: number;
}

export interface Bubbles {
  object: InstancedMesh;
  /** Foam on the wax and clear bubbles floating out of the vessel. */
  burst: () => void;
  /** `simmer` keeps an occasional bubble coming while there is a blend on the burner. */
  update: (delta: number, simmer: boolean) => void;
  dispose: () => void;
}

export function createBubbles(surface: Vector3): Bubbles {
  const geometry = new SphereGeometry(1, 14, 10);
  const clear = new MeshPhysicalMaterial({ name: "bubble", color: "#ffeef5" });
  const material = createGlass(clear);
  clear.dispose();
  const object = new InstancedMesh(geometry, material, COUNT);
  object.frustumCulled = false;
  object.renderOrder = 3;
  const placer = new Object3D();
  const pool: Bubble[] = Array.from({ length: COUNT }, () => ({ delay: 0, age: 1, life: 0, size: 0, rise: 0, phase: 0, x: 0, z: 0 }));
  let next = 0;
  let untilSimmer = 0;

  const add = (rise: number, size: number, life: number, delay: number) => {
    const angle = Math.random() * Math.PI * 2;
    const out = Math.sqrt(Math.random()) * SPREAD;
    pool[next] = { delay, age: 0, life, size, rise, phase: angle, x: surface.x + Math.cos(angle) * out, z: surface.z + Math.sin(angle) * out };
    next = (next + 1) % COUNT;
  };

  return {
    object,
    burst() {
      for (let i = 0; i < FOAM; i++) add(0, 0.07 + Math.random() * 0.13, 1.2 + Math.random() * 2, Math.random() * 0.5);
      for (let i = 0; i < RISING; i++) add(0.9 + Math.random() * 0.8, 0.08 + Math.random() * 0.12, 3 + Math.random(), Math.random() * 1.2);
    },
    update(delta, simmer) {
      untilSimmer -= delta;
      if (simmer && untilSimmer <= 0) {
        untilSimmer = 0.5 + Math.random() * 0.7;
        add(Math.random() < 0.3 ? 0.8 : 0, 0.05 + Math.random() * 0.07, 1.6 + Math.random(), 0);
      }
      pool.forEach((bubble, index) => {
        if (bubble.delay > 0) bubble.delay -= delta;
        else bubble.age += delta;
        const { age, life, rise, phase } = bubble;
        const alive = bubble.delay <= 0 && age < life;
        // Swells in, wobbles, and pops.
        const scale = alive ? bubble.size * Math.min(1, age * 5) * Math.min(1, (life - age) * 12) : 0;
        const drift = rise > 0 ? Math.sin(age * 2 + phase) * 0.18 : 0;
        placer.position.set(bubble.x * (rise > 0 ? 1 - Math.min(0.35, age * 0.15) : 1) + drift, surface.y + rise * age * Math.min(1, 0.4 + age * 0.4), bubble.z);
        placer.scale.setScalar(scale);
        placer.updateMatrix();
        object.setMatrixAt(index, placer.matrix);
      });
      object.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      object.dispose();
    },
  };
}
