import React, { useRef } from 'react';
import { RotateCw } from 'lucide-react';
import { RulerState } from '../../types/models';
import { RulerEdge, snapRulerAngle } from '../../utils/geometry';

interface RulerOverlayProps {
  ruler: RulerState;
  zoom: number;
  activeSnapEdge: RulerEdge | null;
  onChange: (next: RulerState) => void;
  onClose: () => void;
}

export const RulerOverlay: React.FC<RulerOverlayProps> = ({
  ruler,
  zoom,
  activeSnapEdge,
  onChange,
  onClose,
}) => {
  const dragMode = useRef<'none' | 'move' | 'rotate'>('none');
  const startState = useRef<{
    clientX: number;
    clientY: number;
    rulerX: number;
    rulerY: number;
    startAngleOffset: number;
  }>({ clientX: 0, clientY: 0, rulerX: 0, rulerY: 0, startAngleOffset: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  if (!ruler.visible) return null;

  const handleBodyPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragMode.current = 'move';
    startState.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      rulerX: ruler.x,
      rulerY: ruler.y,
      startAngleOffset: 0,
    };
  };

  const handleBodyPointerMove = (e: React.PointerEvent) => {
    if (dragMode.current !== 'move') return;
    e.stopPropagation();
    const dx = (e.clientX - startState.current.clientX) / zoom;
    const dy = (e.clientY - startState.current.clientY) / zoom;
    onChange({
      ...ruler,
      x: startState.current.rulerX + dx,
      y: startState.current.rulerY + dy,
    });
  };

  const handleRotatePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    const rect = containerRef.current?.parentElement?.getBoundingClientRect();
    if (!rect) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const centerScreenX = rect.left + ruler.x * zoom;
    const centerScreenY = rect.top + ruler.y * zoom;
    const pointerAngle = (Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX) * 180) / Math.PI;
    dragMode.current = 'rotate';
    startState.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      rulerX: ruler.x,
      rulerY: ruler.y,
      startAngleOffset: ruler.angle - pointerAngle,
    };
  };

  const handleRotatePointerMove = (e: React.PointerEvent) => {
    if (dragMode.current !== 'rotate') return;
    e.stopPropagation();
    const rect = containerRef.current?.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const centerScreenX = rect.left + ruler.x * zoom;
    const centerScreenY = rect.top + ruler.y * zoom;
    const pointerAngle = (Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX) * 180) / Math.PI;
    const rawAngle = pointerAngle + startState.current.startAngleOffset;
    const snapped = snapRulerAngle(rawAngle, 2.5);
    onChange({ ...ruler, angle: snapped });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragMode.current !== 'none') {
      e.stopPropagation();
      dragMode.current = 'none';
    }
  };

  // Generate ticks every 8px (~2mm visual) and major ticks every 40px (~1cm)
  const cmStep = 40;
  const subStep = 8;
  const tickCount = Math.floor(ruler.length / subStep);

  const displayAngle = Math.round(((ruler.angle % 360) + 360) % 360);
  const signedAngle = displayAngle > 180 ? displayAngle - 360 : displayAngle;

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        left: ruler.x - ruler.length / 2,
        top: ruler.y - ruler.height / 2,
        width: ruler.length,
        height: ruler.height,
        transform: `rotate(${ruler.angle}deg)`,
        transformOrigin: 'center center',
        zIndex: 35,
      }}
      className="group select-none"
      onPointerDown={handleBodyPointerDown}
      onPointerMove={handleBodyPointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Acrylic ruler body */}
      <div
        className="relative w-full h-full rounded-lg cursor-grab active:cursor-grabbing backdrop-blur-[3px] overflow-visible"
        style={{
          background:
            'linear-gradient(180deg, rgba(248,250,252,0.88) 0%, rgba(226,232,240,0.72) 50%, rgba(241,245,249,0.88) 100%)',
          border: '1px solid rgba(71,85,105,0.4)',
          boxShadow:
            '0 6px 22px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.9)',
        }}
      >
        {/* Snap edge highlight - Top */}
        {activeSnapEdge === 'top' && (
          <div
            className="absolute -top-[2px] left-0 right-0 h-[4px] rounded-full bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.9)]"
          />
        )}
        {/* Snap edge highlight - Bottom */}
        {activeSnapEdge === 'bottom' && (
          <div
            className="absolute -bottom-[2px] left-0 right-0 h-[4px] rounded-full bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.9)]"
          />
        )}

        {/* Ruler ticks (SVG for crisp DPI scaling) */}
        <svg
          width={ruler.length}
          height={ruler.height}
          className="pointer-events-none block"
        >
          {Array.from({ length: tickCount + 1 }).map((_, idx) => {
            const x = idx * subStep;
            const isMajor = idx % 5 === 0;
            const isMid = idx % 5 === 2 || idx % 5 === 3 ? false : false;
            const len = isMajor ? 14 : isMid ? 10 : 7;
            const cmVal = idx / 5;
            return (
              <g key={idx}>
                {/* Top edge ticks */}
                <line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={len}
                  stroke="#334155"
                  strokeWidth={isMajor ? 1.4 : 0.8}
                  opacity={isMajor ? 0.85 : 0.55}
                />
                {/* Bottom edge ticks */}
                <line
                  x1={x}
                  y1={ruler.height - len}
                  x2={x}
                  y2={ruler.height}
                  stroke="#334155"
                  strokeWidth={isMajor ? 1.4 : 0.8}
                  opacity={isMajor ? 0.85 : 0.55}
                />
                {isMajor && cmVal > 0 && x < ruler.length - 16 && (
                  <text
                    x={x}
                    y={24}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="600"
                    fill="#334155"
                    opacity="0.78"
                  >
                    {cmVal}
                  </text>
                )}
              </g>
            );
          })}
          {/* cm label */}
          <text
            x={cmStep * 0.45}
            y={ruler.height - 16}
            fontSize="8.5"
            fontWeight="700"
            fill="#0F766E"
            opacity="0.85"
          >
            cm
          </text>
        </svg>

        {/* Center angle readout & quick buttons */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onChange({ ...ruler, angle: 0 })}
            className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-white/90 hover:bg-teal-50 border border-stone-300 text-[10px] font-bold text-stone-700 transition-opacity cursor-pointer"
            title="Xoay ngang 0°"
          >
            0°
          </button>
          <div className="px-2 py-0.5 rounded-full bg-slate-800/85 text-white text-[10px] font-bold tabular-nums shadow-sm pointer-events-none">
            {signedAngle}°
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...ruler, angle: 90 })}
            className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-white/90 hover:bg-teal-50 border border-stone-300 text-[10px] font-bold text-stone-700 transition-opacity cursor-pointer"
            title="Xoay dọc 90°"
          >
            90°
          </button>
          <button
            type="button"
            onClick={onClose}
            className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-white/90 hover:bg-red-50 border border-stone-300 text-[10px] font-bold text-red-600 transition-opacity cursor-pointer"
            title="Ẩn thước"
          >
            ✕
          </button>
        </div>

        {/* Left rotate handle */}
        <div
          onPointerDown={handleRotatePointerDown}
          onPointerMove={handleRotatePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          title="Kéo để xoay thước"
          className="absolute -left-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border-2 border-teal-600 text-teal-700 shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </div>

        {/* Right rotate handle */}
        <div
          onPointerDown={handleRotatePointerDown}
          onPointerMove={handleRotatePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          title="Kéo để xoay thước"
          className="absolute -right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border-2 border-teal-600 text-teal-700 shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};
