import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, RefreshCw, ArrowUp, ArrowDown, Repeat, Flame } from 'lucide-react';

interface TouchControlsProps {
  isAiming: boolean;
  isCrouching: boolean;
  isRotatedLandscape?: boolean;
  onMoveVector: (nx: number, ny: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireChange: (firing: boolean) => void;
  onToggleAim: () => void;
  onReload: () => void;
  onJump: () => void;
  onCrouch: () => void;
  onSwitchWeapon: () => void;
}

type TouchRole = 'joy' | 'look' | 'fire' | 'action';

interface ActiveTouch {
  role: TouchRole;
  lastX: number;
  lastY: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  isAiming,
  isCrouching,
  isRotatedLandscape = false,
  onMoveVector,
  onLookDelta,
  onFireChange,
  onToggleAim,
  onReload,
  onJump,
  onCrouch,
  onSwitchWeapon,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  // Latest callbacks in refs so native multi-touch listeners never go stale
  const callbacksRef = useRef({
    isRotatedLandscape,
    onMoveVector,
    onLookDelta,
    onFireChange,
    onToggleAim,
    onReload,
    onJump,
    onCrouch,
    onSwitchWeapon,
  });
  callbacksRef.current = {
    isRotatedLandscape,
    onMoveVector,
    onLookDelta,
    onFireChange,
    onToggleAim,
    onReload,
    onJump,
    onCrouch,
    onSwitchWeapon,
  };

  const activeTouchesRef = useRef<Map<number, ActiveTouch>>(new Map());
  const mouseStateRef = useRef<{ role: 'joy' | 'look' | 'fire' | null; lastX: number; lastY: number }>({
    role: null,
    lastX: 0,
    lastY: 0,
  });
  const lastTouchTimeRef = useRef(0);

  const JOY_RADIUS = 48;

  const updateJoystickAt = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const rotated = callbacksRef.current.isRotatedLandscape;
    let dx = rotated ? rawDy : rawDx;
    let dy = rotated ? -rawDx : rawDy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    setKnobPos({ x: dx, y: dy });
    callbacksRef.current.onMoveVector(dx / JOY_RADIUS, -dy / JOY_RADIUS);
  };

  const applyLookDelta = (rawDx: number, rawDy: number) => {
    const rotated = callbacksRef.current.isRotatedLandscape;
    const dx = rotated ? rawDy : rawDx;
    const dy = rotated ? -rawDx : rawDy;
    callbacksRef.current.onLookDelta(dx * 1.45, dy * 1.45);
  };

  // Native non-passive Multi-Touch handler supporting simultaneous 3+ fingers
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const getRoleForTarget = (target: EventTarget | null): string => {
      if (!(target instanceof Element)) return 'look';
      const el = target.closest('[data-touch-role]');
      return el?.getAttribute('data-touch-role') ?? 'look';
    };

