import React, { useRef, useState } from 'react';
import { Car, ArrowUp, Volume2, Video, Zap, Hand } from 'lucide-react';
import { MobileInputState } from '../game/engine';

interface TouchControlsProps {
  inVehicle: boolean;
  scale: number;
  onInput: (partial: Partial<MobileInputState>) => void;
  onCamDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onToggleVehicle: () => void;
  onHorn: () => void;
  onCameraCycle: () => void;
}

export function TouchControls({
  inVehicle,
  scale,
  onInput,
  onCamDrag,
  onJump,
  onInteract,
  onToggleVehicle,
  onHorn,
  onCameraCycle,
}: TouchControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const camLast = useRef<{ x: number; y: number } | null>(null);

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current) return;
    e.stopPropagation();
    const maxR = 40;
    const dx = e.clientX - joyOrigin.current.x;
    const dy = e.clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const cl = dist > maxR ? maxR / dist : 1;
    const nx = dx * cl;
    const ny = dy * cl;
    setKnob({ x: nx, y: ny });
    onInput({ moveX: nx / maxR, moveZ: ny / maxR, steer: nx / maxR });
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    onInput({ moveX: 0, moveZ: 0, steer: 0 });
  };

  const btnCls =
    'pointer-events-auto w-12 h-12 rounded-sm bg-[#0b1219]/82 border border-white/20 text-stone-100 flex items-center justify-center active:bg-amber-500 active:text-stone-950 touch-none';

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20"
      style={{ transformOrigin: 'center center' }}
    >
      {/* Right-side transparent camera look drag pad */}
      <div
        className="pointer-events-auto absolute top-16 right-0 w-[44vw] h-[52vh]"
        onPointerDown={(e) => {
          camLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!camLast.current) return;
          const dx = e.clientX - camLast.current.x;
          const dy = e.clientY - camLast.current.y;
          camLast.current = { x: e.clientX, y: e.clientY };
          onCamDrag(dx, dy);
        }}
        onPointerUp={() => {
          camLast.current = null;
        }}
      />

      {/* LEFT SIDE: Movement Joystick / Steering + Sprint */}
      <div
        className="pointer-events-auto absolute bottom-5 left-5 flex items-end gap-3"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom left' }}
      >
        <div
          onPointerDown={handleJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          className="relative w-28 h-28 rounded-full bg-[#0b1219]/65 border border-white/20 flex items-center justify-center touch-none"
        >
          <div
            className="w-11 h-11 rounded-full bg-amber-500/85 border-2 border-stone-950 shadow-md"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
        {!inVehicle && (
          <button
            type="button"
            aria-label="Sprint"
            onPointerDown={() => onInput({ sprint: true })}
            onPointerUp={() => onInput({ sprint: false })}
            onPointerCancel={() => onInput({ sprint: false })}
            className={btnCls}
          >
            <Zap className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* RIGHT SIDE: Action Buttons / Vehicle Pedals */}
      <div
        className="pointer-events-auto absolute bottom-5 right-5 flex flex-col items-end gap-2.5"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom right' }}
      >
        <div className="flex items-center gap-2.5">
          <button type="button" aria-label="Switch camera" onClick={onCameraCycle} className={btnCls}>
            <Video className="w-5 h-5" />
          </button>
          <button type="button" aria-label="Enter or exit vehicle" onClick={onToggleVehicle} className={btnCls}>
            <Car className="w-5 h-5" />
          </button>
          {inVehicle ? (
            <button type="button" aria-label="Horn" onClick={onHorn} className={btnCls}>
              <Volume2 className="w-5 h-5" />
            </button>
          ) : (
            <button type="button" aria-label="Interact" onClick={onInteract} className={btnCls}>
              <Hand className="w-5 h-5" />
            </button>
          )}
        </div>
        {inVehicle ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Brake"
              onPointerDown={() => onInput({ throttle: -1, brake: true })}
              onPointerUp={() => onInput({ throttle: 0, brake: false })}
              onPointerCancel={() => onInput({ throttle: 0, brake: false })}
              className="pointer-events-auto w-16 h-14 rounded-sm bg-red-900/85 border border-red-400/50 text-xs font-display tracking-wider text-white touch-none"
            >
              BRAKE
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={() => onInput({ throttle: 1 })}
              onPointerUp={() => onInput({ throttle: 0 })}
              onPointerCancel={() => onInput({ throttle: 0 })}
              className="pointer-events-auto w-16 h-16 rounded-sm bg-emerald-800/85 border border-emerald-400/60 text-xs font-display tracking-wider text-white touch-none"
            >
              GAS
            </button>
          </div>
        ) : (
          <button type="button" aria-label="Jump" onClick={onJump} className={`${btnCls} w-14 h-14`}>
            <ArrowUp className="w-6 h-6" />
          </button>
        )}
      </div>
    </div>
  );
}
