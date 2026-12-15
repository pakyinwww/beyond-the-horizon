import { coastlines } from '../data/coastlines';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../data/worldData';
import type { Vec2 } from '../types';

export function wrapX(x: number, width = WORLD_WIDTH): number {
  return ((x % width) + width) % width;
}

/**
 * Shortest signed horizontal delta from fromX to toX on a horizontally wrapping map.
 */
export function wrappedDeltaX(
  fromX: number,
  toX: number,
  width = WORLD_WIDTH
): number {
  let dx = wrapX(toX, width) - wrapX(fromX, width);
  if (dx > width / 2) dx -= width;
  if (dx < -width / 2) dx += width;
  return dx;
}

export function distance(a: Vec2, b: Vec2): number {
  const dx = wrappedDeltaX(a.x, b.x);
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

export function normalizeAngle(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a < -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  return a;
}

// Index edges by horizontal strip so each sailing tick only examines
// nearby latitudes. Use the same even-odd rule as the canvas fill.
const strips = Array.from({ length: WORLD_HEIGHT }, () => [] as [Vec2, Vec2][]);
for (const ring of coastlines) {
  let a = ring[ring.length - 1];
  for (const b of ring) {
    const edge: [Vec2, Vec2] = [a, b];
    const end = Math.ceil(Math.max(a.y, b.y));
    for (let row = Math.floor(Math.min(a.y, b.y)); row < end; row++) {
      strips[row].push(edge);
    }
    a = b;
  }
}

export function isPointOnLand({ x, y }: Vec2): boolean {
  if (y < 12 || y > WORLD_HEIGHT - 12) return true;
  x = wrapX(x);
  let inside = false;
  for (const [a, b] of strips[Math.floor(y)]) {
    if ((a.y > y) !== (b.y > y) &&
        x < a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)) {
      inside = !inside;
    }
  }
  return inside;
}

// Prefer a spot with room to turn, even when the nearest coast is a tiny islet.
export function findCarriageStart(port: Vec2, radius: number): Vec2 | null {
  let fallback: Vec2 | null = null;
  for (let r = 1; r < radius; r++) {
    for (let i = 0; i < 48; i++) {
      const angle = i * Math.PI / 24;
      const x = wrapX(port.x + r * Math.cos(angle));
      const y = port.y + r * Math.sin(angle);
      if (!isPointOnLand({ x, y })) continue;
      fallback ??= { x, y };
      if (isPointOnLand({ x: x + 4, y }) && isPointOnLand({ x: x - 4, y }) &&
          isPointOnLand({ x, y: y + 4 }) && isPointOnLand({ x, y: y - 4 })) {
        return { x, y };
      }
    }
  }
  return fallback;
}

/**
 * Finds a nearby open-water spawn/undock point around a port position.
 */
export function findNearestWaterPoint(origin: Vec2, radius = 32): Vec2 {
  const canonicalOrigin: Vec2 = { x: wrapX(origin.x), y: origin.y };
  if (!isPointOnLand(canonicalOrigin)) return canonicalOrigin;
  for (let r = 12; r <= radius + 48; r += 10) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const candidate = {
        x: wrapX(canonicalOrigin.x + Math.cos(a) * r),
        y: canonicalOrigin.y + Math.sin(a) * r,
      };
      if (!isPointOnLand(candidate)) {
        return candidate;
      }
    }
  }
  return { x: wrapX(canonicalOrigin.x + 40), y: canonicalOrigin.y + 40 };
}
