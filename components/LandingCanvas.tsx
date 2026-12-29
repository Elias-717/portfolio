"use client";

import { useEffect, useRef } from "react";
import { drawLanding, LANDING_DELAY, LANDING_MS, type Landing } from "./landings";
import { stepPointer } from "./pointer";

/**
 * Plays a landing burst on its own canvas each time it scrolls into view. For sections with an
 * opaque background, which hide the shared <GridBackdrop>. Draws nothing between bursts, and
 * nothing at all with prefers-reduced-motion.
 */
export function LandingCanvas({ effect, className = "" }: { effect: Landing; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let timer = 0;
    let armed = true;

    const stop = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    const play = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      const start = performance.now();
      const frame = (now: number) => {
        const p = Math.max(0, now - start) / LANDING_MS[effect];
        ctx.clearRect(0, 0, w, h);
        if (p >= 1) return;
        stepPointer(now); // the backdrop, which normally does this, is paused while covered
        drawLanding[effect](ctx, w, h, p);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };

    // Plays once most of the canvas is on screen; ready again after it has left.
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) {
          armed = true;
          stop();
        } else if (armed && e.intersectionRatio >= 0.6) {
          armed = false;
          timer = window.setTimeout(play, LANDING_DELAY);
        }
      },
      { threshold: [0, 0.6] },
    );
    io.observe(canvas);
    return () => {
      io.disconnect();
      stop();
    };
  }, [effect]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute ${className}`} />;
}
