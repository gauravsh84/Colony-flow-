import { Lightbulb, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { PixelLevelBlueprint, PuzzleHudSnapshot } from '../game/types';

interface GameHudProps {
  level: PixelLevelBlueprint;
  hud: PuzzleHudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onHint: () => void;
}

export function GameHud({
  level,
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onHint,
}: GameHudProps) {
  const pct = hud.totalBlocks > 0 ? hud.clearedBlocks / hud.totalBlocks : 0;

  return (
    <header className="w-full shrink-0 px-3 sm:px-5 pt-safe-hud pb-2 flex items-center justify-between gap-2 bg-[#16311d] border-b border-emerald-900/80">
      {/* Left: Pause & Level Label */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPause}
          aria-label="Pause game"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#204529] border border-emerald-700/60 text-white hover:border-emerald-400 transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
        <div className="hidden sm:block">
          <div className="text-xs font-display font-bold text-white leading-tight whitespace-nowrap">
            {level.levelNumber <= 9 ? `Level ${level.levelNumber} · ${level.name}` : level.name}
          </div>
          <div className="text-[11px] text-emerald-200/75 font-mono-tabular">
            {hud.movesUsed} moves
          </div>
        </div>
      </div>

      {/* Center: Block Clear Progress */}
      <div className="flex-1 max-w-xs sm:max-w-sm px-3 py-1.5 rounded-xl bg-[#102415] border border-emerald-800/70">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-1">
          <span className="text-lime-300 font-bold">
            Cleared {hud.clearedBlocks}/{hud.totalBlocks}
          </span>
          <span className="text-emerald-100/80">
            {hud.remainingBlocks} left
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-emerald-950 overflow-hidden">
          <div
            className="h-full w-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-transform duration-150 origin-left"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct))})` }}
          />
        </div>
      </div>

      {/* Right: Hint, Restart, Mute */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onHint}
          aria-label="Show safe move hint"
          title="Hint (H)"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#204529] border border-emerald-700/60 text-amber-300 hover:text-amber-200 hover:border-amber-400 transition-colors cursor-pointer"
        >
          <Lightbulb className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRestart}
          aria-label="Restart level"
          title="Restart (R)"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#204529] border border-emerald-700/60 text-white hover:border-emerald-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#204529] border border-emerald-700/60 text-white hover:border-emerald-400 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