    const onTouchStart = (e: TouchEvent) => {
      lastTouchTimeRef.current = performance.now();
      e.preventDefault();

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const roleTag = getRoleForTarget(t.target);

        if (roleTag === 'joy') {
          activeTouchesRef.current.set(t.identifier, { role: 'joy', lastX: t.clientX, lastY: t.clientY });
          updateJoystickAt(t.clientX, t.clientY);
        } else if (roleTag === 'fire') {
          activeTouchesRef.current.set(t.identifier, { role: 'fire', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onFireChange(true);
        } else if (roleTag === 'aim') {
          activeTouchesRef.current.set(t.identifier, { role: 'action', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onToggleAim();
        } else if (roleTag === 'reload') {
          activeTouchesRef.current.set(t.identifier, { role: 'action', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onReload();
        } else if (roleTag === 'jump') {
          activeTouchesRef.current.set(t.identifier, { role: 'action', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onJump();
        } else if (roleTag === 'crouch') {
          activeTouchesRef.current.set(t.identifier, { role: 'action', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onCrouch();
        } else if (roleTag === 'weapon') {
          activeTouchesRef.current.set(t.identifier, { role: 'action', lastX: t.clientX, lastY: t.clientY });
          callbacksRef.current.onSwitchWeapon();
        } else {
          activeTouchesRef.current.set(t.identifier, { role: 'look', lastX: t.clientX, lastY: t.clientY });
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const entry = activeTouchesRef.current.get(t.identifier);
        if (!entry) continue;

        if (entry.role === 'joy') {
          updateJoystickAt(t.clientX, t.clientY);
        } else if (entry.role === 'look' || entry.role === 'fire') {
          // Both Look Zone AND dragging while holding Fire rotate the camera smoothly!
          const rawDx = t.clientX - entry.lastX;
          const rawDy = t.clientY - entry.lastY;
          entry.lastX = t.clientX;
          entry.lastY = t.clientY;
          applyLookDelta(rawDx, rawDy);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const entry = activeTouchesRef.current.get(t.identifier);
        if (!entry) continue;
        activeTouchesRef.current.delete(t.identifier);

        if (entry.role === 'joy') {
          const anotherJoy = Array.from(activeTouchesRef.current.values()).some((x) => x.role === 'joy');
          if (!anotherJoy) {
            setKnobPos({ x: 0, y: 0 });
            callbacksRef.current.onMoveVector(0, 0);
          }
        } else if (entry.role === 'fire') {
          const anotherFire = Array.from(activeTouchesRef.current.values()).some((x) => x.role === 'fire');
          if (!anotherFire) {
            callbacksRef.current.onFireChange(false);
          }
        }
      }
    };

    const onWinBlur = () => {
      activeTouchesRef.current.clear();
      setKnobPos({ x: 0, y: 0 });
      callbacksRef.current.onMoveVector(0, 0);
      callbacksRef.current.onFireChange(false);
    };

    root.addEventListener('touchstart', onTouchStart, { passive: false });
    root.addEventListener('touchmove', onTouchMove, { passive: false });
    root.addEventListener('touchend', onTouchEnd, { passive: false });
    root.addEventListener('touchcancel', onTouchEnd, { passive: false });
    window.addEventListener('blur', onWinBlur);

    return () => {
      root.removeEventListener('touchstart', onTouchStart);
      root.removeEventListener('touchmove', onTouchMove);
      root.removeEventListener('touchend', onTouchEnd);
      root.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('blur', onWinBlur);
      activeTouchesRef.current.clear();
      callbacksRef.current.onMoveVector(0, 0);
      callbacksRef.current.onFireChange(false);
    };
  }, []);

  // Desktop mouse fallback when testing with touchMode='always'
  useEffect(() => {
    const onWinMouseMove = (e: MouseEvent) => {
      const m = mouseStateRef.current;
      if (!m.role) return;
      if (m.role === 'joy') {
        updateJoystickAt(e.clientX, e.clientY);
      } else if (m.role === 'look' || m.role === 'fire') {
        const rawDx = e.clientX - m.lastX;
        const rawDy = e.clientY - m.lastY;
        m.lastX = e.clientX;
        m.lastY = e.clientY;
        applyLookDelta(rawDx, rawDy);
      }
    };
    const onWinMouseUp = () => {
      const m = mouseStateRef.current;
      if (!m.role) return;
      if (m.role === 'joy') {
        setKnobPos({ x: 0, y: 0 });
        callbacksRef.current.onMoveVector(0, 0);
      } else if (m.role === 'fire') {
        callbacksRef.current.onFireChange(false);
      }
      m.role = null;
    };
    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Ignore synthesized mouse events right after real touch input
    if (performance.now() - lastTouchTimeRef.current < 1000) return;
    const target = e.target instanceof Element ? e.target.closest('[data-touch-role]') : null;
    const roleTag = target?.getAttribute('data-touch-role') ?? 'look';
    if (roleTag === 'joy') {
      mouseStateRef.current = { role: 'joy', lastX: e.clientX, lastY: e.clientY };
      updateJoystickAt(e.clientX, e.clientY);
    } else if (roleTag === 'fire') {
      mouseStateRef.current = { role: 'fire', lastX: e.clientX, lastY: e.clientY };
      onFireChange(true);
    } else if (roleTag === 'aim') {
      onToggleAim();
    } else if (roleTag === 'reload') {
      onReload();
    } else if (roleTag === 'jump') {
      onJump();
    } else if (roleTag === 'crouch') {
      onCrouch();
    } else if (roleTag === 'weapon') {
      onSwitchWeapon();
    } else {
      mouseStateRef.current = { role: 'look', lastX: e.clientX, lastY: e.clientY };
    }
  };

  return (
    <div
      ref={rootRef}
      onMouseDown={handleMouseDown}
      className="absolute inset-0 z-10 pointer-events-auto touch-surface"
      dir="ltr"
    >
      {/* Full background look zone */}
      <div
        data-touch-role="look"
        className="absolute inset-0 touch-surface"
        aria-label="منطقة توجيه الكاميرا باللمس"
      />

      {/* Left Side: Secondary Fire Button + Virtual Analog Stick (Move / Sprint) */}
      <div className="absolute bottom-5 left-5 flex flex-col items-start gap-7 pointer-events-none">
        <button
          type="button"
          data-touch-role="fire"
          className="w-16 h-16 rounded-full bg-red-600/90 active:bg-red-500 border-2 border-red-300 text-white shadow-lg flex flex-col items-center justify-center gap-0.5 pointer-events-auto touch-surface"
          aria-label="إطلاق النار (الجهة اليسرى)"
        >
          <Flame className="w-5 h-5 fill-current pointer-events-none" />
          <span className="text-[10px] font-bold pointer-events-none">إطلاق</span>
        </button>

        <div
          ref={joyBaseRef}
          data-touch-role="joy"
          className="relative w-32 h-32 rounded-full bg-stone-950/60 border-2 border-white/20 flex items-center justify-center pointer-events-auto touch-surface"
        >
          <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
          <div
            className="w-13 h-13 rounded-full bg-amber-500/85 border-2 border-amber-200 shadow-lg pointer-events-none"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
          <span className="absolute -top-6 text-[11px] font-bold text-stone-200 bg-stone-950/75 px-2 py-0.5 rounded pointer-events-none">
            تحرك
          </span>
        </div>
      </div>

      {/* Right Action Cluster (Fire + Aim + Reload + Jump + Crouch + Switch Weapon) */}
      <div className="absolute bottom-5 right-5 flex items-end gap-3">
        {/* Secondary tactical buttons column */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-touch-role="weapon"
            className="w-13 h-13 rounded-full bg-stone-950/80 border border-white/20 active:bg-amber-600 text-stone-100 flex flex-col items-center justify-center gap-0.5 touch-surface"
            aria-label="تبديل السلاح"
          >
            <Repeat className="w-4 h-4 text-amber-400 pointer-events-none" />
            <span className="text-[10px] font-bold pointer-events-none">سلاح</span>
          </button>

          <button
            type="button"
            data-touch-role="reload"
            className="w-13 h-13 rounded-full bg-stone-950/80 border border-white/20 active:bg-amber-600 text-stone-100 flex flex-col items-center justify-center gap-0.5 touch-surface"
            aria-label="إعادة التلقيم"
          >
            <RefreshCw className="w-4 h-4 text-sky-400 pointer-events-none" />
            <span className="text-[10px] font-bold pointer-events-none">تلقيم</span>
          </button>

          <button
            type="button"
            data-touch-role="crouch"
            className={`w-13 h-13 rounded-full border flex flex-col items-center justify-center gap-0.5 touch-surface ${
              isCrouching
                ? 'bg-amber-600 border-amber-300 text-stone-950'
                : 'bg-stone-950/80 border-white/20 text-stone-100'
            }`}
            aria-label="انحناء"
          >
            <ArrowDown className="w-4 h-4 pointer-events-none" />
            <span className="text-[10px] font-bold pointer-events-none">انحناء</span>
          </button>

          <button
            type="button"
            data-touch-role="jump"
            className="w-13 h-13 rounded-full bg-stone-950/80 border border-white/20 active:bg-amber-600 text-stone-100 flex flex-col items-center justify-center gap-0.5 touch-surface"
            aria-label="قفز"
          >
            <ArrowUp className="w-4 h-4 text-emerald-400 pointer-events-none" />
            <span className="text-[10px] font-bold pointer-events-none">قفز</span>
          </button>
        </div>

        {/* Aim + Fire vertical primary column */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            data-touch-role="aim"
            className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center gap-0.5 touch-surface ${
              isAiming
                ? 'bg-amber-500 border-amber-200 text-stone-950'
                : 'bg-stone-950/85 border-white/25 text-stone-100'
            }`}
            aria-label="تصويب"
          >
            <Crosshair className="w-5 h-5 pointer-events-none" />
            <span className="text-[10px] font-bold pointer-events-none">تصويب</span>
          </button>

          <button
            type="button"
            data-touch-role="fire"
            className="w-20 h-20 rounded-full bg-red-600/90 active:bg-red-500 border-2 border-red-300 text-white shadow-lg flex flex-col items-center justify-center gap-1 touch-surface"
            aria-label="إطلاق النار"
          >
            <Flame className="w-7 h-7 fill-current pointer-events-none" />
            <span className="text-xs font-bold pointer-events-none">إطلاق</span>
          </button>
        </div>
      </div>
    </div>
  );
};
