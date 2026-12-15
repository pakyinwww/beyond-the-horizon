/// <reference types="vite/client" />
import raw from './land-50m.json?raw';
import { project, WORLD_HEIGHT, WORLD_WIDTH } from './worldData';
import type { Vec2 } from '../types';

// Natural Earth 1:50m land, public domain, via world-atlas 2.0.2.
// https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json
// This particular TopoJSON has a single land layer. Each non-degenerate
// arc forms a ring on the flat chart, including the separate halves of
// islands that the spherical topology joins across the antimeridian.
function decodeLand(): Vec2[][] {
  const { arcs, transform } = JSON.parse(raw) as {
    arcs: [number, number][][];
    transform: { scale: number[]; translate: number[] };
  };
  const { scale, translate } = transform;
  const rings: Vec2[][] = [];
  for (const arc of arcs) {
    if (arc.length < 3) continue;
    let x = 0;
    let y = 0;
    const points = arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return project(x * scale[0] + translate[0], y * scale[1] + translate[1]);
    });
    const first = points[0];
    const last = points[points.length - 1];
    if (first.y > WORLD_HEIGHT - 1) continue; // degenerate South Pole ring
    if (first.x === 0 && points[1].x > WORLD_WIDTH / 2) first.x = WORLD_WIDTH;
    if (last.x === 0 && points[points.length - 2].x > WORLD_WIDTH / 2) {
      last.x = WORLD_WIDTH;
    }
    if (first.x === 0 && last.x === WORLD_WIDTH) {
      // Close Antarctica around the pole, not across its coastline.
      points.push({ x: WORLD_WIDTH, y: WORLD_HEIGHT }, { x: 0, y: WORLD_HEIGHT });
    }
    rings.push(points);
  }
  return rings;
}

export const coastlines = decodeLand();
