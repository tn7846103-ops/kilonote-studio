import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Copy,
  Eye,
  EyeOff,
  Italic,
  Layers,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_PEN_COLORS,
  FONT_FAMILIES,
  getStickerById,
  getTapeStyle,
  PAPER_COLORS,
  stickerSvgToDataUrl,
} from '../../constants/templates';
import { createId } from '../../db/storage';
import {
  AssetRecord,
  EraserConfig,
  HighlighterConfig,
  ImageItem,
  LaserConfig,
  LaserStroke,
  Page,
  PenConfig,
  RulerState,
  SelectionState,
  ShapeConfig,
  ShapeItem,
  StickerItem,
  Stroke,
  StrokePoint,
  StudyTapeItem,
  TextBoxItem,
  ToolType,
} from '../../types/models';
import {
  drawLaserStroke,
  drawPaperBackground,
  drawShape,
  drawStroke,
} from '../../utils/canvasRender';
import {
  canSnapToStraightLine,
  computeLaserOpacity,
  constrainPointToRulerEdge,
  distance,
  eraseStrokePartially,
  getShapeBounds,
  getStrokeBounds,
  hitTestShape,
  hitTestStroke,
  isPointInPolygon,
  Point2D,
  projectPointToRulerEdge,
  RulerEdge,
  snapStraightLineEnd,
  unionBounds,
} from '../../utils/geometry';
import { renderPdfPageToCanvas } from '../../utils/pdfService';
import { RulerOverlay } from './RulerOverlay';

const HOLD_STRAIGHT_MS = 1500;
const HOLD_JITTER_RADIUS = 6;

interface PageSheetProps {
  page: Page;
  pageNumber: number;
  totalPages: number;
  isActive: boolean;
  assetsMap: Map<string, AssetRecord>;
  zoom: number;
  isZoomLocked: boolean;
  stylusOnly: boolean;
  spacePressed: boolean;
  activeTool: ToolType;
  penConfig: PenConfig;
  highlighterConfig: HighlighterConfig;
  laserConfig: LaserConfig;
  eraserConfig: EraserConfig;
  shapeConfig: ShapeConfig;
  activeTapeStyleId: string;
  ruler: RulerState;
  selection: SelectionState;
  viewportRef: React.RefObject<HTMLDivElement>;
  registerPageRef: (pageId: string, el: HTMLDivElement | null) => void;
  onActivatePage: (pageId: string) => void;
  onZoomChange: (nextZoom: number) => void;
  onRulerChange: (next: RulerState) => void;
  onSelectionChange: (next: SelectionState) => void;
  onUpdatePageById: (
    pageId: string,
    updater: (prev: Page) => Page,
    recordHistory?: boolean
  ) => void;
  onCommitHistorySnapshotById: (pageId: string) => void;
  onCreateFlashcardFromText: (text: string) => void;
  onTouchPullChange: (progress: number) => void;
  onTouchPullRelease: (progress: number) => void;
}

const ImageElement: React.FC<{
  item: ImageItem;
  asset?: AssetRecord;
  selected: boolean;
  interactive: boolean;
  zoom: number;
  onSelect: () => void;
  onStartTransform: () => void;
  onChange: (patch: Partial<ImageItem>) => void;
  onDelete: () => void;
}> = ({
  item,
  asset,
  selected,
  interactive,
  zoom,
  onSelect,
  onStartTransform,
  onChange,
  onDelete,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    sx: number;
    sy: number;
    orig: ImageItem;
    center: Point2D;
    startAngle: number;
  } | null>(null);

  useEffect(() => {
    if (!asset) {
      setUrl(null);
      return;
    }
    const blob = new Blob([asset.data], { type: asset.mimeType });
    const nextUrl = URL.createObjectURL(blob);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [asset]);

  const handleDown = (mode: 'move' | 'resize' | 'rotate', e: React.PointerEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect();
    onStartTransform();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const parentRect = (e.currentTarget as HTMLElement)
      .closest('.page-sheet')
      ?.getBoundingClientRect();
    const cx = (parentRect?.left ?? 0) + (item.x + item.width / 2) * zoom;
    const cy = (parentRect?.top ?? 0) + (item.y + item.height / 2) * zoom;
    dragRef.current = {
      mode,
      sx: e.clientX,
      sy: e.clientY,
      orig: { ...item },
      center: { x: cx, y: cy },
      startAngle:
        (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI - item.rotation,
    };
  };

  const handleMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    if (d.mode === 'move') {
      onChange({
        x: d.orig.x + (e.clientX - d.sx) / zoom,
        y: d.orig.y + (e.clientY - d.sy) / zoom,
      });
    } else if (d.mode === 'resize') {
      const dx = (e.clientX - d.sx) / zoom;
      const ratio = d.orig.height / Math.max(1, d.orig.width);
      const nextW = Math.max(40, d.orig.width + dx);
      onChange({ width: nextW, height: Math.max(30, nextW * ratio) });
    } else if (d.mode === 'rotate') {
      const angle = (Math.atan2(e.clientY - d.center.y, e.clientX - d.center.x) * 180) / Math.PI;
      onChange({ rotation: Math.round(angle - d.startAngle) });
    }
  };

  const handleUp = (e: React.PointerEvent) => {
    if (dragRef.current) {
      e.stopPropagation();
      dragRef.current = null;
    }
  };

  if (!url) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: item.x,
        top: item.y,
        width: item.width,
        height: item.height,
        transform: `rotate(${item.rotation}deg)`,
        opacity: item.opacity,
        zIndex: selected ? 25 : 10,
      }}
      className={interactive ? 'pointer-events-auto' : 'pointer-events-none'}
      onPointerDown={(e) => handleDown('move', e)}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
    >
      <img
        src={url}
        alt=""
        draggable={false}
        className={`w-full h-full object-contain rounded ${
          selected ? 'ring-2 ring-teal-500' : ''
        }`}
      />
      {selected && interactive && (
        <>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
            title="Xóa ảnh"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <div
            onPointerDown={(e) => handleDown('rotate', e)}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            className="absolute -top-7 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-teal-600 text-teal-700 flex items-center justify-center shadow cursor-grab"
            title="Xoay ảnh"
          >
            <RotateCw className="w-3 h-3" />
          </div>
          <div
            onPointerDown={(e) => handleDown('resize', e)}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            className="absolute -bottom-2 -right-2 w-4 h-4 rounded-sm bg-teal-600 border-2 border-white shadow cursor-nwse-resize"
          />
        </>
      )}
    </div>
  );
};

const StickerElement: React.FC<{
  item: StickerItem;
  selected: boolean;
  interactive: boolean;
  zoom: number;
  onSelect: () => void;
  onStartTransform: () => void;
  onChange: (patch: Partial<StickerItem>) => void;
  onDelete: () => void;
}> = ({
  item,
  selected,
  interactive,
  zoom,
  onSelect,
  onStartTransform,
  onChange,
  onDelete,
}) => {
  const def = getStickerById(item.stickerId);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    sx: number;
    sy: number;
    orig: StickerItem;
    center: Point2D;
    startAngle: number;
  } | null>(null);

  if (!def) return null;

  const handleDown = (mode: 'move' | 'resize' | 'rotate', e: React.PointerEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect();
    onStartTransform();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const parentRect = (e.currentTarget as HTMLElement)
      .closest('.page-sheet')
      ?.getBoundingClientRect();
    const cx = (parentRect?.left ?? 0) + (item.x + item.width / 2) * zoom;
    const cy = (parentRect?.top ?? 0) + (item.y + item.height / 2) * zoom;
    dragRef.current = {
      mode,
      sx: e.clientX,
      sy: e.clientY,
      orig: { ...item },
      center: { x: cx, y: cy },
      startAngle:
        (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI - item.rotation,
    };
  };

  const handleMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    if (d.mode === 'move') {
      onChange({
        x: d.orig.x + (e.clientX - d.sx) / zoom,
        y: d.orig.y + (e.clientY - d.sy) / zoom,
      });
    } else if (d.mode === 'resize') {
      const dx = (e.clientX - d.sx) / zoom;
      const ratio = d.orig.height / Math.max(1, d.orig.width);
      const nextW = Math.max(28, d.orig.width + dx);
      onChange({ width: nextW, height: Math.max(20, nextW * ratio) });
    } else if (d.mode === 'rotate') {
      const angle = (Math.atan2(e.clientY - d.center.y, e.clientX - d.center.x) * 180) / Math.PI;
      onChange({ rotation: Math.round(angle - d.startAngle) });
    }
  };

  const handleUp = (e: React.PointerEvent) => {
    if (dragRef.current) {
      e.stopPropagation();
      dragRef.current = null;
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: item.x,
        top: item.y,
        width: item.width,
        height: item.height,
        transform: `rotate(${item.rotation}deg)`,
        zIndex: selected ? 26 : 14,
      }}
      className={interactive ? 'pointer-events-auto cursor-move' : 'pointer-events-none'}
      onPointerDown={(e) => handleDown('move', e)}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
    >
      <img
        src={stickerSvgToDataUrl(def.svg)}
        alt={def.name}
        draggable={false}
        className={`w-full h-full object-contain ${
          selected ? 'ring-2 ring-teal-500 rounded-md' : ''
        }`}
      />
      {selected && interactive && (
        <>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <div
            onPointerDown={(e) => handleDown('rotate', e)}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            className="absolute -top-7 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-teal-600 text-teal-700 flex items-center justify-center shadow cursor-grab"
          >
            <RotateCw className="w-3 h-3" />
          </div>
          <div
            onPointerDown={(e) => handleDown('resize', e)}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            className="absolute -bottom-2 -right-2 w-4 h-4 rounded-sm bg-teal-600 border-2 border-white shadow cursor-nwse-resize"
          />
        </>
      )}
    </div>
  );
};

