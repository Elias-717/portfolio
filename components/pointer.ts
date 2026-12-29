/*
 * Lets the backdrop's dots react to the mouse: they part softly around the cursor and drift back
 * once it rests or leaves. Mouse only; touch and reduced-motion visitors get no effect.
 */

const RADIUS = 130; // px around the cursor that dots react in
const PUSH = 26; // px a dot moves at most

const mouse = { x: 0, y: 0, tx: 0, ty: 0, strength: 0, movedAt: -Infinity };

/** Start following the mouse. Returns a function that stops. */
export function trackPointer() {
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    // Start from where the cursor is, rather than sweeping across the screen to it.
    if (mouse.strength < 0.02) [mouse.x, mouse.y] = [e.clientX, e.clientY];
    [mouse.tx, mouse.ty, mouse.movedAt] = [e.clientX, e.clientY, performance.now()];
  };
  const leave = () => (mouse.movedAt = -Infinity);
  window.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  return () => {
    leave();
    mouse.strength = 0;
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}

/** Call once per frame: eases the effect after the cursor, and lets go when it has rested. */
export function stepPointer(now: number) {
  mouse.x += (mouse.tx - mouse.x) * 0.14;
  mouse.y += (mouse.ty - mouse.y) * 0.14;
  mouse.strength += ((now - mouse.movedAt < 1500 ? 1 : 0) - mouse.strength) * 0.07;
}

/** How far to shift a dot at (x, y), as a multiple of its offset from the cursor. */
export function pushFrom(x: number, y: number) {
  if (mouse.strength < 0.02) return 0;
  const d2 = (x - mouse.x) ** 2 + (y - mouse.y) ** 2;
  if (d2 >= RADIUS * RADIUS || d2 < 1) return 0;
  const d = Math.sqrt(d2);
  return (((1 - d / RADIUS) ** 2 * PUSH) / d) * mouse.strength;
}

/** Cursor position the dots are reacting to (eased). */
export const pointer: Readonly<{ x: number; y: number }> = mouse;
