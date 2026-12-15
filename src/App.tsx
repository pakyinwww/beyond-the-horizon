import { useCallback, useEffect, useRef, useState } from 'react';
import { WORLD_HEIGHT } from './core/data/worldData';
import { buyGood, sellGood } from './core/simulation/economy';
import { wrapX, wrappedDeltaX } from './core/simulation/geometry';
import {
  buySupply,
  clearWaypoint,
  createInitialGameState,
  dockAtPort,
  hireCrew,
  repairShip,
  restAtInn,
  setSpeedMultiplier,
  setWaypoint,
  stepSimulation,
  undock,
} from './core/simulation/engine';
import type { GameState, SpeedMultiplier, TravelMode } from './core/types';
import { type CameraState, VintageChartRenderer } from './render/mapRenderer';
import { SailingHud } from './ui/hud/SailingHud';
import { FleetLedgerModal } from './ui/modal/FleetLedgerModal';
import { SettingsModal } from './ui/modal/SettingsModal';
import { PortModal } from './ui/port/PortModal';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState()
  );
  const [showLedger, setShowLedger] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [followFleet, setFollowFleet] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<VintageChartRenderer | null>(null);
  const stateRef = useRef<GameState>(gameState);
  const cameraRef = useRef<CameraState>({
    x: gameState.fleet.pos.x,
    y: gameState.fleet.pos.y,
    zoom: 2.5,
  });
  const followFleetRef = useRef(true);
  const settingsOpenRef = useRef(false);
  const hoveredPortRef = useRef<string | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const dragRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
  }>({ active: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    followFleetRef.current = followFleet;
  }, [followFleet]);

  useEffect(() => {
    settingsOpenRef.current = showSettings;
    if (showSettings) {
      keysRef.current.clear();
    }
  }, [showSettings]);

  const showTempFeedback = useCallback((msg: string | null) => {
    setFeedbackMsg(msg);
  }, []);

  // Keyboard steering + Space pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowLedger((ledgerOpen) => {
          if (ledgerOpen) return false;
          setShowSettings((prev) => !prev);
          return false;
        });
        return;
      }
      if (settingsOpenRef.current) return;
      keysRef.current.add(e.key.toLowerCase());
      if (e.code === 'Space' && !stateRef.current.fleet.dockedPortId) {
        e.preventDefault();
        setGameState((prev) =>
          setSpeedMultiplier(prev, prev.speedMultiplier === 0 ? 1 : 0)
        );
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main animation & simulation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current) {
      rendererRef.current = new VintageChartRenderer();
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!settingsOpenRef.current) {
        const keys = keysRef.current;
        const turn =
          (keys.has('a') || keys.has('arrowleft') ? -1 : 0) +
          (keys.has('d') || keys.has('arrowright') ? 1 : 0);
        const forward = keys.has('w') || keys.has('arrowup');

        const prev = stateRef.current;
        const next = stepSimulation(prev, dt, { turn, forward });
        if (next !== prev) {
          stateRef.current = next;
          uiSyncAccum += dt;
          // Sync React HUD ~12 times/sec or immediately on dock/day/discovery/gameover
          if (
            uiSyncAccum >= 0.08 ||
            next.day !== prev.day ||
            next.fleet.dockedPortId !== prev.fleet.dockedPortId ||
            next.logs.length !== prev.logs.length ||
            next.gameOver !== prev.gameOver
          ) {
            uiSyncAccum = 0;
            setGameState(next);
          }
        }
      }

      // Smoothly follow fleet when enabled (shortest horizontal wrap)
      if (followFleetRef.current) {
        const cam = cameraRef.current;
        const lerp = Math.min(1, dt * 4.5);
        cam.x = wrapX(
          cam.x + wrappedDeltaX(cam.x, stateRef.current.fleet.pos.x) * lerp
        );
        cam.y += (stateRef.current.fleet.pos.y - cam.y) * lerp;
      }

      rendererRef.current!.render(
        ctx,
        window.innerWidth,
        window.innerHeight,
        stateRef.current,
        cameraRef.current,
        dt,
        hoveredPortRef.current
      );

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2 || e.button === 1) {
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      followFleetRef.current = false;
      setFollowFleet(false);
      return;
    }

    if (e.button === 0 && rendererRef.current) {
      const world = rendererRef.current.screenToWorld(
        e.clientX,
        e.clientY,
        window.innerWidth,
        window.innerHeight,
        cameraRef.current
      );
      const clickedPort = rendererRef.current.findPortAtScreen(
        stateRef.current,
        e.clientX,
        e.clientY,
        window.innerWidth,
        window.innerHeight,
        cameraRef.current
      );
      const target = clickedPort ? clickedPort.pos : world;
      setGameState((prev) => {
        const updated = setWaypoint(prev, target);
        stateRef.current = updated;
        return updated;
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = (e.clientX - dragRef.current.lastX) / cameraRef.current.zoom;
      const dy = (e.clientY - dragRef.current.lastY) / cameraRef.current.zoom;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      cameraRef.current.x = wrapX(cameraRef.current.x - dx);
      cameraRef.current.y = Math.max(
        0,
        Math.min(WORLD_HEIGHT, cameraRef.current.y - dy)
      );
      return;
    }

    if (rendererRef.current) {
      const port = rendererRef.current.findPortAtScreen(
        stateRef.current,
        e.clientX,
        e.clientY,
        window.innerWidth,
        window.innerHeight,
        cameraRef.current
      );
      hoveredPortRef.current = port?.id ?? null;
    }
  };

  const handleMouseUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const camera = cameraRef.current;
    const zoom = Math.max(0.35, Math.min(10, camera.zoom * (e.deltaY > 0 ? 0.9 : 1 / 0.9)));
    if (!followFleetRef.current) {
      const delta = 1 / camera.zoom - 1 / zoom;
      camera.x = wrapX(camera.x + (e.clientX - window.innerWidth / 2) * delta);
      camera.y = Math.max(0, Math.min(WORLD_HEIGHT,
        camera.y + (e.clientY - window.innerHeight / 2) * delta));
    }
    camera.zoom = zoom;
  };

  const handleCenterFleet = () => {
    followFleetRef.current = true;
    setFollowFleet(true);
    cameraRef.current.x = wrapX(stateRef.current.fleet.pos.x);
    cameraRef.current.y = stateRef.current.fleet.pos.y;
  };

  const handleToggleFollowFleet = () => {
    setFollowFleet((prev) => {
      const next = !prev;
      followFleetRef.current = next;
      return next;
    });
  };

  const handleResetCamera = () => {
    followFleetRef.current = true;
    setFollowFleet(true);
    cameraRef.current.x = wrapX(stateRef.current.fleet.pos.x);
    cameraRef.current.y = stateRef.current.fleet.pos.y;
    cameraRef.current.zoom = 2.5;
  };

  const handleClearWaypoint = () => {
    setGameState((prev) => {
      const next = clearWaypoint(prev);
      stateRef.current = next;
      return next;
    });
  };

  const handleSetSpeed = (spd: SpeedMultiplier) => {
    setGameState((prev) => {
      const next = setSpeedMultiplier(prev, spd);
      stateRef.current = next;
      return next;
    });
  };

  const handleUndock = (mode: TravelMode) => {
    showTempFeedback(null);
    followFleetRef.current = true;
    setFollowFleet(true);
    setGameState((prev) => {
      const next = undock(prev, mode);
      stateRef.current = next;
      return next;
    });
  };

  const handleDockPort = (portId: string) => {
    showTempFeedback(null);
    setGameState((prev) => {
      const next = dockAtPort(prev, portId);
      stateRef.current = next;
      return next;
    });
  };

  const handleBuyGood = (shipId: string, goodId: string, qty: number) => {
    const portId = stateRef.current.fleet.dockedPortId;
    if (!portId) return;
    const res = buyGood(stateRef.current, portId, shipId, goodId, qty);
    showTempFeedback(res.error ?? null);
    if (!res.error) {
      stateRef.current = res.state;
      setGameState(res.state);
    }
  };

  const handleSellGood = (shipId: string, goodId: string, qty: number) => {
    const portId = stateRef.current.fleet.dockedPortId;
    if (!portId) return;
    const res = sellGood(stateRef.current, portId, shipId, goodId, qty);
    showTempFeedback(res.error ?? null);
    if (!res.error) {
      stateRef.current = res.state;
      setGameState(res.state);
    }
  };

  const handleBuySupply = (
    shipId: string,
    type: 'water' | 'food',
    amount: number
  ) => {
    const res = buySupply(stateRef.current, shipId, type, amount);
    showTempFeedback(res.error ?? null);
    if (!res.error) {
      stateRef.current = res.state;
      setGameState(res.state);
    }
  };

  const handleHireCrew = (shipId: string, count: number) => {
    const res = hireCrew(stateRef.current, shipId, count);
    showTempFeedback(res.error ?? null);
    if (!res.error) {
      stateRef.current = res.state;
      setGameState(res.state);
    }
  };

  const handleRepairShip = (shipId: string) => {
    const res = repairShip(stateRef.current, shipId);
    showTempFeedback(res.error ?? null);
    if (!res.error) {
      stateRef.current = res.state;
      setGameState(res.state);
    }
  };

  const handleRestAtInn = (days: number) => {
    const next = restAtInn(stateRef.current, days);
    if (next === stateRef.current) {
      showTempFeedback('金幣不足，無法投宿旅館。');
      return;
    }
    showTempFeedback(`在旅館休整了 ${days} 天，士氣回升！`);
    stateRef.current = next;
    setGameState(next);
  };

  const handleLoadState = (loaded: GameState) => {
    stateRef.current = loaded;
    cameraRef.current.x = wrapX(loaded.fleet.pos.x);
    cameraRef.current.y = loaded.fleet.pos.y;
    setGameState(loaded);
  };

  const handleRestart = () => {
    const fresh = createInitialGameState();
    cameraRef.current.zoom = 2.5;
    followFleetRef.current = true;
    setFollowFleet(true);
    setShowSettings(false);
    setShowLedger(false);
    handleLoadState(fresh);
    showTempFeedback(null);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1b1510]">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className="block h-full w-full cursor-crosshair"
      />

      <SailingHud
        state={gameState}
        onSetSpeed={handleSetSpeed}
        onCenterFleet={handleCenterFleet}
        onOpenLedger={() => setShowLedger(true)}
        onOpenSettings={() => setShowSettings(true)}
        onDockPort={handleDockPort}
      />

      {gameState.fleet.dockedPortId && !gameState.gameOver && (
        <PortModal
          state={gameState}
          onUndock={handleUndock}
          onBuyGood={handleBuyGood}
          onSellGood={handleSellGood}
          onBuySupply={handleBuySupply}
          onHireCrew={handleHireCrew}
          onRepairShip={handleRepairShip}
          onRestAtInn={handleRestAtInn}
          onLoadState={handleLoadState}
          feedbackMsg={feedbackMsg}
        />
      )}

      {showLedger && (
        <FleetLedgerModal
          state={gameState}
          onClose={() => setShowLedger(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          state={gameState}
          followFleet={followFleet}
          onToggleFollowFleet={handleToggleFollowFleet}
          onResetCamera={handleResetCamera}
          onClearWaypoint={handleClearWaypoint}
          onLoadState={handleLoadState}
          onRestart={handleRestart}
          onClose={() => setShowSettings(false)}
        />
      )}

      {gameState.gameOver && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#140d07]/75 p-4">
          <div className="parchment-panel max-w-md rounded-xl p-6 text-center">
            <div className="font-display text-xs tracking-widest text-[#9b351e]">
              VOYAGE ENDED
            </div>
            <h2 className="mt-1 text-2xl font-bold text-[#2b1d12]">
              航程終結
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4f3820]">
              {gameState.gameOverReason}
            </p>
            <button
              onClick={handleRestart}
              className="wax-btn mt-5 rounded-lg px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              重新啟航
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
