"use client";

import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { Color, MathUtils, type Group } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Family } from "@/lib/domain/constants";
import { FAMILY_THEME } from "@/lib/catalog/family-theme";
import { CANDLE_MODEL_PATH } from "../asset-config";
import { CABINET_MODEL_PATH, FAMILY_MODEL_PATHS } from "../render-manifest";
import { CAMERA_FOV, type CameraPose } from "../stage/stage-camera";
import { useStageStore } from "../stage/stage-store";
import { CANDLE_HEIGHT, type CandleRig } from "../three/candle-rig";
import { CandleModel } from "../three/candle-model";
import { ContactShadow } from "../three/contact-shadow";
import { prepareLoader } from "../three/model-loader";
import { useDamp } from "../three/use-damp";
import { useModel } from "../three/use-model";
import type { CabinetFloor, CabinetSceneProps } from "../types";

// Measurements of the cabinet model (docs/redesign/asset-contract.md, "Live 3D models").
const FLOOR_SPACING = 9;
const SPOTS = 5;
const SPOT_ANGLE = (Math.PI * 2) / SPOTS;
const SPOT_RADIUS = 4.75;
const CANDLE_CENTRE = 1.87;
const CANDLE_SCALE = 3.95 / CANDLE_HEIGHT;
const LID_LIFT = 0.55;

const LIFT_EASING = 4.2;
const TURN_EASING = 5;
/** The tower twists a little while travelling between floors, then settles square. */
const TWIST_PER_UNIT = 0.05;

/** How strongly the alcoves take on the family colour; the rest of the room stays plaster pink. */
/** On wide windows the front candle stands this far right of centre, as a share of the window's width. */
const FRONT_CANDLE_SHIFT = 0.15;
const DISTANCE = { wide: 30, portrait: 29 };
/** Floors other than the current one show their candles only while the tower is this far from rest. */
const TRAVELLING = 0.4;

const ALCOVE_WASH = 0.6;
const ALCOVE_PINK = "#f9dde3";

/** Clicks on the page's own buttons and links also reach the document, but are not meant for the 3D. */
function isForPage(event: ThreeEvent<MouseEvent>): boolean {
  const { target } = event.nativeEvent;
  return target instanceof Element && target.closest("a, button, input, label, select") !== null;
}

export function CabinetScene({ floors, floorIndex, candleIndexes, onSelectCandle, pose }: CabinetSceneProps & { pose: CameraPose }) {
  // The room and the candle come first: nothing is shown until both are here, and the props follow.
  useLoader(GLTFLoader, [CABINET_MODEL_PATH, CANDLE_MODEL_PATH], prepareLoader);
  const tower = useRef<Group>(null);
  const damp = useDamp();
  const { width, height } = useThree((state) => state.size);
  const portrait = width < height;
  const travelling = useRef(false);
  const [settled, setSettled] = useState(false);
  const target = -floorIndex * FLOOR_SPACING;
  const start = useRef(target);

  useFrame(({ pointer }, delta) => {
    if (!tower.current) return;
    const { position, rotation } = tower.current;
    position.y = damp(position.y, target, LIFT_EASING, delta);
    rotation.y = (target - position.y) * TWIST_PER_UNIT;
    travelling.current = Math.abs(target - position.y) > TRAVELLING;
    // On wide windows the room sits right of centre, leaving the left of the view for the words.
    const viewWidth = 2 * (DISTANCE.wide - SPOT_RADIUS) * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2)) * (width / height);
    const x = portrait ? 0 : -viewWidth * FRONT_CANDLE_SHIFT;
    pose.target.set(x, portrait ? 1.9 : 3.7, 0);
    pose.position.set(portrait ? 0 : damp(pose.position.x || x, x + pointer.x * 1.2, 3, delta), portrait ? 6.4 : 7.8, portrait ? DISTANCE.portrait : DISTANCE.wide);
  });

  return (
    <group ref={tower} position-y={start.current}>
      {floors.map((floor, index) =>
        // Only the floor in view and its neighbours exist, and the neighbours wait until it is on screen.
        Math.abs(index - floorIndex) <= (settled ? 1 : 0) ? (
          <group key={floor.family} position-y={index * FLOOR_SPACING}>
            <Suspense fallback={null}>
              <Floor floor={floor} active={index === floorIndex} candleIndex={candleIndexes[index]} travelling={travelling} onSelectCandle={onSelectCandle} />
            </Suspense>
          </group>
        ) : null,
      )}
      <Suspense fallback={null}>
        <FirstFloorLoaded family={floors[floorIndex].family} onLoaded={setSettled} />
      </Suspense>
    </group>
  );
}

