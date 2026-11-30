"use client";

import { useEffect, useRef } from "react";

type Dot = {
  bx: number;
  by: number;
  x: number;
  y: number;
};

type HeroMagneticDotsProps = {
  className?: string;
};

const DEFAULT_SPACING = 20;
const PULL = 0.42;
const REACH = 160;
const SPRING = 0.14;
const BASE_ALPHA = 0.12;
const HOVER_ALPHA = 0.55;

function readDotRgb(root: HTMLElement): string {
  const onHero = getComputedStyle(root).getPropertyValue("--on-hero").trim();
  if (!onHero) return "244, 253, 251";
  if (onHero.startsWith("#")) {
    const hex = onHero.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    const n = Number.parseInt(full, 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  return "244, 253, 251";
}

export default function HeroMagneticDots({
  className = "hero-band-grid",
}: HeroMagneticDotsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dotsRef = useRef<Dot[]>([]);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const rgbRef = useRef("244, 253, 251");
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const band = canvas.closest<HTMLElement>(".hero-band");
    if (!band) return;

    rgbRef.current = readDotRgb(band);

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const spacing =
      window.matchMedia("(min-width: 1024px)").matches ? DEFAULT_SPACING : 18;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const buildGrid = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const dots: Dot[] = [];

      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const bx = col * spacing + spacing * 0.5;
          const by = row * spacing + spacing * 0.5;
          dots.push({ bx, by, x: bx, y: by });
        }
      }

      dotsRef.current = dots;
    };

    const drawDot = (x: number, y: number, alpha: number) => {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgbRef.current}, ${alpha})`;
      ctx.fill();
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const pointer = pointerRef.current;
      const pull = prefersReducedMotion ? 0 : PULL;
      const spring = prefersReducedMotion ? 1 : SPRING;
      const reach = REACH;

      for (const dot of dotsRef.current) {
        let targetX = dot.bx;
        let targetY = dot.by;
        let alpha = BASE_ALPHA;

        if (pointer && !prefersReducedMotion) {
          const dx = pointer.x - dot.bx;
          const dy = pointer.y - dot.by;
          const dist = Math.hypot(dx, dy);

          if (dist < reach) {
            const influence = 1 - dist / reach;
            targetX = dot.bx + dx * pull * influence;
            targetY = dot.by + dy * pull * influence;
            alpha = BASE_ALPHA + influence * HOVER_ALPHA;
          }
        }

        dot.x += (targetX - dot.x) * spring;
        dot.y += (targetY - dot.y) * spring;
        drawDot(dot.x, dot.y, alpha);
      }
    };

    const loop = () => {
      drawFrame();
      rafRef.current = window.requestAnimationFrame(loop);
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const onPointerLeave = () => {
      pointerRef.current = null;
    };

    buildGrid();
    loop();

    const resizeObserver = new ResizeObserver(() => {
      buildGrid();
    });
    resizeObserver.observe(canvas);

    const onPointerEnter = (event: PointerEvent) => {
      onPointerMove(event);
    };

    band.addEventListener("pointermove", onPointerMove, true);
    band.addEventListener("pointerenter", onPointerEnter);
    band.addEventListener("pointerleave", onPointerLeave);

    return () => {
      window.cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      band.removeEventListener("pointermove", onPointerMove, true);
      band.removeEventListener("pointerenter", onPointerEnter);
      band.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}