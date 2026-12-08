import { Check, Grid2X2, Lock, Play, Shuffle, Sparkles, Star, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { FREE_LEVEL_COUNT, isLevelFree } from '../game/purchases';
import { PUZZLE_LEVELS } from '../game/levels';
import type { LevelProgress, PixelLevelBlueprint } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  progress: LevelProgress;
  selectedLevelIndex: number;
  fullUnlocked: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onStartLevel: (index: number) => void;
  onStartEndless: () => void;
  onOpenUnlock: () => void;
}

const FEATURE_ART_SRC = '/src/assets/images/colony_flow_feature_art_1796398724862.jpg';

export function TitleScreen({
  progress,
  selectedLevelIndex,
  fullUnlocked,
  muted,
  onToggleMute,
  onStartLevel,
  onStartEndless,
  onOpenUnlock,
}: TitleScreenProps) {
  const [showLevels, setShowLevels] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [imgError, setImgError] = useState(false);

  const nextLevel: PixelLevelBlueprint =
    PUZZLE_LEVELS[selectedLevelIndex] ?? PUZZLE_LEVELS[0];
  const nextIsLocked = !fullUnlocked && !isLevelFree(nextLevel.levelNumber);
  const completedCount = progress.completedIds.length;
  const totalStars = Object.values(progress.bestStars).reduce((a, b) => a + b, 0);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#1b3a24] text-slate-100 flex flex-col justify-between">
      {/* Sunlit garden key-art backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        {!imgError && (
          <img
            src={FEATURE_ART_SRC}
            alt="Cartoon worker ants carrying colorful pixel blocks in a sunny garden"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-[72%_center] sm:object-center"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(16,40,22,0.95) 0%, rgba(16,40,22,0.86) 44%, rgba(16,40,22,0.28) 78%, rgba(16,40,22,0.38) 100%)',
          }}
        />
        <div
          className="absolute inset-0 sm:hidden"
          style={{
            background:
              'linear-gradient(0deg, rgba(16,40,22,0.96) 24%, rgba(16,40,22,0.68) 60%, rgba(16,40,22,0.32) 100%)',
          }}
        />
      </div>

      {/* Top utility bar */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-safe-title">
        <div className="flex items-center gap-2 text-xs text-emerald-100/85 font-mono-tabular">
          <span>
            Levels {completedCount}/{PUZZLE_LEVELS.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Stars {totalStars}/{PUZZLE_LEVELS.length * 3}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#152e1b]/95 border border-emerald-700/60 text-emerald-50 hover:border-emerald-400 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main Title Lockup & Actions */}
      <div className="relative z-10 flex-1 flex items-end sm:items-center px-5 sm:px-10 pb-8 sm:pb-0">
        <div className="w-full max-w-lg">
          {/* App Icon + Title */}
          <div className="flex items-center gap-3.5 mb-4">
            <img
              src="/pwa-192x192.png"
              alt="CubieAnts icon"
              className="w-14 h-14 rounded-2xl border-2 border-emerald-300/60 shadow-md shrink-0"
            />
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
              CubieAnts
            </h1>
          </div>

          <p className="text-emerald-50/90 text-sm sm:text-base leading-relaxed max-w-md mb-6">
            Tap ant boxes to send cheerful worker ants marching around the garden board, carrying away matching pixel blocks without filling all five slots.
          </p>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <button
              type="button"
              onClick={() => onStartLevel(selectedLevelIndex)}
              className="min-h-[50px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display font-extrabold text-base flex items-center gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border-b-4 border-amber-600"
            >
              {nextIsLocked ? (
                <Lock className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>
                {nextIsLocked
                  ? `Unlock Level ${nextLevel.levelNumber}`
                  : completedCount > 0
                    ? `Play Level ${nextLevel.levelNumber}`
                    : 'Play Now'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowLevels(true)}
              className="min-h-[50px] px-4 py-3 rounded-2xl bg-[#183820]/95 hover:bg-[#214b2b] border border-emerald-600/60 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Grid2X2 className="w-4 h-4 text-emerald-300" />
              <span>Levels</span>
            </button>

            <button
              type="button"
              onClick={onStartEndless}
              className="min-h-[50px] px-4 py-3 rounded-2xl bg-[#183820]/95 hover:bg-[#214b2b] border border-emerald-600/60 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-4 h-4 text-amber-300" />
              <span>Endless</span>
              {!fullUnlocked && <Lock className="w-3.5 h-3.5 text-amber-300" />}
            </button>

            {!fullUnlocked && (
              <button
                type="button"
                onClick={onOpenUnlock}
                className="min-h-[50px] px-4 py-3 rounded-2xl bg-emerald-900/80 hover:bg-emerald-800 border border-amber-400/50 text-amber-200 font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Unlock All</span>
              </button>
            )}
          </div>

          <p className="text-xs text-emerald-100/75 font-medium tracking-wide">
            Levels 1–{FREE_LEVEL_COUNT} Free <span aria-hidden="true">·</span> Keep 5 Slots Open <span aria-hidden="true">·</span> Ad-Free
          </p>
        </div>
      </div>

      {/* Bottom footer line */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pb-safe-footer text-xs text-emerald-100/70">
        <span className="hidden sm:inline">
          {fullUnlocked
            ? `Full Colony Unlocked · Up Next: Level ${nextLevel.levelNumber}`
            : `Up Next: Level ${nextLevel.levelNumber} · ${nextLevel.name}`}
        </span>
        <button
          type="button"
          onClick={() => setShowPrivacy(true)}
          className="hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer py-1"
        >
          Privacy Policy
        </button>
      </div>

      {/* Level Select Modal */}
      {showLevels && (
        <div
          className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select Level"
        >
          <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-[#152d1b] border border-emerald-800/80 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-emerald-800/70">
              <div>
                <h2 className="font-display text-lg font-bold text-white">Garden Levels</h2>
                <p className="text-xs text-emerald-200/75">
                  {completedCount} of {PUZZLE_LEVELS.length} mosaics cleared
                  {!fullUnlocked && ` · Levels 1–${FREE_LEVEL_COUNT} Free`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLevels(false)}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PUZZLE_LEVELS.map((lvl, idx) => {
                const done = progress.completedIds.includes(lvl.id);
                const stars = progress.bestStars[lvl.id] ?? 0;
                const locked = !fullUnlocked && !isLevelFree(lvl.levelNumber);

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      setShowLevels(false);
                      onStartLevel(idx);
                    }}
                    className={`min-h-[78px] text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      locked
                        ? 'bg-[#172f1d] hover:bg-[#1e3d26] border-emerald-900/80 hover:border-amber-400/60'
                        : 'bg-[#1d3b24] hover:bg-[#254b2e] border-emerald-800/70 hover:border-amber-400/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-emerald-200/75 font-mono-tabular mb-0.5">
                        <span>Level {String(lvl.levelNumber).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{locked ? 'Full Game' : `${lvl.totalBlocks} blocks`}</span>
                      </div>
                      <div className="font-display font-semibold text-white text-sm truncate">
                        {lvl.name}
                      </div>
                      <div className="flex items-center gap-1 mt-1.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-emerald-900/80 fill-emerald-950/50'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {locked ? (
                      <span className="w-7 h-7 rounded-lg bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                        <Lock className="w-4 h-4" />
                      </span>
                    ) : (
                      done && (
                        <span className="w-6 h-6 rounded-md bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-4 h-4" />
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div
          className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#152d1b] border border-emerald-800/80 p-6">
            <h2 className="font-display text-lg font-bold text-white mb-2">Privacy Policy</h2>
            <p className="text-sm text-emerald-50/90 leading-relaxed mb-3">
              CubieAnts works offline and does not collect, track, or share personal data with third parties.
            </p>
            <p className="text-sm text-emerald-100/75 leading-relaxed mb-5">
              Puzzle progress and optional one-time Full Colony Unlock status are saved locally on your device. Any optional purchase is processed securely by Google Play or Apple App Store behind a parent check, with zero ads or personal tracking.
            </p>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="min-h-[44px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
