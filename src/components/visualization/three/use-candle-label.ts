"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture } from "three";
import type { CandleRig } from "./candle-rig";

const labelFont = '"Imbue Variable", Georgia, serif';

/** Adds the catalog name to the artwork already wrapped by the candle's label mesh. */
export function useCandleLabel(rig: CandleRig, productName: string) {
  const { invalidate, gl } = useThree();
  const anisotropy = gl.capabilities.getMaxAnisotropy();
  useEffect(() => {
    const art = rig.labelTexture;
    const image = art?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!art || !image || !productName.trim()) return;

    let current = true;
    let texture: CanvasTexture | undefined;
    const paint = () => {
      if (!current) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = Math.round((canvas.width * image.height) / image.width);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#fdfcfa";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // The Blender mesh's UV axes are quarter-turned on the wrap.
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
      const width = canvas.height;
      const height = canvas.width;
      const brandCrop = { x: image.width * 0.15, y: image.height * 0.36, width: image.width * 0.7, height: image.height * 0.25 };
      const brandWidth = width * 0.82;
      const brandHeight = (brandWidth * brandCrop.height) / brandCrop.width;
      ctx.drawImage(image, brandCrop.x, brandCrop.y, brandCrop.width, brandCrop.height, (width - brandWidth) / 2, height * 0.39 - brandHeight / 2, brandWidth, brandHeight);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#26161c";
      const maxWidth = width * 0.76;
      let size = Math.round(width * 0.15);
      ctx.font = `600 ${size}px ${labelFont}`;
      const measured = ctx.measureText(productName).width;
      if (measured > maxWidth) {
        size = Math.floor((size * maxWidth) / measured);
        ctx.font = `600 ${size}px ${labelFont}`;
      }
      ctx.fillText(productName, width / 2, height * 0.55);
      texture = new CanvasTexture(canvas);
      texture.name = productName;
      texture.colorSpace = art.colorSpace;
      texture.flipY = art.flipY;
      texture.channel = art.channel;
      texture.wrapS = art.wrapS;
      texture.wrapT = art.wrapT;
      texture.offset.copy(art.offset);
      texture.repeat.copy(art.repeat);
      texture.center.copy(art.center);
      texture.rotation = art.rotation;
      texture.anisotropy = Math.min(8, anisotropy);
      rig.setLabel(texture);
      invalidate();
    };
    void document.fonts.load('600 64px "Imbue Variable"', productName).then(paint, paint);

    return () => {
      current = false;
      rig.setLabel(null);
      texture?.dispose();
    };
  }, [anisotropy, invalidate, productName, rig]);
}
