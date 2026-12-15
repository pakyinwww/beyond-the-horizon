import { expect, it } from 'vitest';
import { createInitialPorts, DOCK_DISTANCE, project } from '../data/worldData';
import { importSaveJson } from '../storage/saveSystem';
import { calculateFleetSpeed, createInitialGameState, dockAtPort, findNearbyDockablePort,
  setWaypoint, stepSimulation, undock } from './engine';
import { distance, isPointOnLand } from './geometry';

it('continues sailing when a save predates carriages', () => {
  const old = undock(createInitialGameState());
  delete old.fleet.travelMode;
  const loaded = importSaveJson(JSON.stringify(old))!;
  const moved = stepSimulation({ ...loaded, fleet: { ...loaded.fleet, heading: Math.PI } },
    0.1, { forward: true, turn: 0 });
  expect(moved.fleet.pos.x).toBeLessThan(old.fleet.pos.x);
  expect(isPointOnLand(moved.fleet.pos)).toBe(false);
});

it.each(createInitialPorts())('allows land and sea departures at $name', port => {
  const initial = dockAtPort(createInitialGameState(), port.id);
  const land = undock(initial, 'carriage');
  expect(land.fleet.dockedPortId).toBeNull();
  expect(isPointOnLand(land.fleet.pos)).toBe(true);
  expect(distance(land.fleet.pos, port.pos)).toBeLessThan(DOCK_DISTANCE);
  expect(findNearbyDockablePort(land)?.id).toBe(port.id);
  const sea = undock(dockAtPort(land, port.id));
  expect(isPointOnLand(sea.fleet.pos)).toBe(false);
  expect(sea.fleet.ships).toEqual(initial.fleet.ships);
});

it('drives inland from Lisbon and preserves the carriage when saved', () => {
  const land = undock(createInitialGameState(), 'carriage');
  const target = project(-5, 39);
  const moved = stepSimulation(setWaypoint(land, target), 0.1);
  expect(distance(moved.fleet.pos, target)).toBeLessThan(distance(land.fleet.pos, target));
  expect(moved.fleet.dockedPortId).toBeNull();
  expect(importSaveJson(JSON.stringify(moved))).toEqual(moved);
  expect(calculateFleetSpeed(land, 0, { angle: 0, strength: 1 }))
    .toBe(calculateFleetSpeed(land, 0, { angle: Math.PI, strength: 0.5 }));
});

it('stops at the coast under manual steering', () => {
  let state = undock(createInitialGameState(), 'carriage');
  state.fleet.heading = Math.PI;
  for (let i = 0; i < 10; i++) {
    state = stepSimulation(state, 0.25, { forward: true, turn: 0 });
    expect(isPointOnLand(state.fleet.pos)).toBe(true);
  }
  expect(state.fleet.currentSpeed).toBe(0);
});
