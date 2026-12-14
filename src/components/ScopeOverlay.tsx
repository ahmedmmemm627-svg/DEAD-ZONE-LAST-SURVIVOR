import React from 'react';
import { WeaponId } from '../game/types';

interface ScopeOverlayProps {
  weaponId: WeaponId;
  targetUnderCrosshair: boolean;
}

const ZOOM_LABELS: Record<WeaponId, string> = {
  sniper: '4.0×',
  assault: '2.0×',
  smg: '1.7×',
  shotgun: '1.5×',
};

export const ScopeOverlay: React.FC<ScopeOverlayProps> = ({ weaponId, targetUnderCrosshair }) => {
  return (
    <div className="absolute inset-0 z-[5] flex items-center justify-center overflow-hidden pointer-events-none select-none">
      {/* Circular Magnified Scope Lens Frame with dark peripheral housing */}
      <div
        className="relative h-[86%] aspect-square rounded-full border-[6px] border-stone-950 ring-2 ring-amber-500/30 shadow-[0_0_0_2000px_rgba(3,5,7,0.95)]"
      >
        {/* Subtle inner optical vignette & bevel */}
        <div className="absolute inset-0 rounded-full border-[10px] border-black/55 shadow-[inset_0_0_48px_rgba(0,0,0,0.85)]" />

        {/* Tactical Mil-Dot Sniper Reticle */}
        <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
          {/* Subtle top-left lens glint */}
          <path
            d="M 42 74 A 66 66 0 0 1 92 34"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Outer thick stadia posts (Left, Right, Bottom) */}
          <line x1="0" y1="100" x2="54" y2="100" stroke="#090b0e" strokeWidth="2.6" />
          <line x1="146" y1="100" x2="200" y2="100" stroke="#090b0e" strokeWidth="2.6" />
          <line x1="100" y1="146" x2="100" y2="200" stroke="#090b0e" strokeWidth="2.6" />
          <line x1="100" y1="0" x2="100" y2="50" stroke="#090b0e" strokeWidth="1.4" />

          {/* Fine inner crosshairs */}
          <line x1="54" y1="100" x2="146" y2="100" stroke="rgba(12,15,20,0.85)" strokeWidth="0.85" />
          <line x1="100" y1="50" x2="100" y2="146" stroke="rgba(12,15,20,0.85)" strokeWidth="0.85" />

          {/* Horizontal Mil-Dot Ticks */}
          {[62, 71, 80, 89, 111, 120, 129, 138].map((x) => (
            <line key={`hx-${x}`} x1={x} y1="98.2" x2={x} y2="101.8" stroke="#0b0e12" strokeWidth="0.9" />
          ))}

          {/* Vertical Mil-Dot & Bullet-Drop Ticks */}
          {[64, 73, 82, 91, 109, 118, 127, 136].map((y) => (
            <line
              key={`vy-${y}`}
              x1={y > 105 ? 97 : 98.2}
              y1={y}
              x2={y > 105 ? 103 : 101.8}
              y2={y}
              stroke="#0b0e12"
              strokeWidth="0.9"
            />
          ))}

          {/* Illuminated Center Aiming Dot */}
          <circle
            cx="100"
            cy="100"
            r="2.1"
            fill={targetUnderCrosshair ? '#ef4444' : '#f59e0b'}
          />
          <circle
            cx="100"
            cy="100"
            r="5.5"
            fill="none"
            stroke={targetUnderCrosshair ? 'rgba(239,68,68,0.65)' : 'rgba(245,158,11,0.35)'}
            strokeWidth="0.7"
          />
        </svg>

        {/* Magnification readout tucked at bottom edge of scope */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-stone-950/85 border border-white/10 font-mono-num text-[11px] font-bold text-amber-400">
          {ZOOM_LABELS[weaponId]}
        </div>
      </div>
    </div>
  );
};
