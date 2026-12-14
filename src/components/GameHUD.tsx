import React from 'react';
import { Pause, Volume2, VolumeX, Shield, Heart } from 'lucide-react';
import { HudSnapshot, WEAPON_ORDER, WEAPON_SPECS, WeaponId } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onSelectWeapon: (id: WeaponId) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showTouchControls,
  onPause,
  onToggleMute,
  onSelectWeapon,
}) => {
  const spec = WEAPON_SPECS[hud.weaponId];
  const spreadPx = Math.min(24, Math.round(6 * hud.crosshairSpread));
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none">
      {/* Damage Vignette Flash */}
      {hud.damageFlashTimer > 0 && (
        <div
          className="absolute inset-0 pointer-events-none border-[14px] border-red-600/55"
          style={{ opacity: Math.min(1, hud.damageFlashTimer * 3) }}
        />
      )}

      {/* Health Restore Vignette Flash on Kill */}
      {hud.healFlashTimer > 0 && (
        <div
          className="absolute inset-0 pointer-events-none border-[10px] border-emerald-500/45"
          style={{ opacity: Math.min(1, hud.healFlashTimer * 0.9) }}
        />
      )}

      {/* Center Dynamic Tactical Crosshair */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div className="relative w-12 h-12 flex items-center justify-center">
          {/* 4 reticle ticks (hidden when inside first-person scope lens) */}
          {!hud.isAiming && (
            <>
              <span
                className={`absolute w-2.5 h-0.5 shadow-sm transition-colors ${
                  hud.targetUnderCrosshair ? 'bg-red-500' : 'bg-stone-100/90'
                }`}
                style={{ transform: `translateX(${-spreadPx - 5}px)` }}
              />
              <span
                className={`absolute w-2.5 h-0.5 shadow-sm transition-colors ${
                  hud.targetUnderCrosshair ? 'bg-red-500' : 'bg-stone-100/90'
                }`}
                style={{ transform: `translateX(${spreadPx + 5}px)` }}
              />
              <span
                className={`absolute h-2.5 w-0.5 shadow-sm transition-colors ${
                  hud.targetUnderCrosshair ? 'bg-red-500' : 'bg-stone-100/90'
                }`}
                style={{ transform: `translateY(${-spreadPx - 5}px)` }}
              />
              <span
                className={`absolute h-2.5 w-0.5 shadow-sm transition-colors ${
                  hud.targetUnderCrosshair ? 'bg-red-500' : 'bg-stone-100/90'
                }`}
                style={{ transform: `translateY(${spreadPx + 5}px)` }}
              />
              <span
                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                  hud.targetUnderCrosshair ? 'bg-red-500' : 'bg-amber-400'
                }`}
              />
            </>
          )}

          {/* Hitmarker X */}
          {hud.hitMarkerTimer > 0 && (
            <svg width="26" height="26" viewBox="0 0 26 26" className="absolute">
              <path
                d="M5 5L10 10M21 5L16 10M5 21L10 16M21 21L16 16"
                stroke={hud.killMarkerTimer > 0 ? '#ef4444' : '#ffffff'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        {/* Reload progress indicator under crosshair */}
        {hud.reloading && (
          <div className="mt-1 w-24 mx-auto bg-stone-950/85 border border-white/15 rounded px-2 py-1 text-center">
            <div className="text-[10px] font-bold text-amber-400 mb-0.5">جاري التلقيم</div>
            <div className="h-1 w-full bg-stone-800 rounded overflow-hidden">
              <div
                className="h-full bg-amber-500"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {hud.interactionHintAr && (
          <div className="mt-2 bg-amber-600/90 text-stone-950 text-xs font-bold px-3 py-1 rounded">
            {hud.interactionHintAr}
          </div>
        )}

        {hud.healFlashTimer > 0 && (
          <div className="mt-2 flex items-center justify-center gap-1.5 bg-emerald-950/90 border border-emerald-400/70 text-emerald-300 text-xs font-bold px-3 py-1 rounded whitespace-nowrap">
            <Heart className="w-3.5 h-3.5 text-emerald-400 fill-current" />
            <span>استعادة +{hud.lastHealAmount} صحة</span>
          </div>
        )}
      </div>

      {/* Top Row: Objective + Health (Right in RTL) & Radar + Controls (Left in RTL) */}
      <div className="flex items-start justify-between p-3 sm:p-4 gap-3">
        {/* Player Vitals + Current Mission */}
        <div className="flex flex-col gap-2 max-w-[260px] sm:max-w-xs">
          <div className="bg-[#0b0e11]/86 border border-white/12 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-4 text-xs text-stone-300 mb-1.5">
              <span className="flex items-center gap-1.5 font-bold text-stone-100">
                <Heart className="w-3.5 h-3.5 text-red-400 fill-current" />
                الصحة
              </span>
              <div className="flex items-center gap-1.5">
                {hud.healFlashTimer > 0 && (
                  <span className="font-mono-num text-[11px] font-bold text-emerald-400">
                    +{hud.lastHealAmount}
                  </span>
                )}
                <span className="font-mono-num font-bold text-stone-100">
                  {Math.round(healthPct)}%
                </span>
              </div>
            </div>
            <div className="h-2 w-full bg-stone-800 rounded-sm overflow-hidden mb-1.5">
              <div
                className={`h-full transition-all duration-150 ${
                  healthPct > 50 ? 'bg-emerald-500' : healthPct > 25 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${healthPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-stone-400">
              <span className="flex items-center gap-1">
                <Shield className="w-3 h-3 text-sky-400" />
                الدرع <strong className="font-mono-num text-sky-300">{hud.armor}</strong>
              </span>
              <span>{hud.zoneNameAr}</span>
            </div>
          </div>

          <div className="bg-[#0b0e11]/84 border border-white/12 rounded-lg px-3.5 py-2">
            <div className="text-[11px] font-bold text-amber-400 truncate">{hud.missionTitleAr}</div>
            <div className="text-xs text-stone-200 mt-0.5 leading-snug">{hud.objectiveTextAr}</div>
            <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-1 font-mono-num">
              <span>التقدم: {hud.objectiveProgress}/{hud.objectiveTarget}</span>
              {hud.objectiveDistanceMeters !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">المسافة: {hud.objectiveDistanceMeters}م</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>الأعداء: {hud.enemiesAlive}</span>
            </div>
          </div>
        </div>

        {/* Top-Left (in RTL): Radar + Mute + Pause */}
        <div className="flex items-start gap-2.5">
          {/* Mini Tactical Radar */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#0b0e11]/86 border border-white/15 overflow-hidden shrink-0">
            <div className="absolute inset-2 rounded-full border border-white/10" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/10" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-white/10" />
            {/* Player center triangle */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-emerald-400" />
            {/* Blips */}
            {hud.radarBlips.map((b, idx) => (
              <span
                key={idx}
                className={`absolute w-2 h-2 rounded-full -translate-x-1/2 -translate-y-1/2 ${
                  b.type === 'objective'
                    ? 'bg-amber-400'
                    : b.alerted
                    ? 'bg-red-500'
                    : 'bg-red-300/75'
                }`}
                style={{
                  left: `${50 + b.x * 42}%`,
                  top: `${50 + b.z * 42}%`,
                }}
              />
            ))}
          </div>

          <div className="flex flex-col gap-2 pointer-events-auto">
            <button
              onClick={onPause}
              className="w-11 h-11 rounded-lg bg-[#0b0e11]/88 hover:bg-stone-800 border border-white/15 text-stone-100 flex items-center justify-center cursor-pointer"
              aria-label="إيقاف مؤقت"
            >
              <Pause className="w-5 h-5" />
            </button>
            <button
              onClick={onToggleMute}
              className="w-11 h-11 rounded-lg bg-[#0b0e11]/88 hover:bg-stone-800 border border-white/15 text-stone-100 flex items-center justify-center cursor-pointer"
              aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Weapon & Ammo Readout */}
      <div
        className={`absolute pointer-events-auto transition-all ${
          showTouchControls
            ? 'top-3 left-1/2 -translate-x-1/2'
            : 'bottom-4 left-4'
        }`}
      >
        <div className="bg-[#0b0e11]/88 border border-white/12 rounded-lg px-3.5 py-2 flex items-center gap-3">
          <div>
            <div className="text-xs font-bold text-amber-400 whitespace-nowrap">{spec.nameAr}</div>
            <div className="flex items-baseline gap-1 font-mono-num">
              <span className="text-lg sm:text-xl font-bold text-stone-100">{hud.ammoInMag}</span>
              <span className="text-xs text-stone-400">/ {hud.ammoReserve}</span>
            </div>
          </div>

          {!showTouchControls && (
            <div className="flex items-center gap-1 border-r border-white/10 pr-2.5">
              {WEAPON_ORDER.map((wid, i) => (
                <button
                  key={wid}
                  onClick={() => onSelectWeapon(wid)}
                  className={`px-2 py-1 rounded text-[11px] font-mono-num font-bold cursor-pointer ${
                    hud.weaponId === wid
                      ? 'bg-amber-600 text-stone-950'
                      : 'bg-stone-900 text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {i + 1}·{WEAPON_SPECS[wid].shortAr}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
