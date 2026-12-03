import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { OutcomeModal } from './components/OutcomeModal';
import { TitleScreen } from './components/TitleScreen';
import { ColonyFlowEngine } from './game/engine';
import { CAMPAIGN_LEVELS, generateSkirmishLevel } from './game/levels';
import { sound } from './game/sound';
import type {
  Difficulty,
  GamePhase,
  HudSnapshot,
  LevelBlueprint,
  LevelProgress,
} from './game/types';

const PROGRESS_KEY = 'colony_flow_progress_v1';

function loadProgress(): LevelProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { completedIds: [], bestTimes: {} };
    const parsed = JSON.parse(raw) as Partial<LevelProgress>;
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
    };
  } catch {
    return { completedIds: [], bestTimes: {} };
  }
}

function saveProgress(prog: LevelProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
  } catch {
    // Ignore storage quota errors
  }
}

const INITIAL_HUD: HudSnapshot = {
  playerNodes: 1,
  enemyNodes: 1,
  neutralNodes: 3,
  playerPop: 32,
  enemyPop: 24,
  totalPop: 56,
  elapsedSec: 0,
  activeStreams: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ColonyFlowEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [progress, setProgress] = useState<LevelProgress>(() => loadProgress());
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const p = loadProgress();
    const firstIncomplete = CAMPAIGN_LEVELS.findIndex((l) => !p.completedIds.includes(l.id));
    return firstIncomplete === -1 ? 0 : firstIncomplete;
  });
  const [activeLevel, setActiveLevel] = useState<LevelBlueprint>(CAMPAIGN_LEVELS[0]);
  const [isSkirmish, setIsSkirmish] = useState(false);
  const [skirmishDifficulty, setSkirmishDifficulty] = useState<Difficulty>('tactical');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);

  const activeLevelRef = useRef(activeLevel);
  activeLevelRef.current = activeLevel;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const handleOutcome = useCallback((outcome: 'VICTORY' | 'GAME_OVER', elapsedSec: number) => {
    if (outcome === 'VICTORY') {
      const lvl = activeLevelRef.current;
      if (lvl.sectorNumber <= 9) {
        setProgress((prev) => {
          const completedIds = prev.completedIds.includes(lvl.id)
            ? prev.completedIds
            : [...prev.completedIds, lvl.id];
          const prevBest = prev.bestTimes[lvl.id];
          const bestTimes = {
            ...prev.bestTimes,
            [lvl.id]: prevBest !== undefined ? Math.min(prevBest, elapsedSec) : elapsedSec,
          };
          const next = { completedIds, bestTimes };
          saveProgress(next);
          return next;
        });
      }
    }
    setPhase(outcome);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ColonyFlowEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOutcome: handleOutcome,
    });
    engineRef.current = engine;
    engine.loadLevel(CAMPAIGN_LEVELS[0], true);
    engine.startLoop();

    const handleResize = () => engine.resize();
    const handleBlur = () => {
      engine.clearPointerState();
      if (phaseRef.current === 'PLAYING') {
        engine.setPaused(true);
        setPhase('PAUSED');
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('blur', handleBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleOutcome]);

  const startCampaignSector = useCallback((index: number) => {
    sound.unlock();
    sound.playClick();
    const clampedIdx = Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, index));
    const lvl = CAMPAIGN_LEVELS[clampedIdx];
    setCurrentIndex(clampedIdx);
    setIsSkirmish(false);
    setActiveLevel(lvl);
    setPhase('PLAYING');
    engineRef.current?.loadLevel(lvl, false);
  }, []);

  const startSkirmish = useCallback((difficulty: Difficulty) => {
    sound.unlock();
    sound.playClick();
    const lvl = generateSkirmishLevel(difficulty);
    setIsSkirmish(true);
    setSkirmishDifficulty(difficulty);
    setActiveLevel(lvl);
    setPhase('PLAYING');
    engineRef.current?.loadLevel(lvl, false);
  }, []);

  const handleRestart = useCallback(() => {
    sound.unlock();
    sound.playClick();
    if (isSkirmish) {
      const fresh = generateSkirmishLevel(skirmishDifficulty);
      setActiveLevel(fresh);
      setPhase('PLAYING');
      engineRef.current?.loadLevel(fresh, false);
    } else {
      setPhase('PLAYING');
      engineRef.current?.loadLevel(activeLevelRef.current, false);
    }
  }, [isSkirmish, skirmishDifficulty]);

  const handleNextSector = useCallback(() => {
    if (!isSkirmish && currentIndex + 1 < CAMPAIGN_LEVELS.length) {
      startCampaignSector(currentIndex + 1);
    }
  }, [currentIndex, isSkirmish, startCampaignSector]);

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
    setPhase('TITLE_MENU');
    engineRef.current?.loadLevel(CAMPAIGN_LEVELS[0], true);
  }, []);

  const handleCutAll = useCallback(() => {
    sound.unlock();
    engineRef.current?.severAllPlayerStreams();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING') {
          handlePause();
        } else if (phaseRef.current === 'PAUSED') {
          handleResume();
        }
      } else if ((e.key === 'Enter' || e.key === ' ') && phaseRef.current === 'TITLE_MENU') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          startCampaignSector(currentIndex);
        }
      } else if (e.key.toLowerCase() === 'r' && phaseRef.current !== 'TITLE_MENU') {
        handleRestart();
      } else if (e.key.toLowerCase() === 'c' && phaseRef.current === 'PLAYING') {
        handleCutAll();
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, handleCutAll, handlePause, handleRestart, handleResume, handleToggleMute, startCampaignSector]);

  // Android hardware back button support via Capacitor
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listenerPromise = CapApp.addListener('backButton', () => {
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
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#080d11]">
      {/* Isolated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          engineRef.current?.handlePointerDown(e.clientX, e.clientY, e.pointerId);
        }}
        onPointerMove={(e) => {
          engineRef.current?.handlePointerMove(e.clientX, e.clientY, e.pointerId);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          engineRef.current?.handlePointerUp(e.clientX, e.clientY, e.pointerId);
        }}
        onPointerCancel={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          engineRef.current?.clearPointerState();
        }}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            progress={progress}
            selectedSectorIndex={currentIndex}
            muted={muted}
            onToggleMute={handleToggleMute}
            onStartCampaign={startCampaignSector}
            onStartSkirmish={startSkirmish}
          />
        </div>
      )}

      {phase !== 'TITLE_MENU' && (
        <GameHud
          level={activeLevel}
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onCutAll={handleCutAll}
        />
      )}

      {(phase === 'PAUSED' || phase === 'VICTORY' || phase === 'GAME_OVER') && (
        <OutcomeModal
          phase={phase}
          level={activeLevel}
          hud={hud}
          hasNextSector={!isSkirmish && currentIndex + 1 < CAMPAIGN_LEVELS.length}
          onResume={handleResume}
          onRestart={handleRestart}
          onNextSector={handleNextSector}
          onTitleMenu={handleTitleMenu}
        />
      )}
    </main>
  );
}
