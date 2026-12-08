import { ArrowRight, Home, Lock, Play, RotateCcw, Star } from 'lucide-react';
import type { GamePhase, PixelLevelBlueprint, PuzzleHudSnapshot } from '../game/types';

interface OutcomeModalProps {
  phase: Extract<GamePhase, 'PAUSED' | 'VICTORY' | 'GAME_OVER'>;
  level: PixelLevelBlueprint;
  hud: PuzzleHudSnapshot;
  starsEarned: number;
  hasNextLevel: boolean;
  nextLevelLocked: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onTitleMenu: () => void;
}

export function OutcomeModal({
  phase,
  level,
  hud,
  starsEarned,
  hasNextLevel,
  nextLevelLocked,
  onResume,
  onRestart,
  onNextLevel,
  onTitleMenu,
}: OutcomeModalProps) {
  const title =
    phase === 'VICTORY'
      ? 'Mosaic Cleared!'
      : phase === 'GAME_OVER'
        ? 'Colony Jammed'
        : 'Paused';

  const subtitle =
    phase === 'VICTORY'
      ? nextLevelLocked
        ? `Great teamwork! You finished the free levels—unlock Levels 4–9 & Endless to keep playing.`
        : `Great teamwork! Every block in ${level.name} was carried away.`
      : phase === 'GAME_OVER'
        ? 'All 5 waiting slots filled with colors still buried inside.'
        : `${level.levelNumber <= 9 ? `Level ${level.levelNumber}: ` : ''}${level.name}`;

  return (
    <div
      className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#16301d] border-2 border-emerald-700/80 p-6 text-center shadow-2xl">
        {/* 3-Star Celebration Row */}
        {phase === 'VICTORY' && (
          <div className="flex items-center justify-center gap-2 mb-3">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-9 h-9 transition-transform duration-200 ${
                  s <= starsEarned
                    ? 'text-amber-400 fill-amber-400 scale-110'
                    : 'text-emerald-950 fill-emerald-950/60'
                }`}
              />
            ))}
          </div>
        )}

        <div
          className={`text-xs font-mono-tabular tracking-wide mb-1 ${
            phase === 'VICTORY'
              ? 'text-lime-300'
              : phase === 'GAME_OVER'
                ? 'text-rose-300'
                : 'text-emerald-200/75'
          }`}
        >
          {phase === 'VICTORY' ? 'Complete' : phase === 'GAME_OVER' ? 'Try Again' : 'On Hold'}
        </div>

        <h2 className="font-display text-2xl font-extrabold text-white mb-1">{title}</h2>
        <p className="text-sm text-emerald-100/80 mb-5">{subtitle}</p>

        <div className="flex items-center justify-center gap-4 py-3 mb-6 border-y border-emerald-800/70 text-xs font-mono-tabular text-emerald-100">
          <div>
            <div className="text-emerald-200/60">Cleared</div>
            <div className="text-sm font-bold text-lime-300 mt-0.5">
              {hud.clearedBlocks}/{hud.totalBlocks}
            </div>
          </div>
          <span className="text-emerald-800" aria-hidden="true">/</span>
          <div>
            <div className="text-emerald-200/60">Moves</div>
            <div className="text-sm font-bold text-white mt-0.5">{hud.movesUsed}</div>
          </div>
          <span className="text-emerald-800" aria-hidden="true">/</span>
          <div>
            <div className="text-emerald-200/60">Left</div>
            <div className="text-sm font-bold text-white mt-0.5">{hud.remainingBlocks}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {phase === 'PAUSED' && (
            <button
              type="button"
              onClick={onResume}
              className="min-h-[48px] w-full rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-4 border-amber-600"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>
          )}

          {phase === 'VICTORY' && hasNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="min-h-[48px] w-full rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-4 border-amber-600"
            >
              {nextLevelLocked ? (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Unlock Levels 4–9 &amp; Endless</span>
                </>
              ) : (
                <>
                  <span>Next Level</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className={`min-h-[48px] w-full rounded-2xl font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              phase === 'GAME_OVER' || (phase === 'VICTORY' && !hasNextLevel)
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-b-4 border-amber-600'
                : 'bg-[#1f4428] hover:bg-[#275633] border border-emerald-700/70 text-white'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{phase === 'VICTORY' ? 'Play Again' : 'Retry Level'}</span>
          </button>

          <button
            type="button"
            onClick={onTitleMenu}
            className="min-h-[48px] w-full rounded-2xl bg-transparent hover:bg-emerald-900/50 text-emerald-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
