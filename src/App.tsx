import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { BookshelfView } from './components/Bookshelf/BookshelfView';
import { GlobalSearchModal } from './components/Common/GlobalSearchModal';
import { NotebookTabsBar } from './components/Common/NotebookTabsBar';
import { EditorView } from './components/Editor/EditorView';
import { FlashcardDrawer } from './components/Editor/FlashcardDrawer';
import {
  createId,
  deleteFlashcard,
  deleteFolder,
  deleteNotebookCascade,
  getAllFlashcards,
  getAllFolders,
  getAllNotebooks,
  getAllPages,
  getFlashcardsByNotebook,
  getPagesByNotebook,
  saveAsset,
  saveFlashcard,
  saveFolder,
  saveNotebook,
  savePage,
  savePages,
  seedInitialDataIfEmpty,
} from './db/storage';
import {
  DEFAULT_PAGE_HEIGHT,
  DEFAULT_PAGE_WIDTH,
  Flashcard,
  FlashcardRating,
  Folder,
  Notebook,
  Page,
  PaperColor,
  PaperTemplate,
} from './types/models';
import { exportWorkspaceBackup, importWorkspaceBackup } from './utils/backup';
import { configureNativeStatusBar, isNativeAndroid } from './utils/nativeAndroid';
import { inspectPdfFile } from './utils/pdfService';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [allPages, setAllPages] = useState<Page[]>([]);
  const [allFlashcards, setAllFlashcards] = useState<Flashcard[]>([]);

  const [activeView, setActiveView] = useState<'bookshelf' | 'editor'>('bookshelf');
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [activeNotebookPages, setActiveNotebookPages] = useState<Page[]>([]);
  const [activeNotebookCards, setActiveNotebookCards] = useState<Flashcard[]>([]);
  const [jumpPageId, setJumpPageId] = useState<string | undefined>(undefined);
  const [openEditorFlashcards, setOpenEditorFlashcards] = useState(false);
  const [editorFullscreen, setEditorFullscreen] = useState(false);
  const tabPageMapRef = useRef<Record<string, string>>({});

  const [searchOpen, setSearchOpen] = useState(false);
  const [globalFlashcardsOpen, setGlobalFlashcardsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const activeViewRef = useRef(activeView);
  const searchOpenRef = useRef(searchOpen);
  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);
  useEffect(() => {
    searchOpenRef.current = searchOpen;
  }, [searchOpen]);

  const notify = useCallback(
    (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 2800);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    const [f, nb, pg, fc] = await Promise.all([
      getAllFolders(),
      getAllNotebooks(),
      getAllPages(),
      getAllFlashcards(),
    ]);
    setFolders(f);
    setNotebooks(nb);
    setAllPages(pg);
    setAllFlashcards(fc);
  }, []);

  useEffect(() => {
    configureNativeStatusBar();
    (async () => {
      await seedInitialDataIfEmpty();
      await refreshAll();
      setLoading(false);
    })();
  }, [refreshAll]);

  // Native Android hardware back button handling
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', () => {
      if (searchOpenRef.current) {
        setSearchOpen(false);
      } else if (activeViewRef.current === 'editor') {
        setActiveView('bookshelf');
      } else {
        CapApp.exitApp();
      }
    }).then((h) => {
      if (disposed) h.remove();
      else handle = h;
    });
    return () => {
      disposed = true;
      handle?.remove();
    };
  }, []);

  // Global Ctrl+K shortcut for search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const flashcardCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of allFlashcards) {
      m.set(c.notebookId, (m.get(c.notebookId) ?? 0) + 1);
    }
    return m;
  }, [allFlashcards]);

  const handleOpenNotebook = useCallback(
    async (notebookId: string, pageId?: string, openCards = false) => {
      const [pgs, fcs] = await Promise.all([
        getPagesByNotebook(notebookId),
        getFlashcardsByNotebook(notebookId),
      ]);
      if (pgs.length === 0) {
        const fallback: Page = {
          id: createId('page'),
          notebookId,
          order: 0,
          template: 'ruled',
          paperColor: 'cream',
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
        await savePage(fallback);
        setActiveNotebookPages([fallback]);
      } else {
        setActiveNotebookPages(pgs);
      }
      setActiveNotebookCards(fcs);
      setOpenTabIds((prev) => (prev.includes(notebookId) ? prev : [...prev, notebookId]));
      setJumpPageId(pageId ?? tabPageMapRef.current[notebookId]);
      setOpenEditorFlashcards(openCards);
      setGlobalFlashcardsOpen(false);
      setActiveNotebookId(notebookId);
      setActiveView('editor');
    },
    []
  );

  const handleCreateNotebook = async (data: {
    title: string;
    folderId: string | null;
    coverId: string;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
    tags: string[];
  }) => {
    const now = Date.now();
    const nbId = createId('nb');
    const firstPage: Page = {
      id: createId('page'),
      notebookId: nbId,
      order: 0,
      template: data.defaultTemplate,
      paperColor: data.defaultPaperColor,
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
      updatedAt: now,
    };
    const nb: Notebook = {
      id: nbId,
      title: data.title,
      folderId: data.folderId,
      coverId: data.coverId,
      defaultTemplate: data.defaultTemplate,
      defaultPaperColor: data.defaultPaperColor,
      tags: data.tags,
      favorite: false,
      hasPdf: false,
      createdAt: now,
      updatedAt: now,
      pageCount: 1,
    };
    await saveNotebook(nb);
    await savePage(firstPage);
    await refreshAll();
    notify('Đã tạo sổ tay mới', 'success');
    await handleOpenNotebook(nbId);
  };

  const handleUpdateNotebook = async (nb: Notebook) => {
    await saveNotebook(nb);
    setNotebooks((prev) => prev.map((x) => (x.id === nb.id ? nb : x)));
  };

  const handleDuplicateNotebook = async (notebookId: string) => {
    const src = notebooks.find((n) => n.id === notebookId);
    if (!src) return;
    const srcPages = await getPagesByNotebook(notebookId);
    const now = Date.now();
    const newId = createId('nb');
    const newNb: Notebook = {
      ...src,
      id: newId,
      title: `${src.title} (Bản sao)`,
      createdAt: now,
      updatedAt: now,
    };
    const copiedPages: Page[] = srcPages.map((p) => ({
      ...(JSON.parse(JSON.stringify(p)) as Page),
      id: createId('page'),
      notebookId: newId,
      updatedAt: now,
    }));
    await saveNotebook(newNb);
    await savePages(copiedPages);
    await refreshAll();
    notify('Đã nhân bản sổ tay', 'success');
  };

  const handleCloseTab = useCallback(
    async (notebookId: string) => {
      const remaining = openTabIds.filter((id) => id !== notebookId);
      setOpenTabIds(remaining);
      delete tabPageMapRef.current[notebookId];
      if (activeNotebookId === notebookId) {
        if (remaining.length > 0 && activeView === 'editor') {
          await handleOpenNotebook(remaining[remaining.length - 1]);
        } else {
          setActiveNotebookId(null);
          setActiveView('bookshelf');
        }
      }
    },
    [openTabIds, activeNotebookId, activeView, handleOpenNotebook]
  );

  const handleDeleteNotebook = async (notebookId: string) => {
    await deleteNotebookCascade(notebookId);
    setOpenTabIds((prev) => prev.filter((id) => id !== notebookId));
    delete tabPageMapRef.current[notebookId];
    if (activeNotebookId === notebookId) {
      setActiveNotebookId(null);
      setActiveView('bookshelf');
    }
    await refreshAll();
    notify('Đã xóa sổ tay', 'info');
  };

  const handleCreateFolder = async (name: string) => {
    const palette = ['#0F766E', '#2563EB', '#D97706', '#7C3AED', '#DB2777', '#059669'];
    const folder: Folder = {
      id: createId('folder'),
      name,
      color: palette[folders.length % palette.length],
      createdAt: Date.now(),
    };
    await saveFolder(folder);
    setFolders((prev) => [...prev, folder]);
  };

  const handleDeleteFolder = async (folderId: string) => {
    await deleteFolder(folderId);
    await refreshAll();
  };

  const handleImportPdfAsNotebook = async (file: File, folderId: string | null) => {
    try {
      notify('Đang nhập file PDF...', 'info');
      const info = await inspectPdfFile(file);
      const now = Date.now();
      const assetId = createId('pdf');
      await saveAsset({
        id: assetId,
        kind: 'pdf',
        mimeType: 'application/pdf',
        name: info.name,
        data: info.arrayBuffer,
        pageCount: info.pageCount,
        createdAt: now,
      });

      const nbId = createId('nb');
      const title = file.name.replace(/\.pdf$/i, '').trim() || 'Tài liệu PDF';
      const nb: Notebook = {
        id: nbId,
        title,
        folderId,
        coverId: 'midnight-navy',
        defaultTemplate: 'blank',
        defaultPaperColor: 'white',
        tags: ['pdf'],
        favorite: false,
        hasPdf: true,
        createdAt: now,
        updatedAt: now,
        pageCount: info.pageCount,
      };
      const pages: Page[] = info.pageSizes.map((sz, idx) => ({
        id: createId('page'),
        notebookId: nbId,
        order: idx,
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
        updatedAt: now,
      }));
      await saveNotebook(nb);
      await savePages(pages);
      await refreshAll();
      notify(`Đã nhập ${info.pageCount} trang PDF`, 'success');
      await handleOpenNotebook(nbId);
    } catch {
      notify('Không thể đọc file PDF này. Vui lòng kiểm tra file.', 'error');
    }
  };

  const handleExportBackup = async () => {
    try {
      notify('Đang tạo bản sao lưu...', 'info');
      const res = await exportWorkspaceBackup();
      notify(
        `Đã sao lưu ${res.notebookCount} sổ tay (${res.pageCount} trang)`,
        'success'
      );
    } catch {
      notify('Sao lưu thất bại', 'error');
    }
  };

  const handleImportBackup = async (file: File, mode: 'merge' | 'replace') => {
    try {
      const res = await importWorkspaceBackup(file, mode);
      setActiveNotebookId(null);
      await refreshAll();
      notify(
        `Đã khôi phục ${res.notebookCount} sổ, ${res.pageCount} trang, ${res.flashcardCount} thẻ`,
        'success'
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Khôi phục JSON thất bại',
        'error'
      );
    }
  };

  const activeNotebook = useMemo(
    () => notebooks.find((n) => n.id === activeNotebookId) ?? null,
    [notebooks, activeNotebookId]
  );

  const openNotebooks = useMemo(
    () =>
      openTabIds
        .map((id) => notebooks.find((n) => n.id === id))
        .filter((n): n is Notebook => Boolean(n)),
    [openTabIds, notebooks]
  );

  if (loading) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#F6F3EE] text-stone-700">
        <div className="w-10 h-10 rounded-full border-3 border-teal-200 border-t-teal-700 animate-spin mb-3" />
        <p className="text-sm font-medium">Đang tải KiloNote Studio...</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative">
      {!editorFullscreen && (
        <NotebookTabsBar
          activeView={activeView}
          activeNotebookId={activeNotebookId}
          openNotebooks={openNotebooks}
          onSelectBookshelf={async () => {
            setActiveView('bookshelf');
            await refreshAll();
          }}
          onSelectNotebook={(id) => {
            if (id === activeNotebookId) {
              setActiveView('editor');
            } else {
              handleOpenNotebook(id);
            }
          }}
          onCloseTab={handleCloseTab}
          onQuickAddTab={async () => {
            setActiveView('bookshelf');
            await refreshAll();
          }}
        />
      )}

      <div className="flex-1 min-h-0 overflow-hidden relative">
      {activeView === 'editor' && activeNotebook ? (
        <EditorView
          key={activeNotebook.id}
          notebook={activeNotebook}
          initialPages={activeNotebookPages}
          initialPageId={jumpPageId}
          initialFlashcards={activeNotebookCards}
          initialFlashcardsOpen={openEditorFlashcards}
          onBack={async () => {
            setActiveView('bookshelf');
            await refreshAll();
          }}
          onCurrentPageChange={(pgId) => {
            if (activeNotebook.id && pgId) {
              tabPageMapRef.current[activeNotebook.id] = pgId;
            }
          }}
          onFullscreenChange={setEditorFullscreen}
          onNotebookUpdated={handleUpdateNotebook}
          onPagesChanged={refreshAll}
          onFlashcardsChanged={refreshAll}
          onOpenSearch={() => setSearchOpen(true)}
          onNotify={notify}
        />
      ) : (
        <div className="h-full w-full flex overflow-hidden">
          <BookshelfView
            folders={folders}
            notebooks={notebooks}
            flashcardCounts={flashcardCounts}
            totalFlashcards={allFlashcards.length}
            onOpenNotebook={(id) => handleOpenNotebook(id)}
            onCreateNotebook={handleCreateNotebook}
            onUpdateNotebook={handleUpdateNotebook}
            onDuplicateNotebook={handleDuplicateNotebook}
            onDeleteNotebook={handleDeleteNotebook}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onImportPdfAsNotebook={handleImportPdfAsNotebook}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onOpenGlobalSearch={() => setSearchOpen(true)}
            onOpenAllFlashcards={() => setGlobalFlashcardsOpen((v) => !v)}
          />

          <FlashcardDrawer
            open={globalFlashcardsOpen}
            title="Tất cả Flashcards"
            notebookId={notebooks[0]?.id ?? null}
            currentPageId={null}
            flashcards={allFlashcards}
            onClose={() => setGlobalFlashcardsOpen(false)}
            onSaveCard={async (data) => {
              const existing = data.id
                ? allFlashcards.find((c) => c.id === data.id)
                : undefined;
              const card: Flashcard = existing
                ? { ...existing, ...data }
                : { ...data, id: createId('fc'), createdAt: Date.now() };
              await saveFlashcard(card);
              await refreshAll();
            }}
            onDeleteCard={async (id) => {
              await deleteFlashcard(id);
              await refreshAll();
            }}
            onRateCard={async (card: Flashcard, rating: FlashcardRating) => {
              await saveFlashcard({
                ...card,
                rating,
                reviews: card.reviews + 1,
                lastReviewedAt: Date.now(),
              });
              await refreshAll();
            }}
            onJumpToPage={(nbId, pgId) => handleOpenNotebook(nbId, pgId)}
          />
        </div>
      )}
      </div>

      <GlobalSearchModal
        open={searchOpen}
        notebooks={notebooks}
        pages={allPages}
        flashcards={allFlashcards}
        onClose={() => setSearchOpen(false)}
        onJumpToNotebook={(nbId, pgId, openCards) =>
          handleOpenNotebook(nbId, pgId, openCards)
        }
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] pointer-events-none">
          <div
            className={`px-4 py-2 rounded-full shadow-xl text-xs font-semibold text-white transition-all ${
              toast.tone === 'success'
                ? 'bg-emerald-700'
                : toast.tone === 'error'
                ? 'bg-red-600'
                : 'bg-slate-800'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
};
export default App;
