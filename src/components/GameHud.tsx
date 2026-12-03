import { Pause, Scissors, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, LevelBlueprint } from '../game/types';

interface GameHudProps {
  level: LevelBlueprint;
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onCutAll: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud({
  level,
  hud,
  muted,
  onToggleMute,
  onPause,
  onCutAll,
}: GameHudProps) {
  const playerPct = Math.round((hud.playerPop / Math.max(1, hud.totalPop)) * 100);

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between z-10">
      {/* Top Perimeter Bar */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-2.5 sm:pt-3">
        {/* Left: Sector Title */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0b1319]/92 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
          <div className="hidden sm:block px-3 py-2 rounded-xl bg-[#0b1319]/92 border border-slate-800">
            <div className="text-xs font-display font-semibold text-white whitespace-nowrap leading-tight">
              {level.sectorNumber <= 9 ? `Sector ${level.sectorNumber} · ${level.name}` : level.name}
            </div>
          </div>
        </div>

        {/* Center: Dominance Ratio Meter (never hue-only: explicit Emerald vs Rival counts) */}
        <div className="flex-1 max-w-xs sm:max-w-sm px-3 py-2 rounded-xl bg-[#0b1319]/92 border border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-1">
            <span className="text-emerald-400 font-bold">
              You {hud.playerPop} ({hud.playerNodes})
            </span>
            <span className="text-rose-400 font-bold">
              Rival {hud.enemyPop} ({hud.enemyNodes})
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-rose-500/80 overflow-hidden">
            <div
              className="h-full w-full bg-emerald-400 transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, playerPct / 100))})` }}
            />
          </div>
        </div>

        {/* Right: Timer & Mute */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="px-3 py-2.5 rounded-xl bg-[#0b1319]/92 border border-slate-800 text-xs font-mono-tabular text-slate-200 whitespace-nowrap">
            {formatTimer(hud.elapsedSec)}
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0b1319]/92 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Strip */}
      <div className="flex items-center justify-between gap-3 px-3 sm:px-5 pb-3">
        <div className="px-3 py-2 rounded-xl bg-[#0b1319]/90 border border-slate-800/90 text-xs text-slate-300 truncate max-w-[68%]">
          {level.hint ? level.hint : `${hud.activeStreams} active streams · Drag to connect, swipe to sever`}
        </div>

        <button
          type="button"
          onClick={onCutAll}
          disabled={hud.activeStreams === 0}
          className="pointer-events-auto min-h-[44px] px-4 rounded-xl bg-[#0b1319]/95 border border-slate-700 hover:border-amber-400/70 disabled:opacity-45 disabled:pointer-events-none text-slate-100 text-xs font-display font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Scissors className="w-4 h-4 text-amber-400" />
          <span>Cut All ({hud.activeStreams})</span>
        </button>
      </div>
    </div>
  );
}
