import {
  DOCK_DISTANCE,
  project,
  REGION_META,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../core/data/worldData';
import { coastlines } from '../core/data/coastlines';
import { sampleWind } from '../core/simulation/engine';
import {
  distance,
  wrapX,
  wrappedDeltaX,
} from '../core/simulation/geometry';
import type { GameState, Port, Vec2 } from '../core/types';

export interface CameraState {
  x: number; // world center x
  y: number; // world center y
  zoom: number;
}

interface WindParticle {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export class VintageChartRenderer {
  private fogCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;
  private particles: WindParticle[] = [];

  constructor() {
    for (const ring of coastlines) {
      this.landPath.moveTo(ring[0].x, ring[0].y);
      for (const p of ring) this.landPath.lineTo(p.x, p.y);
      this.landPath.closePath();
    }
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = 122;
    this.fogCanvas.height = 80;
    const ctx = this.fogCanvas.getContext('2d');
    if (!ctx) throw new Error('Unable to create offscreen fog canvas');
    this.fogCtx = ctx;

    for (let i = 0; i < 85; i++) {
      this.particles.push(this.spawnParticle());
    }
  }

  private spawnParticle(): WindParticle {
    return {
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      life: Math.random() * 2.5,
      maxLife: 1.8 + Math.random() * 1.8,
    };
  }

  public screenToWorld(
    screenX: number,
    screenY: number,
    canvasWidth: number,
    canvasHeight: number,
    camera: CameraState
  ): Vec2 {
    return {
      x: wrapX((screenX - canvasWidth / 2) / camera.zoom + camera.x),
      y: (screenY - canvasHeight / 2) / camera.zoom + camera.y,
    };
  }

  public findPortAtScreen(
    state: GameState,
    screenX: number,
    screenY: number,
    canvasWidth: number,
    canvasHeight: number,
    camera: CameraState
  ): Port | null {
    const world = this.screenToWorld(
      screenX,
      screenY,
      canvasWidth,
      canvasHeight,
      camera
    );
    for (const port of state.ports) {
      if (!port.discovered) continue;
      if (distance(world, port.pos) <= 28 / Math.max(0.6, camera.zoom)) {
        return port;
      }
    }
    return null;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: GameState,
    camera: CameraState,
    dtSeconds: number,
    hoveredPortId: string | null,
  ): void {
    // Update frame-wide wind particles and fog texture once before tiling
    this.updateWindParticles(state, dtSeconds);
    this.updateFogTexture(state);

    // 1. Aged parchment sea background (outside North/South polar edges)
    ctx.save();
    ctx.fillStyle = '#d6c198';
    ctx.fillRect(0, 0, width, height);

    // Camera transform
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // Determine visible horizontal world tiles (seamless East-West cylinder)
    const viewHalfW = width / (2 * camera.zoom) + 280;
    const minTile = Math.floor((camera.x - viewHalfW) / WORLD_WIDTH);
    const maxTile = Math.floor((camera.x + viewHalfW) / WORLD_WIDTH);
    const spanStartX = minTile * WORLD_WIDTH;
    const spanWidth = (maxTile - minTile + 1) * WORLD_WIDTH;

    // Clip interior chart layers to North/South world bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(spanStartX, 0, spanWidth, WORLD_HEIGHT);
    ctx.clip();

    // Seamless horizontal ocean chart base fill (vertical latitude gradient)
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    oceanGrad.addColorStop(0, '#d5be91');
    oceanGrad.addColorStop(0.18, '#e6d3ac');
    oceanGrad.addColorStop(0.5, '#efe1c1');
    oceanGrad.addColorStop(0.82, '#e4cf9f');
    oceanGrad.addColorStop(1, '#cfb584');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(spanStartX, 0, spanWidth, WORLD_HEIGHT);

    // Render each visible horizontal wrap copy
    for (let tile = minTile; tile <= maxTile; tile++) {
      ctx.save();
      ctx.translate(tile * WORLD_WIDTH, 0);

      // 2. Nautical grid & rhumb lines
      this.drawChartGridAndRhumbLines(ctx);

      // 3. Subtle sea zone labels (on revealed parchment)
      this.drawRegionWatermarks(ctx, camera.zoom);

      // 4. Wind particles
      this.drawWindParticles(ctx, state);

      // 5. Landmasses with bathymetry halo + sepia ink coastlines
      this.drawLandmasses(ctx, camera, tile, width, height);

      // 6. Discovered landmarks
      this.drawLandmarks(ctx, state, camera.zoom);

      // 7. Discovered ports
      this.drawPorts(ctx, state, hoveredPortId, camera.zoom);

      // 8. Fleet wake trail, waypoint dashed ink line, and flagship icon
      this.drawFleet(ctx, state, camera.zoom);

      // 9. Vintage parchment Fog of War overlay
      this.drawFogOfWar(ctx, state);

      ctx.restore();
    }

    ctx.restore(); // end vertical clip

    // 10. Decorative North & South chart borders (East-West remains seamless)
    ctx.strokeStyle = '#5c4024';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(spanStartX, 3);
    ctx.lineTo(spanStartX + spanWidth, 3);
    ctx.moveTo(spanStartX, WORLD_HEIGHT - 3);
    ctx.lineTo(spanStartX + spanWidth, WORLD_HEIGHT - 3);
    ctx.stroke();

    ctx.strokeStyle = '#8b6840';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(spanStartX, 12);
    ctx.lineTo(spanStartX + spanWidth, 12);
    ctx.moveTo(spanStartX, WORLD_HEIGHT - 12);
    ctx.lineTo(spanStartX + spanWidth, WORLD_HEIGHT - 12);
    ctx.stroke();

    ctx.restore();

    // 11. Subtle screen vignette for warm antique frame
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.35,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.75
    );
    vig.addColorStop(0, 'rgba(43, 29, 18, 0)');
    vig.addColorStop(1, 'rgba(43, 29, 18, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  private drawChartGridAndRhumbLines(ctx: CanvasRenderingContext2D): void {
    // Lat/lon grid
    ctx.strokeStyle = 'rgba(115, 86, 52, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < WORLD_WIDTH; x += WORLD_WIDTH / 24) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += WORLD_WIDTH / 24) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();

    // Two classic compass-rose rhumb-line centers
    const roses: Vec2[] = [
      { x: 860, y: 610 },
      { x: 1640, y: 860 },
    ];
    for (const center of roses) {
      ctx.strokeStyle = 'rgba(122, 87, 48, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(center.x + Math.cos(a) * 1400, center.y + Math.sin(a) * 1400);
        ctx.stroke();
      }
      this.drawCompassRose(ctx, center.x, center.y, 44);
    }
  }

  private drawCompassRose(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(94, 65, 34, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? radius : radius * 0.68;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fillStyle =
        i === 0 ? 'rgba(143, 52, 34, 0.45)' : 'rgba(94, 65, 34, 0.32)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(-6, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(94, 65, 34, 0.32)';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawRegionWatermarks(ctx: CanvasRenderingContext2D, zoom: number): void {
    ctx.save();
    ctx.font = 'italic 600 22px "Noto Serif TC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(92, 68, 42, 0.38)';
    const labels: [string, number, number][] = [
      ['北大西洋', -40, 33], ['南大西洋', -17, -26], ['印度洋', 78, -21],
      ['北太平洋', -156, 34], ['南太平洋', -133, -25], ['南冰洋', 40, -60],
    ];
    if (zoom > 1.6) labels.push(['地中海', 17, 35], ['比斯開灣', -5, 45.5],
      ['加勒比海', -75, 15], ['南海', 113, 14], ['阿拉伯海', 63, 15]);
    for (const [name, lon, lat] of labels) {
      const p = project(lon, lat);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1 / zoom, 1 / zoom);
      ctx.fillText(name, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  private updateWindParticles(state: GameState, dtSeconds: number): void {
    const activeDt = state.speedMultiplier === 0 ? dtSeconds * 0.25 : dtSeconds;

    for (const p of this.particles) {
      const wind = sampleWind(p, state.day);
      const speed = 38 * wind.strength;
      p.x = wrapX(p.x + Math.cos(wind.angle) * speed * activeDt);
      p.y += Math.sin(wind.angle) * speed * activeDt;
      p.life += activeDt;

      if (p.life >= p.maxLife || p.y < 0 || p.y > WORLD_HEIGHT) {
        Object.assign(p, this.spawnParticle());
        p.life = 0;
      }
    }
  }

  private drawWindParticles(
    ctx: CanvasRenderingContext2D,
    state: GameState
  ): void {
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';

    for (const p of this.particles) {
      const wind = sampleWind(p, state.day);
      const alpha =
        Math.sin((p.life / p.maxLife) * Math.PI) * 0.34 * wind.strength;
      ctx.strokeStyle = `rgba(88, 114, 118, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(
        p.x - Math.cos(wind.angle) * 20,
        p.y - Math.sin(wind.angle) * 20
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private readonly landPath = new Path2D();
  private readonly landCache = document.createElement('canvas');
  private cachedView = { x: 0, y: 0, zoom: 0 };

  private drawLandmasses(
    ctx: CanvasRenderingContext2D, camera: CameraState, tile: number,
    width: number, height: number
  ): void {
    // Reuse a padded viewport while sailing. Rasterize from the original
    // vector coastline whenever the scale changes or we pan past the margin.
    const cache = this.landCache;
    const view = this.cachedView;
    const z = camera.zoom;
    const pad = 160;
    if (view.zoom !== z || cache.width !== width + 2 * pad ||
        cache.height !== height + 2 * pad ||
        Math.abs(camera.x - view.x) * z > pad || Math.abs(camera.y - view.y) * z > pad) {
      this.cachedView = { ...camera };
      cache.width = width + 2 * pad;
      cache.height = height + 2 * pad;
      const layer = cache.getContext('2d')!;
      layer.translate(cache.width / 2, cache.height / 2);
      layer.scale(z, z);
      layer.translate(-camera.x, -camera.y);
      const radius = cache.width / (2 * z);
      const first = Math.floor((camera.x - radius) / WORLD_WIDTH);
      const last = Math.floor((camera.x + radius) / WORLD_WIDTH);
      for (let i = first; i <= last; i++) {
        layer.save();
        layer.translate(i * WORLD_WIDTH, 0);
        layer.lineJoin = 'round';
        layer.strokeStyle = 'rgba(92, 142, 145, 0.32)';
        layer.lineWidth = 7 / Math.sqrt(z);
        layer.stroke(this.landPath);
        layer.fillStyle = '#c8ac78';
        layer.fill(this.landPath, 'evenodd');
        layer.lineWidth = 1.15 / z;
        layer.strokeStyle = '#604829';
        layer.stroke(this.landPath);
        layer.restore();
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();
    ctx.drawImage(cache, this.cachedView.x - tile * WORLD_WIDTH - cache.width / (2 * z),
      this.cachedView.y - cache.height / (2 * z), cache.width / z, cache.height / z);
    ctx.restore();
  }

  private drawLandmarks(ctx: CanvasRenderingContext2D, state: GameState, zoom: number): void {
    for (const lm of state.landmarks) {
      if (!lm.discovered) continue;
      ctx.save();
      ctx.translate(lm.pos.x, lm.pos.y);
      ctx.scale(1 / Math.max(1, zoom), 1 / Math.max(1, zoom));

      // Golden compass-star marker
      ctx.fillStyle = '#b97b1e';
      ctx.strokeStyle = '#3f2812';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 11 : 4.5;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 12px "Noto Serif TC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6c4212';
      ctx.fillText(`★ ${lm.name}`, 0, 24);
      ctx.restore();
    }
  }

  private drawPorts(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    hoveredPortId: string | null,
    zoom: number
  ): void {
    for (const port of state.ports) {
      if (!port.discovered) continue;
      const isHovered = port.id === hoveredPortId;
      const isDocked = state.fleet.dockedPortId === port.id;
      const isDockable =
        !state.fleet.dockedPortId &&
        distance(state.fleet.pos, port.pos) <= DOCK_DISTANCE;
      const regionColor = REGION_META[port.region].color;

      ctx.save();
      ctx.translate(port.pos.x, port.pos.y);
      ctx.scale(1 / Math.max(1, zoom), 1 / Math.max(1, zoom));

      if (isHovered || isDockable || isDocked) {
        ctx.beginPath();
        ctx.arc(0, 0, isDockable ? 20 : 16, 0, Math.PI * 2);
        ctx.strokeStyle = isDockable ? '#b44522' : '#8b5e2b';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Port emblem circle
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f6ebd2';
      ctx.fill();
      ctx.strokeStyle = regionColor;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Inner dot
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = regionColor;
      ctx.fill();

      // Name banner
      ctx.font = '700 13px "Noto Serif TC", Georgia, serif';
      const textWidth = ctx.measureText(port.name).width;
      const padX = 8;
      ctx.fillStyle = 'rgba(246, 235, 210, 0.9)';
      ctx.strokeStyle = 'rgba(78, 55, 32, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-textWidth / 2 - padX, -32, textWidth + padX * 2, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2d1e10';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(port.name, 0, -22);

      ctx.restore();
    }
  }

  private drawFleet(ctx: CanvasRenderingContext2D, state: GameState, zoom: number): void {
    const { fleet } = state;

    // Wake trail (unwrapped backwards from fleet.pos so crossing the seam stays continuous)
    if (fleet.trail.length > 0) {
      const rawPoints = [...fleet.trail, fleet.pos];
      const unwrapped: Vec2[] = new Array(rawPoints.length);
      unwrapped[rawPoints.length - 1] = { ...fleet.pos };
      for (let i = rawPoints.length - 2; i >= 0; i--) {
        unwrapped[i] = {
          x:
            unwrapped[i + 1].x +
            wrappedDeltaX(rawPoints[i + 1].x, rawPoints[i].x),
          y: rawPoints[i].y,
        };
      }

      ctx.save();
      ctx.strokeStyle = 'rgba(74, 52, 30, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(unwrapped[0].x, unwrapped[0].y);
      for (let i = 1; i < unwrapped.length; i++) {
        ctx.lineTo(unwrapped[i].x, unwrapped[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Waypoint route line (shortest East-West wrapped path)
    if (fleet.waypoint && !fleet.dockedPortId) {
      const wx = fleet.pos.x + wrappedDeltaX(fleet.pos.x, fleet.waypoint.x);
      const wy = fleet.waypoint.y;

      ctx.save();
      ctx.strokeStyle = 'rgba(155, 53, 30, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(fleet.pos.x, fleet.pos.y);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target X mark
      ctx.strokeStyle = '#9b351e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(wx - 6, wy - 6);
      ctx.lineTo(wx + 6, wy + 6);
      ctx.moveTo(wx + 6, wy - 6);
      ctx.lineTo(wx - 6, wy + 6);
      ctx.stroke();
      ctx.restore();
    }

    if (fleet.travelMode === 'carriage') {
      ctx.save();
      ctx.translate(fleet.pos.x, fleet.pos.y);
      ctx.scale(1 / zoom, 1 / zoom);
      ctx.rotate(fleet.heading);
      ctx.strokeStyle = '#321e10';
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      // Cart wheels, shafts and canvas cover viewed from above.
      ctx.fillStyle = '#58321a';
      for (const side of [-1, 1]) {
        ctx.fillRect(-13, side * 8 - 1.5, 12, 3);
        ctx.fillRect(-1, side * 4 - 1, 13, 2);
      }
      ctx.fillStyle = '#fff0c6';
      ctx.beginPath();
      ctx.roundRect(-16, -7, 17, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9b351e';
      ctx.fillRect(-10, -7, 4, 14);
      // Chestnut horse, ears and bridle indicate the direction of travel.
      ctx.fillStyle = '#ae6735';
      ctx.beginPath();
      ctx.ellipse(9, 0, 7, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13, -4);
      ctx.lineTo(20, -2);
      ctx.lineTo(20, 2);
      ctx.lineTo(13, 4);
      ctx.lineTo(15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#321e10';
      ctx.fillRect(8, -4, 2, 8);
      ctx.restore();
      return;
    }

    // Ship silhouette
    ctx.save();
    ctx.translate(fleet.pos.x, fleet.pos.y);
    ctx.scale(1 / Math.max(1, zoom), 1 / Math.max(1, zoom));
    ctx.rotate(fleet.heading);

    // Shadow
    ctx.fillStyle = 'rgba(43, 29, 18, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-1, 4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden hull
    ctx.fillStyle = '#6c3f1d';
    ctx.strokeStyle = '#2b180b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(6, 7.5, -12, 6);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-12, -6);
    ctx.quadraticCurveTo(6, -7.5, 15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Billowing cream sail
    ctx.fillStyle = '#fbf4e3';
    ctx.strokeStyle = '#5c4024';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.quadraticCurveTo(10, 0, 4, 9);
    ctx.quadraticCurveTo(1, 0, 4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red pennant at stern
    ctx.fillStyle = '#b43b22';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-18, -3);
    ctx.lineTo(-17, 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private updateFogTexture(state: GameState): void {
    const cols = state.fogCols;
    const rows = state.fogRows;
    const paddedW = cols + 2;
    if (this.fogCanvas.width !== paddedW || this.fogCanvas.height !== rows) {
      this.fogCanvas.width = paddedW;
      this.fogCanvas.height = rows;
    }

    const img = this.fogCtx.createImageData(paddedW, rows);
    const data = img.data;

    const writePixel = (dstCol: number, row: number, revealed: number) => {
      const idx = (row * paddedW + dstCol) * 4;
      if (revealed === 1) {
        data[idx + 3] = 0;
      } else {
        // Uncharted aged parchment tone (#bfa476)
        data[idx] = 191;
        data[idx + 1] = 164;
        data[idx + 2] = 118;
        data[idx + 3] = 192;
      }
    };

    for (let r = 0; r < rows; r++) {
      const rowOffset = r * cols;
      // Left and right wrapped border pixels for seamless horizontal smoothing
      writePixel(0, r, state.fogGrid[rowOffset + cols - 1]);
      for (let c = 0; c < cols; c++) {
        writePixel(c + 1, r, state.fogGrid[rowOffset + c]);
      }
      writePixel(cols + 1, r, state.fogGrid[rowOffset]);
    }
    this.fogCtx.putImageData(img, 0, 0);
  }

  private drawFogOfWar(ctx: CanvasRenderingContext2D, state: GameState): void {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      this.fogCanvas,
      1,
      0,
      state.fogCols,
      state.fogRows,
      0,
      0,
      WORLD_WIDTH,
      WORLD_HEIGHT
    );
    ctx.restore();
  }
}
