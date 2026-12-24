import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Redo2,
  Ruler,
  SlidersHorizontal,
  Undo2,
  Unlock,
} from 'lucide-react';
import { getStickerById } from '../../constants/templates';
import {
  createId,
  deleteFlashcard,
  deletePage,
  getAsset,
  saveAsset,
  saveFlashcard,
  saveNotebook,
  savePage,
  savePages,
} from '../../db/storage';
import {
  AssetRecord,
  DEFAULT_PAGE_HEIGHT,
  DEFAULT_PAGE_WIDTH,
  EraserConfig,
  Flashcard,
  FlashcardRating,
  HighlighterConfig,
  ImageItem,
  LaserConfig,
  Notebook,
  Page,
  PaperColor,
  PaperTemplate,
  PenConfig,
  RulerState,
  SelectionState,
  ShapeConfig,
  StickerItem,
  ToolType,
} from '../../types/models';
import { exportNotebookAsPdf, exportPageAsPng } from '../../utils/exportRenderer';
import { setNativeFullscreen } from '../../utils/nativeAndroid';
import { inspectPdfFile } from '../../utils/pdfService';
import { FlashcardDrawer } from './FlashcardDrawer';
import { PageCanvasStage } from './PageCanvasStage';
import { PageSettingsModal } from './PageSettingsModal';
import { PageSidebar } from './PageSidebar';
import { ToolRibbon } from './ToolRibbon';
import { TopBar } from './TopBar';

interface EditorViewProps {
  notebook: Notebook;
  initialPages: Page[];
  initialPageId?: string;
  initialFlashcards: Flashcard[];
  initialFlashcardsOpen?: boolean;
  onBack: () => void;
  onCurrentPageChange?: (pageId: string) => void;
  onFullscreenChange?: (isFs: boolean) => void;
  onNotebookUpdated: (nb: Notebook) => void;
  onPagesChanged: () => void;
  onFlashcardsChanged: () => void;
  onOpenSearch: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const MAX_HISTORY = 40;

function clonePage(p: Page): Page {
  return {
    ...p,
    tags: [...p.tags],
    strokes: [...p.strokes],
    shapes: [...p.shapes],
    textBoxes: [...p.textBoxes],
    images: [...p.images],
    stickers: [...p.stickers],
    tapes: [...p.tapes],
  };
}

export const EditorView: React.FC<EditorViewProps> = ({
  notebook,
  initialPages,
  initialPageId,
  initialFlashcards,
  initialFlashcardsOpen = false,
  onBack,
  onCurrentPageChange,
  onFullscreenChange,
  onNotebookUpdated,
  onPagesChanged,
  onFlashcardsChanged,
  onOpenSearch,
  onNotify,
}) => {
  const [pages, setPages] = useState<Page[]>(initialPages);
  const [currentPageId, setCurrentPageId] = useState<string>(
    initialPageId && initialPages.some((p) => p.id === initialPageId)
      ? initialPageId
      : initialPages[0]?.id ?? ''
  );
  const [assetsMap, setAssetsMap] = useState<Map<string, AssetRecord>>(new Map());
  const [flashcards, setFlashcards] = useState<Flashcard[]>(initialFlashcards);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [flashcardOpen, setFlashcardOpen] = useState(initialFlashcardsOpen);
  const [flashcardDraft, setFlashcardDraft] = useState<string | undefined>(undefined);
  const [pageSettingsOpen, setPageSettingsOpen] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [isZoomLocked, setIsZoomLocked] = useState(false);
  const [stylusOnly, setStylusOnly] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenRibbonVisible, setFullscreenRibbonVisible] = useState(true);
  const [activeTool, setActiveTool] = useState<ToolType>('pen');
  const [selection, setSelection] = useState<SelectionState>({ kind: 'none' });
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const [penConfig, setPenConfig] = useState<PenConfig>({
    style: 'fountain',
    color: '#1F2421',
    widths: [1.8, 3.2, 6],
    activeWidthSlot: 1,
  });
  const [highlighterConfig, setHighlighterConfig] = useState<HighlighterConfig>({
    color: '#FDE047',
    width: 22,
    opacity: 0.42,
    straightLine: true,
  });
  const [laserConfig, setLaserConfig] = useState<LaserConfig>({
    color: '#FF2D55',
    width: 5,
    durationSec: 4,
  });
  const [eraserConfig, setEraserConfig] = useState<EraserConfig>({
    mode: 'stroke',
    size: 16,
  });
  const [shapeConfig, setShapeConfig] = useState<ShapeConfig>({
    type: 'roundRect',
    strokeColor: '#0F766E',
    strokeWidth: 2.5,
    fillEnabled: false,
    fillColor: '#CCFBF1',
    dashed: false,
  });
  const [activeTapeStyleId, setActiveTapeStyleId] = useState('pastel-yellow');
  const [ruler, setRuler] = useState<RulerState>({
    visible: false,
    x: 397,
    y: 360,
    angle: 0,
    length: 440,
    height: 58,
  });

