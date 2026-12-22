"use client";

import { useEffect, useRef } from "react";
import type { ScentVisualizationProps } from "./types";

// Fallback ScentVisualization renderer: Canvas 2D particles.
//
// The particle mix is driven directly by the blend: each ingredient's share of the particles
// equals its percentage. When a proportion changes, surplus particles fade out and new ones
// fade in, so the field reshapes smoothly instead of jumping. This illustrates composition; it
// is not a physical simulation of scent diffusion.

interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  phase: number;
  sway: number;
  dying: boolean;
  fade: number; // 0..1 fade multiplier when dying
}

const BASE_COUNT = 150;

function makeSprite(color: string): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, hexToRgba(color, 0.95));
  gradient.addColorStop(0.35, hexToRgba(color, 0.55));
  gradient.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function ScentVisualization({ components, animationState, intensity = 1, origin = { x: 0.5, y: 0.45 }, candleLabel }: ScentVisualizationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ components, animationState, intensity, origin });
  stateRef.current = { components, animationState, intensity, origin };
  const staticRedraw = useRef<(() => void) | null>(null);
  const blendKey = components.map((c) => `${c.id}:${c.pct}`).join("|");

  // Reduced motion: no animation loop; recompose a still frame whenever the blend changes.
  useEffect(() => {
    staticRedraw.current?.();
  }, [blendKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sprites = new Map<string, HTMLCanvasElement>();
    const particles: Particle[] = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const spawn = (componentId: string, warm = false): Particle => {
      const { origin: o } = stateRef.current;
      const spread = Math.min(width, height);
      const p: Particle = {
        id: componentId,
        x: width * o.x + (Math.random() - 0.5) * spread * 0.12,
        y: height * o.y + (Math.random() - 0.3) * spread * 0.05,
        vx: (Math.random() - 0.5) * 14,
        vy: -(10 + Math.random() * 22),
        age: 0,
        life: 5 + Math.random() * 5,
        size: 10 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        sway: 10 + Math.random() * 30,
        dying: false,
        fade: 1,
      };
      if (warm) {
        // Pre-age particles so the first frame already shows a full, settled plume.
        const t = Math.random() * p.life;
        p.age = t;
        p.y += p.vy * t;
        p.x += p.vx * t + Math.sin(p.phase + t * 0.8) * p.sway * (t / p.life);
      }
      return p;
    };

    const targets = () => {
      const { components: comps, intensity: k } = stateRef.current;
      const total = Math.round(BASE_COUNT * Math.min(1.5, Math.max(0.5, k)) * Math.min(1, (width * height) / (720 * 560) + 0.35));
      const map = new Map<string, number>();
      for (const c of comps) map.set(c.id, Math.round((total * Math.max(0, c.pct)) / 100));
      return map;
    };

    const sync = (warm: boolean) => {
      const want = targets();
      const alive = new Map<string, Particle[]>();
      for (const p of particles) if (!p.dying) alive.set(p.id, [...(alive.get(p.id) ?? []), p]);
      for (const [id, list] of alive) {
        const target = want.get(id) ?? 0;
        if (list.length > target) {
          list.sort((a, b) => b.age / b.life - a.age / a.life);
          for (let i = 0; i < list.length - target; i++) list[i].dying = true;
        }
      }
      for (const [id, target] of want) {
        const have = alive.get(id)?.length ?? 0;
        const add = warm ? target - have : Math.min(3, target - have);
        for (let i = 0; i < add; i++) particles.push(spawn(id, warm));
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const colorOf = new Map(stateRef.current.components.map((c) => [c.id, c.color]));
      for (const p of particles) {
        const color = colorOf.get(p.id);
        if (!color) continue;
        let sprite = sprites.get(color);
        if (!sprite) {
          sprite = makeSprite(color);
          sprites.set(color, sprite);
        }
        const lifeT = p.age / p.life;
        const alpha = Math.sin(Math.PI * Math.min(1, lifeT)) * 0.55 * p.fade;
        if (alpha <= 0.01) continue;
        const s = p.size * (0.7 + lifeT * 0.8);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    };

    const step = (dt: number) => {
      sync(false);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        const lifeT = p.age / p.life;
        p.x += (p.vx + Math.cos(p.phase + p.age * 0.9) * p.sway * 0.35 * lifeT) * dt;
        p.y += p.vy * dt;
        p.vy *= 1 - 0.08 * dt;
        p.vx += (Math.random() - 0.5) * 6 * dt;
        if (p.dying) p.fade -= dt * 1.6;
        if (p.age >= p.life || p.fade <= 0 || !stateRef.current.components.some((c) => c.id === p.id)) {
          // Removed ingredients fade quickly rather than vanishing mid-air.
          if (!stateRef.current.components.some((c) => c.id === p.id) && !p.dying) {
            p.dying = true;
            continue;
          }
          particles.splice(i, 1);
        }
      }
    };

    sync(true);
    if (reduced) {
      draw();
    }

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (stateRef.current.animationState !== "paused") step(dt * (stateRef.current.animationState === "settling" ? 0.5 : 1));
      draw();
      frame = requestAnimationFrame(loop);
    };
    if (!reduced) frame = requestAnimationFrame(loop);
    else {
      staticRedraw.current = () => {
        particles.length = 0;
        sync(true);
        draw();
      };
    }
    const onVisibility = () => {
      last = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      staticRedraw.current = null;
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const summary = components.length ? components.map((c) => `${c.name} ${c.pct}%`).join(", ") : "no ingredients yet";
  return (
    <div className="pointer-events-none absolute inset-0">
      <canvas ref={canvasRef} className="size-full" aria-hidden="true" />
      <p className="sr-only" aria-live="polite">
        {candleLabel ? `${candleLabel}: ` : ""}Fragrance visualization showing {summary}.
      </p>
    </div>
  );
}
