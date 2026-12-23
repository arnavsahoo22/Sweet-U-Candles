"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "@/lib/motion/use-media-query";

const FILM = { src: "/renders/lab/pour.mp4", poster: "/renders/lab/pour-poster.webp", width: 1280, height: 960 };

/** A silent loop of oils being poured at the station. It fades out at its edges, so it reads as part of the page. */
export function LabFilm({ className }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();

  // Decoding video costs power, so it runs only while it can be seen.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) element.play().catch(() => undefined); // A browser that blocks autoplay keeps the poster.
      else element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [reduced]);

  const frame = cn("film-edges", className);
  return reduced ? (
    <Image src={FILM.poster} alt="" width={FILM.width} height={FILM.height} className={frame} />
  ) : (
    <video ref={video} src={FILM.src} poster={FILM.poster} width={FILM.width} height={FILM.height} muted loop playsInline preload="none" className={frame} aria-hidden />
  );
}
