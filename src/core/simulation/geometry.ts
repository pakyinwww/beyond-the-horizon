import { LANDMASSES, WORLD_HEIGHT, WORLD_WIDTH } from '../data/worldData';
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

export function isPointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointOnLand(point: Vec2): boolean {
  if (point.y < 12 || point.y > WORLD_HEIGHT - 12) {
    return true;
  }
  const wrappedPoint: Vec2 = { x: wrapX(point.x), y: point.y };
  for (const landmass of LANDMASSES) {
    if (isPointInPolygon(wrappedPoint, landmass.points)) {
      return true;
    }
  }
  return false;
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