  // Undo/Redo history per page
  const undoStackRef = useRef<Map<string, Page[]>>(new Map());
  const redoStackRef = useRef<Map<string, Page[]>>(new Map());
  const [, setHistoryTick] = useState(0);

  const viewportRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSavesRef = useRef<Map<string, Page>>(new Map());
  const pagesRef = useRef<Page[]>(pages);
  const scrollSeqRef = useRef(0);
  const [scrollRequest, setScrollRequest] = useState<{ pageId: string; seq: number } | null>(null);
  const sidebarBeforeFsRef = useRef(true);
  const isFullscreenRef = useRef(isFullscreen);
  const isZoomLockedRef = useRef(isZoomLocked);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    isFullscreenRef.current = isFullscreen;
    onFullscreenChange?.(isFullscreen);
    setNativeFullscreen(isFullscreen);
  }, [isFullscreen, onFullscreenChange]);

  useEffect(() => {
    return () => {
      onFullscreenChange?.(false);
      setNativeFullscreen(false);
    };
  }, [onFullscreenChange]);

  useEffect(() => {
    onCurrentPageChange?.(currentPageId);
  }, [currentPageId, onCurrentPageChange]);

  useEffect(() => {
    isZoomLockedRef.current = isZoomLocked;
  }, [isZoomLocked]);

  const jumpToPage = useCallback((pageId: string) => {
    setSelection({ kind: 'none' });
    setCurrentPageId(pageId);
    scrollSeqRef.current += 1;
    setScrollRequest({ pageId, seq: scrollSeqRef.current });
  }, []);

  // Keep synced when switching to a specific page from global search
  useEffect(() => {
    if (initialPageId && pages.some((p) => p.id === initialPageId)) {
      jumpToPage(initialPageId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPageId]);

  const currentPageIndex = useMemo(
    () => Math.max(0, pages.findIndex((p) => p.id === currentPageId)),
    [pages, currentPageId]
  );
  const currentPage = pages[currentPageIndex] ?? pages[0];

  // Load referenced assets (images & PDFs)
  useEffect(() => {
    let cancelled = false;
    const neededIds = new Set<string>();
    for (const p of pages) {
      if (p.pdfBg) neededIds.add(p.pdfBg.assetId);
      for (const im of p.images) neededIds.add(im.assetId);
    }
    const missing = Array.from(neededIds).filter((id) => !assetsMap.has(id));
    if (missing.length === 0) return;

    Promise.all(missing.map((id) => getAsset(id))).then((loaded) => {
      if (cancelled) return;
      setAssetsMap((prev) => {
        const next = new Map(prev);
        for (const a of loaded) {
          if (a) next.set(a.id, a);
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [pages, assetsMap]);

  // Fit page width on initial mount and fullscreen toggles
  const handleFitWidth = useCallback(
    (forceFullscreen?: boolean) => {
      const vp = viewportRef.current;
      if (!vp || !currentPage) return;
      const useFs = forceFullscreen ?? isFullscreenRef.current;
      const availW = Math.max(300, vp.clientWidth - (useFs ? 20 : 96));
      const maxZoom = useFs ? 2.5 : 1.5;
      const next = Math.min(maxZoom, Math.max(0.5, Math.round((availW / currentPage.width) * 20) / 20));
      setZoom(next);
    },
    [currentPage]
  );

  const handleToggleFullscreen = useCallback(() => {
    if (!isFullscreenRef.current) {
      sidebarBeforeFsRef.current = sidebarOpen;
      setSidebarOpen(false);
      setFlashcardOpen(false);
      setIsFullscreen(true);
      setFullscreenRibbonVisible(true);
      try {
        document.documentElement.requestFullscreen?.()?.catch(() => {});
      } catch {
        // Fallback: CSS full-viewport mode still works (e.g. Safari iOS)
      }
      window.setTimeout(() => {
        if (!isZoomLockedRef.current) handleFitWidth(true);
      }, 120);
    } else {
      try {
        if (document.fullscreenElement) {
          document.exitFullscreen?.()?.catch(() => {});
        }
      } catch {
        // ignore
      }
      setIsFullscreen(false);
      setSidebarOpen(sidebarBeforeFsRef.current);
      window.setTimeout(() => {
        if (!isZoomLockedRef.current) handleFitWidth(false);
      }, 120);
    }
  }, [sidebarOpen, handleFitWidth]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreenRef.current) {
        setIsFullscreen(false);
        setSidebarOpen(sidebarBeforeFsRef.current);
        window.setTimeout(() => {
          if (!isZoomLockedRef.current) handleFitWidth(false);
        }, 120);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [handleFitWidth]);

  useEffect(() => {
    const timer = window.setTimeout(handleFitWidth, 60);
    return () => window.clearTimeout(timer);
    // Only on initial notebook open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebook.id]);

  // Flush pending debounced saves for all dirty pages immediately
  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (pendingSavesRef.current.size > 0) {
      const toSave = Array.from(pendingSavesRef.current.values());
      pendingSavesRef.current.clear();
      await savePages(toSave);
      onNotebookUpdated({ ...notebook, updatedAt: Date.now() });
      setSaveStatus('saved');
    }
  }, [notebook, onNotebookUpdated]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (pendingSavesRef.current.size > 0) {
        savePages(Array.from(pendingSavesRef.current.values())).catch(() => {});
        pendingSavesRef.current.clear();
      }
    };
  }, []);

  const scheduleSave = useCallback(
    (updated: Page) => {
      pendingSavesRef.current.set(updated.id, updated);
      setSaveStatus('saving');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        if (pendingSavesRef.current.size === 0) return;
        const toSave = Array.from(pendingSavesRef.current.values());
        pendingSavesRef.current.clear();
        await savePages(toSave);
        // Write updatedAt directly to IndexedDB without triggering a full App re-render mid-writing
        await saveNotebook({ ...notebook, updatedAt: Date.now() });
        setSaveStatus('saved');
      }, 350);
    },
    [notebook]
  );

  const handleActivePageChange = useCallback((id: string) => {
    setCurrentPageId((prev) => {
      if (prev !== id) {
        setSelection({ kind: 'none' });
        return id;
      }
      return prev;
    });
  }, []);

  const handleCreateFlashcardFromText = useCallback((text: string) => {
    setFlashcardDraft(text);
    setFlashcardOpen(true);
  }, []);

  const commitHistorySnapshotById = useCallback((targetPageId: string) => {
    const target = pagesRef.current.find((p) => p.id === targetPageId);
    if (!target) return;
    const stack = undoStackRef.current.get(target.id) ?? [];
    stack.push(clonePage(target));
    if (stack.length > MAX_HISTORY) stack.shift();
    undoStackRef.current.set(target.id, stack);
    redoStackRef.current.set(target.id, []);
    setHistoryTick((t) => t + 1);
  }, []);

  const handleUpdatePageById = useCallback(
    (targetPageId: string, updater: (prev: Page) => Page, recordHistory = false) => {
      setPages((prevList) => {
        const idx = prevList.findIndex((p) => p.id === targetPageId);
        if (idx === -1) return prevList;
        const oldPage = prevList[idx];
        const nextPage = updater(oldPage);
        if (nextPage === oldPage) return prevList;

        if (recordHistory) {
          const stack = undoStackRef.current.get(oldPage.id) ?? [];
          stack.push(clonePage(oldPage));
          if (stack.length > MAX_HISTORY) stack.shift();
          undoStackRef.current.set(oldPage.id, stack);
          redoStackRef.current.set(oldPage.id, []);
          setHistoryTick((t) => t + 1);
        }

        scheduleSave(nextPage);
        const copy = [...prevList];
        copy[idx] = nextPage;
        return copy;
      });
    },
    [scheduleSave]
  );

  const handleUpdatePage = useCallback(
    (updater: (prev: Page) => Page, recordHistory = false) => {
      handleUpdatePageById(currentPageId, updater, recordHistory);
    },
    [currentPageId, handleUpdatePageById]
  );

  const canUndo = (undoStackRef.current.get(currentPage?.id ?? '')?.length ?? 0) > 0;
  const canRedo = (redoStackRef.current.get(currentPage?.id ?? '')?.length ?? 0) > 0;

  const handleUndo = useCallback(() => {
    if (!currentPage) return;
    const uStack = undoStackRef.current.get(currentPage.id) ?? [];
    if (uStack.length === 0) return;
    const prevSnapshot = uStack.pop()!;
    const rStack = redoStackRef.current.get(currentPage.id) ?? [];
    rStack.push(clonePage(currentPage));
    redoStackRef.current.set(currentPage.id, rStack);
    undoStackRef.current.set(currentPage.id, uStack);

    setPages((prev) => prev.map((p) => (p.id === currentPage.id ? prevSnapshot : p)));
    scheduleSave(prevSnapshot);
    setSelection({ kind: 'none' });
    setHistoryTick((t) => t + 1);
  }, [currentPage, scheduleSave]);

  const handleRedo = useCallback(() => {
    if (!currentPage) return;
    const rStack = redoStackRef.current.get(currentPage.id) ?? [];
    if (rStack.length === 0) return;
    const nextSnapshot = rStack.pop()!;
    const uStack = undoStackRef.current.get(currentPage.id) ?? [];
    uStack.push(clonePage(currentPage));
    undoStackRef.current.set(currentPage.id, uStack);
    redoStackRef.current.set(currentPage.id, rStack);

    setPages((prev) => prev.map((p) => (p.id === currentPage.id ? nextSnapshot : p)));
    scheduleSave(nextSnapshot);
    setSelection({ kind: 'none' });
    setHistoryTick((t) => t + 1);
  }, [currentPage, scheduleSave]);

  // Insert Image helper (used by both file picker and Ctrl+V paste)
  const handleInsertImageFile = useCallback(
    async (file: File) => {
      if (!currentPage) return;
      try {
        const buffer = await file.arrayBuffer();
        const blobUrl = URL.createObjectURL(file);
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => resolve({ w: 320, h: 240 });
          img.src = blobUrl;
        });
        URL.revokeObjectURL(blobUrl);

        const assetId = createId('img');
        const asset: AssetRecord = {
          id: assetId,
          kind: 'image',
          mimeType: file.type || 'image/png',
          name: file.name || 'image.png',
          data: buffer,
          width: dims.w,
          height: dims.h,
          createdAt: Date.now(),
        };
        await saveAsset(asset);
        setAssetsMap((prev) => new Map(prev).set(assetId, asset));

        const maxW = Math.min(360, currentPage.width - 80);
        const scale = Math.min(1, maxW / Math.max(1, dims.w));
        const w = Math.round(dims.w * scale);
        const h = Math.round(dims.h * scale);
        const item: ImageItem = {
          id: createId('im'),
          assetId,
          x: Math.round((currentPage.width - w) / 2),
          y: Math.round(Math.min(260, (currentPage.height - h) / 2)),
          width: w,
          height: h,
          rotation: 0,
          opacity: 1,
        };
        handleUpdatePage(
          (prev) => ({ ...prev, images: [...prev.images, item], updatedAt: Date.now() }),
          true
        );
        setSelection({ kind: 'image', id: item.id });
        setActiveTool('image');
        onNotify('Đã chèn hình ảnh', 'success');
      } catch {
        onNotify('Không thể chèn ảnh này', 'error');
      }
    },
    [currentPage, handleUpdatePage, onNotify]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !inInput) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (!inInput) {
          e.preventDefault();
          handleRedo();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput) {
        if (selection.kind === 'none') return;
        e.preventDefault();
        if (selection.kind === 'text' && selection.id) {
          handleUpdatePage(
            (prev) => ({
              ...prev,
              textBoxes: prev.textBoxes.filter((t) => t.id !== selection.id),
            }),
            true
          );
        } else if (selection.kind === 'image' && selection.id) {
          handleUpdatePage(
            (prev) => ({
              ...prev,
              images: prev.images.filter((i) => i.id !== selection.id),
            }),
            true
          );
        } else if (selection.kind === 'sticker' && selection.id) {
          handleUpdatePage(
            (prev) => ({
              ...prev,
              stickers: prev.stickers.filter((s) => s.id !== selection.id),
            }),
            true
          );
        } else if (selection.kind === 'tape' && selection.id) {
          handleUpdatePage(
            (prev) => ({
              ...prev,
              tapes: prev.tapes.filter((t) => t.id !== selection.id),
            }),
            true
          );
        } else if (selection.kind === 'lasso') {
          const sSet = new Set(selection.strokeIds ?? []);
          const shSet = new Set(selection.shapeIds ?? []);
          const tbSet = new Set(selection.textBoxIds ?? []);
          const imSet = new Set(selection.imageIds ?? []);
          const stkSet = new Set(selection.stickerIds ?? []);
          const tpSet = new Set(selection.tapeIds ?? []);
          handleUpdatePage(
            (prev) => ({
              ...prev,
              strokes: prev.strokes.filter((s) => !sSet.has(s.id)),
              shapes: prev.shapes.filter((s) => !shSet.has(s.id)),
              textBoxes: prev.textBoxes.filter((t) => !tbSet.has(t.id)),
              images: prev.images.filter((i) => !imSet.has(i.id)),
              stickers: prev.stickers.filter((s) => !stkSet.has(s.id)),
              tapes: prev.tapes.filter((t) => !tpSet.has(t.id)),
            }),
            true
          );
        }
        setSelection({ kind: 'none' });
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleInsertImageFile(file);
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [handleUndo, handleRedo, selection, handleUpdatePage, handleInsertImageFile]);

  const handleInsertSticker = (stickerId: string) => {
    const def = getStickerById(stickerId);
    if (!def || !currentPage) return;
    const item: StickerItem = {
      id: createId('stk'),
      stickerId,
      x: Math.round((currentPage.width - def.defaultWidth) / 2 + (Math.random() - 0.5) * 60),
      y: Math.round(220 + (Math.random() - 0.5) * 60),
      width: def.defaultWidth,
      height: def.defaultHeight,
      rotation: 0,
    };
    handleUpdatePage(
      (prev) => ({ ...prev, stickers: [...prev.stickers, item], updatedAt: Date.now() }),
      true
    );
    setSelection({ kind: 'sticker', id: item.id });
  };

  // Page management
  const handleAddPage = async () => {
    await flushPendingSave();
    const newPage: Page = {
      id: createId('page'),
      notebookId: notebook.id,
      order: pages.length,
      template: currentPage?.template ?? notebook.defaultTemplate,
      paperColor: currentPage?.paperColor ?? notebook.defaultPaperColor,
      width: DEFAULT_PAGE_WIDTH,
      height: DEFAULT_PAGE_HEIGHT,
      bookmarked: false,
      tags: [],
      strokes: [],
      shapes: [],
      textBoxes: [],
      images: [],
      stickers: [],
      tapes: [],
      updatedAt: Date.now(),
    };
    await savePage(newPage);
    const nextPages = [...pages, newPage];
    setPages(nextPages);
    window.setTimeout(() => jumpToPage(newPage.id), 60);
    onNotebookUpdated({
      ...notebook,
      pageCount: nextPages.length,
      updatedAt: Date.now(),
    });
    onPagesChanged();
    onNotify(`Đã thêm trang ${nextPages.length}`, 'success');
  };

  const handleDuplicatePage = async (pageId: string) => {
    const src = pages.find((p) => p.id === pageId);
    if (!src) return;
    const dup: Page = {
      ...clonePage(src),
      id: createId('page'),
      order: src.order + 1,
      updatedAt: Date.now(),
    };
    const nextPages = [...pages];
    nextPages.splice(src.order + 1, 0, dup);
    const reordered = nextPages.map((p, idx) => ({ ...p, order: idx }));
    await savePages(reordered);
    setPages(reordered);
    window.setTimeout(() => jumpToPage(dup.id), 60);
    onNotebookUpdated({
      ...notebook,
      pageCount: reordered.length,
      updatedAt: Date.now(),
    });
    onPagesChanged();
    onNotify('Đã nhân bản trang', 'success');
  };

  const handleDeletePage = async (pageId: string) => {
    if (pages.length <= 1) return;
    await deletePage(pageId);
    const remaining = pages
      .filter((p) => p.id !== pageId)
      .map((p, idx) => ({ ...p, order: idx }));
    await savePages(remaining);
    setPages(remaining);
    if (currentPageId === pageId) {
      setCurrentPageId(remaining[0].id);
    }
    onNotebookUpdated({
      ...notebook,
      pageCount: remaining.length,
      updatedAt: Date.now(),
    });
    onPagesChanged();
  };

  const handleMovePage = async (pageId: string, dir: -1 | 1) => {
    const idx = pages.findIndex((p) => p.id === pageId);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    const reordered = next.map((p, i) => ({ ...p, order: i }));
    await savePages(reordered);
    setPages(reordered);
    onPagesChanged();
  };

  const handleToggleBookmarkById = async (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    if (!target) return;
    const updated = { ...target, bookmarked: !target.bookmarked, updatedAt: Date.now() };
    await savePage(updated);
    setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
    onPagesChanged();
  };

  const handleApplyPageSettings = async (
    template: PaperTemplate,
    paperColor: PaperColor,
    applyToAll: boolean
  ) => {
    if (applyToAll) {
      const updated = pages.map((p) => ({
        ...p,
        template,
        paperColor,
        updatedAt: Date.now(),
      }));
      await savePages(updated);
      setPages(updated);
      onNotebookUpdated({
        ...notebook,
        defaultTemplate: template,
        defaultPaperColor: paperColor,
        updatedAt: Date.now(),
      });
      onNotify('Đã áp dụng mẫu giấy cho toàn bộ sổ', 'success');
    } else {
      handleUpdatePage(
        (prev) => ({ ...prev, template, paperColor, updatedAt: Date.now() }),
        true
      );
      onNotify('Đã cập nhật mẫu giấy trang này', 'success');
    }
  };

  const handleAppendPdf = async (file: File) => {
    try {
      onNotify('Đang đọc file PDF...', 'info');
      const info = await inspectPdfFile(file);
      const assetId = createId('pdf');
      await saveAsset({
        id: assetId,
        kind: 'pdf',
        mimeType: 'application/pdf',
        name: info.name,
        data: info.arrayBuffer,
        pageCount: info.pageCount,
        createdAt: Date.now(),
      });
      const newPages: Page[] = info.pageSizes.map((sz, idx) => ({
        id: createId('page'),
        notebookId: notebook.id,
        order: pages.length + idx,
        template: 'blank',
        paperColor: 'white',
        width: sz.width,
        height: sz.height,
        bookmarked: false,
        tags: [],
        pdfBg: { assetId, pageIndex: idx },
        strokes: [],
        shapes: [],
        textBoxes: [],
        images: [],
        stickers: [],
        tapes: [],
        updatedAt: Date.now(),
      }));
      await savePages(newPages);
      const all = [...pages, ...newPages];
      setPages(all);
      window.setTimeout(() => jumpToPage(newPages[0].id), 60);
      onNotebookUpdated({
        ...notebook,
        hasPdf: true,
        pageCount: all.length,
        updatedAt: Date.now(),
      });
      onPagesChanged();
      onNotify(`Đã chèn ${info.pageCount} trang từ "${info.name}"`, 'success');
    } catch {
      onNotify('Không thể nhập file PDF này', 'error');
    }
  };

  const allTapesRevealed =
    (currentPage?.tapes.length ?? 0) > 0 &&
    currentPage!.tapes.every((t) => t.revealed);

  const handleToggleAllTapes = () => {
    if (!currentPage || currentPage.tapes.length === 0) return;
    const nextRevealed = !allTapesRevealed;
    handleUpdatePage(
      (prev) => ({
        ...prev,
        tapes: prev.tapes.map((t) => ({ ...t, revealed: nextRevealed })),
        updatedAt: Date.now(),
      }),
      false
    );
  };

  const handleSaveFlashcard = async (
    cardData: Omit<Flashcard, 'id' | 'createdAt'> & { id?: string }
  ) => {
    const existing = cardData.id ? flashcards.find((c) => c.id === cardData.id) : undefined;
    const card: Flashcard = existing
      ? { ...existing, ...cardData }
      : {
          ...cardData,
          id: createId('fc'),
          createdAt: Date.now(),
        };
    await saveFlashcard(card);
    setFlashcards((prev) =>
      existing ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev]
    );
    onFlashcardsChanged();
    onNotify(existing ? 'Đã cập nhật flashcard' : 'Đã tạo flashcard mới', 'success');
  };

  const handleDeleteFlashcard = async (cardId: string) => {
    await deleteFlashcard(cardId);
    setFlashcards((prev) => prev.filter((c) => c.id !== cardId));
    onFlashcardsChanged();
  };

  const handleRateFlashcard = async (card: Flashcard, rating: FlashcardRating) => {
    const updated: Flashcard = {
      ...card,
      rating,
      reviews: card.reviews + 1,
      lastReviewedAt: Date.now(),
    };
    await saveFlashcard(updated);
    setFlashcards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    onFlashcardsChanged();
  };

  const handleExportPng = async () => {
    if (!currentPage) return;
    try {
      await exportPageAsPng(
        currentPage,
        assetsMap,
        `${notebook.title}-trang-${currentPageIndex + 1}.png`
      );
      onNotify('Đã xuất ảnh PNG', 'success');
    } catch {
      onNotify('Xuất PNG thất bại', 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      onNotify('Đang kết xuất PDF...', 'info');
      await flushPendingSave();
      // Ensure every asset for all pages is loaded
      const map = new Map(assetsMap);
      for (const p of pages) {
        if (p.pdfBg && !map.has(p.pdfBg.assetId)) {
          const a = await getAsset(p.pdfBg.assetId);
          if (a) map.set(a.id, a);
        }
        for (const im of p.images) {
          if (!map.has(im.assetId)) {
            const a = await getAsset(im.assetId);
            if (a) map.set(a.id, a);
          }
        }
      }
      await exportNotebookAsPdf(notebook, pages, map);
      onNotify('Đã xuất file PDF thành công', 'success');
    } catch {
      onNotify('Xuất PDF thất bại', 'error');
    }
  };

  if (!currentPage) return null;

  return (
    <div
      className={`h-full w-full flex flex-col overflow-hidden bg-[#EBE6DE] ${
        isFullscreen ? 'fixed inset-0 z-50' : ''
      }`}
    >
      {isFullscreen ? (
        <div className="shrink-0 px-2.5 py-1.5 bg-white/95 backdrop-blur-sm border-b border-stone-200 flex items-center justify-between gap-2 z-40">
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleToggleFullscreen}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-900 text-white text-xs font-semibold cursor-pointer"
              title="Thoát toàn màn hình"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>

            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                sidebarOpen
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'hover:bg-stone-100 text-stone-700'
              }`}
              title={sidebarOpen ? 'Ẩn danh sách trang' : 'Hiện danh sách trang'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-3.5 h-3.5" />
              ) : (
                <PanelLeftOpen className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="flex items-center bg-stone-100 rounded-lg p-0.5">
              <button
                onClick={() =>
                  currentPageIndex > 0 && jumpToPage(pages[currentPageIndex - 1].id)
                }
                disabled={currentPageIndex <= 0}
                className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-[11px] font-bold tabular-nums text-stone-700">
                {currentPageIndex + 1}/{pages.length}
              </span>
              <button
                onClick={() =>
                  currentPageIndex < pages.length - 1 &&
                  jumpToPage(pages[currentPageIndex + 1].id)
                }
                disabled={currentPageIndex >= pages.length - 1}
                className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleUndo}
              disabled={!canUndo}
              className="p-1.5 rounded-lg hover:bg-stone-100 disabled:opacity-30 text-stone-700 cursor-pointer"
              title="Hoàn tác"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={!canRedo}
              className="p-1.5 rounded-lg hover:bg-stone-100 disabled:opacity-30 text-stone-700 cursor-pointer"
              title="Làm lại"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            <button
              onClick={() =>
                setStylusOnly((v) => {
                  const next = !v;
                  onNotify(
                    next
                      ? 'Đã bật Chỉ bút (chống tì tay)'
                      : 'Đã cho phép vẽ bằng cả bút & tay',
                    'info'
                  );
                  return next;
                })
              }
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                stylusOnly
                  ? 'bg-teal-700 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
              title="Chỉ nhận bút cảm ứng (chống tì tay)"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{stylusOnly ? 'Chỉ bút' : 'Bút & Tay'}</span>
            </button>

            <button
              onClick={() => {
                setIsZoomLocked((v) => {
                  const next = !v;
                  onNotify(
                    next ? 'Đã khóa thu phóng & vị trí trang' : 'Đã mở khóa thu phóng',
                    'info'
                  );
                  return next;
                });
              }}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                isZoomLocked
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
              title={isZoomLocked ? 'Mở khóa thu phóng' : 'Khóa thu phóng'}
            >
              {isZoomLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() =>
                setRuler((prev) => ({
                  ...prev,
                  visible: !prev.visible,
                  x: prev.visible ? prev.x : Math.round(currentPage.width / 2),
                  y: prev.visible ? prev.y : 340,
                }))
              }
              className={`p-1.5 rounded-lg cursor-pointer ${
                ruler.visible ? 'bg-teal-700 text-white' : 'hover:bg-stone-100 text-stone-700'
              }`}
              title="Bật/tắt thước kẻ"
            >
              <Ruler className="w-4 h-4" />
            </button>

            <button
              onClick={() => !isZoomLocked && handleFitWidth(true)}
              disabled={isZoomLocked}
              className="p-1.5 rounded-lg hover:bg-stone-100 disabled:opacity-35 text-stone-700 cursor-pointer"
              title="Vừa chiều ngang màn hình"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setFullscreenRibbonVisible((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                fullscreenRibbonVisible
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
              title="Ẩn/hiện thanh công cụ bút"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {fullscreenRibbonVisible ? 'Ẩn bút' : 'Hiện bút'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <TopBar
          notebookTitle={notebook.title}
          pageIndex={currentPageIndex}
          pageCount={pages.length}
          bookmarked={currentPage.bookmarked}
          saveStatus={saveStatus}
          sidebarOpen={sidebarOpen}
          zoom={zoom}
          isZoomLocked={isZoomLocked}
          stylusOnly={stylusOnly}
          isFullscreen={isFullscreen}
          rulerVisible={ruler.visible}
          hasTapes={currentPage.tapes.length > 0}
          allTapesRevealed={allTapesRevealed}
          flashcardCount={flashcards.length}
          flashcardOpen={flashcardOpen}
          canUndo={canUndo}
          canRedo={canRedo}
          onBack={async () => {
            await flushPendingSave();
            onBack();
          }}
          onRenameNotebook={(title) => onNotebookUpdated({ ...notebook, title, updatedAt: Date.now() })}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onPrevPage={() =>
            currentPageIndex > 0 && jumpToPage(pages[currentPageIndex - 1].id)
          }
          onNextPage={() =>
            currentPageIndex < pages.length - 1 &&
            jumpToPage(pages[currentPageIndex + 1].id)
          }
          onToggleBookmark={() => handleToggleBookmarkById(currentPage.id)}
          onZoomChange={setZoom}
          onFitWidth={() => handleFitWidth()}
          onToggleZoomLock={() => {
            setIsZoomLocked((v) => {
              const next = !v;
              onNotify(
                next
                  ? 'Đã khóa thu phóng & vị trí trang'
                  : 'Đã mở khóa thu phóng',
                'info'
              );
              return next;
            });
          }}
          onToggleStylusOnly={() => {
            setStylusOnly((v) => {
              const next = !v;
              onNotify(
                next
                  ? 'Đã bật Chỉ bút (chống tì tay)'
                  : 'Đã cho phép vẽ bằng cả bút & tay',
                'info'
              );
              return next;
            });
          }}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleRuler={() =>
            setRuler((prev) => ({
              ...prev,
              visible: !prev.visible,
              x: prev.visible ? prev.x : Math.round(currentPage.width / 2),
              y: prev.visible ? prev.y : 340,
            }))
          }
          onToggleAllTapes={handleToggleAllTapes}
          onToggleFlashcards={() => setFlashcardOpen((v) => !v)}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenSearch={onOpenSearch}
          onOpenPageSettings={() => setPageSettingsOpen(true)}
          onAppendPdf={handleAppendPdf}
          onExportPng={handleExportPng}
          onExportPdf={handleExportPdf}
        />
      )}

      {(!isFullscreen || fullscreenRibbonVisible) && (
        <ToolRibbon
          activeTool={activeTool}
          penConfig={penConfig}
          highlighterConfig={highlighterConfig}
          laserConfig={laserConfig}
          eraserConfig={eraserConfig}
          shapeConfig={shapeConfig}
          activeTapeStyleId={activeTapeStyleId}
          allTapesRevealed={allTapesRevealed}
          onSelectTool={(t) => {
            setActiveTool(t);
            if (t !== 'lasso') setSelection({ kind: 'none' });
          }}
          onPenChange={setPenConfig}
          onHighlighterChange={setHighlighterConfig}
          onLaserChange={setLaserConfig}
          onEraserChange={setEraserConfig}
          onClearStrokes={() => {
            if (confirm('Xóa tất cả nét viết và hình khối trên trang này?')) {
              handleUpdatePage(
                (prev) => ({ ...prev, strokes: [], shapes: [], updatedAt: Date.now() }),
                true
              );
            }
          }}
          onShapeChange={setShapeConfig}
          onSelectTapeStyle={setActiveTapeStyleId}
          onToggleAllTapes={handleToggleAllTapes}
          onInsertSticker={handleInsertSticker}
          onInsertImageFile={handleInsertImageFile}
        />
      )}

      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {sidebarOpen && (
          <PageSidebar
            pages={pages}
            currentPageId={currentPage.id}
            assetsMap={assetsMap}
            onSelectPage={(id) => {
              jumpToPage(id);
            }}
            onAddPage={handleAddPage}
            onDuplicatePage={handleDuplicatePage}
            onDeletePage={handleDeletePage}
            onMovePage={handleMovePage}
            onToggleBookmark={handleToggleBookmarkById}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        {/* Floating edge tab for quick 1-tap Pages sidebar collapse/expand */}
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className={`absolute top-1/2 -translate-y-1/2 z-30 flex items-center justify-center w-5 h-14 rounded-r-xl bg-white/95 hover:bg-teal-50 border border-l-0 border-stone-300 text-stone-600 hover:text-teal-800 shadow-md transition-all cursor-pointer ${
            sidebarOpen ? 'left-48' : 'left-0'
          }`}
          title={sidebarOpen ? 'Ẩn các trang' : 'Hiện các trang'}
          aria-label={sidebarOpen ? 'Ẩn các trang' : 'Hiện các trang'}
        >
          {sidebarOpen ? (
            <ChevronLeft className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </button>

        <PageCanvasStage
          pages={pages}
          activePageId={currentPage.id}
          scrollRequest={scrollRequest}
          assetsMap={assetsMap}
          zoom={zoom}
          isZoomLocked={isZoomLocked}
          stylusOnly={stylusOnly}
          isFullscreen={isFullscreen}
          activeTool={activeTool}
          penConfig={penConfig}
          highlighterConfig={highlighterConfig}
          laserConfig={laserConfig}
          eraserConfig={eraserConfig}
          shapeConfig={shapeConfig}
          activeTapeStyleId={activeTapeStyleId}
          ruler={ruler}
          selection={selection}
          onActivePageChange={handleActivePageChange}
          onAddPage={handleAddPage}
          onZoomChange={setZoom}
          onRulerChange={setRuler}
          onSelectionChange={setSelection}
          onUpdatePageById={handleUpdatePageById}
          onCommitHistorySnapshotById={commitHistorySnapshotById}
          onCreateFlashcardFromText={handleCreateFlashcardFromText}
          viewportRef={viewportRef}
        />

        <FlashcardDrawer
          open={flashcardOpen}
          notebookId={notebook.id}
          currentPageId={currentPage.id}
          flashcards={flashcards}
          initialFrontDraft={flashcardDraft}
          onClearDraft={() => setFlashcardDraft(undefined)}
          onClose={() => setFlashcardOpen(false)}
          onSaveCard={handleSaveFlashcard}
          onDeleteCard={handleDeleteFlashcard}
          onRateCard={handleRateFlashcard}
          onJumpToPage={(_nbId, pgId) => {
            if (pages.some((p) => p.id === pgId)) jumpToPage(pgId);
          }}
        />
      </div>

      <PageSettingsModal
        open={pageSettingsOpen}
        currentTemplate={currentPage.template}
        currentPaperColor={currentPage.paperColor}
        onClose={() => setPageSettingsOpen(false)}
        onApply={handleApplyPageSettings}
      />
    </div>
  );
};