const PageSheetInner: React.FC<PageSheetProps> = ({
  page,
  pageNumber,
  totalPages,
  isActive,
  assetsMap,
  zoom,
  isZoomLocked,
  stylusOnly,
  spacePressed,
  activeTool,
  penConfig,
  highlighterConfig,
  laserConfig,
  eraserConfig,
  shapeConfig,
  activeTapeStyleId,
  ruler,
  selection,
  viewportRef,
  registerPageRef,
  onActivatePage,
  onZoomChange,
  onRulerChange,
  onSelectionChange,
  onUpdatePageById,
  onCommitHistorySnapshotById,
  onCreateFlashcardFromText,
  onTouchPullChange,
  onTouchPullRelease,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isNearViewport, setIsNearViewport] = useState(isActive || pageNumber <= 2);
  const [settledZoom, setSettledZoom] = useState(zoom);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activeSnapEdge, setActiveSnapEdge] = useState<RulerEdge | null>(null);

  // Debounce canvas backing-store scale during pinch/slider zoom for silky GPU scaling
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledZoom(zoom), 180);
    return () => window.clearTimeout(timer);
  }, [zoom]);

  // Active gesture state refs
  const drawingStrokeRef = useRef<Stroke | null>(null);
  const cachedRectRef = useRef<DOMRect | null>(null);
  const liveCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const liveRafRef = useRef<number | null>(null);
  const prevDirtyRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const inkRenderMetaRef = useRef<{
    w: number;
    h: number;
    scale: number;
    isDark: boolean;
    shapesRef: ShapeItem[] | null;
    count: number;
    lastId: string | null;
  }>({ w: 0, h: 0, scale: 0, isDark: false, shapesRef: null, count: 0, lastId: null });
  const laserStrokesRef = useRef<LaserStroke[]>([]);
  const activeLaserRef = useRef<LaserStroke | null>(null);
  const laserRafRef = useRef<number | null>(null);
  const lockedEdgeRef = useRef<RulerEdge | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdAnchorRef = useRef<Point2D | null>(null);
  const snappedToLineRef = useRef(false);
  const drawingShapeRef = useRef<ShapeItem | null>(null);
  const drawingTapeStartRef = useRef<Point2D | null>(null);
  const lassoPolygonRef = useRef<Point2D[] | null>(null);
  const erasingActiveRef = useRef(false);
  const activeDrawPointerIdRef = useRef<number | null>(null);
  const activeTouchesRef = useRef<Map<number, Point2D>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const touchPullProgressRef = useRef(0);
  const panStateRef = useRef<{
    sx: number;
    sy: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const lassoDragRef = useRef<{
    sx: number;
    sy: number;
    lastDx: number;
    lastDy: number;
  } | null>(null);
  const textDragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    sx: number;
    sy: number;
    orig: TextBoxItem;
  } | null>(null);
  const tapeDragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    sx: number;
    sy: number;
    orig: StudyTapeItem;
    moved: boolean;
  } | null>(null);

  const paperPalette = PAPER_COLORS[page.paperColor] ?? PAPER_COLORS.white;
  const isDarkPaper = paperPalette.isDark;
  const shouldRenderCanvas = isNearViewport || isActive;

  // Bind DOM ref for parent scroll sync
  const setContainerRef = useCallback(
    (el: HTMLDivElement | null) => {
      outerRef.current = el;
      registerPageRef(page.id, el);
    },
    [page.id, registerPageRef]
  );

  // Lazy mount/render canvas layers only near viewport (release far pages to save GPU RAM)
  useEffect(() => {
    const el = outerRef.current;
    const vp = viewportRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      { root: vp, rootMargin: '1100px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [viewportRef]);

  const onUpdatePage = useCallback(
    (updater: (prev: Page) => Page, recordHistory = false) => {
      onUpdatePageById(page.id, updater, recordHistory);
    },
    [page.id, onUpdatePageById]
  );

  const onCommitHistorySnapshot = useCallback(() => {
    onCommitHistorySnapshotById(page.id);
  }, [page.id, onCommitHistorySnapshotById]);

  // Capped DPR based on settledZoom so zooming uses cheap GPU CSS transform until settled
  const renderScale = useMemo(() => {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return Math.min(dpr * Math.max(1, settledZoom), 2.25);
  }, [settledZoom]);

  useEffect(() => {
    if (!isActive) setEditingTextId(null);
  }, [isActive]);

  useEffect(() => {
    if (activeTool !== 'text' && activeTool !== 'lasso' && activeTool !== 'hand') {
      setEditingTextId(null);
    }
  }, [activeTool]);

  // 1. Render Background Canvas (Paper template + optional PDF)
  useEffect(() => {
    if (!shouldRenderCanvas) return;
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (page.pdfBg) {
      const pdfAsset = assetsMap.get(page.pdfBg.assetId);
      if (pdfAsset) {
        renderPdfPageToCanvas(
          pdfAsset.id,
          pdfAsset.data,
          page.pdfBg.pageIndex,
          canvas,
          page.width,
          page.height,
          renderScale
        ).catch(() => {
          canvas.width = Math.round(page.width * renderScale);
          canvas.height = Math.round(page.height * renderScale);
          ctx.save();
          ctx.scale(renderScale, renderScale);
          drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
          ctx.restore();
        });
        return;
      }
    }

    canvas.width = Math.round(page.width * renderScale);
    canvas.height = Math.round(page.height * renderScale);
    ctx.save();
    ctx.scale(renderScale, renderScale);
    drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
    ctx.restore();
  }, [
    shouldRenderCanvas,
    page.id,
    page.template,
    page.paperColor,
    page.width,
    page.height,
    page.pdfBg,
    assetsMap,
    renderScale,
  ]);

  // 2. Incremental Committed Ink & Shapes Canvas (avoids full GPU texture reallocation per stroke)
  useEffect(() => {
    if (!shouldRenderCanvas) {
      inkRenderMetaRef.current = {
        w: 0,
        h: 0,
        scale: 0,
        isDark: isDarkPaper,
        shapesRef: null,
        count: 0,
        lastId: null,
      };
      return;
    }
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetW = Math.round(page.width * renderScale);
    const targetH = Math.round(page.height * renderScale);
    const meta = inkRenderMetaRef.current;
    const strokes = page.strokes;
    const lastId = strokes.length > 0 ? strokes[strokes.length - 1].id : null;

    const needsResize = canvas.width !== targetW || canvas.height !== targetH;
    const canAppendOne =
      !needsResize &&
      meta.scale === renderScale &&
      meta.isDark === isDarkPaper &&
      meta.shapesRef === page.shapes &&
      strokes.length === meta.count + 1 &&
      (meta.count === 0 || (strokes[meta.count - 1]?.id ?? null) === meta.lastId);

    if (canAppendOne) {
      ctx.save();
      ctx.scale(renderScale, renderScale);
      drawStroke(ctx, strokes[strokes.length - 1], isDarkPaper);
      ctx.restore();
      inkRenderMetaRef.current = {
        w: targetW,
        h: targetH,
        scale: renderScale,
        isDark: isDarkPaper,
        shapesRef: page.shapes,
        count: strokes.length,
        lastId,
      };
      return;
    }

    if (needsResize) {
      canvas.width = targetW;
      canvas.height = targetH;
    } else {
      ctx.clearRect(0, 0, targetW, targetH);
    }

    ctx.save();
    ctx.scale(renderScale, renderScale);
    for (const sh of page.shapes) drawShape(ctx, sh);
    for (const st of strokes) drawStroke(ctx, st, isDarkPaper);
    ctx.restore();

    inkRenderMetaRef.current = {
      w: targetW,
      h: targetH,
      scale: renderScale,
      isDark: isDarkPaper,
      shapesRef: page.shapes,
      count: strokes.length,
      lastId,
    };
  }, [shouldRenderCanvas, page.strokes, page.shapes, page.width, page.height, isDarkPaper, renderScale]);

  // Size live canvas & prefer low-latency desynchronized 2D context
  useEffect(() => {
    if (!shouldRenderCanvas) {
      liveCtxRef.current = null;
      prevDirtyRectRef.current = null;
      return;
    }
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const targetW = Math.round(page.width * renderScale);
    const targetH = Math.round(page.height * renderScale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    liveCtxRef.current =
      (canvas.getContext('2d', { desynchronized: true }) as CanvasRenderingContext2D | null) ??
      canvas.getContext('2d');
    prevDirtyRectRef.current = null;
  }, [shouldRenderCanvas, page.width, page.height, renderScale]);

  const drawLiveLayer = useCallback(
    (extra?: { cursor?: Point2D; tapePreview?: { x: number; y: number; w: number; h: number } }) => {
      const canvas = liveCanvasRef.current;
      if (!canvas) return;
      const ctx = liveCtxRef.current ?? canvas.getContext('2d');
      if (!ctx) return;

      const hasOnlyStroke =
        drawingStrokeRef.current !== null &&
        laserStrokesRef.current.length === 0 &&
        !drawingShapeRef.current &&
        !lassoPolygonRef.current &&
        !extra?.tapePreview &&
        !extra?.cursor;

      if (hasOnlyStroke && prevDirtyRectRef.current) {
        const d = prevDirtyRectRef.current;
        ctx.clearRect(d.x, d.y, d.w, d.h);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        prevDirtyRectRef.current = null;
      }

      ctx.save();
      ctx.scale(renderScale, renderScale);

      if (drawingStrokeRef.current) {
        const active = drawingStrokeRef.current;
        drawStroke(ctx, active, isDarkPaper);
        if (snappedToLineRef.current && active.points.length >= 2) {
          const pts = active.points;
          const ends = [pts[0], pts[pts.length - 1]];
          ctx.save();
          ctx.fillStyle = '#0F766E';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          for (const ep of ends) {
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
        // Track dirty rect in pixel coordinates for fast incremental clears
        const pts = active.points;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const p of pts) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
        const pad = Math.max(16, active.width * 2.2);
        const rx = Math.max(0, Math.floor((minX - pad) * renderScale));
        const ry = Math.max(0, Math.floor((minY - pad) * renderScale));
        const rx2 = Math.min(canvas.width, Math.ceil((maxX + pad) * renderScale));
        const ry2 = Math.min(canvas.height, Math.ceil((maxY + pad) * renderScale));
        prevDirtyRectRef.current = { x: rx, y: ry, w: Math.max(1, rx2 - rx), h: Math.max(1, ry2 - ry) };
      } else {
        prevDirtyRectRef.current = null;
      }
      if (laserStrokesRef.current.length > 0) {
        const now = Date.now();
        const alive: LaserStroke[] = [];
        for (const ls of laserStrokesRef.current) {
          const alpha = computeLaserOpacity(ls.finishedAt, now, ls.durationMs);
          if (alpha > 0) {
            drawLaserStroke(ctx, ls, alpha);
            alive.push(ls);
          }
        }
        laserStrokesRef.current = alive;
      }
      if (drawingShapeRef.current) {
        drawShape(ctx, drawingShapeRef.current);
      }
      if (lassoPolygonRef.current && lassoPolygonRef.current.length > 1) {
        const poly = lassoPolygonRef.current;
        ctx.save();
        ctx.strokeStyle = '#0F766E';
        ctx.fillStyle = 'rgba(20, 184, 166, 0.1)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (extra?.tapePreview) {
        const { x, y, w, h } = extra.tapePreview;
        ctx.save();
        ctx.fillStyle = 'rgba(253, 230, 138, 0.72)';
        ctx.strokeStyle = '#EAB308';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (activeTool === 'eraser' && extra?.cursor) {
        ctx.save();
        ctx.strokeStyle = '#475569';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(extra.cursor.x, extra.cursor.y, eraserConfig.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    },
    [renderScale, isDarkPaper, activeTool, eraserConfig.size]
  );

  const ensureLaserLoop = useCallback(() => {
    if (laserRafRef.current !== null) return;
    const tick = () => {
      drawLiveLayer();
      if (laserStrokesRef.current.length > 0) {
        laserRafRef.current = requestAnimationFrame(tick);
      } else {
        laserRafRef.current = null;
      }
    };
    laserRafRef.current = requestAnimationFrame(tick);
  }, [drawLiveLayer]);

  const scheduleLiveRedraw = useCallback(() => {
    if (liveRafRef.current !== null) return;
    liveRafRef.current = requestAnimationFrame(() => {
      liveRafRef.current = null;
      drawLiveLayer();
    });
  }, [drawLiveLayer]);

  useEffect(() => {
    return () => {
      if (liveRafRef.current !== null) {
        cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = null;
      }
      if (laserRafRef.current !== null) {
        cancelAnimationFrame(laserRafRef.current);
        laserRafRef.current = null;
      }
    };
  }, []);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHoldTimer();
  }, [clearHoldTimer]);

  const scheduleHoldStraightSnap = useCallback(() => {
    clearHoldTimer();
    const st = drawingStrokeRef.current;
    if (
      !st ||
      lockedEdgeRef.current !== null ||
      snappedToLineRef.current ||
      (st.tool === 'highlighter' && highlighterConfig.straightLine)
    ) {
      return;
    }
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      const active = drawingStrokeRef.current;
      if (!active || lockedEdgeRef.current !== null || snappedToLineRef.current) return;
      if (!canSnapToStraightLine(active.points, 18)) return;
      const start = active.points[0];
      const last = active.points[active.points.length - 1];
      const snappedEnd = snapStraightLineEnd(start, last, 4);
      active.points = [start, { ...last, x: snappedEnd.x, y: snappedEnd.y }];
      snappedToLineRef.current = true;
      drawLiveLayer();
    }, HOLD_STRAIGHT_MS);
  }, [clearHoldTimer, highlighterConfig.straightLine, drawLiveLayer]);

  const getPageCoords = (e: { clientX: number; clientY: number }): Point2D => {
    const rect = cachedRectRef.current ?? liveCanvasRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    };
  };

  const applyEraseAt = (pt: Point2D) => {
    const r = eraserConfig.size;
    onUpdatePage((prev) => {
      let changed = false;
      let nextStrokes = prev.strokes;
      if (eraserConfig.mode === 'stroke') {
        const kept = prev.strokes.filter((st) => !hitTestStroke(st, pt, r));
        if (kept.length !== prev.strokes.length) {
          nextStrokes = kept;
          changed = true;
        }
      } else {
        const out: Stroke[] = [];
        for (const st of prev.strokes) {
          const pieces = eraseStrokePartially(st, pt, r);
          if (pieces.length !== 1 || pieces[0] !== st) {
            changed = true;
          }
          out.push(...pieces);
        }
        nextStrokes = out;
      }

      const nextShapes = prev.shapes.filter((sh) => !hitTestShape(sh, pt, r));
      if (nextShapes.length !== prev.shapes.length) {
        changed = true;
      }

      if (!changed) return prev;
      return {
        ...prev,
        strokes: nextStrokes,
        shapes: nextShapes,
        updatedAt: Date.now(),
      };
    }, false);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const isTouch = e.pointerType === 'touch';
    const isDrawingTool =
      activeTool === 'pen' ||
      activeTool === 'highlighter' ||
      activeTool === 'laser' ||
      activeTool === 'eraser' ||
      activeTool === 'shape' ||
      activeTool === 'lasso' ||
      activeTool === 'tape';

    if (isTouch && activeDrawPointerIdRef.current !== null) {
      e.preventDefault();
      return;
    }

    // Stylus-only mode: touch on drawing tools NEVER draws; use 1 finger to pan and 2 fingers to pinch-zoom
    if (isTouch && stylusOnly && isDrawingTool) {
      if (isZoomLocked) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchesRef.current.size === 1) {
        const vp = viewportRef.current;
        if (vp) {
          panStateRef.current = {
            sx: e.clientX,
            sy: e.clientY,
            scrollLeft: vp.scrollLeft,
            scrollTop: vp.scrollTop,
          };
        }
      } else if (activeTouchesRef.current.size === 2) {
        panStateRef.current = null;
        const pts = Array.from(activeTouchesRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartRef.current = { dist: Math.max(10, dist), zoom };
      }
      return;
    }

    if (activeTool === 'hand' || spacePressed || e.button === 1) {
      if (isZoomLocked) return;
      const vp = viewportRef.current;
      if (!vp) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      if (isTouch) {
        activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchesRef.current.size === 2) {
          panStateRef.current = null;
          const pts = Array.from(activeTouchesRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          pinchStartRef.current = { dist: Math.max(10, dist), zoom };
          return;
        }
      }
      panStateRef.current = {
        sx: e.clientX,
        sy: e.clientY,
        scrollLeft: vp.scrollLeft,
        scrollTop: vp.scrollTop,
      };
      return;
    }

    if (e.button !== 0) return;

    if (isDrawingTool && activeDrawPointerIdRef.current !== null) {
      return;
    }

    // Activate this page immediately when drawing/interacting
    if (!isActive) {
      onActivatePage(page.id);
    }

    const rawPt = getPageCoords(e);

    if (activeTool !== 'lasso') {
      onSelectionChange({ kind: 'none' });
      setEditingTextId(null);
    }

    const activeRuler = isActive ? ruler : { ...ruler, visible: false };

    if (activeTool === 'laser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeDrawPointerIdRef.current = e.pointerId;
      const snap = projectPointToRulerEdge(rawPt, activeRuler, 24);
      lockedEdgeRef.current = snap.snapped ? snap.edge : null;
      setActiveSnapEdge(snap.snapped ? snap.edge : null);

      const pt: StrokePoint = {
        x: snap.projectedPoint.x,
        y: snap.projectedPoint.y,
        pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
        timestamp: Date.now(),
      };
      const clampedSec = Math.max(2, Math.min(15, laserConfig.durationSec));
      const ls: LaserStroke = {
        id: createId('ls'),
        color: laserConfig.color,
        width: laserConfig.width,
        durationMs: clampedSec * 1000,
        points: [pt],
        finishedAt: null,
      };
      laserStrokesRef.current.push(ls);
      activeLaserRef.current = ls;
      ensureLaserLoop();
      return;
    }

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      e.currentTarget.setPointerCapture(e.pointerId);
      cachedRectRef.current = e.currentTarget.getBoundingClientRect();
      activeDrawPointerIdRef.current = e.pointerId;
      const snap = projectPointToRulerEdge(getPageCoords(e), activeRuler, 24);
      lockedEdgeRef.current = snap.snapped ? snap.edge : null;
      setActiveSnapEdge(snap.snapped ? snap.edge : null);

      const pt: StrokePoint = {
        x: snap.projectedPoint.x,
        y: snap.projectedPoint.y,
        pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
        timestamp: performance.now(),
      };

      const isHl = activeTool === 'highlighter';
      clearHoldTimer();
      snappedToLineRef.current = false;
      holdAnchorRef.current = { x: pt.x, y: pt.y };
      drawingStrokeRef.current = {
        id: createId('st'),
        tool: isHl ? 'highlighter' : 'pen',
        penStyle: isHl ? 'ballpoint' : penConfig.style,
        color: isHl ? highlighterConfig.color : penConfig.color,
        width: isHl ? highlighterConfig.width : penConfig.widths[penConfig.activeWidthSlot],
        opacity: isHl ? highlighterConfig.opacity : 1,
        points: [pt],
        createdAt: Date.now(),
      };
      scheduleLiveRedraw();
      return;
    }

    if (activeTool === 'eraser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeDrawPointerIdRef.current = e.pointerId;
      onCommitHistorySnapshot();
      erasingActiveRef.current = true;
      applyEraseAt(rawPt);
      drawLiveLayer({ cursor: rawPt });
      return;
    }

    if (activeTool === 'shape') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeDrawPointerIdRef.current = e.pointerId;
      drawingShapeRef.current = {
        id: createId('sh'),
        type: shapeConfig.type,
        x1: rawPt.x,
        y1: rawPt.y,
        x2: rawPt.x,
        y2: rawPt.y,
        strokeColor: shapeConfig.strokeColor,
        strokeWidth: shapeConfig.strokeWidth,
        fillColor: shapeConfig.fillEnabled ? shapeConfig.fillColor : null,
        dashed: shapeConfig.dashed,
        opacity: 1,
      };
      drawLiveLayer();
      return;
    }

    if (activeTool === 'text') {
      const id = createId('tb');
      const newBox: TextBoxItem = {
        id,
        x: Math.max(16, Math.min(page.width - 240, rawPt.x)),
        y: Math.max(16, Math.min(page.height - 80, rawPt.y)),
        width: 240,
        height: 60,
        text: '',
        fontSize: 16,
        fontFamily: FONT_FAMILIES[0].value,
        color: isDarkPaper ? '#F8FAFC' : '#1F2421',
        bgColor: 'transparent',
        bold: false,
        italic: false,
        align: 'left',
      };
      onUpdatePage(
        (prev) => ({
          ...prev,
          textBoxes: [...prev.textBoxes, newBox],
          updatedAt: Date.now(),
        }),
        true
      );
      onSelectionChange({ kind: 'text', id });
      setEditingTextId(id);
      return;
    }

    if (activeTool === 'tape') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeDrawPointerIdRef.current = e.pointerId;
      drawingTapeStartRef.current = rawPt;
      return;
    }

    if (activeTool === 'lasso') {
      e.currentTarget.setPointerCapture(e.pointerId);
      activeDrawPointerIdRef.current = e.pointerId;
      onSelectionChange({ kind: 'none' });
      lassoPolygonRef.current = [rawPt];
      drawLiveLayer();
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchesRef.current.size === 2 && pinchStartRef.current && !isZoomLocked) {
        const pts = Array.from(activeTouchesRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = dist / pinchStartRef.current.dist;
        const nextZoom = Math.max(
          0.4,
          Math.min(3, Math.round(pinchStartRef.current.zoom * ratio * 100) / 100)
        );
        onZoomChange(nextZoom);
        return;
      }
    }

    if (panStateRef.current) {
      if (e.pointerType === 'touch' && activeTouchesRef.current.size > 1) return;
      if (isZoomLocked) {
        panStateRef.current = null;
        return;
      }
      const vp = viewportRef.current;
      if (!vp) return;
      const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
      const desiredTop = panStateRef.current.scrollTop - (e.clientY - panStateRef.current.sy);
      vp.scrollLeft = panStateRef.current.scrollLeft - (e.clientX - panStateRef.current.sx);
      vp.scrollTop = desiredTop;

      if (e.pointerType === 'touch' && desiredTop > maxScroll + 2) {
        const pullPx = desiredTop - maxScroll;
        const progress = Math.min(1, pullPx / 75);
        touchPullProgressRef.current = progress;
        onTouchPullChange(progress);
      } else if (touchPullProgressRef.current > 0) {
        touchPullProgressRef.current = 0;
        onTouchPullChange(0);
      }
      return;
    }

    const rawPt = getPageCoords(e);

    if (activeLaserRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      let targetPt = rawPt;
      if (lockedEdgeRef.current && isActive && ruler.visible) {
        targetPt = constrainPointToRulerEdge(rawPt, ruler, lockedEdgeRef.current);
      }
      const ls = activeLaserRef.current;
      const last = ls.points[ls.points.length - 1];
      if (!last || Math.hypot(targetPt.x - last.x, targetPt.y - last.y) >= 0.4) {
        ls.points.push({
          x: targetPt.x,
          y: targetPt.y,
          pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
          timestamp: Date.now(),
        });
      }
      ensureLaserLoop();
      return;
    }

    if (drawingStrokeRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      const st = drawingStrokeRef.current;
      const coalesced =
        typeof e.nativeEvent.getCoalescedEvents === 'function'
          ? e.nativeEvent.getCoalescedEvents()
          : [];
      const samples: Array<{ clientX: number; clientY: number; pressure: number; pointerType: string }> =
        coalesced.length > 0 ? coalesced : [e];
      const nowPerf = performance.now();

      for (let idx = 0; idx < samples.length; idx++) {
        const s = samples[idx];
        let targetPt = getPageCoords(s);
        if (lockedEdgeRef.current && isActive && ruler.visible) {
          targetPt = constrainPointToRulerEdge(targetPt, ruler, lockedEdgeRef.current);
        }

        const pt: StrokePoint = {
          x: targetPt.x,
          y: targetPt.y,
          pressure: s.pointerType === 'pen' ? s.pressure || 0.5 : 0.5,
          timestamp: nowPerf - (samples.length - 1 - idx) * 2,
        };

        if (snappedToLineRef.current) {
          const start = st.points[0];
          const snappedEnd = snapStraightLineEnd(start, pt, 4);
          st.points = [start, { ...pt, x: snappedEnd.x, y: snappedEnd.y }];
          continue;
        }

        if (st.tool === 'highlighter' && highlighterConfig.straightLine && !lockedEdgeRef.current) {
          const start = st.points[0];
          const dx = Math.abs(pt.x - start.x);
          const dy = Math.abs(pt.y - start.y);
          const endPt = dy < 14 && dx > 24 ? { ...pt, y: start.y } : pt;
          st.points = [start, endPt];
        } else {
          const last = st.points[st.points.length - 1];
          if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 0.4) {
            st.points.push(pt);
          }

          if (!lockedEdgeRef.current) {
            if (!holdAnchorRef.current || distance(holdAnchorRef.current, pt) > HOLD_JITTER_RADIUS) {
              holdAnchorRef.current = { x: pt.x, y: pt.y };
              clearHoldTimer();
              if (canSnapToStraightLine(st.points, 18)) {
                scheduleHoldStraightSnap();
              }
            } else if (holdTimerRef.current === null && canSnapToStraightLine(st.points, 18)) {
              scheduleHoldStraightSnap();
            }
          }
        }
      }
      scheduleLiveRedraw();
      return;
    }

    if (erasingActiveRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      applyEraseAt(rawPt);
      drawLiveLayer({ cursor: rawPt });
      return;
    }

    if (activeTool === 'eraser') {
      drawLiveLayer({ cursor: rawPt });
      return;
    }

    if (drawingShapeRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      drawingShapeRef.current.x2 = rawPt.x;
      drawingShapeRef.current.y2 = rawPt.y;
      drawLiveLayer();
      return;
    }

    if (drawingTapeStartRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      const s = drawingTapeStartRef.current;
      const x = Math.min(s.x, rawPt.x);
      const y = Math.min(s.y, rawPt.y);
      const w = Math.abs(rawPt.x - s.x);
      const h = Math.abs(rawPt.y - s.y);
      drawLiveLayer({ tapePreview: { x, y, w, h } });
      return;
    }

    if (lassoPolygonRef.current) {
      if (e.pointerId !== activeDrawPointerIdRef.current) return;
      lassoPolygonRef.current.push(rawPt);
      drawLiveLayer();
    }
  };

  const finishActiveDrawPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      activeTouchesRef.current.delete(e.pointerId);
      if (activeTouchesRef.current.size < 2) {
        pinchStartRef.current = null;
      }
      if (activeTouchesRef.current.size === 0) {
        panStateRef.current = null;
        if (touchPullProgressRef.current > 0) {
          onTouchPullRelease(touchPullProgressRef.current);
          touchPullProgressRef.current = 0;
        }
      }
    }

    if (activeDrawPointerIdRef.current !== e.pointerId) {
      if (panStateRef.current && e.pointerType !== 'touch') {
        panStateRef.current = null;
      }
      return;
    }
    activeDrawPointerIdRef.current = null;

    if (activeLaserRef.current) {
      activeLaserRef.current.finishedAt = Date.now();
      activeLaserRef.current = null;
      lockedEdgeRef.current = null;
      setActiveSnapEdge(null);
      ensureLaserLoop();
      return;
    }

    if (drawingStrokeRef.current) {
      const finished = drawingStrokeRef.current;
      drawingStrokeRef.current = null;
      cachedRectRef.current = null;
      lockedEdgeRef.current = null;
      clearHoldTimer();
      holdAnchorRef.current = null;
      snappedToLineRef.current = false;
      if (liveRafRef.current !== null) {
        cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = null;
      }
      prevDirtyRectRef.current = null;
      setActiveSnapEdge(null);
      drawLiveLayer();
      if (finished.points.length > 0) {
        onUpdatePage(
          (prev) => ({
            ...prev,
            strokes: [...prev.strokes, finished],
            updatedAt: Date.now(),
          }),
          true
        );
      }
      return;
    }

    if (erasingActiveRef.current) {
      erasingActiveRef.current = false;
      drawLiveLayer();
      return;
    }

    if (drawingShapeRef.current) {
      const sh = drawingShapeRef.current;
      drawingShapeRef.current = null;
      drawLiveLayer();
      if (Math.hypot(sh.x2 - sh.x1, sh.y2 - sh.y1) >= 6) {
        onUpdatePage(
          (prev) => ({
            ...prev,
            shapes: [...prev.shapes, sh],
            updatedAt: Date.now(),
          }),
          true
        );
      }
      return;
    }

    if (drawingTapeStartRef.current) {
      const rawPt = getPageCoords(e);
      const s = drawingTapeStartRef.current;
      drawingTapeStartRef.current = null;
      drawLiveLayer();
      const x = Math.min(s.x, rawPt.x);
      const y = Math.min(s.y, rawPt.y);
      const w = Math.max(48, Math.abs(rawPt.x - s.x));
      const h = Math.max(24, Math.abs(rawPt.y - s.y));
      const tape: StudyTapeItem = {
        id: createId('tape'),
        x,
        y,
        width: w,
        height: h,
        styleId: activeTapeStyleId,
        revealed: false,
        label: 'Bấm để xem',
      };
      onUpdatePage(
        (prev) => ({
          ...prev,
          tapes: [...prev.tapes, tape],
          updatedAt: Date.now(),
        }),
        true
      );
      onSelectionChange({ kind: 'tape', id: tape.id });
      return;
    }

    if (lassoPolygonRef.current) {
      const poly = lassoPolygonRef.current;
      lassoPolygonRef.current = null;
      drawLiveLayer();
      if (poly.length < 4) return;

      const strokeIds = page.strokes
        .filter((st) => st.points.some((p) => isPointInPolygon(p, poly)))
        .map((st) => st.id);
      const shapeIds = page.shapes
        .filter((sh) => {
          const cx = (sh.x1 + sh.x2) / 2;
          const cy = (sh.y1 + sh.y2) / 2;
          return isPointInPolygon({ x: cx, y: cy }, poly);
        })
        .map((sh) => sh.id);
      const textBoxIds = page.textBoxes
        .filter((tb) =>
          isPointInPolygon({ x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 }, poly)
        )
        .map((tb) => tb.id);
      const stickerIds = page.stickers
        .filter((stk) =>
          isPointInPolygon({ x: stk.x + stk.width / 2, y: stk.y + stk.height / 2 }, poly)
        )
        .map((stk) => stk.id);
      const imageIds = page.images
        .filter((im) =>
          isPointInPolygon({ x: im.x + im.width / 2, y: im.y + im.height / 2 }, poly)
        )
        .map((im) => im.id);
      const tapeIds = page.tapes
        .filter((tp) =>
          isPointInPolygon({ x: tp.x + tp.width / 2, y: tp.y + tp.height / 2 }, poly)
        )
        .map((tp) => tp.id);

      const rects = [
        ...page.strokes.filter((s) => strokeIds.includes(s.id)).map(getStrokeBounds),
        ...page.shapes.filter((s) => shapeIds.includes(s.id)).map(getShapeBounds),
        ...page.textBoxes
          .filter((t) => textBoxIds.includes(t.id))
          .map((t) => ({ x: t.x, y: t.y, width: t.width, height: t.height })),
        ...page.stickers
          .filter((s) => stickerIds.includes(s.id))
          .map((s) => ({ x: s.x, y: s.y, width: s.width, height: s.height })),
        ...page.images
          .filter((i) => imageIds.includes(i.id))
          .map((i) => ({ x: i.x, y: i.y, width: i.width, height: i.height })),
        ...page.tapes
          .filter((t) => tapeIds.includes(t.id))
          .map((t) => ({ x: t.x, y: t.y, width: t.width, height: t.height })),
      ];

      const bounds = unionBounds(rects);
      if (!bounds) {
        onSelectionChange({ kind: 'none' });
        return;
      }
      onSelectionChange({
        kind: 'lasso',
        strokeIds,
        shapeIds,
        textBoxIds,
        imageIds,
        stickerIds,
        tapeIds,
        bounds,
      });
    }
  };

  // Lasso group drag handlers
  const handleLassoDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    onCommitHistorySnapshot();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    lassoDragRef.current = { sx: e.clientX, sy: e.clientY, lastDx: 0, lastDy: 0 };
  };

  const handleLassoDragMove = (e: React.PointerEvent) => {
    const d = lassoDragRef.current;
    if (!d || selection.kind !== 'lasso' || !selection.bounds) return;
    e.stopPropagation();
    const totalDx = (e.clientX - d.sx) / zoom;
    const totalDy = (e.clientY - d.sy) / zoom;
    const dx = totalDx - d.lastDx;
    const dy = totalDy - d.lastDy;
    d.lastDx = totalDx;
    d.lastDy = totalDy;

    const sSet = new Set(selection.strokeIds ?? []);
    const shSet = new Set(selection.shapeIds ?? []);
    const tbSet = new Set(selection.textBoxIds ?? []);
    const imSet = new Set(selection.imageIds ?? []);
    const stkSet = new Set(selection.stickerIds ?? []);
    const tpSet = new Set(selection.tapeIds ?? []);

    onUpdatePage(
      (prev) => ({
        ...prev,
        strokes: prev.strokes.map((s) =>
          sSet.has(s.id)
            ? { ...s, points: s.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) }
            : s
        ),
        shapes: prev.shapes.map((sh) =>
          shSet.has(sh.id)
            ? { ...sh, x1: sh.x1 + dx, y1: sh.y1 + dy, x2: sh.x2 + dx, y2: sh.y2 + dy }
            : sh
        ),
        textBoxes: prev.textBoxes.map((tb) =>
          tbSet.has(tb.id) ? { ...tb, x: tb.x + dx, y: tb.y + dy } : tb
        ),
        images: prev.images.map((im) =>
          imSet.has(im.id) ? { ...im, x: im.x + dx, y: im.y + dy } : im
        ),
        stickers: prev.stickers.map((stk) =>
          stkSet.has(stk.id) ? { ...stk, x: stk.x + dx, y: stk.y + dy } : stk
        ),
        tapes: prev.tapes.map((tp) =>
          tpSet.has(tp.id) ? { ...tp, x: tp.x + dx, y: tp.y + dy } : tp
        ),
        updatedAt: Date.now(),
      }),
      false
    );

    onSelectionChange({
      ...selection,
      bounds: {
        ...selection.bounds,
        x: selection.bounds.x + dx,
        y: selection.bounds.y + dy,
      },
    });
  };

  const handleLassoRecolor = (color: string) => {
    if (selection.kind !== 'lasso') return;
    const sSet = new Set(selection.strokeIds ?? []);
    const shSet = new Set(selection.shapeIds ?? []);
    onUpdatePage(
      (prev) => ({
        ...prev,
        strokes: prev.strokes.map((s) => (sSet.has(s.id) ? { ...s, color } : s)),
        shapes: prev.shapes.map((sh) =>
          shSet.has(sh.id) ? { ...sh, strokeColor: color } : sh
        ),
        updatedAt: Date.now(),
      }),
      true
    );
  };

  const handleLassoDuplicate = () => {
    if (selection.kind !== 'lasso' || !selection.bounds) return;
    const offset = 24;
    const sSet = new Set(selection.strokeIds ?? []);
    const shSet = new Set(selection.shapeIds ?? []);
    const tbSet = new Set(selection.textBoxIds ?? []);
    const stkSet = new Set(selection.stickerIds ?? []);

    const newStrokeIds: string[] = [];
    const newShapeIds: string[] = [];
    const newTextIds: string[] = [];
    const newStickerIds: string[] = [];

    onUpdatePage((prev) => {
      const addStrokes = prev.strokes
        .filter((s) => sSet.has(s.id))
        .map((s) => {
          const id = createId('st');
          newStrokeIds.push(id);
          return {
            ...s,
            id,
            points: s.points.map((p) => ({ ...p, x: p.x + offset, y: p.y + offset })),
          };
        });
      const addShapes = prev.shapes
        .filter((s) => shSet.has(s.id))
        .map((s) => {
          const id = createId('sh');
          newShapeIds.push(id);
          return {
            ...s,
            id,
            x1: s.x1 + offset,
            y1: s.y1 + offset,
            x2: s.x2 + offset,
            y2: s.y2 + offset,
          };
        });
      const addTexts = prev.textBoxes
        .filter((t) => tbSet.has(t.id))
        .map((t) => {
          const id = createId('tb');
          newTextIds.push(id);
          return { ...t, id, x: t.x + offset, y: t.y + offset };
        });
      const addStickers = prev.stickers
        .filter((s) => stkSet.has(s.id))
        .map((s) => {
          const id = createId('stk');
          newStickerIds.push(id);
          return { ...s, id, x: s.x + offset, y: s.y + offset };
        });

      return {
        ...prev,
        strokes: [...prev.strokes, ...addStrokes],
        shapes: [...prev.shapes, ...addShapes],
        textBoxes: [...prev.textBoxes, ...addTexts],
        stickers: [...prev.stickers, ...addStickers],
        updatedAt: Date.now(),
      };
    }, true);

    onSelectionChange({
      kind: 'lasso',
      strokeIds: newStrokeIds,
      shapeIds: newShapeIds,
      textBoxIds: newTextIds,
      stickerIds: newStickerIds,
      imageIds: [],
      tapeIds: [],
      bounds: {
        ...selection.bounds,
        x: selection.bounds.x + offset,
        y: selection.bounds.y + offset,
      },
    });
  };

  const handleLassoDelete = () => {
    if (selection.kind !== 'lasso') return;
    const sSet = new Set(selection.strokeIds ?? []);
    const shSet = new Set(selection.shapeIds ?? []);
    const tbSet = new Set(selection.textBoxIds ?? []);
    const imSet = new Set(selection.imageIds ?? []);
    const stkSet = new Set(selection.stickerIds ?? []);
    const tpSet = new Set(selection.tapeIds ?? []);

    onUpdatePage(
      (prev) => ({
        ...prev,
        strokes: prev.strokes.filter((s) => !sSet.has(s.id)),
        shapes: prev.shapes.filter((s) => !shSet.has(s.id)),
        textBoxes: prev.textBoxes.filter((t) => !tbSet.has(t.id)),
        images: prev.images.filter((i) => !imSet.has(i.id)),
        stickers: prev.stickers.filter((s) => !stkSet.has(s.id)),
        tapes: prev.tapes.filter((t) => !tpSet.has(t.id)),
        updatedAt: Date.now(),
      }),
      true
    );
    onSelectionChange({ kind: 'none' });
  };

  const handleLassoCreateFlashcard = () => {
    const tbSet = new Set(selection.textBoxIds ?? []);
    const selectedText = page.textBoxes
      .filter((tb) => tbSet.has(tb.id))
      .map((tb) => tb.text.trim())
      .filter(Boolean)
      .join('\n');
    onCreateFlashcardFromText(selectedText || `Câu hỏi từ trang ${pageNumber}`);
  };

  const objectsInteractive =
    activeTool === 'text' ||
    activeTool === 'image' ||
    activeTool === 'sticker' ||
    activeTool === 'lasso' ||
    activeTool === 'tape' ||
    activeTool === 'hand';

  const selectedTextBox =
    isActive && selection.kind === 'text'
      ? page.textBoxes.find((tb) => tb.id === selection.id)
      : undefined;

  const canvasCursor = useMemo(() => {
    if (spacePressed || activeTool === 'hand') {
      return isZoomLocked ? 'default' : 'grab';
    }
    if (activeTool === 'eraser') return 'none';
    if (activeTool === 'text') return 'text';
    if (
      activeTool === 'pen' ||
      activeTool === 'highlighter' ||
      activeTool === 'laser' ||
      activeTool === 'shape' ||
      activeTool === 'tape'
    ) {
      return 'crosshair';
    }
    return 'default';
  }, [activeTool, spacePressed, isZoomLocked]);

  return (
    <div
      ref={setContainerRef}
      data-page-id={page.id}
      style={{
        width: page.width * zoom,
        height: page.height * zoom,
        position: 'relative',
        backgroundColor: paperPalette.bg,
      }}
      className="shrink-0 paper-sheet-shadow rounded-[2px] group"
    >
      {/* Subtle page number badge */}
      {totalPages > 1 && (
        <div
          className={`pointer-events-none absolute top-2 right-2.5 z-30 px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-[2px] transition-opacity ${
            isActive
              ? 'bg-teal-700/80 text-white opacity-90'
              : 'bg-black/25 text-white opacity-0 group-hover:opacity-80'
          }`}
        >
          Trang {pageNumber}
        </div>
      )}

      {/* Logical Coordinate Plane */}
      <div
        className="page-sheet"
        style={{
          width: page.width,
          height: page.height,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          position: 'relative',
          overflow: 'hidden',
          borderRadius: '2px',
          backgroundColor: paperPalette.bg,
        }}
      >
        {shouldRenderCanvas && (
          <>
            {/* Layer 1: Paper & PDF Background */}
            <canvas
              ref={bgCanvasRef}
              style={{ width: page.width, height: page.height }}
              className="absolute inset-0 pointer-events-none"
            />

            {/* Layer 2: Committed Ink & Shapes */}
            <canvas
              ref={inkCanvasRef}
              style={{ width: page.width, height: page.height }}
              className="absolute inset-0 pointer-events-none"
            />

            {/* Layer 3: Live Drawing Capture Surface */}
            <canvas
              ref={liveCanvasRef}
              style={{
                width: page.width,
                height: page.height,
                cursor: canvasCursor,
                touchAction: 'none',
              }}
              className="absolute inset-0 z-10"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishActiveDrawPointer}
              onPointerCancel={finishActiveDrawPointer}
              onContextMenu={(e) => e.preventDefault()}
              onPointerLeave={() => {
                if (activeTool === 'eraser') drawLiveLayer();
              }}
            />

            {/* Layer 4: Objects Overlay */}
            <div className="absolute inset-0 pointer-events-none z-20">
              {/* Images */}
              {page.images.map((im) => (
                <ImageElement
                  key={im.id}
                  item={im}
                  asset={assetsMap.get(im.assetId)}
                  selected={isActive && selection.kind === 'image' && selection.id === im.id}
                  interactive={
                    activeTool === 'image' || activeTool === 'lasso' || activeTool === 'hand'
                  }
                  zoom={zoom}
                  onSelect={() => {
                    if (!isActive) onActivatePage(page.id);
                    onSelectionChange({ kind: 'image', id: im.id });
                  }}
                  onStartTransform={onCommitHistorySnapshot}
                  onChange={(patch) =>
                    onUpdatePage(
                      (prev) => ({
                        ...prev,
                        images: prev.images.map((x) =>
                          x.id === im.id ? { ...x, ...patch } : x
                        ),
                        updatedAt: Date.now(),
                      }),
                      false
                    )
                  }
                  onDelete={() => {
                    onUpdatePage(
                      (prev) => ({
                        ...prev,
                        images: prev.images.filter((x) => x.id !== im.id),
                        updatedAt: Date.now(),
                      }),
                      true
                    );
                    onSelectionChange({ kind: 'none' });
                  }}
                />
              ))}

              {/* Stickers */}
              {page.stickers.map((stk) => (
                <StickerElement
                  key={stk.id}
                  item={stk}
                  selected={isActive && selection.kind === 'sticker' && selection.id === stk.id}
                  interactive={
                    activeTool === 'sticker' || activeTool === 'lasso' || activeTool === 'hand'
                  }
                  zoom={zoom}
                  onSelect={() => {
                    if (!isActive) onActivatePage(page.id);
                    onSelectionChange({ kind: 'sticker', id: stk.id });
                  }}
                  onStartTransform={onCommitHistorySnapshot}
                  onChange={(patch) =>
                    onUpdatePage(
                      (prev) => ({
                        ...prev,
                        stickers: prev.stickers.map((x) =>
                          x.id === stk.id ? { ...x, ...patch } : x
                        ),
                        updatedAt: Date.now(),
                      }),
                      false
                    )
                  }
                  onDelete={() => {
                    onUpdatePage(
                      (prev) => ({
                        ...prev,
                        stickers: prev.stickers.filter((x) => x.id !== stk.id),
                        updatedAt: Date.now(),
                      }),
                      true
                    );
                    onSelectionChange({ kind: 'none' });
                  }}
                />
              ))}

              {/* Text Boxes */}
              {page.textBoxes.map((tb) => {
                const selected = isActive && selection.kind === 'text' && selection.id === tb.id;
                const editing = isActive && editingTextId === tb.id;
                const canInteract = objectsInteractive && activeTool !== 'tape';

                return (
                  <div
                    key={tb.id}
                    style={{
                      position: 'absolute',
                      left: tb.x,
                      top: tb.y,
                      width: tb.width,
                      minHeight: tb.height,
                      backgroundColor: tb.bgColor,
                      zIndex: selected ? 28 : 16,
                    }}
                    className={`rounded-md ${
                      canInteract ? 'pointer-events-auto' : 'pointer-events-none'
                    } ${
                      selected
                        ? 'ring-2 ring-teal-500 ring-offset-1'
                        : canInteract
                        ? 'hover:ring-1 hover:ring-teal-300/80'
                        : ''
                    }`}
                    onPointerDown={(e) => {
                      if (!canInteract || editing) return;
                      e.stopPropagation();
                      if (!isActive) onActivatePage(page.id);
                      onSelectionChange({ kind: 'text', id: tb.id });
                      onCommitHistorySnapshot();
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      textDragRef.current = {
                        id: tb.id,
                        mode: 'move',
                        sx: e.clientX,
                        sy: e.clientY,
                        orig: { ...tb },
                      };
                    }}
                    onPointerMove={(e) => {
                      const d = textDragRef.current;
                      if (!d || d.id !== tb.id) return;
                      e.stopPropagation();
                      const dx = (e.clientX - d.sx) / zoom;
                      const dy = (e.clientY - d.sy) / zoom;
                      if (d.mode === 'move') {
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            textBoxes: prev.textBoxes.map((x) =>
                              x.id === tb.id
                                ? { ...x, x: d.orig.x + dx, y: d.orig.y + dy }
                                : x
                            ),
                          }),
                          false
                        );
                      } else {
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            textBoxes: prev.textBoxes.map((x) =>
                              x.id === tb.id
                                ? {
                                    ...x,
                                    width: Math.max(80, d.orig.width + dx),
                                    height: Math.max(32, d.orig.height + dy),
                                  }
                                : x
                            ),
                          }),
                          false
                        );
                      }
                    }}
                    onPointerUp={() => {
                      textDragRef.current = null;
                    }}
                    onDoubleClick={(e) => {
                      if (!canInteract) return;
                      e.stopPropagation();
                      if (!isActive) onActivatePage(page.id);
                      onSelectionChange({ kind: 'text', id: tb.id });
                      setEditingTextId(tb.id);
                    }}
                  >
                    {editing ? (
                      <textarea
                        autoFocus
                        value={tb.text}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdatePage(
                            (prev) => ({
                              ...prev,
                              textBoxes: prev.textBoxes.map((x) =>
                                x.id === tb.id ? { ...x, text: val } : x
                              ),
                              updatedAt: Date.now(),
                            }),
                            false
                          );
                        }}
                        onBlur={() => setEditingTextId(null)}
                        onPointerDown={(e) => e.stopPropagation()}
                        placeholder="Nhập ghi chú..."
                        style={{
                          fontFamily: tb.fontFamily,
                          fontSize: tb.fontSize,
                          color: tb.color,
                          fontWeight: tb.bold ? 700 : 400,
                          fontStyle: tb.italic ? 'italic' : 'normal',
                          textAlign: tb.align,
                          lineHeight: 1.42,
                        }}
                        className="w-full h-full min-h-[56px] p-1.5 bg-transparent outline-none resize-none"
                      />
                    ) : (
                      <div
                        style={{
                          fontFamily: tb.fontFamily,
                          fontSize: tb.fontSize,
                          color: tb.color,
                          fontWeight: tb.bold ? 700 : 400,
                          fontStyle: tb.italic ? 'italic' : 'normal',
                          textAlign: tb.align,
                          lineHeight: 1.42,
                        }}
                        className="p-1.5 whitespace-pre-wrap break-words select-none"
                      >
                        {tb.text || (
                          <span className="opacity-35 italic">Nhấn đúp để nhập chữ...</span>
                        )}
                      </div>
                    )}

                    {selected && canInteract && (
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onCommitHistorySnapshot();
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                          textDragRef.current = {
                            id: tb.id,
                            mode: 'resize',
                            sx: e.clientX,
                            sy: e.clientY,
                            orig: { ...tb },
                          };
                        }}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-sm bg-teal-600 border-2 border-white shadow cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}

              {/* Floating TextBox Formatting Toolbar */}
              {selectedTextBox && (
                <div
                  style={{
                    position: 'absolute',
                    left: Math.max(8, Math.min(page.width - 330, selectedTextBox.x)),
                    top: Math.max(8, selectedTextBox.y - 46),
                    zIndex: 38,
                  }}
                  className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white shadow-xl border border-stone-200 text-xs"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <select
                    value={selectedTextBox.fontFamily}
                    onChange={(e) =>
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.map((x) =>
                            x.id === selectedTextBox.id
                              ? { ...x, fontFamily: e.target.value }
                              : x
                          ),
                        }),
                        true
                      )
                    }
                    className="max-w-[100px] text-[11px] bg-stone-100 rounded px-1.5 py-1 outline-none"
                  >
                    {FONT_FAMILIES.map((ff) => (
                      <option key={ff.value} value={ff.value}>
                        {ff.label.split(' ')[0]}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={10}
                    max={64}
                    value={selectedTextBox.fontSize}
                    onChange={(e) =>
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.map((x) =>
                            x.id === selectedTextBox.id
                              ? {
                                  ...x,
                                  fontSize: Math.max(10, parseInt(e.target.value, 10) || 14),
                                }
                              : x
                          ),
                        }),
                        true
                      )
                    }
                    className="w-11 text-[11px] text-center bg-stone-100 rounded py-1 outline-none"
                  />

                  <button
                    onClick={() =>
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.map((x) =>
                            x.id === selectedTextBox.id ? { ...x, bold: !x.bold } : x
                          ),
                        }),
                        true
                      )
                    }
                    className={`p-1 rounded cursor-pointer ${
                      selectedTextBox.bold ? 'bg-teal-100 text-teal-800' : 'hover:bg-stone-100'
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.map((x) =>
                            x.id === selectedTextBox.id ? { ...x, italic: !x.italic } : x
                          ),
                        }),
                        true
                      )
                    }
                    className={`p-1 rounded cursor-pointer ${
                      selectedTextBox.italic ? 'bg-teal-100 text-teal-800' : 'hover:bg-stone-100'
                    }`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="color"
                    value={selectedTextBox.color}
                    onChange={(e) =>
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.map((x) =>
                            x.id === selectedTextBox.id ? { ...x, color: e.target.value } : x
                          ),
                        }),
                        true
                      )
                    }
                    className="w-5 h-5 cursor-pointer"
                    title="Màu chữ"
                  />
                  <button
                    onClick={() => onCreateFlashcardFromText(selectedTextBox.text || '')}
                    className="p-1 rounded hover:bg-amber-50 text-amber-600 cursor-pointer"
                    title="Tạo Flashcard từ văn bản này"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      onUpdatePage(
                        (prev) => ({
                          ...prev,
                          textBoxes: prev.textBoxes.filter((x) => x.id !== selectedTextBox.id),
                        }),
                        true
                      );
                      onSelectionChange({ kind: 'none' });
                    }}
                    className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                    title="Xóa hộp văn bản"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Study Tapes */}
              {page.tapes.map((tape) => {
                const st = getTapeStyle(tape.styleId);
                const selected = isActive && selection.kind === 'tape' && selection.id === tape.id;
                const canToggle = activeTool === 'hand';
                const canEdit = activeTool === 'tape' || activeTool === 'lasso';

                const bgPattern =
                  st.pattern === 'stripe'
                    ? `repeating-linear-gradient(-45deg, ${st.bg}, ${st.bg} 8px, ${st.stripe} 8px, ${st.stripe} 14px)`
                    : st.pattern === 'dot'
                    ? `radial-gradient(${st.dot} 2px, ${st.bg} 2px)`
                    : st.bg;

                return (
                  <div
                    key={tape.id}
                    style={{
                      position: 'absolute',
                      left: tape.x,
                      top: tape.y,
                      width: tape.width,
                      height: tape.height,
                      background: tape.revealed ? 'rgba(255,255,255,0.12)' : bgPattern,
                      backgroundSize: st.pattern === 'dot' ? '12px 12px' : undefined,
                      borderColor: st.border,
                      borderStyle: tape.revealed ? 'dashed' : 'solid',
                      zIndex: selected ? 29 : 22,
                    }}
                    className={`rounded-[4px] border-2 flex items-center justify-center transition-all duration-200 ${
                      canToggle || canEdit ? 'pointer-events-auto' : 'pointer-events-none'
                    } ${canToggle ? 'cursor-pointer hover:opacity-90' : canEdit ? 'cursor-move' : ''} ${
                      selected ? 'ring-2 ring-teal-500 ring-offset-1' : ''
                    }`}
                    onPointerDown={(e) => {
                      if (canToggle) {
                        e.stopPropagation();
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            tapes: prev.tapes.map((x) =>
                              x.id === tape.id ? { ...x, revealed: !x.revealed } : x
                            ),
                          }),
                          false
                        );
                        return;
                      }
                      if (!canEdit) return;
                      e.stopPropagation();
                      if (!isActive) onActivatePage(page.id);
                      onSelectionChange({ kind: 'tape', id: tape.id });
                      onCommitHistorySnapshot();
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      tapeDragRef.current = {
                        id: tape.id,
                        mode: 'move',
                        sx: e.clientX,
                        sy: e.clientY,
                        orig: { ...tape },
                        moved: false,
                      };
                    }}
                    onPointerMove={(e) => {
                      const d = tapeDragRef.current;
                      if (!d || d.id !== tape.id) return;
                      e.stopPropagation();
                      const dx = (e.clientX - d.sx) / zoom;
                      const dy = (e.clientY - d.sy) / zoom;
                      if (Math.hypot(dx, dy) > 2) d.moved = true;
                      if (d.mode === 'move') {
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            tapes: prev.tapes.map((x) =>
                              x.id === tape.id
                                ? { ...x, x: d.orig.x + dx, y: d.orig.y + dy }
                                : x
                            ),
                          }),
                          false
                        );
                      } else {
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            tapes: prev.tapes.map((x) =>
                              x.id === tape.id
                                ? {
                                    ...x,
                                    width: Math.max(40, d.orig.width + dx),
                                    height: Math.max(20, d.orig.height + dy),
                                  }
                                : x
                            ),
                          }),
                          false
                        );
                      }
                    }}
                    onPointerUp={(e) => {
                      const d = tapeDragRef.current;
                      if (d && d.id === tape.id && !d.moved && d.mode === 'move') {
                        e.stopPropagation();
                        onUpdatePage(
                          (prev) => ({
                            ...prev,
                            tapes: prev.tapes.map((x) =>
                              x.id === tape.id ? { ...x, revealed: !x.revealed } : x
                            ),
                          }),
                          false
                        );
                      }
                      tapeDragRef.current = null;
                    }}
                  >
                    {!tape.revealed ? (
                      <span
                        style={{ color: st.textColor }}
                        className="text-[11px] font-bold flex items-center gap-1 select-none opacity-80"
                      >
                        <Eye className="w-3 h-3" /> {tape.label || 'Che'}
                      </span>
                    ) : (
                      <span className="sr-only">Đang mở</span>
                    )}

                    {selected && canEdit && (
                      <>
                        <button
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdatePage(
                              (prev) => ({
                                ...prev,
                                tapes: prev.tapes.map((x) =>
                                  x.id === tape.id ? { ...x, revealed: !x.revealed } : x
                                ),
                              }),
                              false
                            );
                          }}
                          className="absolute -top-7 left-0 px-1.5 py-0.5 rounded bg-white border border-stone-200 shadow text-[10px] font-bold text-stone-700 flex items-center gap-1 cursor-pointer"
                        >
                          {tape.revealed ? (
                            <>
                              <EyeOff className="w-3 h-3" /> Che
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" /> Mở
                            </>
                          )}
                        </button>
                        <button
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdatePage(
                              (prev) => ({
                                ...prev,
                                tapes: prev.tapes.filter((x) => x.id !== tape.id),
                              }),
                              true
                            );
                            onSelectionChange({ kind: 'none' });
                          }}
                          className="absolute -top-3 -right-3 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onCommitHistorySnapshot();
                            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                            tapeDragRef.current = {
                              id: tape.id,
                              mode: 'resize',
                              sx: e.clientX,
                              sy: e.clientY,
                              orig: { ...tape },
                              moved: true,
                            };
                          }}
                          className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-sm bg-teal-600 border-2 border-white shadow cursor-nwse-resize"
                        />
                      </>
                    )}
                  </div>
                );
              })}

              {/* Lasso Selection Box (active page only) */}
              {isActive && selection.kind === 'lasso' && selection.bounds && (
                <div
                  style={{
                    position: 'absolute',
                    left: selection.bounds.x - 6,
                    top: selection.bounds.y - 6,
                    width: selection.bounds.width + 12,
                    height: selection.bounds.height + 12,
                    zIndex: 32,
                  }}
                  className="pointer-events-auto border-2 border-dashed border-teal-600 bg-teal-500/8 rounded-lg cursor-move"
                  onPointerDown={handleLassoDragStart}
                  onPointerMove={handleLassoDragMove}
                  onPointerUp={() => {
                    lassoDragRef.current = null;
                  }}
                >
                  <div
                    className="absolute -top-11 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white shadow-xl border border-stone-200 whitespace-nowrap"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      {DEFAULT_PEN_COLORS.slice(0, 5).map((c) => (
                        <button
                          key={c}
                          onClick={() => handleLassoRecolor(c)}
                          className="w-4 h-4 rounded-full border border-stone-300 hover:scale-125 transition-transform cursor-pointer"
                          style={{ backgroundColor: c }}
                          title="Đổi màu nét"
                        />
                      ))}
                    </div>
                    <div className="h-4 w-px bg-stone-200" />
                    <button
                      onClick={handleLassoDuplicate}
                      className="p-1 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                      title="Nhân bản vùng chọn"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={handleLassoCreateFlashcard}
                      className="p-1 rounded hover:bg-amber-50 text-amber-600 cursor-pointer"
                      title="Tạo Flashcard"
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={handleLassoDelete}
                      className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                      title="Xóa vùng chọn"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Layer 5: Interactive Ruler Overlay (active page only) */}
            {isActive && (
              <RulerOverlay
                ruler={ruler}
                zoom={zoom}
                activeSnapEdge={activeSnapEdge}
                onChange={onRulerChange}
                onClose={() => onRulerChange({ ...ruler, visible: false })}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const PageSheet = React.memo(PageSheetInner);
