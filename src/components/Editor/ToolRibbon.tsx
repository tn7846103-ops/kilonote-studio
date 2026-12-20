import React, { useRef } from 'react';
import {
  ArrowUpRight,
  Bandage,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Highlighter,
  ImagePlus,
  Lasso,
  Minus,
  PenTool,
  Shapes,
  Smile,
  Sparkles,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
} from 'lucide-react';
import {
  DEFAULT_HIGHLIGHTER_COLORS,
  DEFAULT_LASER_COLORS,
  DEFAULT_PEN_COLORS,
  PEN_STYLES,
  SHAPE_TYPES,
  STICKER_CATALOG,
  stickerSvgToDataUrl,
  TAPE_STYLES,
} from '../../constants/templates';
import {
  EraserConfig,
  HighlighterConfig,
  LaserConfig,
  PenConfig,
  ShapeConfig,
  ShapeType,
  ToolType,
} from '../../types/models';

interface ToolRibbonProps {
  activeTool: ToolType;
  penConfig: PenConfig;
  highlighterConfig: HighlighterConfig;
  laserConfig: LaserConfig;
  eraserConfig: EraserConfig;
  shapeConfig: ShapeConfig;
  activeTapeStyleId: string;
  allTapesRevealed: boolean;
  onSelectTool: (tool: ToolType) => void;
  onPenChange: (next: PenConfig) => void;
  onHighlighterChange: (next: HighlighterConfig) => void;
  onLaserChange: (next: LaserConfig) => void;
  onEraserChange: (next: EraserConfig) => void;
  onClearStrokes: () => void;
  onShapeChange: (next: ShapeConfig) => void;
  onSelectTapeStyle: (styleId: string) => void;
  onToggleAllTapes: () => void;
  onInsertSticker: (stickerId: string) => void;
  onInsertImageFile: (file: File) => void;
}

const TOOL_ITEMS: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'pen', label: 'Bút viết', icon: <PenTool className="w-4 h-4" /> },
  { id: 'highlighter', label: 'Bút nhớ', icon: <Highlighter className="w-4 h-4" /> },
  { id: 'laser', label: 'Ánh sáng', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'eraser', label: 'Tẩy', icon: <Eraser className="w-4 h-4" /> },
  { id: 'lasso', label: 'Lasso', icon: <Lasso className="w-4 h-4" /> },
  { id: 'shape', label: 'Hình khối', icon: <Shapes className="w-4 h-4" /> },
  { id: 'text', label: 'Văn bản', icon: <Type className="w-4 h-4" /> },
  { id: 'image', label: 'Ảnh', icon: <ImagePlus className="w-4 h-4" /> },
  { id: 'sticker', label: 'Sticker', icon: <Smile className="w-4 h-4" /> },
  { id: 'tape', label: 'Băng che', icon: <Bandage className="w-4 h-4" /> },
  { id: 'hand', label: 'Học / Cuộn', icon: <Hand className="w-4 h-4" /> },
];

const ShapeIcon: React.FC<{ type: ShapeType }> = ({ type }) => {
  switch (type) {
    case 'line':
      return <Minus className="w-3.5 h-3.5 -rotate-45" />;
    case 'arrow':
      return <ArrowUpRight className="w-3.5 h-3.5" />;
    case 'rect':
      return <Square className="w-3.5 h-3.5" />;
    case 'roundRect':
      return <Square className="w-3.5 h-3.5 rounded" />;
    case 'ellipse':
      return <Circle className="w-3.5 h-3.5" />;
    case 'triangle':
      return <Triangle className="w-3.5 h-3.5" />;
    case 'star':
      return <Star className="w-3.5 h-3.5" />;
  }
};

