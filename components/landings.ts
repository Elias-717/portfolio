/*
 * One-shot background bursts played when a visitor lands on a section, in the same glowing-dot
 * style as the backdrop. Each function draws a single frame for progress p (0 → 1) and starts
 * and ends fully transparent, so nothing pops in or out. Purely decorative: they sit behind the
 * content, which never moves.
 */

import { pointer, pushFrom } from "./pointer";

export type Landing = "vortex" | "globe" | "shockwave" | "ascend" | "signal";
/** Where the backdrop's own sphere is on screen, for bursts that settle into it. */
export type Rest = { x: number; y: number; r: number };
type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, p: number, rest?: Rest) => void;

/** Burst played by each home-page section drawn over the shared backdrop (projects has its own canvas). */
export const SECTION_LANDINGS: Record<string, Landing> = {
  about: "globe",
  skills: "shockwave",
  experience: "ascend",
  contact: "signal",
};

export const LANDING_MS: Record<Landing, number> = {
  vortex: 2200,
  globe: 3200,
  shockwave: 2200,
  ascend: 2200,
  signal: 2600,
};

/** Wait this long on a section before playing, so jumping past one doesn't set it off. */
export const LANDING_DELAY = 140;

const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 3;
/** Fades in over the first `a` of the range and out over the last `b`. */
const envelope = (p: number, a: number, b: number) => clamp(p / a) * clamp((1 - p) / b);

// Fixed pseudo-random values, so every frame of a burst sees the same dots.
const rand = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, a: number, bright = false) => {
  if (a <= 0.01) return;
  ctx.fillStyle = bright ? `rgba(170,255,214,${a})` : `rgba(110,226,106,${a})`;
  const k = pushFrom(x, y);
  ctx.fillRect(x + (x - pointer.x) * k - size / 2, y + (y - pointer.y) * k - size / 2, size, size);
};

/** Dots spiral in from beyond the edges and tighten around the project ribbon. */
const vortex: Draw = (ctx, w, h, p) => {
  const n = w < 900 ? 260 : 620;
  const fade = envelope(p, 0.12, 0.45);
  for (let i = 0; i < n; i++) {
    const e = easeOut(p * 1.25 - rand(i, 1) * 0.25);
    const angle = rand(i, 2) * TAU + e * 4.2 + p * 0.8;
    const r = Math.max(w, h) * (0.75 + rand(i, 3) * 0.4) * (1 - e) + w * (0.26 + rand(i, 4) * 0.12) * e;
    const depth = (Math.sin(angle) + 1) / 2; // 0 far side … 1 near side
    const y = h / 2 + Math.sin(angle) * r * 0.32 + (rand(i, 5) - 0.5) * h * 0.55;
    dot(ctx, w / 2 + Math.cos(angle) * r, y, 1.4 + depth * 2, fade * (0.3 + depth * 0.65), depth > 0.8);
  }
};

