import { Play, Shuffle, Map as MapIcon, Volume2, VolumeX, Check } from 'lucide-react';
import { CAMPAIGN_LEVELS } from '../game/levels';
import type { Difficulty, LevelBlueprint, LevelProgress } from '../game/types';
import { useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  progress: LevelProgress;
  selectedSectorIndex: number;
  muted: boolean;
  onToggleMute: () => void;
  onStartCampaign: (index: number) => void;
  onStartSkirmish: (difficulty: Difficulty) => void;
}

const KEY_ART_SRC = '/src/assets/images/colony_flow_keyart_1796317927600.jpg';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TitleScreen({
  progress,
  selectedSectorIndex,
  muted,
  onToggleMute,
  onStartCampaign,
  onStartSkirmish,
}: TitleScreenProps) {
  const [showSectors, setShowSectors] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [skirmishDifficulty, setSkirmishDifficulty] = useState<Difficulty>('tactical');
  const [imgError, setImgError] = useState(false);

  const nextLevel: LevelBlueprint = CAMPAIGN_LEVELS[selectedSectorIndex] ?? CAMPAIGN_LEVELS[0];
  const completedCount = progress.completedIds.length;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#080d11] text-slate-100 flex flex-col justify-between">
      {/* Key-art backdrop with CSS gradient fallback */}
      <div className="absolute inset-0 pointer-events-none">
        {!imgError && (
          <img
            src={KEY_ART_SRC}
            alt="Bioluminescent colony flow network"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-[75%_center] sm:object-center opacity-80"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,13,17,0.96) 0%, rgba(8,13,17,0.88) 42%, rgba(8,13,17,0.42) 78%, rgba(8,13,17,0.65) 100%)',
          }}
        />
        <div
          className="absolute inset-0 sm:hidden"
          style={{
            background:
              'linear-gradient(0deg, rgba(8,13,17,0.96) 15%, rgba(8,13,17,0.72) 55%, rgba(8,13,17,0.45) 100%)',
          }}
        />
      </div>

      {/* Top minimal utility bar */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5 sm:pt-7">
        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono-tabular">
          <span>Campaign {completedCount}/{CAMPAIGN_LEVELS.length}</span>
          <span aria-hidden="true">·</span>
          <span>Touch &amp; Mouse Ready</span>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0d161e] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main Title Content over calm negative space */}
      <div className="relative z-10 flex-1 flex items-end sm:items-center px-5 sm:px-10 pb-8 sm:pb-0">
        <div className="w-full max-w-lg">
          {/* Bespoke inline SVG Title Lockup */}
          <div className="flex items-center gap-3.5 mb-4">
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="13" cy="24" r="7" fill="#064e3b" stroke="#34d399" strokeWidth="2.5" />
              <circle cx="35" cy="13" r="6" fill="#064e3b" stroke="#10b981" strokeWidth="2" />
              <circle cx="35" cy="35" r="6" fill="#881337" stroke="#fb7185" strokeWidth="2" />
              <path
                d="M19 21 Q25 14 29 14"
                stroke="#34d399"
                strokeWidth="2.2"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
              <path
                d="M19 27 Q25 34 29 34"
                stroke="#fb7185"
                strokeWidth="2.2"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
              <circle cx="13" cy="24" r="2.5" fill="#6ee7b7" />
            </svg>
            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
                Colony Flow
              </h1>
            </div>
          </div>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-md mb-6">
            Channel living spore streams between colonies, sever overextended conduits, and outmaneuver rival hives.
          </p>

          {/* Primary Action & Secondary Selectors */}
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <button
              type="button"
              onClick={() => onStartCampaign(selectedSectorIndex)}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-display font-bold text-base flex items-center gap-2.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {completedCount > 0 ? `Play Sector ${nextLevel.sectorNumber}` : 'Start Game'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSectors(true)}
              className="min-h-[48px] px-4 py-3 rounded-xl bg-[#0e171f] hover:bg-[#14222e] border border-slate-700/80 text-slate-200 font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapIcon className="w-4 h-4 text-emerald-400" />
              <span>Sectors</span>
            </button>

            <button
              type="button"
              onClick={() => onStartSkirmish(skirmishDifficulty)}
              className="min-h-[48px] px-4 py-3 rounded-xl bg-[#0e171f] hover:bg-[#14222e] border border-slate-700/80 text-slate-200 font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-4 h-4 text-amber-400" />
              <span>Skirmish</span>
            </button>
          </div>

          {/* Flat Single-Line Control Hint */}
          <p className="text-xs text-slate-400 font-medium tracking-wide">
            Drag Node to Connect <span aria-hidden="true">·</span> Swipe Stream to Sever <span aria-hidden="true">·</span> Esc Pause
          </p>
        </div>
      </div>

      {/* Bottom quiet spacer on desktop + privacy trigger */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pb-4 sm:pb-6 text-xs text-slate-500">
        <span className="hidden sm:inline">Active Sector {nextLevel.sectorNumber}: {nextLevel.name}</span>
        <button
          type="button"
          onClick={() => setShowPrivacy(true)}
          className="hover:text-slate-300 underline-offset-4 hover:underline transition-colors cursor-pointer py-1"
        >
          Privacy Policy
        </button>
      </div>

      {/* Sector Selection Modal */}
      {showSectors && (
        <div
          className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select Sector"
        >
          <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-[#0b1319] border border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
              <div>
                <h2 className="font-display text-lg font-bold text-white">Campaign Sectors</h2>
                <p className="text-xs text-slate-400">
                  {completedCount} of {CAMPAIGN_LEVELS.length} cleared
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSectors(false)}
                className="min-h-[44px] px-4 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CAMPAIGN_LEVELS.map((lvl, idx) => {
                  const done = progress.completedIds.includes(lvl.id);
                  const best = progress.bestTimes[lvl.id];
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        setShowSectors(false);
                        onStartCampaign(idx);
                      }}
                      className="min-h-[76px] text-left p-3.5 rounded-xl bg-[#101b24] hover:bg-[#152430] border border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono-tabular mb-0.5">
                          <span>Sector {String(lvl.sectorNumber).padStart(2, '0')}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{lvl.difficulty}</span>
                          {best !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400">{formatTime(best)}</span>
                            </>
                          )}
                        </div>
                        <div className="font-display font-semibold text-white text-sm truncate">
                          {lvl.name}
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">{lvl.subtitle}</div>
                      </div>
                      {done && (
                        <span className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Skirmish Generator Controls */}
              <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-display font-semibold text-sm text-white">
                    Procedural Skirmish
                  </div>
                  <div className="text-xs text-slate-400">
                    Generate a fresh symmetric or tri-hive arena
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center p-1 rounded-lg bg-[#080d11] border border-slate-800">
                    {(['chill', 'tactical', 'apex'] as Difficulty[]).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setSkirmishDifficulty(diff)}
                        className={`min-h-[36px] px-3 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                          skirmishDifficulty === diff
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSectors(false);
                      onStartSkirmish(skirmishDifficulty);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs whitespace-nowrap cursor-pointer"
                  >
                    Launch
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div
          className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0b1319] border border-slate-800 p-6">
            <h2 className="font-display text-lg font-bold text-white mb-2">Privacy Policy</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-3">
              Colony Flow operates offline and does not collect, track, or share personal data with third parties.
            </p>
            <p className="text-sm text-slate-400 leading-relaxed mb-5">
              Sector progress and best times are saved locally on your device. No account, analytics, or special permissions are used.
            </p>
            <div className="flex items-center justify-between gap-3">
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-400 hover:underline"
              >
                Open standalone page
              </a>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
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
