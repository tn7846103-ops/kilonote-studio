import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Plus } from 'lucide-react';
import {
  AssetRecord,
  EraserConfig,
  HighlighterConfig,
  LaserConfig,
  Page,
  PenConfig,
  RulerState,
  SelectionState,
  ShapeConfig,
  ToolType,
} from '../../types/models';
import { PageSheet } from './PageSheet';

interface PageCanvasStageProps {
  pages: Page[];
  activePageId: string;
  scrollRequest: { pageId: string; seq: number } | null;
  assetsMap: Map<string, AssetRecord>;
  zoom: number;
  isZoomLocked: boolean;
  stylusOnly: boolean;
  isFullscreen: boolean;
  activeTool: ToolType;
  penConfig: PenConfig;
  highlighterConfig: HighlighterConfig;
  laserConfig: LaserConfig;
  eraserConfig: EraserConfig;
  shapeConfig: ShapeConfig;
  activeTapeStyleId: string;
  ruler: RulerState;
  selection: SelectionState;
  onActivePageChange: (pageId: string) => void;
  onAddPage: () => void;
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
  viewportRef: React.RefObject<HTMLDivElement>;
}

export const PageCanvasStage: React.FC<PageCanvasStageProps> = ({
  pages,
  activePageId,
  scrollRequest,
  assetsMap,
  zoom,
  isZoomLocked,
  stylusOnly,
  isFullscreen,
  activeTool,
  penConfig,
  highlighterConfig,
  laserConfig,
  eraserConfig,
  shapeConfig,
  activeTapeStyleId,
  ruler,
  selection,
  onActivePageChange,
  onAddPage,
  onZoomChange,
  onRulerChange,
  onSelectionChange,
  onUpdatePageById,
  onCommitHistorySnapshotById,
  onCreateFlashcardFromText,
  viewportRef,
}) => {
  const [spacePressed, setSpacePressed] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);

  const pageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const suppressScrollSyncUntilRef = useRef(0);
  const scrollRafRef = useRef<number | null>(null);
  const wheelOverscrollRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const lastBottomTriggerRef = useRef(0);
  const activePageIdRef = useRef(activePageId);
  const onAddPageRef = useRef(onAddPage);
  const onActivePageChangeRef = useRef(onActivePageChange);

  useEffect(() => {
    activePageIdRef.current = activePageId;
  }, [activePageId]);

  useEffect(() => {
    onAddPageRef.current = onAddPage;
  }, [onAddPage]);

  useEffect(() => {
    onActivePageChangeRef.current = onActivePageChange;
  }, [onActivePageChange]);

  const registerPageRef = useCallback((pageId: string, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageId, el);
    } else {
      pageRefs.current.delete(pageId);
    }
  }, []);

  // Listen Spacebar for temporary pan (only when zoom is NOT locked)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setSpacePressed(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Handle explicit scroll jumps (from sidebar thumbnails, top bar nav, search, newly added pages)
  useEffect(() => {
    if (!scrollRequest) return;
    const el = pageRefs.current.get(scrollRequest.pageId);
    if (!el) return;
    suppressScrollSyncUntilRef.current = Date.now() + 500;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [scrollRequest]);

  // Sync activePageId smoothly as user scrolls through the continuous vertical stack
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const handleScroll = () => {
      if (Date.now() < suppressScrollSyncUntilRef.current) return;
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        if (Date.now() < suppressScrollSyncUntilRef.current) return;
        const vpRect = vp.getBoundingClientRect();
        const anchorY = vpRect.top + vpRect.height * 0.42;

        let bestId: string | null = null;
        let bestDist = Infinity;
        for (const [id, el] of pageRefs.current.entries()) {
          const rect = el.getBoundingClientRect();
          // Strongly favor the page currently intersecting the anchor line
          if (rect.top <= anchorY && rect.bottom >= anchorY) {
            bestId = id;
            break;
          }
          const centerY = (rect.top + rect.bottom) * 0.5;
          const dist = Math.abs(centerY - anchorY);
          if (dist < bestDist) {
            bestDist = dist;
            bestId = id;
          }
        }
        if (bestId && bestId !== activePageIdRef.current) {
          onActivePageChangeRef.current(bestId);
        }
      });
    };
    vp.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      vp.removeEventListener('scroll', handleScroll);
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [viewportRef]);

  // Block wheel zoom & scroll when zoom is locked; handle pull-to-add-page at the very end of the continuous stack
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (isZoomLocked) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        onZoomChange(Math.max(0.4, Math.min(3, Math.round((zoom + delta) * 100) / 100)));
        return;
      }

      const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
      const atBottom = vp.scrollTop >= maxScroll - 4;
      if (e.deltaY > 0 && atBottom) {
        const now = Date.now();
        if (now - lastBottomTriggerRef.current < 1200) return;

        wheelOverscrollRef.current = Math.min(220, wheelOverscrollRef.current + e.deltaY);
        const progress = Math.min(1, wheelOverscrollRef.current / 180);
        setPullProgress(progress);

        if (wheelResetTimerRef.current !== null) {
          window.clearTimeout(wheelResetTimerRef.current);
        }
        wheelResetTimerRef.current = window.setTimeout(() => {
          wheelOverscrollRef.current = 0;
          setPullProgress(0);
          wheelResetTimerRef.current = null;
        }, 450);

        if (wheelOverscrollRef.current >= 180) {
          wheelOverscrollRef.current = 0;
          setPullProgress(0);
          lastBottomTriggerRef.current = now;
          onAddPageRef.current();
        }
      } else if (e.deltaY < 0 && wheelOverscrollRef.current > 0) {
        wheelOverscrollRef.current = 0;
        setPullProgress(0);
      }
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      vp.removeEventListener('wheel', onWheel);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
    };
  }, [isZoomLocked, zoom, onZoomChange, viewportRef]);

  const handleTouchPullChange = useCallback((progress: number) => {
    setPullProgress(progress);
  }, []);

  const handleTouchPullRelease = useCallback((progress: number) => {
    setPullProgress(0);
    if (progress >= 0.9) {
      const now = Date.now();
      if (now - lastBottomTriggerRef.current >= 1200) {
        lastBottomTriggerRef.current = now;
        onAddPageRef.current();
      }
    }
  }, []);

  const maxPageWidth = useMemo(
    () => Math.max(794, ...pages.map((p) => p.width)),
    [pages]
  );

  return (
    <div
      ref={viewportRef}
      className={`relative flex-1 desk-bg canvas-stage-no-select ${
        isZoomLocked ? 'overflow-hidden' : 'overflow-auto'
      }`}
      style={{
        touchAction: isZoomLocked ? 'none' : 'pan-x pan-y',
      }}
    >
      {/* Zoom Locked Floating Pill */}
      {isZoomLocked && (
        <div className="sticky top-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex justify-center h-0 overflow-visible">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold shadow-md h-fit">
            <Lock className="w-3 h-3" /> Đang khóa thu phóng & vị trí trang
          </div>
        </div>
      )}

      {/* Seamless vertical multi-page stack */}
      <div
        className={`min-w-full min-h-full flex flex-col items-center justify-start ${
          isFullscreen ? 'p-1 sm:p-2 gap-1' : 'p-4 sm:p-8 gap-2.5'
        }`}
        style={{
          width: Math.max(maxPageWidth * zoom + (isFullscreen ? 16 : 64), 0),
        }}
      >
        {pages.map((page, idx) => (
          <PageSheet
            key={page.id}
            page={page}
            pageNumber={idx + 1}
            totalPages={pages.length}
            isActive={page.id === activePageId}
            assetsMap={assetsMap}
            zoom={zoom}
            isZoomLocked={isZoomLocked}
            stylusOnly={stylusOnly}
            spacePressed={spacePressed}
            activeTool={activeTool}
            penConfig={penConfig}
            highlighterConfig={highlighterConfig}
            laserConfig={laserConfig}
            eraserConfig={eraserConfig}
            shapeConfig={shapeConfig}
            activeTapeStyleId={activeTapeStyleId}
            ruler={ruler}
            selection={selection}
            viewportRef={viewportRef}
            registerPageRef={registerPageRef}
            onActivatePage={onActivePageChange}
            onZoomChange={onZoomChange}
            onRulerChange={onRulerChange}
            onSelectionChange={onSelectionChange}
            onUpdatePageById={onUpdatePageById}
            onCommitHistorySnapshotById={onCommitHistorySnapshotById}
            onCreateFlashcardFromText={onCreateFlashcardFromText}
            onTouchPullChange={handleTouchPullChange}
            onTouchPullRelease={handleTouchPullRelease}
          />
        ))}

        {/* Bottom Pull-to-Add-Page Footer right below the last page */}
        <div
          className="mt-2 mb-8 shrink-0 flex flex-col items-center"
          style={{ width: (pages[pages.length - 1]?.width ?? maxPageWidth) * zoom }}
        >
          <button
            type="button"
            onClick={onAddPage}
            className="relative w-full overflow-hidden rounded-xl border-2 border-dashed border-stone-300 hover:border-teal-600 bg-white/75 hover:bg-teal-50/80 px-4 py-4 flex flex-col items-center justify-center gap-1 text-stone-600 hover:text-teal-800 transition-colors cursor-pointer"
          >
            {pullProgress > 0 && (
              <div
                className="absolute inset-y-0 left-0 bg-teal-500/18 transition-[width] duration-75 pointer-events-none"
                style={{ width: `${Math.round(pullProgress * 100)}%` }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5 text-sm font-bold">
              <Plus className="w-4 h-4" />
              {pullProgress >= 0.85
                ? `Thả ra để nối thêm trang ${pages.length + 1}`
                : `Thêm trang mới (Trang ${pages.length + 1})`}
            </span>
            <span className="relative z-10 text-[11px] text-stone-500">
              Cuộn tiếp xuống cuối hoặc nhấn để nối thêm trang liền mạch
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
