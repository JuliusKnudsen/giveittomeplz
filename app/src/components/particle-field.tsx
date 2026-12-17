"use client";

import { useEffect, useRef } from "react";

type Rgb = [number, number, number];

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** How far this dot reaches for neighbours; varies per dot so the web looks organic, not like a grid. */
  reach: number;
  /** Colour being drawn, easing towards `target` after a click. */
  color: Rgb;
  target: Rgb;
}

/** Each click near the web switches the dots the pointer is linked to over to the next colour. */
const PALETTE: Rgb[] = [
  [244, 63, 94], // rose, the starting colour
  [139, 92, 246], // violet
  [14, 165, 233], // sky
  [16, 185, 129], // emerald
  [245, 158, 11], // amber
];

/** The pointer links to dots within this distance, the same reach the lines to it are drawn with. */
const POINTER_REACH = 160;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const rgba = ([r, g, b]: Rgb, alpha: number) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

/**
 * Decorative field of slowly drifting dots that draw a line between neighbours while they are close,
 * and let the line fade out as they drift apart. The pointer joins the web, and a click recolours only the
 * dots it is currently linked to. Sits behind content, ignores clicks, respects reduced motion.
 */
export function ParticleField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !parent || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    const dots: Dot[] = [];
    let frame = 0;
    let last = 0;
    let running = false;
    let visible = true;
    let paletteIndex = 0;
    let releaseTimer: ReturnType<typeof setTimeout> | undefined;
    const pointer = { x: -1000, y: -1000 };

    function resize() {
      if (!canvas || !context || !parent) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const wanted = Math.max(16, Math.min(70, Math.round((width * height) / 9000)));
      while (dots.length < wanted) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(8, 26);
        dots.push({
          x: rand(0, width),
          y: rand(0, height),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: rand(1.4, 3.2),
          reach: rand(90, 150),
          color: [...PALETTE[0]],
          target: [...PALETTE[0]],
        });
      }
      dots.length = wanted;
      draw();
    }

    function step(seconds: number) {
      // Colours glide to their new value instead of jumping.
      const ease = Math.min(1, seconds * 4);
      for (const dot of dots) {
        for (let channel = 0; channel < 3; channel++) {
          dot.color[channel] += (dot.target[channel] - dot.color[channel]) * ease;
        }

        // A tiny random nudge keeps paths from becoming straight, predictable lines.
        dot.vx += rand(-1, 1) * 6 * seconds;
        dot.vy += rand(-1, 1) * 6 * seconds;
        const speed = Math.hypot(dot.vx, dot.vy);
        if (speed > 30) {
          dot.vx = (dot.vx / speed) * 30;
          dot.vy = (dot.vy / speed) * 30;
        } else if (speed < 6) {
          dot.vx *= 1.5;
          dot.vy *= 1.5;
        }
        dot.x += dot.vx * seconds;
        dot.y += dot.vy * seconds;
        if (dot.x < 0 || dot.x > width) {
          dot.vx *= -1;
          dot.x = Math.min(width, Math.max(0, dot.x));
        }
        if (dot.y < 0 || dot.y > height) {
          dot.vy *= -1;
          dot.y = Math.min(height, Math.max(0, dot.y));
        }
      }
    }

    function draw() {
      if (!context) return;
      context.clearRect(0, 0, width, height);

      context.lineWidth = 1;
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const reach = (a.reach + b.reach) / 2;
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance >= reach) continue;
          const gradient = context.createLinearGradient(a.x, a.y, b.x, b.y);
          const alpha = (1 - distance / reach) * 0.45;
          gradient.addColorStop(0, rgba(a.color, alpha));
          gradient.addColorStop(1, rgba(b.color, alpha));
          context.strokeStyle = gradient;
          context.beginPath();
          context.moveTo(a.x, a.y);
          context.lineTo(b.x, b.y);
          context.stroke();
        }
        // The pointer joins the web while it is over the field.
        const toPointer = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (toPointer < POINTER_REACH) {
          context.strokeStyle = rgba(a.color, (1 - toPointer / POINTER_REACH) * 0.6);
          context.beginPath();
          context.moveTo(a.x, a.y);
          context.lineTo(pointer.x, pointer.y);
          context.stroke();
        }
      }

      for (const dot of dots) {
        context.fillStyle = rgba(dot.color, 0.8);
        context.beginPath();
        context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        context.fill();
      }
    }

    function loop(now: number) {
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      step(seconds);
      draw();
      frame = requestAnimationFrame(loop);
    }

    function start() {
      if (running || reducedMotion.matches || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(frame);
    }

    const track = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };

    const onPointerMove = (event: PointerEvent) => track(event);

    // A click only counts when the pointer is close enough for lines to reach it; those dots take the next colour.
    const onPointerDown = (event: PointerEvent) => {
      track(event);
      const hit = dots.filter((dot) => Math.hypot(dot.x - pointer.x, dot.y - pointer.y) < POINTER_REACH);
      if (hit.length === 0) return;
      paletteIndex = (paletteIndex + 1) % PALETTE.length;
      for (const dot of hit) {
        dot.target = [...PALETTE[paletteIndex]];
        // Without animation there is no easing, so show the new colour straight away.
        if (reducedMotion.matches) dot.color = [...PALETTE[paletteIndex]];
      }
      if (reducedMotion.matches) draw();
    };

    // Touch has no hover, so the pointer lets go of the web shortly after the finger lifts.
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(() => {
        pointer.x = -1000;
        pointer.y = -1000;
      }, 600);
    };

    const onPointerLeave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    const onMotionChange = () => {
      if (reducedMotion.matches) {
        stop();
        draw();
      } else start();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(parent);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    intersection.observe(canvas);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", onMotionChange);
    resize();
    start();

    return () => {
      stop();
      clearTimeout(releaseTimer);
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
