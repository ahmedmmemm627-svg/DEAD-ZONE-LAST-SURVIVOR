/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { ResultModal } from './components/ResultModal';
import { ScopeOverlay } from './components/ScopeOverlay';
import { TouchControls } from './components/TouchControls';
import { DeadZoneEngine } from './game/engine';
import { isTouchDevice, loadSaveData, saveGameData } from './game/storage';
import { GameMode, GameScreen, GameSettings, HudSnapshot, SaveData, WeaponId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 150,
  maxHealth: 150,
  armor: 75,
  stamina: 100,
  weaponId: 'assault',
  ammoInMag: 30,
  ammoReserve: 180,
  reloading: false,
  reloadProgress: 0,
  isAiming: false,
  isCrouching: false,
  isSprinting: false,
  score: 0,
  kills: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  wave: 1,
  enemiesAlive: 0,
  missionIndex: 0,
  missionTitleAr: '',
  objectiveTextAr: '',
  objectiveProgress: 0,
  objectiveTarget: 1,
  objectiveDistanceMeters: null,
  hitMarkerTimer: 0,
  killMarkerTimer: 0,
  damageFlashTimer: 0,
  healFlashTimer: 0,
  lastHealAmount: 0,
  crosshairSpread: 1,
  targetUnderCrosshair: false,
  zoneNameAr: 'المنطقة العسكرية',
  interactionHintAr: null,
  radarBlips: [],
  elapsedSeconds: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DeadZoneEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [selectedMode, setSelectedMode] = useState<GameMode>('story');
  const [selectedMission, setSelectedMission] = useState<number>(0);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [resultStats, setResultStats] = useState({ kills: 0, headshots: 0, wave: 1, accuracy: 0 });
  const [contextLost, setContextLost] = useState(false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const detectedTouch = useMemo(() => isTouchDevice(), []);
  const showTouchControls =
    saveData.settings.touchMode === 'always' ||
    (saveData.settings.touchMode === 'auto' && detectedTouch);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
      window.setTimeout(() => engineRef.current?.forceResize(), 60);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new DeadZoneEngine(container, saveRef.current.settings, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPauseRequest: () => {
        setScreen((prev) => {
          if (prev === 'playing') {
            engine.setScreen('paused');
            return 'paused';
          }
          if (prev === 'paused') {
            engine.setScreen('playing');
            return 'playing';
          }
          return prev;
        });
      },
      onMissionResult: (outcome, stats) => {
        setResultStats({
          kills: stats.kills,
          headshots: stats.headshots,
          wave: stats.wave,
          accuracy: stats.accuracy,
        });
        setSaveData((prev) => {
          const next: SaveData = {
            ...prev,
            progress: {
              completedStoryMissions: Math.max(prev.progress.completedStoryMissions, stats.missionCompleted),
              highestSurvivalWave: Math.max(prev.progress.highestSurvivalWave, stats.wave),
              totalKills: prev.progress.totalKills + stats.kills,
              bestAccuracy: Math.max(prev.progress.bestAccuracy, stats.accuracy),
            },
          };
          saveGameData(next);
          return next;
        });
        setScreen(outcome);
      },
    });

    engineRef.current = engine;

    const canvas = container.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSaveData((prev) => {
      const next: SaveData = {
        ...prev,
        settings: { ...prev.settings, ...partial },
      };
      saveGameData(next);
      engineRef.current?.applySettings(next.settings);
      return next;
    });
  }, []);

  const handleSelectMode = useCallback((mode: GameMode, missionIdx?: number) => {
    setSelectedMode(mode);
    if (missionIdx !== undefined) setSelectedMission(missionIdx);
  }, []);

  const handleStartGame = useCallback(() => {
    try {
      const orientation = window.screen.orientation as { lock?: (o: string) => Promise<void> } | undefined;
      void orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock not supported in this browser
    }
    setScreen('playing');
    engineRef.current?.startSession(selectedMode, selectedMission);
  }, [selectedMode, selectedMission]);

  const handlePause = useCallback(() => {
    setResultStats({
      kills: hud.kills,
      headshots: hud.headshots,
      wave: hud.wave,
      accuracy: hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0,
    });
    engineRef.current?.setScreen('paused');
    setScreen('paused');
  }, [hud]);

  const handleResume = useCallback(() => {
    engineRef.current?.setScreen('playing');
    setScreen('playing');
  }, []);

  const handleNextMission = useCallback(() => {
    const nextIdx = Math.min(2, selectedMission + 1);
    setSelectedMission(nextIdx);
    setScreen('playing');
    engineRef.current?.startSession('story', nextIdx);
  }, [selectedMission]);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.setCharacterPreview(false);
    engineRef.current?.setScreen('menu');
    setScreen('menu');
  }, []);

  const handleExitGame = useCallback(() => {
    engineRef.current?.setScreen('exited');
    setScreen('exited');
  }, []);

  const handleToggleMute = useCallback(() => {
    handleUpdateSettings({ muted: !saveRef.current.settings.muted });
  }, [handleUpdateSettings]);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.switchWeapon(id);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e11]">
      <div
        className="overflow-hidden bg-[#0b0e11]"
        style={
          isPortrait
            ? {
                position: 'fixed',
                top: 0,
                left: '100vw',
                width: '100dvh',
                height: '100dvw',
                transform: 'rotate(90deg)',
                transformOrigin: 'top left',
              }
            : {
                position: 'fixed',
                inset: 0,
                width: '100%',
                height: '100%',
              }
        }
      >
        {/* Isolated Full-Bleed WebGL Viewport */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {contextLost && (
          <div className="absolute inset-0 z-50 bg-[#0b0e11] flex items-center justify-center p-6 text-center">
            <div className="max-w-sm bg-stone-900 border border-white/15 rounded-xl p-6">
              <h2 className="font-display text-lg font-bold text-stone-100 mb-2">جاري استعادة العرض الثلاثي الأبعاد</h2>
              <p className="text-sm text-stone-400">تم تعليق سياق الرسومات مؤقتاً من قِبل النظام.</p>
            </div>
          </div>
        )}

        {screen === 'menu' && (
          <MainMenu
            settings={saveData.settings}
            progress={saveData.progress}
            selectedMode={selectedMode}
            selectedMission={selectedMission}
            onSelectMode={handleSelectMode}
            onUpdateSettings={handleUpdateSettings}
            onStartGame={handleStartGame}
            onExitGame={handleExitGame}
            onCharacterPreviewChange={(active) => engineRef.current?.setCharacterPreview(active)}
          />
        )}

        {screen === 'playing' && (
          <>
            {hud.isAiming && (
              <ScopeOverlay
                weaponId={hud.weaponId}
                targetUnderCrosshair={hud.targetUnderCrosshair}
              />
            )}
            <GameHUD
              hud={hud}
              muted={saveData.settings.muted}
              showTouchControls={showTouchControls}
              onPause={handlePause}
              onToggleMute={handleToggleMute}
              onSelectWeapon={handleSelectWeapon}
            />
            {showTouchControls && (
              <TouchControls
                isAiming={hud.isAiming}
                isCrouching={hud.isCrouching}
                isRotatedLandscape={isPortrait}
                onMoveVector={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
                onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
                onFireChange={(firing) => engineRef.current?.setTouchFire(firing)}
                onToggleAim={() => engineRef.current?.toggleTouchAim()}
                onReload={() => engineRef.current?.triggerReload()}
                onJump={() => engineRef.current?.triggerJump()}
                onCrouch={() => engineRef.current?.toggleCrouch()}
                onSwitchWeapon={() => engineRef.current?.switchWeapon()}
              />
            )}
          </>
        )}

        {(screen === 'paused' || screen === 'victory' || screen === 'gameover' || screen === 'exited') && (
          <ResultModal
            screen={screen}
            mode={selectedMode}
            missionIndex={selectedMission}
            settings={saveData.settings}
            stats={resultStats}
            onUpdateSettings={handleUpdateSettings}
            onResume={handleResume}
            onRestart={handleStartGame}
            onNextMission={handleNextMission}
            onMainMenu={handleMainMenu}
          />
        )}
      </div>
    </div>
  );
}
