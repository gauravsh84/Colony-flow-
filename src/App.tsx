import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { OutcomeModal } from './components/OutcomeModal';
import { PuzzleDock } from './components/PuzzleDock';
import { SplashLoader } from './components/SplashLoader';
import { TitleScreen } from './components/TitleScreen';
import { UnlockModal } from './components/UnlockModal';
import { ColonyPuzzleEngine } from './game/engine';
import { generateEndlessPuzzle, PUZZLE_LEVELS } from './game/levels';
import {
  isLevelFree,
  loadCachedUnlock,
  subscribeNativeEntitlement,
  syncNativeEntitlement,
} from './game/purchases';
import { sound } from './game/sound';
import type {
  GamePhase,
  LevelProgress,
  PixelLevelBlueprint,
  PuzzleHudSnapshot,
} from './game/types';

const PROGRESS_KEY = 'colony_flow_puzzle_progress_v2';

function loadProgress(): LevelProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { completedIds: [], bestMoves: {}, bestStars: {} };
    const parsed = JSON.parse(raw) as Partial<LevelProgress>;
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      bestMoves:
        parsed.bestMoves && typeof parsed.bestMoves === 'object' ? parsed.bestMoves : {},
      bestStars:
        parsed.bestStars && typeof parsed.bestStars === 'object' ? parsed.bestStars : {},
    };
  } catch {
    return { completedIds: [], bestMoves: {}, bestStars: {} };
  }
}

function saveProgress(prog: LevelProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
  } catch {
    // Ignore storage quota errors
  }
}

