import React, { useState } from 'react';
import {
  Crosshair,
  Gamepad2,
  LogOut,
  Monitor,
  Play,
  Shield,
  Sliders,
  UserCheck,
  Volume2,
  VolumeX,
  ChevronRight,
} from 'lucide-react';
import {
  GameMode,
  GameProgress,
  GameSettings,
  GraphicsQuality,
  SkinId,
  SOLDIER_SKINS,
  STORY_MISSIONS,
  TouchMode,
} from '../game/types';

type MenuTab = 'home' | 'modes' | 'character' | 'graphics' | 'audio';

interface MainMenuProps {
  settings: GameSettings;
  progress: GameProgress;
  selectedMode: GameMode;
  selectedMission: number;
  onSelectMode: (mode: GameMode, missionIdx?: number) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onStartGame: () => void;
  onExitGame: () => void;
  onCharacterPreviewChange: (active: boolean) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  progress,
  selectedMode,
  selectedMission,
  onSelectMode,
  onUpdateSettings,
  onStartGame,
  onExitGame,
  onCharacterPreviewChange,
}) => {
  const [tab, setTab] = useState<MenuTab>('home');

  const switchTab = (next: MenuTab) => {
    setTab(next);
    onCharacterPreviewChange(next === 'character');
  };

  const modeTitleAr =
    selectedMode === 'story'
      ? `نمط القصة · ${STORY_MISSIONS[selectedMission]?.titleAr ?? ''}`
      : selectedMode === 'survival'
      ? 'نمط البقاء · مواجهة الموجات'
      : selectedMode === 'sniper'
      ? 'نمط القناص · برج المراقبة العالي'
      : 'النمط الحر · الاستكشاف والتدريب';

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-6 pointer-events-none">
      {/* Top Header Strip */}
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3 bg-[#0b0e11]/88 border border-white/10 px-3.5 py-2 rounded-lg">
          <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="32" height="32" rx="4" stroke="#d97706" strokeWidth="1.8" />
            <circle cx="18" cy="18" r="8" stroke="#f5f5f4" strokeWidth="1.5" />
            <path d="M18 5V11M18 25V31M5 18H11M25 18H31" stroke="#d97706" strokeWidth="1.8" />
            <circle cx="18" cy="18" r="2.2" fill="#ef4444" />
          </svg>
          <div>
            <h1 className="font-display text-base sm:text-xl font-extrabold tracking-wide text-stone-100 leading-tight">
              DEAD ZONE: LAST SURVIVOR
            </h1>
            <p className="text-[11px] sm:text-xs text-amber-400 font-medium">
              المنطقة الميتة: الناجي الأخير
            </p>
          </div>
        </div>

        {/* Career Summary (clean unboxed text) */}
        <div className="hidden md:flex items-center gap-3 bg-[#0b0e11]/85 border border-white/10 px-4 py-2 rounded-lg text-xs text-stone-300">
          <span>مهام القصة المنجزة: <strong className="font-mono-num text-amber-400">{progress.completedStoryMissions}/3</strong></span>
          <span aria-hidden="true">·</span>
          <span>أعلى موجة بقاء: <strong className="font-mono-num text-stone-100">{progress.highestSurvivalWave}</strong></span>
          <span aria-hidden="true">·</span>
          <span>إجمالي الإصابات: <strong className="font-mono-num text-stone-100">{progress.totalKills}</strong></span>
        </div>
      </div>

      {/* Center/Right Menu Panel */}
      <div className="flex-1 min-h-0 flex items-center justify-start my-2 overflow-hidden">
        {tab === 'home' && (
          <div className="w-full max-w-sm max-h-full overflow-y-auto tactical-scroll bg-[#0b0e11]/90 border border-white/12 rounded-xl p-3.5 sm:p-5 flex flex-col gap-2 pointer-events-auto">
            <div className="mb-1 pb-2.5 border-b border-white/10">
              <div className="text-xs text-stone-400 mb-0.5">النمط المحدد حالياً</div>
              <div className="text-sm font-bold text-amber-400 truncate">{modeTitleAr}</div>
            </div>

            <button
              onClick={onStartGame}
              className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-lg bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-stone-950 font-display font-bold text-base transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Play className="w-5 h-5 fill-current" />
                بدء اللعبة
              </span>
              <span className="text-xs font-medium opacity-80">انطلق الآن</span>
            </button>

            <button
              onClick={() => switchTab('modes')}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-900/95 hover:bg-stone-800 border border-white/10 text-stone-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Gamepad2 className="w-4 h-4 text-amber-400" />
                اختيار نمط اللعب
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400 rotate-180" />
            </button>

            <button
              onClick={() => switchTab('character')}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-900/95 hover:bg-stone-800 border border-white/10 text-stone-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-amber-400" />
                اختيار الشخصية والمظهر
              </span>
              <span className="text-xs text-stone-400">{SOLDIER_SKINS[settings.selectedSkin].nameAr}</span>
            </button>

            <button
              onClick={() => switchTab('graphics')}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-900/95 hover:bg-stone-800 border border-white/10 text-stone-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-amber-400" />
                إعدادات الرسومات
              </span>
              <ChevronRight className="w-4 h-4 text-stone-400 rotate-180" />
            </button>

            <button
              onClick={() => switchTab('audio')}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-900/95 hover:bg-stone-800 border border-white/10 text-stone-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Sliders className="w-4 h-4 text-amber-400" />
                إعدادات الحساسية والصوت والتحكم
              </span>
              <span className="text-xs font-mono-num text-stone-400">{settings.aimSensitivity.toFixed(1)}x</span>
            </button>

            <button
              onClick={onExitGame}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-stone-950/90 hover:bg-red-950/70 border border-white/10 text-stone-300 hover:text-red-200 font-medium text-sm transition-colors mt-1 cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <LogOut className="w-4 h-4" />
                الخروج
              </span>
            </button>
          </div>
        )}

        {tab === 'modes' && (
          <div className="w-full max-w-lg max-h-full overflow-y-auto tactical-scroll bg-[#0b0e11]/92 border border-white/12 rounded-xl p-4 sm:p-5 flex flex-col gap-3 pointer-events-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold text-stone-100">اختيار نمط اللعب</h2>
              <button
                onClick={() => switchTab('home')}
                className="px-3 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 cursor-pointer"
              >
                رجوع
              </button>
            </div>

            {/* Story Mode */}
            <div className={`p-3.5 rounded-lg border ${selectedMode === 'story' ? 'bg-amber-950/25 border-amber-500/60' : 'bg-stone-900/80 border-white/10'}`}>
              <div className="flex items-center justify-between mb-2">
                <button
                  onClick={() => onSelectMode('story', selectedMission)}
                  className="font-display font-bold text-base text-stone-100 flex items-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-amber-400" />
                  نمط القصة (Story Mode)
                </button>
                <span className="text-xs text-stone-400">3 مهام تكتيكية</span>
              </div>
              <div className="grid gap-2">
                {STORY_MISSIONS.map((m, idx) => {
                  const active = selectedMode === 'story' && selectedMission === idx;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onSelectMode('story', idx)}
                      className={`text-right p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-600/20 border-amber-400 text-stone-100'
                          : 'bg-stone-950/70 border-white/10 text-stone-300 hover:bg-stone-800/80'
                      }`}
                    >
                      <div className="text-sm font-bold">{m.titleAr}</div>
                      <div className="text-xs text-stone-400 mt-0.5 leading-relaxed">{m.briefingAr}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Survival Mode */}
            <button
              onClick={() => onSelectMode('survival')}
              className={`text-right p-3.5 rounded-lg border transition-colors cursor-pointer ${
                selectedMode === 'survival'
                  ? 'bg-amber-950/25 border-amber-500/60 text-stone-100'
                  : 'bg-stone-900/80 border-white/10 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-red-400" />
                  نمط البقاء (Survival Mode)
                </span>
                <span className="text-xs font-mono-num text-stone-400">أعلى موجة: {progress.highestSurvivalWave}</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                واجه موجات متصاعدة من قوات العدو مع تعزيزات واستعادة الصحة بين الموجات.
              </p>
            </button>

            {/* Sniper Mode */}
            <button
              onClick={() => onSelectMode('sniper')}
              className={`text-right p-3.5 rounded-lg border transition-colors cursor-pointer ${
                selectedMode === 'sniper'
                  ? 'bg-amber-950/25 border-amber-500/60 text-stone-100'
                  : 'bg-stone-900/80 border-white/10 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-amber-400" />
                  نمط القناص (Sniper Mode)
                </span>
                <span className="text-xs text-amber-400">برج عالٍ · دقة عالية</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                تتمركز فوق برج عالٍ وتصوّب على الأعداء شخصاً شخصاً؛ إذا مرّت الرصاصة بجانب العدو يكشفون موقعك ويقتلونك فوراً.
              </p>
            </button>

            {/* Free Mode */}
            <button
              onClick={() => onSelectMode('free')}
              className={`text-right p-3.5 rounded-lg border transition-colors cursor-pointer ${
                selectedMode === 'free'
                  ? 'bg-amber-950/25 border-amber-500/60 text-stone-100'
                  : 'bg-stone-900/80 border-white/10 text-stone-300 hover:bg-stone-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-400" />
                  النمط الحر (Free Mode)
                </span>
                <span className="text-xs text-emerald-400">ذخيرة غير محدودة</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                استكشف القاعدة العسكرية والمبنى الإداري والمستودع بحرية وتدرب على الأسلحة والأهداف.
              </p>
            </button>

            <button
              onClick={onStartGame}
              className="w-full min-h-[46px] rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-display font-bold text-sm cursor-pointer"
            >
              بدء اللعب بالنمط المحدد
            </button>
          </div>
        )}

        {tab === 'character' && (
          <div className="w-full max-w-sm max-h-full overflow-y-auto tactical-scroll bg-[#0b0e11]/92 border border-white/12 rounded-xl p-4 sm:p-5 flex flex-col gap-3 pointer-events-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold text-stone-100">اختيار الشخصية والملابس</h2>
              <button
                onClick={() => switchTab('home')}
                className="px-3 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 cursor-pointer"
              >
                رجوع
              </button>
            </div>
            <p className="text-xs text-stone-400">
              تُحدَّث الملابس والتجهيزات التكتيكية مباشرة على المجسّم الثلاثي الأبعاد أمامك.
            </p>
            <div className="grid gap-2.5">
              {(Object.keys(SOLDIER_SKINS) as SkinId[]).map((skinId) => {
                const skin = SOLDIER_SKINS[skinId];
                const active = settings.selectedSkin === skinId;
                return (
                  <button
                    key={skinId}
                    onClick={() => onUpdateSettings({ selectedSkin: skinId })}
                    className={`flex items-center justify-between p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-600/20 border-amber-400 text-stone-100'
                        : 'bg-stone-900/80 border-white/10 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{skin.nameAr}</div>
                      <div className="text-xs text-stone-400">{skin.subtitleAr}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="w-5 h-5 rounded border border-white/25"
                        style={{ backgroundColor: skin.swatchHex }}
                      />
                      <span
                        className="w-3 h-5 rounded border border-white/25"
                        style={{ backgroundColor: skin.accentHex }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => switchTab('home')}
              className="w-full min-h-[44px] mt-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-display font-bold text-sm cursor-pointer"
            >
              اعتماد المظهر
            </button>
          </div>
        )}

        {tab === 'graphics' && (
          <div className="w-full max-w-sm max-h-full overflow-y-auto tactical-scroll bg-[#0b0e11]/92 border border-white/12 rounded-xl p-4 sm:p-5 flex flex-col gap-4 pointer-events-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold text-stone-100">إعدادات الرسومات والأداء</h2>
              <button
                onClick={() => switchTab('home')}
                className="px-3 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 cursor-pointer"
              >
                رجوع
              </button>
            </div>

            <div>
              <div className="text-xs font-medium text-stone-300 mb-2">جودة الرسومات (محسّنة لهواتف أندرويد)</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['low', 'منخفضة'],
                    ['medium', 'متوسطة'],
                    ['high', 'عالية'],
                  ] as [GraphicsQuality, string][]
                ).map(([q, label]) => (
                  <button
                    key={q}
                    onClick={() => onUpdateSettings({ graphicsQuality: q })}
                    className={`min-h-[42px] rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-600 text-stone-950 border-amber-400'
                        : 'bg-stone-900 text-stone-300 border-white/10 hover:bg-stone-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-t border-white/10">
              <div>
                <div className="text-sm font-medium text-stone-200">الظلال الديناميكية</div>
                <div className="text-xs text-stone-400">إيقافها يرفع معدل الإطارات على الأجهزة المتوسطة</div>
              </div>
              <button
                onClick={() => onUpdateSettings({ shadowsEnabled: !settings.shadowsEnabled })}
                className={`min-w-[68px] min-h-[38px] rounded-lg px-3 text-xs font-bold border cursor-pointer ${
                  settings.shadowsEnabled
                    ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                    : 'bg-stone-900 border-white/15 text-stone-400'
                }`}
              >
                {settings.shadowsEnabled ? 'مفعّلة' : 'معطّلة'}
              </button>
            </div>
          </div>
        )}

        {tab === 'audio' && (
          <div className="w-full max-w-sm max-h-full overflow-y-auto tactical-scroll bg-[#0b0e11]/92 border border-white/12 rounded-xl p-4 sm:p-5 flex flex-col gap-3.5 pointer-events-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-bold text-stone-100">إعدادات الحساسية والصوت والتحكم</h2>
              <button
                onClick={() => switchTab('home')}
                className="px-3 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-xs text-stone-200 cursor-pointer"
              >
                رجوع
              </button>
            </div>

            {/* Sensitivity & Firing Settings */}
            <div className="flex flex-col gap-3 pb-3 border-b border-white/10">
              <label className="block">
                <div className="flex justify-between text-xs text-stone-300 mb-1">
                  <span>حساسية الكاميرا والتصويب</span>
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
                <div className="flex justify-between text-xs text-stone-300 mb-1">
                  <span>حساسية التصويب بالمنظار</span>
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

              <div className="flex items-center justify-between gap-2 pt-1">
                <div>
                  <div className="text-xs font-medium text-stone-200">الإطلاق التلقائي عند العدو</div>
                  <div className="text-[11px] text-stone-400">يطلق السلاح تلقائياً عند توجيه المؤشر على العدو</div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ autoFireOnEnemy: !settings.autoFireOnEnemy })}
                  className={`min-w-[64px] min-h-[34px] rounded-lg px-2.5 text-xs font-bold border cursor-pointer shrink-0 ${
                    settings.autoFireOnEnemy
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                      : 'bg-stone-900 border-white/15 text-stone-400'
                  }`}
                >
                  {settings.autoFireOnEnemy ? 'مفعّل' : 'معطّل'}
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs text-stone-300 mb-2">أزرار التحكم باللمس</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['auto', 'تلقائي'],
                    ['always', 'دائماً'],
                    ['off', 'إيقاف'],
                  ] as [TouchMode, string][]
                ).map(([tm, label]) => (
                  <button
                    key={tm}
                    onClick={() => onUpdateSettings({ touchMode: tm })}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold cursor-pointer ${
                      settings.touchMode === tm
                        ? 'bg-amber-600 text-stone-950 border-amber-400'
                        : 'bg-stone-900 text-stone-300 border-white/10'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-sm text-stone-200">كتم جميع الأصوات</span>
              <button
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                  settings.muted
                    ? 'bg-red-950/60 border-red-500 text-red-200'
                    : 'bg-stone-900 border-white/15 text-stone-200'
                }`}
              >
                {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {settings.muted ? 'مكتوم' : 'يعمل'}
              </button>
            </div>

            <label className="block">
              <div className="flex justify-between text-xs text-stone-300 mb-1">
                <span>مستوى الصوت العام</span>
                <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-stone-300 mb-1">
                <span>المؤثرات الصوتية والأسلحة</span>
                <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-stone-300 mb-1">
                <span>الموسيقى التوترية</span>
                <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        )}
      </div>

      {/* Bottom single-line control hint */}
      <div className="flex items-center justify-between text-xs text-stone-300 bg-[#0b0e11]/82 border border-white/10 px-4 py-2 rounded-lg pointer-events-auto">
        <span>التحكم: لمس الشاشة وعصا الحركة للهاتف · أو WASD للحركة والفأرة للتصويب والإطلاق · Q لتبديل السلاح · R للتلقيم</span>
      </div>
    </div>
  );
};
