import { StagePoster } from "@/components/visualization";

/** A still of the strand, for devices without 3D. */
export function StrandPoster() {
  return (
    <StagePoster className="absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/renders/scentdna/frame_0001.webp" alt="" width={960} height={1098} className="absolute right-[-30%] top-[8%] h-[88%] w-auto max-w-none lg:right-[4%]" />
    </StagePoster>
  );
}
