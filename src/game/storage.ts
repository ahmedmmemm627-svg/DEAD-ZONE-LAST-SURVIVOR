import { GameSettings, SaveData } from './types';

const STORAGE_KEY = 'deadzone_last_survivor_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'medium',
  shadowsEnabled: true,
  aimSensitivity: 1.0,
  adsSensitivity: 0.7,
  autoFireOnEnemy: true,
  masterVolume: 0.8,
  sfxVolume: 0.9,
  musicVolume: 0.45,
  muted: false,
  touchMode: 'auto',
  selectedSkin: 'desert_ops',
};

export const DEFAULT_SAVE: SaveData = {
  settings: { ...DEFAULT_SETTINGS },
  progress: {
    completedStoryMissions: 0,
    highestSurvivalWave: 0,
    totalKills: 0,
    bestAccuracy: 0,
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      progress: {
        ...DEFAULT_SAVE.progress,
        ...(parsed.progress ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveGameData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}
