import { useEffect, useRef, useState } from 'react';

interface SplashLoaderProps {
  onDone: () => void;
}

export function SplashLoader({ onDone }: SplashLoaderProps) {
  const [progress, setProgress] = useState(12);
  const [fading, setFading] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    let active = true;
    let finished = false;
    const start = performance.now();
    const duration = 900;

    const complete = () => {
      if (!active || finished) return;
      finished = true;
      setProgress(100);
      setFading(true);
      setTimeout(() => {
        if (active) onDoneRef.current();
      }, 200);
    };

    if (document.fonts && document.fonts.ready) {
      void Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);
    }

    let rafId = 0;
    const step = (now: number) => {
      if (!active || finished) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.round(12 + eased * 88));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        complete();
      }
    };
    rafId = requestAnimationFrame(step);

    // Failsafe guarantee even if requestAnimationFrame is throttled
    const failsafeId = setTimeout(complete, 1250);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      clearTimeout(failsafeId);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#1b3a24] flex flex-col items-center justify-center px-6 transition-opacity duration-200 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Loading CubieAnts"
    >
      <div className="mb-5 flex flex-col items-center">
        <div className="w-24 h-24 rounded-3xl bg-[#27572e] border-2 border-emerald-400/40 flex items-center justify-center mb-4 overflow-hidden shadow-lg">
          <img
            src="/pwa-192x192.png"
            alt="CubieAnts mascot"
            className="w-20 h-20 rounded-2xl object-cover"
          />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-white tracking-tight">
          CubieAnts
        </h1>
        <p className="text-xs text-emerald-200/80 mt-1">
          Preparing the garden mosaic
        </p>
      </div>

      <div className="w-full max-w-xs">
        <div className="relative h-3 rounded-full bg-[#112617] border border-emerald-800/60 overflow-hidden">
          <div
            className="h-full w-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-transform duration-100 origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tabular text-emerald-200/75">
          <span>Loading assets</span>
          <span>{progress}%</span>
        </div>
      </div>
    </div>
  );
}
