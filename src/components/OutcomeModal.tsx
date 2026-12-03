import { ArrowRight, Home, Play, RotateCcw } from 'lucide-react';
import type { GamePhase, HudSnapshot, LevelBlueprint } from '../game/types';

interface OutcomeModalProps {
  phase: Extract<GamePhase, 'PAUSED' | 'VICTORY' | 'GAME_OVER'>;
  level: LevelBlueprint;
  hud: HudSnapshot;
  hasNextSector: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextSector: () => void;
  onTitleMenu: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function OutcomeModal({
  phase,
  level,
  hud,
  hasNextSector,
  onResume,
  onRestart,
  onNextSector,
  onTitleMenu,
}: OutcomeModalProps) {
  const title =
    phase === 'VICTORY'
      ? 'Sector Cleared'
      : phase === 'GAME_OVER'
        ? 'Colony Overrun'
        : 'Paused';

  const subtitle =
    phase === 'VICTORY'
      ? `All rival hives neutralized in ${level.name}.`
      : phase === 'GAME_OVER'
        ? `Your biomass reserves fell in ${level.name}.`
        : `${level.sectorNumber <= 9 ? `Sector ${level.sectorNumber}: ` : ''}${level.name}`;

  return (
    <div
      className="fixed inset-0 z-30 bg-[#060a0e]/82 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#0c141b] border border-slate-800 p-6 text-center">
        <div
          className={`text-xs font-mono-tabular tracking-wide mb-1 ${
            phase === 'VICTORY'
              ? 'text-emerald-400'
              : phase === 'GAME_OVER'
                ? 'text-rose-400'
                : 'text-slate-400'
          }`}
        >
          {phase === 'VICTORY' ? 'Victory' : phase === 'GAME_OVER' ? 'Defeat' : 'Tactical Hold'}
        </div>

        <h2 className="font-display text-2xl font-bold text-white mb-1">{title}</h2>
        <p className="text-sm text-slate-400 mb-5">{subtitle}</p>

        {/* Clean Unboxed Metrics Strip */}
        <div className="flex items-center justify-center gap-4 py-3 mb-6 border-y border-slate-800/80 text-xs font-mono-tabular text-slate-300">
          <div>
            <div className="text-slate-500">Time</div>
            <div className="text-sm font-bold text-white mt-0.5">{formatTimer(hud.elapsedSec)}</div>
          </div>
          <span className="text-slate-700" aria-hidden="true">/</span>
          <div>
            <div className="text-slate-500">Colonies</div>
            <div className="text-sm font-bold text-emerald-400 mt-0.5">{hud.playerNodes}</div>
          </div>
          <span className="text-slate-700" aria-hidden="true">/</span>
          <div>
            <div className="text-slate-500">Biomass</div>
            <div className="text-sm font-bold text-white mt-0.5">{hud.playerPop}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {phase === 'PAUSED' && (
            <button
              type="button"
              onClick={onResume}
              className="min-h-[48px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>
          )}

          {phase === 'VICTORY' && hasNextSector && (
            <button
              type="button"
              onClick={onNextSector}
              className="min-h-[48px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Next Sector</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className={`min-h-[48px] w-full rounded-xl font-display font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              phase === 'GAME_OVER' || (phase === 'VICTORY' && !hasNextSector)
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold'
                : 'bg-[#121e28] hover:bg-[#182734] border border-slate-700 text-slate-200'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{phase === 'VICTORY' ? 'Play Again' : 'Retry Sector'}</span>
          </button>

          <button
            type="button"
            onClick={onTitleMenu}
            className="min-h-[48px] w-full rounded-xl bg-transparent hover:bg-slate-800/60 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
