import { useState } from 'react';
import {
  Compass,
  Crosshair,
  Download,
  Keyboard,
  NavigationOff,
  RotateCcw,
  Save,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  SAVE_SLOTS,
  clearAllSaves,
  deleteSaveSlot,
  exportSaveJson,
  importSaveJson,
  listSaveSlots,
  loadGameFromSlot,
  saveGameToSlot,
} from '../../core/storage/saveSystem';
import type { GameState } from '../../core/types';

interface SettingsModalProps {
  state: GameState;
  followFleet: boolean;
  onToggleFollowFleet: () => void;
  onResetCamera: () => void;
  onClearWaypoint: () => void;
  onLoadState: (nextState: GameState) => void;
  onRestart: () => void;
  onClose: () => void;
}

export function SettingsModal({
  state,
  followFleet,
  onToggleFollowFleet,
  onResetCamera,
  onClearWaypoint,
  onLoadState,
  onRestart,
  onClose,
}: SettingsModalProps) {
  const [saveSlots, setSaveSlots] = useState(() => listSaveSlots());
  const [notice, setNotice] = useState<string | null>(null);
  const [showJsonTools, setShowJsonTools] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [confirmClearSaves, setConfirmClearSaves] = useState(false);

  const hasAnySave = SAVE_SLOTS.some((slotId) => saveSlots[slotId] !== null);

  const handleSaveSlot = (slotId: string) => {
    saveGameToSlot(slotId, state);
    setSaveSlots(listSaveSlots());
    setNotice(`已儲存至 ${slotId.toUpperCase()}！`);
  };

  const handleLoadSlot = (slotId: string) => {
    const loaded = loadGameFromSlot(slotId);
    if (!loaded) {
      setNotice(`無法讀取 ${slotId.toUpperCase()}。`);
      return;
    }
    onLoadState(loaded);
    onClose();
  };

  const handleDeleteSlot = (slotId: string) => {
    deleteSaveSlot(slotId);
    setSaveSlots(listSaveSlots());
    setNotice(`已刪除 ${slotId.toUpperCase()} 存檔。`);
  };

  const handleExport = () => {
    const json = exportSaveJson(state);
    navigator.clipboard?.writeText(json).catch(() => {});
    setJsonText(json);
    setShowJsonTools(true);
    setNotice('已產生存檔 JSON（並嘗試複製到剪貼簿）。');
  };

  const handleImport = () => {
    const parsed = importSaveJson(jsonText);
    if (!parsed) {
      setNotice('JSON 格式無效，無法匯入存檔。');
      return;
    }
    onLoadState(parsed);
    onClose();
  };

  const handleClearAllSaves = () => {
    clearAllSaves();
    setSaveSlots(listSaveSlots());
    setConfirmClearSaves(false);
    setNotice('已清除所有本機存檔槽。');
  };

  const handleResetCameraClick = () => {
    onResetCamera();
    setNotice('已重置視角並將縮放還原為預設值。');
  };

  const handleClearWaypointClick = () => {
    onClearWaypoint();
    setNotice('已清除目前航點。');
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#181009]/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="parchment-panel flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#6b4c2a]/40 bg-[#e6d1a5] px-5 py-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#5c3f21]" />
            <div>
              <h2 className="text-lg font-bold leading-tight text-[#2b1d12]">
                系統設定
              </h2>
              <div className="font-display text-[10px] tracking-widest text-[#6b4c2a]">
                SETTINGS &amp; VOYAGE CONTROLS
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-[#4c341c] hover:bg-[#6b4c2a]/15 cursor-pointer"
            title="關閉設定 (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Notice Banner */}
        {notice && (
          <div className="border-b border-[#6b4c2a]/25 bg-[#f9efd8] px-5 py-1.5 text-xs font-semibold text-[#7d3618]">
            {notice}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Voyage & Camera Controls */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#2b1d12]">
              <Compass className="h-4 w-4 text-[#6b4c2a]" />
              航行與視角
            </h3>

            <div className="parchment-card space-y-2.5 rounded-lg p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#2b1d12]">自動跟隨艦隊</div>
                  <div className="text-[11px] text-[#6b4c2a]">
                    航行時海圖鏡頭自動平滑跟隨艦隊位置（右鍵拖曳會暫時解除）
                  </div>
                </div>
                <button
                  onClick={onToggleFollowFleet}
                  className={`rounded px-3 py-1.5 font-bold transition cursor-pointer ${
                    followFleet
                      ? 'bg-[#3e6454] text-[#fbf3df]'
                      : 'bg-[#6b4c2a]/15 text-[#4c341c] hover:bg-[#6b4c2a]/25'
                  }`}
                >
                  {followFleet ? '已開啟' : '已關閉'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#6b4c2a]/20 pt-2.5">
                <button
                  onClick={handleResetCameraClick}
                  className="brass-btn flex items-center gap-1.5 rounded px-3 py-1.5 font-bold cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  重置視角與縮放
                </button>

                <button
                  onClick={handleClearWaypointClick}
                  disabled={!state.fleet.waypoint}
                  className="brass-btn flex items-center gap-1.5 rounded px-3 py-1.5 font-bold disabled:opacity-40 cursor-pointer"
                >
                  <NavigationOff className="h-3.5 w-3.5" />
                  清除目前航點
                </button>
              </div>
            </div>
          </section>

          {/* Save & Load */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#2b1d12]">
                <Save className="h-4 w-4 text-[#6b4c2a]" />
                存檔與讀檔
              </h3>
              <button
                onClick={() => setShowJsonTools((v) => !v)}
                className="text-[11px] font-bold text-[#6b4c2a] underline hover:text-[#2b1d12] cursor-pointer"
              >
                {showJsonTools ? '隱藏 JSON 備份工具' : 'JSON 匯出／匯入'}
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {SAVE_SLOTS.map((slotId) => {
                const meta = saveSlots[slotId];
                return (
                  <div
                    key={slotId}
                    className="parchment-card flex flex-col justify-between rounded-lg p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-[#5c3f21]">
                          {slotId.toUpperCase()}
                        </span>
                        {meta && (
                          <button
                            onClick={() => handleDeleteSlot(slotId)}
                            className="rounded p-1 text-[#7a5a3a] hover:bg-[#9b2c1a]/15 hover:text-[#9b2c1a] cursor-pointer"
                            title="刪除此存檔"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {meta ? (
                        <div className="mt-1 space-y-0.5 text-[11px] text-[#3a2817]">
                          <div>
                            第 {meta.day} 日 · {meta.portName}
                          </div>
                          <div>
                            {meta.gold.toLocaleString()} G · 海圖{' '}
                            {meta.exploredPct}%
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1.5 italic text-[#7a6042]">
                          空存檔槽
                        </div>
                      )}
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      <button
                        onClick={() => handleSaveSlot(slotId)}
                        className="brass-btn flex flex-1 items-center justify-center gap-1 rounded py-1 font-bold cursor-pointer"
                      >
                        <Save className="h-3 w-3" />
                        存檔
                      </button>
                      <button
                        disabled={!meta}
                        onClick={() => handleLoadSlot(slotId)}
                        className="wax-btn flex flex-1 items-center justify-center gap-1 rounded py-1 font-bold disabled:opacity-35 cursor-pointer"
                      >
                        讀檔
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {showJsonTools && (
              <div className="parchment-card space-y-2 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold">JSON 備份匯出／匯入</span>
                  <div className="flex gap-2">
                    <button
                      onClick={handleExport}
                      className="brass-btn flex items-center gap-1 rounded px-2.5 py-1 font-bold cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      匯出 JSON
                    </button>
                    <button
                      onClick={handleImport}
                      className="wax-btn flex items-center gap-1 rounded px-2.5 py-1 font-bold cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      匯入 JSON
                    </button>
                  </div>
                </div>
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder="貼上存檔 JSON 文字後點擊「匯入 JSON」..."
                  rows={3}
                  className="w-full rounded border border-[#6b4c2a]/40 bg-[#fdf8ea] p-2 font-mono text-[11px] focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* Restart & Reset */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#9b2c1a]">
              <RotateCcw className="h-4 w-4" />
              重新開始與重置
            </h3>

            <div className="parchment-card space-y-3 rounded-lg border-[#9b2c1a]/35 p-3.5">
              {/* Restart Voyage */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#2b1d12]">重新啟航</div>
                  <div className="text-[11px] text-[#6b4c2a]">
                    放棄目前進度（第 {state.day} 日），從里斯本重新展開新航程。
                  </div>
                </div>
                {confirmRestart ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={onRestart}
                      className="wax-btn rounded px-3 py-1.5 font-bold cursor-pointer"
                    >
                      確定重新啟航
                    </button>
                    <button
                      onClick={() => setConfirmRestart(false)}
                      className="rounded border border-[#6b4c2a]/40 px-2.5 py-1.5 font-bold text-[#4c341c] hover:bg-[#6b4c2a]/10 cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setConfirmRestart(true);
                      setConfirmClearSaves(false);
                    }}
                    className="wax-btn flex items-center gap-1.5 rounded px-3 py-1.5 font-bold cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重新啟航
                  </button>
                )}
              </div>

              {/* Clear All Saves */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6b4c2a]/20 pt-3">
                <div>
                  <div className="font-bold text-[#2b1d12]">清除所有存檔</div>
                  <div className="text-[11px] text-[#6b4c2a]">
                    刪除本機瀏覽器中全部 3 個存檔槽資料，不影響目前航程。
                  </div>
                </div>
                {confirmClearSaves ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleClearAllSaves}
                      className="wax-btn rounded px-3 py-1.5 font-bold cursor-pointer"
                    >
                      確定清除
                    </button>
                    <button
                      onClick={() => setConfirmClearSaves(false)}
                      className="rounded border border-[#6b4c2a]/40 px-2.5 py-1.5 font-bold text-[#4c341c] hover:bg-[#6b4c2a]/10 cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={!hasAnySave}
                    onClick={() => {
                      setConfirmClearSaves(true);
                      setConfirmRestart(false);
                    }}
                    className="rounded border border-[#9b2c1a]/50 bg-[#9b2c1a]/10 px-3 py-1.5 font-bold text-[#8a2314] hover:bg-[#9b2c1a]/20 disabled:opacity-40 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Trash2 className="h-3.5 w-3.5" />
                      清除存檔
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Controls Reference */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#2b1d12]">
              <Keyboard className="h-4 w-4 text-[#6b4c2a]" />
              操作說明
            </h3>
            <div className="parchment-card grid grid-cols-1 gap-1.5 rounded-lg p-3 text-[11px] text-[#4f3820] sm:grid-cols-2">
              <div>
                <span className="font-bold text-[#2b1d12]">左鍵點擊：</span>
                設定航點或點擊港口自動前往
              </div>
              <div>
                <span className="font-bold text-[#2b1d12]">右鍵／中鍵拖曳：</span>
                自由平移海圖視角
              </div>
              <div>
                <span className="font-bold text-[#2b1d12]">滑鼠滾輪：</span>
                縮放海圖比例
              </div>
              <div>
                <span className="font-bold text-[#2b1d12]">WASD ／ 方向鍵：</span>
                手動操舵與揚帆前進
              </div>
              <div>
                <span className="font-bold text-[#2b1d12]">Space：</span>
                暫停／繼續航行時間
              </div>
              <div>
                <span className="font-bold text-[#2b1d12]">Esc：</span>
                開啟／關閉系統設定
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#6b4c2a]/30 bg-[#eedbb5] px-5 py-2.5 text-[11px] text-[#5c3f21]">
          <span>開啟設定視窗時航行時間會自動暫停</span>
          <button
            onClick={onClose}
            className="brass-btn rounded px-4 py-1.5 text-xs font-bold cursor-pointer"
          >
            繼續航行
          </button>
        </div>
      </div>
    </div>
  );
}
