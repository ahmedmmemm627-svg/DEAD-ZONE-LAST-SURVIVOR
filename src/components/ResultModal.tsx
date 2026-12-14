import React from 'react';
import { Home, Play, RotateCcw, Trophy, Skull, Sliders } from 'lucide-react';
import { GameMode, GameScreen, GameSettings, STORY_MISSIONS } from '../game/types';

interface ResultModalProps {
  screen: Exclude<GameScreen, 'menu' | 'playing'>;
  mode: GameMode;
  missionIndex: number;
  settings: GameSettings;
  stats: {
    kills: number;
    headshots: number;
    wave: number;
    accuracy: number;
  };
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onNextMission: () => void;
  onMainMenu: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  screen,
  mode,
  missionIndex,
  settings,
  stats,
  onUpdateSettings,
  onResume,
  onRestart,
  onNextMission,
  onMainMenu,
}) => {
  if (screen === 'exited') {
    return (
      <div className="absolute inset-0 z-30 bg-[#0b0e11]/95 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-stone-900 border border-white/12 rounded-xl p-6 text-center">
          <h2 className="font-display text-xl font-bold text-stone-100 mb-2">تم إنهاء الجلسة</h2>
          <p className="text-sm text-stone-400 mb-5">
            تم حفظ جميع إعداداتك وتقدمك محلياً. يمكنك العودة إلى القائمة الرئيسية في أي وقت.
          </p>
          <button
            onClick={onMainMenu}
            className="w-full min-h-[46px] rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-display font-bold text-sm cursor-pointer"
          >
            العودة إلى القائمة الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const isPause = screen === 'paused';
  const isVictory = screen === 'victory';
  const hasNextMission = isVictory && mode === 'story' && missionIndex < STORY_MISSIONS.length - 1;

  return (
    <div className="absolute inset-0 z-30 bg-[#0b0e11]/82 flex items-center justify-center p-4">
      <div className="w-full max-w-md max-h-full overflow-y-auto tactical-scroll bg-stone-950 border border-white/15 rounded-xl p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-white/10">
          {isPause ? (
            <Play className="w-6 h-6 text-amber-400" />
          ) : isVictory ? (
            <Trophy className="w-7 h-7 text-amber-400" />
          ) : (
            <Skull className="w-7 h-7 text-red-500" />
          )}
          <div>
            <h2 className="font-display text-xl font-bold text-stone-100">
              {isPause ? 'إيقاف مؤقت' : isVictory ? 'تم إنجاز المهمة بنجاح' : 'سقطت في ساحة المعركة'}
            </h2>
            <p className="text-xs text-stone-400">
              {isPause
                ? 'يمكنك استئناف القتال أو العودة إلى القائمة الرئيسية'
                : isVictory
                ? 'أحسنت! تم تأمين المنطقة وتسجيل النتائج'
                : 'أعد المحاولة وحافظ على الاحتماء خلف السواتر'}
            </p>
          </div>
        </div>

        {/* Combat Statistics */}
        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <div className="bg-stone-900/90 border border-white/10 rounded-lg p-3 text-center">
            <div className="text-[11px] text-stone-400">الإصابات</div>
            <div className="font-mono-num text-lg font-bold text-stone-100">{stats.kills}</div>
          </div>
          <div className="bg-stone-900/90 border border-white/10 rounded-lg p-3 text-center">
            <div className="text-[11px] text-stone-400">إصابة الرأس</div>
            <div className="font-mono-num text-lg font-bold text-amber-400">{stats.headshots}</div>
          </div>
          <div className="bg-stone-900/90 border border-white/10 rounded-lg p-3 text-center">
            <div className="text-[11px] text-stone-400">{mode === 'survival' ? 'الموجة' : 'دقة التصويب'}</div>
            <div className="font-mono-num text-lg font-bold text-emerald-400">
              {mode === 'survival' ? stats.wave : `${stats.accuracy}%`}
            </div>
          </div>
        </div>

        {/* Quick In-Game Sensitivity & Firing Controls when Paused */}
        {isPause && (
          <div className="bg-stone-900/75 border border-white/10 rounded-lg p-3.5 mb-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <Sliders className="w-3.5 h-3.5" />
              ضبط الحساسية والتحكم
            </div>

            <label className="block">
              <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
                <span>حساسية الكاميرا</span>
                <span className="font-mono-num text-amber-400 font-bold">{settings.aimSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={settings.aimSensitivity}
                onChange={(e) => onUpdateSettings({ aimSensitivity: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
                <span>حساسية المنظار</span>
                <span className="font-mono-num text-amber-400 font-bold">{settings.adsSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.1}
                value={settings.adsSensitivity}
                onChange={(e) => onUpdateSettings({ adsSensitivity: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-stone-200">إطلاق تلقائي عند العدو</span>
              <button
                onClick={() => onUpdateSettings({ autoFireOnEnemy: !settings.autoFireOnEnemy })}
                className={`min-w-[58px] min-h-[30px] rounded-md px-2 text-[11px] font-bold border cursor-pointer ${
                  settings.autoFireOnEnemy
                    ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                    : 'bg-stone-950 border-white/15 text-stone-400'
                }`}
              >
                {settings.autoFireOnEnemy ? 'مفعّل' : 'معطّل'}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {isPause && (
            <button
              onClick={onResume}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-display font-bold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              استئناف اللعب
            </button>
          )}

          {hasNextMission && (
            <button
              onClick={onNextMission}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-display font-bold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              الانتقال إلى المهمة التالية
            </button>
          )}

          <button
            onClick={onRestart}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-100 font-medium text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            إعادة المحاولة
          </button>

          <button
            onClick={onMainMenu}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-white/10 text-stone-300 font-medium text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};
