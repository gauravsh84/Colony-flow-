import { BLOCK_PALETTE } from '../game/levels';
import type { AntBox, BlockColor, PuzzleHudSnapshot } from '../game/types';

interface PuzzleDockProps {
  hud: PuzzleHudSnapshot;
  hintLane: number | null;
  hintText?: string;
  onDeployLane: (laneIdx: number) => void;
}

function ColorMark({ color }: { color: BlockColor }) {
  const pal = BLOCK_PALETTE[color];
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
      {color === 'coral' && <circle cx="7" cy="7" r="4.5" fill={pal.shadow} />}
      {color === 'amber' && <polygon points="7,1.5 12.5,7 7,12.5 1.5,7" fill={pal.shadow} />}
      {color === 'emerald' && <polygon points="7,2 12.5,11.5 1.5,11.5" fill={pal.shadow} />}
      {color === 'sky' && (
        <circle cx="7" cy="7" r="4" fill="none" stroke={pal.shadow} strokeWidth="2.2" />
      )}
      {color === 'violet' && (
        <path d="M7 2.5 V11.5 M2.5 7 H11.5" stroke={pal.shadow} strokeWidth="2.2" strokeLinecap="round" />
      )}
      {color === 'cream' && (
        <rect x="3" y="3" width="8" height="8" fill="none" stroke={pal.shadow} strokeWidth="2" />
      )}
    </svg>
  );
}

function ActiveSlotCard({ box, index }: { box: AntBox | null; index: number }) {
  if (!box) {
    return (
      <div
        className="h-14 rounded-xl bg-[#2b1a0f] border border-dashed border-[#6d4528] flex items-center justify-center text-xs font-mono-tabular text-[#9e7556]"
        aria-label={`Empty slot ${index + 1}`}
      >
        {index + 1}
      </div>
    );
  }

  const pal = BLOCK_PALETTE[box.color];
  const progressPct = box.total > 0 ? box.remaining / box.total : 0;

  return (
    <div
      className={`h-14 rounded-xl px-1.5 py-1 flex flex-col items-center justify-center relative overflow-hidden border-2 transition-transform duration-150 ${
        box.stalled ? 'border-amber-300' : 'border-white/35'
      }`}
      style={{ backgroundColor: pal.fill }}
      aria-label={`${pal.label} ant slot, ${box.remaining} remaining${box.stalled ? ', waiting' : ''}`}
    >
      <div className="flex items-center gap-1">
        <ColorMark color={box.color} />
        <span className="font-mono-tabular font-bold text-sm text-slate-950 leading-none">
          {box.remaining}
        </span>
      </div>
      <span className="text-[10px] font-bold text-slate-950/80 leading-tight mt-0.5">
        {box.stalled ? 'Wait' : pal.label}
      </span>
      <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/25">
        <div
          className="h-full w-full bg-white/85 transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, progressPct))})` }}
        />
      </div>
    </div>
  );
}

export function PuzzleDock({
  hud,
  hintLane,
  hintText,
  onDeployLane,
}: PuzzleDockProps) {
  const slotsFull = hud.slots.every((s) => s !== null);
  const laneCount = hud.lanes.length;

  return (
    <section
      className="w-full shrink-0 bg-[#3c2414] border-t-4 border-[#6c4226] px-3 sm:px-6 pt-2.5 pb-safe-dock"
      aria-label="Waiting slots and ant box lanes"
    >
      <div className="max-w-xl mx-auto space-y-2.5">
        {/* 5 Active Waiting Slots */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-amber-100/85 mb-1.5 px-0.5 font-medium">
            <span>
              Waiting Slots ({hud.slots.filter((s) => s !== null).length}/5)
            </span>
            <span className="truncate max-w-[62%] text-right text-amber-100/80">
              {hud.isJammed
                ? 'Colony jammed'
                : slotsFull
                  ? 'Slots full — clearing blocks'
                  : hintText ?? 'Tap a front box to send ants'}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {hud.slots.map((slot, idx) => (
              <ActiveSlotCard key={idx} box={slot} index={idx} />
            ))}
          </div>
        </div>

        {/* Queued Supply Lanes */}
        <div
          className={`grid gap-2.5 ${
            laneCount === 3 ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          {hud.lanes.map((lane, laneIdx) => {
            const front = lane[0];
            const behind = lane.slice(1, 3);
            const isHinted = hintLane === laneIdx;

            return (
              <div key={laneIdx} className="flex flex-col items-stretch gap-1">
                {front ? (
                  <button
                    type="button"
                    onClick={() => onDeployLane(laneIdx)}
                    disabled={slotsFull}
                    className={`min-h-[56px] rounded-2xl px-2 py-1.5 flex flex-col items-center justify-center transition-all cursor-pointer active:scale-[0.95] disabled:opacity-45 disabled:cursor-not-allowed border-b-4 shadow-sm ${
                      isHinted
                        ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#3c2414]'
                        : ''
                    }`}
                    style={{
                      backgroundColor: BLOCK_PALETTE[front.color].fill,
                      borderBottomColor: BLOCK_PALETTE[front.color].shadow,
                    }}
                    aria-label={`Send ${BLOCK_PALETTE[front.color].label} ant box with ${front.total} ants from lane ${laneIdx + 1}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <ColorMark color={front.color} />
                      <span className="font-mono-tabular font-extrabold text-base text-slate-950 leading-none">
                        {front.total}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-950/80 mt-0.5 leading-none">
                      {BLOCK_PALETTE[front.color].label}
                    </span>
                  </button>
                ) : (
                  <div className="min-h-[56px] rounded-2xl bg-[#2b1a0f] border border-[#5a371f] flex items-center justify-center text-[11px] text-[#9e7556] font-mono-tabular">
                    Empty
                  </div>
                )}

                <div className="flex items-center justify-center gap-1 min-h-[20px]">
                  {behind.map((upcoming) => (
                    <div
                      key={upcoming.id}
                      className="flex-1 h-5 rounded-md flex items-center justify-center text-[10px] font-mono-tabular font-bold text-slate-950/90 opacity-85"
                      style={{ backgroundColor: BLOCK_PALETTE[upcoming.color].fill }}
                      title={`Next: ${BLOCK_PALETTE[upcoming.color].label} (${upcoming.total})`}
                    >
                      {upcoming.total}
                    </div>
                  ))}
                  {lane.length > 3 && (
                    <span className="text-[10px] font-mono-tabular text-amber-200/70 pl-0.5">
                      +{lane.length - 3}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