const INITIAL_HUD: PuzzleHudSnapshot = {
  remainingBlocks: PUZZLE_LEVELS[0].totalBlocks,
  totalBlocks: PUZZLE_LEVELS[0].totalBlocks,
  clearedBlocks: 0,
  slots: [null, null, null, null, null],
  lanes: PUZZLE_LEVELS[0].lanes,
  activeAnts: 0,
  movesUsed: 0,
  isJammed: false,
  starsEarned: 3,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ColonyPuzzleEngine | null>(null);

  const [showSplash, setShowSplash] = useState(true);
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [progress, setProgress] = useState<LevelProgress>(() => loadProgress());
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const p = loadProgress();
    const firstOpen = PUZZLE_LEVELS.findIndex((l) => !p.completedIds.includes(l.id));
    return firstOpen === -1 ? 0 : firstOpen;
  });
  const [activeLevel, setActiveLevel] = useState<PixelLevelBlueprint>(PUZZLE_LEVELS[0]);
  const [isEndless, setIsEndless] = useState(false);
  const [hud, setHud] = useState<PuzzleHudSnapshot>(INITIAL_HUD);
  const [outcomeStars, setOutcomeStars] = useState(3);
  const [hintLane, setHintLane] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [fullUnlocked, setFullUnlocked] = useState<boolean>(() => loadCachedUnlock());
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    { type: 'level'; index: number } | { type: 'endless' } | null
  >(null);

  const activeLevelRef = useRef(activeLevel);
  activeLevelRef.current = activeLevel;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const fullUnlockedRef = useRef(fullUnlocked);
  fullUnlockedRef.current = fullUnlocked;
  const showUnlockModalRef = useRef(showUnlockModal);
  showUnlockModalRef.current = showUnlockModal;

  useEffect(() => {
    void syncNativeEntitlement().then((owned) => {
      setFullUnlocked(owned);
    });
    return subscribeNativeEntitlement(() => {
      setFullUnlocked(true);
    });
  }, []);

  const handleOutcome = useCallback(
    (outcome: 'VICTORY' | 'GAME_OVER', movesUsed: number, starsEarned: number) => {
      setOutcomeStars(starsEarned);
      if (outcome === 'VICTORY') {
        const lvl = activeLevelRef.current;
        if (lvl.levelNumber <= 9) {
          setProgress((prev) => {
            const completedIds = prev.completedIds.includes(lvl.id)
              ? prev.completedIds
              : [...prev.completedIds, lvl.id];
            const prevBest = prev.bestMoves[lvl.id];
            const bestMoves = {
              ...prev.bestMoves,
              [lvl.id]: prevBest !== undefined ? Math.min(prevBest, movesUsed) : movesUsed,
            };
            const prevStars = prev.bestStars[lvl.id] ?? 0;
            const bestStars = {
              ...prev.bestStars,
              [lvl.id]: Math.max(prevStars, starsEarned),
            };
            const next = { completedIds, bestMoves, bestStars };
            saveProgress(next);
            return next;
          });
        }
      }
      setHintLane(null);
      setPhase(outcome);
    },
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ColonyPuzzleEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOutcome: handleOutcome,
    });
    engineRef.current = engine;
    engine.loadLevel(PUZZLE_LEVELS[2], true);
    engine.startLoop();

    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(canvas);

    const handleBlur = () => {
      if (phaseRef.current === 'PLAYING') {
        engine.setPaused(true);
        setPhase('PAUSED');
      }
    };
    window.addEventListener('blur', handleBlur);

    return () => {
      ro.disconnect();
      window.removeEventListener('blur', handleBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleOutcome]);

  const launchCampaignLevel = useCallback((clampedIdx: number) => {
    const lvl = PUZZLE_LEVELS[clampedIdx];
    setCurrentIndex(clampedIdx);
    setIsEndless(false);
    setActiveLevel(lvl);
    setHintLane(null);
    setPhase('PLAYING');
    engineRef.current?.loadLevel(lvl, false);
  }, []);

  const launchEndless = useCallback(() => {
    const lvl = generateEndlessPuzzle();
    setIsEndless(true);
    setActiveLevel(lvl);
    setHintLane(null);
    setPhase('PLAYING');
    engineRef.current?.loadLevel(lvl, false);
  }, []);

  const startCampaignLevel = useCallback(
    (index: number) => {
      sound.unlock();
      sound.playClick();
      const clampedIdx = Math.max(0, Math.min(PUZZLE_LEVELS.length - 1, index));
      const lvl = PUZZLE_LEVELS[clampedIdx];
      if (!fullUnlockedRef.current && !isLevelFree(lvl.levelNumber)) {
        setPendingAction({ type: 'level', index: clampedIdx });
        setShowUnlockModal(true);
        return;
      }
      launchCampaignLevel(clampedIdx);
    },
    [launchCampaignLevel]
  );

  const startEndless = useCallback(() => {
    sound.unlock();
    sound.playClick();
    if (!fullUnlockedRef.current) {
      setPendingAction({ type: 'endless' });
      setShowUnlockModal(true);
      return;
    }
    launchEndless();
  }, [launchEndless]);

  const handleOpenUnlock = useCallback(() => {
    sound.unlock();
    sound.playClick();
    setPendingAction(null);
    setShowUnlockModal(true);
  }, []);

  const handleUnlocked = useCallback(() => {
    setFullUnlocked(true);
    setShowUnlockModal(false);
    const action = pendingAction;
    setPendingAction(null);
    if (action?.type === 'level') {
      launchCampaignLevel(action.index);
    } else if (action?.type === 'endless') {
      launchEndless();
    }
  }, [launchCampaignLevel, launchEndless, pendingAction]);

  const handleRestart = useCallback(() => {
    sound.unlock();
    sound.playClick();
    setHintLane(null);
    if (isEndless) {
      const fresh = generateEndlessPuzzle();
      setActiveLevel(fresh);
      setPhase('PLAYING');
      engineRef.current?.loadLevel(fresh, false);
    } else {
      setPhase('PLAYING');
      engineRef.current?.loadLevel(activeLevelRef.current, false);
    }
  }, [isEndless]);

  const handleNextLevel = useCallback(() => {
    if (!isEndless && currentIndex + 1 < PUZZLE_LEVELS.length) {
      startCampaignLevel(currentIndex + 1);
    }
  }, [currentIndex, isEndless, startCampaignLevel]);

  const handleDeployLane = useCallback((laneIdx: number) => {
    setHintLane(null);
    engineRef.current?.deployLane(laneIdx);
  }, []);

  const handleHint = useCallback(() => {
    sound.unlock();
    sound.playClick();
    const safeLane = engineRef.current?.findSafeHintLane() ?? null;
    setHintLane(safeLane);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      if (!next) {
        sound.unlock();
        sound.playClick();
      }
      return next;
    });
  }, []);

  const handlePause = useCallback(() => {
    sound.playClick();
    engineRef.current?.setPaused(true);
    setPhase('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    sound.playClick();
    engineRef.current?.setPaused(false);
    setPhase('PLAYING');
  }, []);

  const handleTitleMenu = useCallback(() => {
    sound.playClick();
    setHintLane(null);
    setPhase('TITLE_MENU');
    engineRef.current?.loadLevel(PUZZLE_LEVELS[2], true);
  }, []);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSplash) return;
      if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING') handlePause();
        else if (phaseRef.current === 'PAUSED') handleResume();
      } else if ((e.key === 'Enter' || e.key === ' ') && phaseRef.current === 'TITLE_MENU') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          startCampaignLevel(currentIndex);
        }
      } else if (phaseRef.current === 'PLAYING' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        handleDeployLane(idx);
      } else if (e.key.toLowerCase() === 'h' && phaseRef.current === 'PLAYING') {
        handleHint();
      } else if (e.key.toLowerCase() === 'r' && phaseRef.current !== 'TITLE_MENU') {
        handleRestart();
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentIndex,
    handleDeployLane,
    handleHint,
    handlePause,
    handleRestart,
    handleResume,
    handleToggleMute,
    showSplash,
    startCampaignLevel,
  ]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', () => {
      if (showUnlockModalRef.current) {
        setShowUnlockModal(false);
        return;
      }
      if (phaseRef.current === 'PLAYING') {
        handlePause();
      } else if (
        phaseRef.current === 'PAUSED' ||
        phaseRef.current === 'VICTORY' ||
        phaseRef.current === 'GAME_OVER'
      ) {
        handleTitleMenu();
      } else {
        void CapApp.exitApp();
      }
    });
    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [handlePause, handleTitleMenu]);

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#1b3a24] flex flex-col">
      {phase !== 'TITLE_MENU' && (
        <GameHud
          level={activeLevel}
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestart}
          onHint={handleHint}
        />
      )}

      <div className="relative flex-1 min-h-0 w-full">
        <canvas ref={canvasRef} className="block w-full h-full touch-none" />
      </div>

      {phase !== 'TITLE_MENU' && (
        <PuzzleDock
          hud={hud}
          hintLane={hintLane}
          hintText={activeLevel.hint}
          onDeployLane={handleDeployLane}
        />
      )}

      {phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            progress={progress}
            selectedLevelIndex={currentIndex}
            fullUnlocked={fullUnlocked}
            muted={muted}
            onToggleMute={handleToggleMute}
            onStartLevel={startCampaignLevel}
            onStartEndless={startEndless}
            onOpenUnlock={handleOpenUnlock}
          />
        </div>
      )}

      {(phase === 'PAUSED' || phase === 'VICTORY' || phase === 'GAME_OVER') && (
        <OutcomeModal
          phase={phase}
          level={activeLevel}
          hud={hud}
          starsEarned={outcomeStars}
          hasNextLevel={!isEndless && currentIndex + 1 < PUZZLE_LEVELS.length}
          nextLevelLocked={
            !isEndless &&
            currentIndex + 1 < PUZZLE_LEVELS.length &&
            !fullUnlocked &&
            !isLevelFree(PUZZLE_LEVELS[currentIndex + 1].levelNumber)
          }
          onResume={handleResume}
          onRestart={handleRestart}
          onNextLevel={handleNextLevel}
          onTitleMenu={handleTitleMenu}
        />
      )}

      {showUnlockModal && (
        <UnlockModal
          onClose={() => {
            setShowUnlockModal(false);
            setPendingAction(null);
          }}
          onUnlocked={handleUnlocked}
        />
      )}

      {showSplash && <SplashLoader onDone={handleSplashDone} />}
    </main>
  );
}