/** Mounts once the current floor's props have arrived, which is the cue to fetch the floors around it. */
function FirstFloorLoaded({ family, onLoaded }: { family: Family; onLoaded: (loaded: boolean) => void }) {
  useModel(FAMILY_MODEL_PATHS[family]);
  useEffect(() => onLoaded(true), [onLoaded]);
  return null;
}

interface FloorProps {
  floor: CabinetFloor;
  active: boolean;
  candleIndex: number;
  travelling: RefObject<boolean>;
  onSelectCandle: (index: number) => void;
}

function Floor({ floor, active, candleIndex, travelling, onSelectCandle }: FloorProps) {
  const { root, materials } = useModel(CABINET_MODEL_PATH);
  const turntable = useRef<Group>(null);
  const damp = useDamp();
  const lite = useStageStore((state) => state.lite);

  useEffect(() => {
    materials.get("cab_blush")?.color.set(ALCOVE_PINK).lerp(new Color(FAMILY_THEME[floor.family].glow), ALCOVE_WASH);
  }, [materials, floor.family]);

  // The table is part of the room model; it turns in step with the props and candles standing on it.
  useFrame((_, delta) => {
    if (!turntable.current) return;
    // At rest only the feet of the floor above would show, cut off behind the header.
    turntable.current.visible = active || travelling.current;
    turntable.current.rotation.y = damp(turntable.current.rotation.y, -candleIndex * SPOT_ANGLE, TURN_EASING, delta);
    const table = root.getObjectByName("TURNTABLE");
    if (table) table.rotation.y = turntable.current.rotation.y;
  });

  return (
    <>
      <primitive object={root} />
      <group ref={turntable}>
        <Suspense fallback={null}>{(active || !lite) && <FamilyProps family={floor.family} />}</Suspense>
        {floor.candles.map((candle, index) =>
          // A family with more candles than spots shows the ones nearest the front.
          floor.candles.length <= SPOTS || Math.abs(index - candleIndex) <= SPOTS / 2 ? (
            <group key={candle.id} rotation-y={index * SPOT_ANGLE}>
              <group position-z={SPOT_RADIUS}>
                <ContactShadow radius={2.3} position-y={0.05} />
                <TableCandle waxTint={candle.waxTint} productName={candle.productName} lit={active && index === candleIndex} onSelect={() => onSelectCandle(index)} />
              </group>
            </group>
          ) : null,
        )}
      </group>
    </>
  );
}

function FamilyProps({ family }: { family: Family }) {
  const { root } = useModel(FAMILY_MODEL_PATHS[family]);
  return <primitive object={root} />;
}

function TableCandle({ waxTint, productName, lit, onSelect }: { waxTint: string; productName: string; lit: boolean; onSelect: () => void }) {
  const rig = useRef<CandleRig>(null);
  const open = useRef(lit ? 1 : 0);
  const damp = useDamp();
  useFrame(({ clock }, delta) => {
    open.current = damp(open.current, lit ? 1 : 0, 3.6, delta);
    rig.current?.setPose({ lidOff: open.current * (LID_LIFT + Math.sin(clock.elapsedTime * 1.1) * 0.03) });
  });
  return (
    <group position-y={CANDLE_CENTRE} scale={CANDLE_SCALE}>
      <CandleModel rigRef={rig} waxTint={waxTint} productName={productName} lit={lit} />
      {/* A plain cylinder catches clicks, so the detailed model never needs hit-testing. */}
      <mesh onClick={(event) => !isForPage(event) && onSelect()} visible={false}>
        <cylinderGeometry args={[0.8, 0.8, CANDLE_HEIGHT, 12]} />
      </mesh>
    </group>
  );
}
