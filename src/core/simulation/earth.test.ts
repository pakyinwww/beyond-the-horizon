import { expect, it } from 'vitest';
import { createInitialPorts, createInitialLandmarks, project } from '../data/worldData';
import { importSaveJson } from '../storage/saveSystem';
import { createInitialGameState, undock } from './engine';
import { isPointOnLand } from './geometry';

it('places each port and landmark in open water', () => {
  for (const place of [...createInitialPorts(), ...createInitialLandmarks()]) {
    expect(isPointOnLand(place.pos), place.id).toBe(false);
  }
});

it('distinguishes continents, the Pacific seam and the Strait of Gibraltar', () => {
  for (const [lon, lat] of [[2, 48], [25, 0], [-100, 40], [-60, -5], [100, 45],
    [134, -25], [10, -85], [-179, 67], [179, 67]]) {
    expect(isPointOnLand(project(lon, lat)), [lon, lat].join()).toBe(true);
  }
  for (const [lon, lat] of [[-5.5, 35.95], [179, 0], [-179, 0], [-30, 35]]) {
    expect(isPointOnLand(project(lon, lat)), [lon, lat].join()).toBe(false);
  }
});

it('rebuilds old charts once while preserving trade and discovery progress', () => {
  const old = undock(createInitialGameState());
  old.version = 1;
  old.gold = 987;
  old.ports[3].discovered = true;
  old.ports[3].pos = { x: 0, y: 0 };
  const loaded = importSaveJson(JSON.stringify(old))!;
  expect(loaded.gold).toBe(987);
  expect(loaded.ports[3].discovered).toBe(true);
  expect(loaded.ports[3].pos).toEqual(createInitialPorts()[3].pos);
  expect(loaded.fleet.dockedPortId).toBe('solaria');
  const sailing = undock(loaded);
  expect(importSaveJson(JSON.stringify(sailing))).toEqual(sailing);
});
