import type { GameState, SaveSlotMeta } from '../types';
import { createInitialGameState, revealFogAround, getExploredPercentage } from '../simulation/engine';

const STORAGE_PREFIX = 'sotu_save_v1_';
export const SAVE_SLOTS = ['slot-1', 'slot-2', 'slot-3'] as const;

export function saveGameToSlot(slotId: string, state: GameState): SaveSlotMeta {
  const port = state.ports.find((p) => p.id === state.fleet.dockedPortId);
  const meta: SaveSlotMeta = {
    slotId,
    savedAt: new Date().toISOString(),
    day: state.day,
    gold: state.gold,
    fame: state.fame,
    portName: port?.name ?? (state.fleet.travelMode === 'carriage' ? '馬車陸行中' : '海上航行中'),
    exploredPct: getExploredPercentage(state),
  };

  const payload = JSON.stringify({ meta, state });
  localStorage.setItem(`${STORAGE_PREFIX}${slotId}`, payload);
  return meta;
}

function migrateChart(state: GameState): GameState {
  if (state.version !== 1) return state;
  const earth = createInitialGameState();
  let fogGrid = earth.fogGrid;
  const ports = state.ports.map(port => {
    const { pos } = earth.ports.find(p => p.id === port.id)!;
    if (port.discovered) fogGrid = revealFogAround(fogGrid, pos, 155);
    return { ...port, pos };
  });
  const landmarks = state.landmarks.map(mark => {
    const { pos } = earth.landmarks.find(m => m.id === mark.id)!;
    if (mark.discovered) fogGrid = revealFogAround(fogGrid, pos, 72);
    return { ...mark, pos };
  });
  const berth = ports.find(p => p.id === state.fleet.dockedPortId) ?? ports[0];
  return {
    ...state, version: earth.version, worldWidth: earth.worldWidth, worldHeight: earth.worldHeight,
    fogCols: earth.fogCols, fogRows: earth.fogRows, fogGrid, ports, landmarks,
    fleet: {
      ...state.fleet, pos: berth.pos, dockedPortId: berth.id, currentSpeed: 0,
      waypoint: null, trail: [berth.pos],
    },
  };
}

export function loadGameFromSlot(slotId: string): GameState | null {
  const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { meta?: SaveSlotMeta; state?: GameState };
    if (parsed?.state && Array.isArray(parsed.state.fogGrid)) {
      return migrateChart(parsed.state);
    }
  } catch {
    return null;
  }
  return null;
}

export function listSaveSlots(): Record<string, SaveSlotMeta | null> {
  const result: Record<string, SaveSlotMeta | null> = {};
  for (const slotId of SAVE_SLOTS) {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) {
      result[slotId] = null;
      continue;
    }
    try {
      const parsed = JSON.parse(raw) as { meta?: SaveSlotMeta };
      result[slotId] = parsed?.meta ?? null;
    } catch {
      result[slotId] = null;
    }
  }
  return result;
}

export function deleteSaveSlot(slotId: string): void {
  localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
}

export function clearAllSaves(): void {
  for (const slotId of SAVE_SLOTS) {
    localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
  }
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

export function importSaveJson(jsonText: string): GameState | null {
  try {
    const parsed = JSON.parse(jsonText) as GameState;
    if (
      parsed &&
      typeof parsed.day === 'number' &&
      Array.isArray(parsed.fogGrid) &&
      parsed.fleet &&
      Array.isArray(parsed.ports)
    ) {
      return migrateChart(parsed);
    }
  } catch {
    return null;
  }
  return null;
}
