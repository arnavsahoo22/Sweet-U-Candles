import type { Camera, Object3D, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { CameraPose } from "./stage-camera";

/** The graphics driver may pause on more than the very first drawing of a scene. */
const TRIAL_FRAMES = 3;
const POLL_MS = 16;

/** Resolves once the graphics chip has finished everything asked of it so far. */
function drawingFinished(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve) => {
    const poll = () => {
      if (fence && !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
        setTimeout(poll, POLL_MS);
        return;
      }
      gl.deleteSync(fence);
      resolve();
    };
    poll();
  });
}

/**
 * Gets a hidden room ready to be shown. The first drawing of a scene can hold the graphics driver up for
 * a second, so it happens here, before the stage fades in: shaders are built in the background, then the room is
 * drawn and at once painted over.
 */
export async function warmUp(renderer: WebGLRenderer, scene: Scene, view: Camera, room: Object3D, pose: CameraPose): Promise<void> {
  await renderer.compileAsync(room, view, scene);
  const scout = (view as PerspectiveCamera).clone();
  for (let frame = 0; frame < TRIAL_FRAMES && room.parent; frame++) {
    scout.position.copy(pose.position).add(room.position);
    scout.lookAt(pose.target.clone().add(room.position));
    room.visible = true;
    renderer.render(scene, scout);
    room.visible = false;
    renderer.render(scene, view);
    await drawingFinished(renderer.getContext() as WebGL2RenderingContext);
  }
}