export const ToolRibbon: React.FC<ToolRibbonProps> = ({
  activeTool,
  penConfig,
  highlighterConfig,
  laserConfig,
  eraserConfig,
  shapeConfig,
  activeTapeStyleId,
  allTapesRevealed,
  onSelectTool,
  onPenChange,
  onHighlighterChange,
  onLaserChange,
  onEraserChange,
  onClearStrokes,
  onShapeChange,
  onSelectTapeStyle,
  onToggleAllTapes,
  onInsertSticker,
  onInsertImageFile,
}) => {
  const imageInputRef = useRef<HTMLInputElement>(null);

  const activePenWidth = penConfig.widths[penConfig.activeWidthSlot];

  return (
    <div className="shrink-0 bg-[#FAF8F4] border-b border-stone-200 z-30">
      {/* Main Tool Strip */}
      <div className="px-3 py-1.5 flex items-center justify-center gap-1 overflow-x-auto">
        {TOOL_ITEMS.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              title={tool.label}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
              }`}
            >
              {tool.icon}
              <span className="hidden md:inline">{tool.label}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Secondary Options Bar */}
      <div className="px-4 py-1.5 bg-white border-t border-stone-100 flex items-center justify-center flex-wrap gap-3 min-h-[40px] text-xs">
        {activeTool === 'pen' && (
          <>
            {/* Pen styles */}
            <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5">
              {PEN_STYLES.map((ps) => (
                <button
                  key={ps.id}
                  onClick={() => onPenChange({ ...penConfig, style: ps.id })}
                  title={ps.desc}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    penConfig.style === ps.id
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {ps.name}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-stone-200" />

            {/* 3 Quick width slots */}
            <div className="flex items-center gap-1.5">
              {([0, 1, 2] as const).map((slot) => {
                const w = penConfig.widths[slot];
                const active = penConfig.activeWidthSlot === slot;
                return (
                  <button
                    key={slot}
                    onClick={() => onPenChange({ ...penConfig, activeWidthSlot: slot })}
                    title={`Cỡ nét ${w}px`}
                    className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <span
                      className="rounded-full"
                      style={{
                        width: Math.max(3, Math.min(16, w * 2)),
                        height: Math.max(3, Math.min(16, w * 2)),
                        backgroundColor: penConfig.color,
                      }}
                    />
                  </button>
                );
              })}
              <input
                type="range"
                min={0.8}
                max={14}
                step={0.2}
                value={activePenWidth}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  const nextWidths: [number, number, number] = [...penConfig.widths];
                  nextWidths[penConfig.activeWidthSlot] = val;
                  onPenChange({ ...penConfig, widths: nextWidths });
                }}
                className="w-20 accent-teal-700"
              />
              <span className="text-[11px] font-medium text-stone-500 w-9 tabular-nums">
                {activePenWidth.toFixed(1)}px
              </span>
            </div>

            <div className="h-4 w-px bg-stone-200" />

            {/* Color palette */}
            <div className="flex items-center gap-1.5">
              {DEFAULT_PEN_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => onPenChange({ ...penConfig, color })}
                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                    penConfig.color.toLowerCase() === color.toLowerCase()
                      ? 'scale-125 border-teal-700 ring-2 ring-teal-200'
                      : 'border-stone-300 hover:scale-110'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                value={penConfig.color}
                onChange={(e) => onPenChange({ ...penConfig, color: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                title="Chọn màu tùy chỉnh"
              />
            </div>

            <span className="hidden xl:inline text-[11px] font-medium text-teal-700 bg-teal-50 border border-teal-200/80 rounded-full px-2 py-0.5">
              Giữ 1,5s → thẳng
            </span>
          </>
        )}

        {activeTool === 'highlighter' && (
          <>
            <div className="flex items-center gap-1.5">
              {DEFAULT_HIGHLIGHTER_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => onHighlighterChange({ ...highlighterConfig, color })}
                  className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                    highlighterConfig.color.toLowerCase() === color.toLowerCase()
                      ? 'scale-120 border-stone-800 ring-2 ring-stone-200'
                      : 'border-stone-300 hover:scale-110'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                value={highlighterConfig.color}
                onChange={(e) =>
                  onHighlighterChange({ ...highlighterConfig, color: e.target.value })
                }
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
              />
            </div>
            <div className="h-4 w-px bg-stone-200" />
            <label className="flex items-center gap-1.5 text-stone-600">
              <span>Độ rộng</span>
              <input
                type="range"
                min={8}
                max={42}
                value={highlighterConfig.width}
                onChange={(e) =>
                  onHighlighterChange({
                    ...highlighterConfig,
                    width: parseInt(e.target.value, 10),
                  })
                }
                className="w-20 accent-teal-700"
              />
              <span className="tabular-nums w-8">{highlighterConfig.width}px</span>
            </label>
            <label className="flex items-center gap-1.5 text-stone-600">
              <span>Độ đậm</span>
              <input
                type="range"
                min={0.18}
                max={0.7}
                step={0.02}
                value={highlighterConfig.opacity}
                onChange={(e) =>
                  onHighlighterChange({
                    ...highlighterConfig,
                    opacity: parseFloat(e.target.value),
                  })
                }
                className="w-16 accent-teal-700"
              />
            </label>
            <label className="flex items-center gap-1.5 text-stone-700 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={highlighterConfig.straightLine}
                onChange={(e) =>
                  onHighlighterChange({
                    ...highlighterConfig,
                    straightLine: e.target.checked,
                  })
                }
                className="accent-teal-700 rounded"
              />
              Kẻ thẳng tự động
            </label>
          </>
        )}

        {activeTool === 'laser' && (
          <>
            <div className="flex items-center gap-1.5">
              {DEFAULT_LASER_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => onLaserChange({ ...laserConfig, color })}
                  className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                    laserConfig.color.toLowerCase() === color.toLowerCase()
                      ? 'scale-120 border-stone-800 ring-2 ring-stone-200'
                      : 'border-stone-300 hover:scale-110'
                  }`}
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 0 8px ${color}88`,
                  }}
                />
              ))}
              <input
                type="color"
                value={laserConfig.color}
                onChange={(e) => onLaserChange({ ...laserConfig, color: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                title="Chọn màu ánh sáng tùy chỉnh"
              />
            </div>

            <div className="h-4 w-px bg-stone-200" />

            <label className="flex items-center gap-1.5 text-stone-600">
              <span>Độ dày</span>
              <input
                type="range"
                min={3}
                max={14}
                step={1}
                value={laserConfig.width}
                onChange={(e) =>
                  onLaserChange({
                    ...laserConfig,
                    width: parseInt(e.target.value, 10),
                  })
                }
                className="w-18 accent-teal-700"
              />
              <span className="tabular-nums w-8">{laserConfig.width}px</span>
            </label>

            <div className="h-4 w-px bg-stone-200" />

            <label className="flex items-center gap-2 text-stone-700 font-medium">
              <span>Biến mất sau</span>
              <input
                type="range"
                min={2}
                max={15}
                step={1}
                value={laserConfig.durationSec}
                onChange={(e) =>
                  onLaserChange({
                    ...laserConfig,
                    durationSec: Math.max(2, Math.min(15, parseInt(e.target.value, 10) || 2)),
                  })
                }
                className="w-28 accent-rose-500"
              />
              <span className="tabular-nums font-bold text-rose-600 min-w-[48px]">
                {laserConfig.durationSec} giây
              </span>
            </label>

            <span className="hidden lg:inline text-[11px] text-stone-500">
              Nét phát sáng tạm thời, tự mờ đi và không lưu lên trang.
            </span>
          </>
        )}

        {activeTool === 'eraser' && (
          <>
            <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5">
              <button
                onClick={() => onEraserChange({ ...eraserConfig, mode: 'stroke' })}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  eraserConfig.mode === 'stroke'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                Tẩy cả nét
              </button>
              <button
                onClick={() => onEraserChange({ ...eraserConfig, mode: 'partial' })}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  eraserConfig.mode === 'partial'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                Tẩy từng phần
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-stone-600">
              <span>Kích cỡ</span>
              <input
                type="range"
                min={6}
                max={48}
                value={eraserConfig.size}
                onChange={(e) =>
                  onEraserChange({ ...eraserConfig, size: parseInt(e.target.value, 10) })
                }
                className="w-24 accent-teal-700"
              />
              <span className="tabular-nums w-8">{eraserConfig.size}px</span>
            </label>
            <button
              onClick={onClearStrokes}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Xóa mọi nét viết
            </button>
          </>
        )}

        {activeTool === 'lasso' && (
          <span className="text-stone-500">
            Khoanh tròn quanh nét viết, hình khối hoặc sticker để chọn, di chuyển, thu phóng, đổi màu hoặc tạo Flashcard.
          </span>
        )}

        {activeTool === 'shape' && (
          <>
            <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5">
              {SHAPE_TYPES.map((st) => (
                <button
                  key={st.id}
                  onClick={() => onShapeChange({ ...shapeConfig, type: st.id })}
                  title={st.name}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    shapeConfig.type === st.id
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <ShapeIcon type={st.id} />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-stone-500">Viền</span>
              <input
                type="color"
                value={shapeConfig.strokeColor}
                onChange={(e) =>
                  onShapeChange({ ...shapeConfig, strokeColor: e.target.value })
                }
                className="w-5 h-5 cursor-pointer border-0 bg-transparent"
              />
              <input
                type="range"
                min={1}
                max={10}
                value={shapeConfig.strokeWidth}
                onChange={(e) =>
                  onShapeChange({
                    ...shapeConfig,
                    strokeWidth: parseInt(e.target.value, 10),
                  })
                }
                className="w-16 accent-teal-700"
              />
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 font-medium">
              <input
                type="checkbox"
                checked={shapeConfig.dashed}
                onChange={(e) =>
                  onShapeChange({ ...shapeConfig, dashed: e.target.checked })
                }
                className="accent-teal-700"
              />
              Nét đứt
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 font-medium">
              <input
                type="checkbox"
                checked={shapeConfig.fillEnabled}
                onChange={(e) =>
                  onShapeChange({ ...shapeConfig, fillEnabled: e.target.checked })
                }
                className="accent-teal-700"
              />
              Tô nền
            </label>
            {shapeConfig.fillEnabled && (
              <input
                type="color"
                value={shapeConfig.fillColor}
                onChange={(e) =>
                  onShapeChange({ ...shapeConfig, fillColor: e.target.value })
                }
                className="w-5 h-5 cursor-pointer border-0 bg-transparent"
              />
            )}
          </>
        )}

        {activeTool === 'text' && (
          <span className="text-stone-500">
            Bấm vào bất kỳ vị trí nào trên trang giấy để tạo hộp văn bản. Nhấn đúp để chỉnh sửa nội dung.
          </span>
        )}

        {activeTool === 'image' && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => imageInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" /> Chọn ảnh từ máy
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onInsertImageFile(f);
                e.target.value = '';
              }}
            />
            <span className="text-stone-500">
              Hoặc dán ảnh chụp màn hình trực tiếp bằng <kbd className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-200 text-[10px]">Ctrl+V</kbd>.
            </span>
          </div>
        )}

        {activeTool === 'sticker' && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
            {STICKER_CATALOG.map((stk) => (
              <button
                key={stk.id}
                onClick={() => onInsertSticker(stk.id)}
                title={`Chèn: ${stk.name}`}
                className="w-9 h-9 shrink-0 rounded-lg border border-stone-200 hover:border-teal-500 hover:bg-teal-50/60 p-1 flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
              >
                <img
                  src={stickerSvgToDataUrl(stk.svg)}
                  alt={stk.name}
                  className="max-w-full max-h-full pointer-events-none"
                />
              </button>
            ))}
          </div>
        )}

        {activeTool === 'tape' && (
          <>
            <div className="flex items-center gap-1.5">
              {TAPE_STYLES.map((ts) => (
                <button
                  key={ts.id}
                  onClick={() => onSelectTapeStyle(ts.id)}
                  title={ts.name}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-all cursor-pointer ${
                    activeTapeStyleId === ts.id
                      ? 'ring-2 ring-teal-500 border-stone-700 scale-105'
                      : 'border-stone-300'
                  }`}
                  style={{ backgroundColor: ts.bg, color: ts.textColor }}
                >
                  {ts.name}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-stone-200" />
            <button
              onClick={onToggleAllTapes}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold cursor-pointer"
            >
              {allTapesRevealed ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Che tất cả
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Hiện tất cả
                </>
              )}
            </button>
            <span className="text-stone-500 hidden lg:inline">
              Kéo trên trang để dán băng che mới.
            </span>
          </>
        )}

        {activeTool === 'hand' && (
          <span className="text-stone-500">
            Chế độ Học / Cuộn: Nhấn vào <strong>Băng che ôn bài</strong> để lật xem đáp án. Kéo nền để cuộn trang (khi chưa khóa thu phóng).
          </span>
        )}
      </div>
    </div>
  );
};