/** Scattered dots gather into a turning globe, link up, then glide into the small sphere at the edge. */
const globe: Draw = (ctx, w, h, p, rest) => {
  const n = w < 900 ? 280 : 560;
  const gather = easeOut(p / 0.42);
  const s = rest ? clamp((p - 0.62) / 0.38) : 0;
  const settle = s * s * (3 - 2 * s);
  const big = Math.min(w, h) * 0.42;
  const R = big + ((rest?.r ?? big) - big) * settle;
  const cx = w / 2 + ((rest?.x ?? 0) - w / 2) * settle;
  const cy = h / 2 + ((rest?.y ?? 0) - h / 2) * settle;
  const fade = envelope(p, 0.15, rest ? 0.18 : 0.35);
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const nears = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const ring = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + p * 2.6;
    const r = R * (1 + (1 - gather) * 2.6 * (0.5 + rand(i, 1)));
    xs[i] = cx + Math.cos(a) * ring * r;
    ys[i] = cy + y * r;
    nears[i] = (Math.sin(a) * ring + 1) / 2;
  }
  // Threads between neighbours on the near side, only while the globe is formed.
  const threads = clamp((p - 0.3) / 0.15) * clamp((0.8 - p) / 0.18);
  if (threads > 0) {
    ctx.strokeStyle = `rgba(110,226,106,${0.2 * threads})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const step of [21, 34]) // the closest neighbours in this spiral layout
      for (let i = 0; i + step < n; i++) {
        if (nears[i] < 0.6 || nears[i + step] < 0.6) continue;
        ctx.moveTo(xs[i], ys[i]);
        ctx.lineTo(xs[i + step], ys[i + step]);
      }
    ctx.stroke();
  }
  for (let i = 0; i < n; i++)
    dot(ctx, xs[i], ys[i], 1.4 + nears[i] * 1.8 * (1 - settle * 0.6), fade * (0.15 + nears[i] * 0.65), nears[i] > 0.85);
};

/** A ring-shaped wave rolls away across a floor of dots, lifting them as it passes. */
const shockwave: Draw = (ctx, w, h, p) => {
  const cols = w < 900 ? 31 : 61;
  const rows = 26;
  const front = p * 15;
  const fade = envelope(p, 0.08, 0.35);
  const f = Math.min(w, h * 1.6) * 0.8;
  for (let j = 0; j < rows; j++) {
    const z = 4.5 + j * 0.5; // distance from the viewer
    for (let i = 0; i < cols; i++) {
      const x = (i / (cols - 1) - 0.5) * 24;
      const behind = front - Math.hypot(x, z - 5); // distance the wave has passed this dot by
      // Sharp leading edge, long glowing tail.
      const crest = Math.exp(-(behind ** 2) / (behind > 0 ? 9 : 0.8));
      if (crest < 0.04) continue;
      const sx = w / 2 + (x * f) / z;
      if (sx < 0 || sx > w) continue;
      const lift = crest * 1.7 * Math.cos(behind * 1.1);
      dot(ctx, sx, h * 0.42 + ((2.6 - lift) * f) / z, 1.4 + (crest * 12) / z, fade * crest * 0.75, crest > 0.8);
    }
  }
};

/** Streaks of light rise from the bottom of the screen. */
const ascend: Draw = (ctx, w, h, p) => {
  const n = w < 900 ? 28 : 64;
  for (let i = 0; i < n; i++) {
    const t = clamp((p - rand(i, 1) * 0.45) / 0.55);
    if (t <= 0 || t >= 1) continue;
    const len = h * (0.12 + rand(i, 2) * 0.22);
    const y = h + len - (h * (0.8 + rand(i, 3) * 0.5) + len) * easeOut(t);
    const x = rand(i, 4) * w;
    const a = envelope(t, 0.15, 0.5) * (0.2 + rand(i, 5) * 0.4);
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(110,226,106,${a})`);
    g.addColorStop(1, "rgba(110,226,106,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 0.75, y, 1.5, len);
    dot(ctx, x, y, 3, a * 1.4, true);
  }
};

/** Dotted rings broadcast outward from the centre, one after another. */
const signal: Draw = (ctx, w, h, p) => {
  const dots = w < 900 ? 72 : 130;
  const reach = Math.hypot(w, h) * 0.55;
  for (let k = 0; k < 5; k++) {
    const t = clamp((p - k * 0.11) / 0.56);
    if (t <= 0 || t >= 1) continue;
    const r = easeOut(t) * reach;
    const a = envelope(t, 0.1, 0.7) * 0.85;
    for (let i = 0; i < dots; i++) {
      const angle = (i / dots) * TAU + k * 0.3 + t * 0.5;
      const wobble = 1 + 0.03 * Math.sin(angle * 8 + t * 10);
      dot(ctx, w / 2 + Math.cos(angle) * r * wobble, h / 2 + Math.sin(angle) * r * wobble * 0.6, 2.6, a, i % 6 === 0);
    }
  }
};

export const drawLanding: Record<Landing, Draw> = { vortex, globe, shockwave, ascend, signal };
