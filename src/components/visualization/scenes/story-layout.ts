// Where the home page's candle sits on screen, for wide and tall windows. Shared by the rendered
// takes and the live candle that carries on from them.

import { MathUtils } from "three";
import { CRAFT_SEQUENCE, HERO_SEQUENCE, type FrameSequence } from "../render-manifest";
import { CAMERA_FOV } from "../stage/stage-camera";

export const STORY_CAMERA_DISTANCE = 8.6;
/** World units visible from top to bottom of the screen, at the candle. */
export const VIEW_HEIGHT = 2 * STORY_CAMERA_DISTANCE * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));

/** The closed candle in the last craft frame, in frame pixels. */
const CLOSED = { x: 480, y: 575, height: 687 };

interface Placement {
  /** World units per frame pixel. */
  scale: number;
  /** World position of a point given in frame pixels. */
  place: (point: { x: number; y: number }) => { x: number; y: number };
}

/** Stands a frame on screen: its height and centre as fractions of the window, measured from the middle. */
function placement(sequence: FrameSequence, height: number, centre: { x: number; y: number }, aspect: number): Placement {
  const scale = (VIEW_HEIGHT * height) / sequence.height;
  return {
    scale,
    place: (point) => ({
      x: centre.x * VIEW_HEIGHT * aspect + (point.x - sequence.width / 2) * scale,
      y: centre.y * VIEW_HEIGHT - (point.y - sequence.height / 2) * scale,
    }),
  };
}

/** Height of the site header in pixels (4.5rem). The candle keeps to the space below it. */
const HEADER = 72;
const MARGIN = 0.02;

export function storyLayout({ width, height }: { width: number; height: number }) {
  const aspect = width / height;
  const portrait = aspect < 1;
  const header = HEADER / height;
  const wide = { height: Math.min(0.9, 1 - header - MARGIN), centre: { x: 0.21, y: -header / 2 } };
  const hero = portrait ? placement(HERO_SEQUENCE, 0.6, { x: 0.02, y: -0.21 }, aspect) : placement(HERO_SEQUENCE, wide.height, wide.centre, aspect);
  const craft = portrait ? placement(CRAFT_SEQUENCE, 0.6, { x: 0, y: 0.12 }, aspect) : placement(CRAFT_SEQUENCE, wide.height, wide.centre, aspect);
  return { portrait, hero, craft, closed: { ...craft.place(CLOSED), height: CLOSED.height * craft.scale } };
}
