import React, { useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FilePlus2,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Redo2,
  Ruler,
  Search,
  Settings2,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface TopBarProps {
  notebookTitle: string;
  pageIndex: number;
  pageCount: number;
  bookmarked: boolean;
  saveStatus: 'saved' | 'saving';
  sidebarOpen: boolean;
  zoom: number;
  isZoomLocked: boolean;
  stylusOnly: boolean;
  isFullscreen: boolean;
  rulerVisible: boolean;
  hasTapes: boolean;
  allTapesRevealed: boolean;
  flashcardCount: number;
  flashcardOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onBack: () => void;
  onRenameNotebook: (title: string) => void;
  onToggleSidebar: () => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onToggleBookmark: () => void;
  onZoomChange: (zoom: number) => void;
  onFitWidth: () => void;
  onToggleZoomLock: () => void;
  onToggleStylusOnly: () => void;
  onToggleFullscreen: () => void;
  onToggleRuler: () => void;
  onToggleAllTapes: () => void;
  onToggleFlashcards: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenSearch: () => void;
  onOpenPageSettings: () => void;
  onAppendPdf: (file: File) => void;
  onExportPng: () => void;
  onExportPdf: () => void;
}

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const TopBar: React.FC<TopBarProps> = ({
  notebookTitle,
  pageIndex,
  pageCount,
  bookmarked,
  saveStatus,
  sidebarOpen,
  zoom,
  isZoomLocked,
  stylusOnly,
  isFullscreen,
  rulerVisible,
  hasTapes,
  allTapesRevealed,
  flashcardCount,
  flashcardOpen,
  canUndo,
  canRedo,
  onBack,
  onRenameNotebook,
  onToggleSidebar,
  onPrevPage,
  onNextPage,
  onToggleBookmark,
  onZoomChange,
  onFitWidth,
  onToggleZoomLock,
  onToggleStylusOnly,
  onToggleFullscreen,
  onToggleRuler,
  onToggleAllTapes,
  onToggleFlashcards,
  onUndo,
  onRedo,
  onOpenSearch,
  onOpenPageSettings,
  onAppendPdf,
  onExportPng,
  onExportPdf,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(notebookTitle);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const appendPdfRef = useRef<HTMLInputElement>(null);

  const commitTitle = () => {
    setEditingTitle(false);
    const clean = titleDraft.trim();
    if (clean && clean !== notebookTitle) {
      onRenameNotebook(clean);
    }
  };

  return (
    <header className="h-13 shrink-0 px-3 bg-white border-b border-stone-200 flex items-center justify-between gap-2 z-40">
      {/* Left: Back, Sidebar, Title */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          onClick={onBack}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-stone-100 text-stone-700 text-xs font-semibold shrink-0 cursor-pointer"
          title="Quay về kệ sổ"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Kệ sổ</span>
        </button>

        <button
          onClick={onToggleSidebar}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            sidebarOpen
              ? 'bg-teal-50 text-teal-800 border border-teal-200'
              : 'hover:bg-stone-100 text-stone-700'
          }`}
          title={sidebarOpen ? 'Ẩn danh sách trang' : 'Hiện danh sách trang'}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
          <span className="hidden lg:inline">
            {sidebarOpen ? 'Ẩn trang' : 'Trang'}
          </span>
        </button>

        <div className="h-5 w-px bg-stone-200 mx-0.5 hidden sm:block" />

        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') setEditingTitle(false);
            }}
            className="px-2 py-1 rounded-md border border-teal-500 text-sm font-semibold text-stone-900 outline-none w-48 sm:w-64"
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(notebookTitle);
              setEditingTitle(true);
            }}
            className="text-sm font-bold text-stone-800 hover:bg-stone-100 px-2 py-1 rounded-lg truncate max-w-[140px] sm:max-w-[220px] cursor-pointer"
            title="Bấm để đổi tên sổ"
          >
            {notebookTitle}
          </button>
        )}

        <span
          className={`hidden md:inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
            saveStatus === 'saving'
              ? 'bg-amber-50 text-amber-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {saveStatus === 'saving' ? 'Đang lưu...' : 'Đã lưu'}
        </span>
      </div>

      {/* Center: Page nav + Zoom + Zoom Lock */}
      <div className="flex items-center gap-1.5">
        {/* Page Nav */}
        <div className="hidden sm:flex items-center bg-stone-100 rounded-lg p-0.5">
          <button
            onClick={onPrevPage}
            disabled={pageIndex <= 0}
            className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer disabled:cursor-default"
            title="Trang trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-xs font-semibold tabular-nums text-stone-700">
            {pageIndex + 1} / {pageCount}
          </span>
          <button
            onClick={onNextPage}
            disabled={pageIndex >= pageCount - 1}
            className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer disabled:cursor-default"
            title="Trang sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="relative flex items-center bg-stone-100 rounded-lg p-0.5">
          <button
            onClick={() => onZoomChange(Math.max(0.4, Math.round((zoom - 0.15) * 100) / 100))}
            disabled={isZoomLocked}
            className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer disabled:cursor-not-allowed"
            title={isZoomLocked ? 'Đang khóa thu phóng' : 'Thu nhỏ'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => !isZoomLocked && setZoomMenuOpen((v) => !v)}
            disabled={isZoomLocked}
            className="px-1.5 text-xs font-semibold tabular-nums text-stone-700 min-w-[46px] text-center disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
            title={isZoomLocked ? 'Đang khóa thu phóng' : 'Chọn mức thu phóng'}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => onZoomChange(Math.min(3, Math.round((zoom + 0.15) * 100) / 100))}
            disabled={isZoomLocked}
            className="p-1 rounded-md hover:bg-white disabled:opacity-35 text-stone-700 cursor-pointer disabled:cursor-not-allowed"
            title={isZoomLocked ? 'Đang khóa thu phóng' : 'Phóng to'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {zoomMenuOpen && !isZoomLocked && (
            <div
              className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-28 bg-white rounded-xl shadow-xl border border-stone-200 py-1 z-50"
              onMouseLeave={() => setZoomMenuOpen(false)}
            >
              {ZOOM_PRESETS.map((z) => (
                <button
                  key={z}
                  onClick={() => {
                    onZoomChange(z);
                    setZoomMenuOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-xs text-left hover:bg-teal-50 cursor-pointer ${
                    Math.abs(zoom - z) < 0.02
                      ? 'font-bold text-teal-700'
                      : 'text-stone-700'
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
              <div className="my-1 border-t border-stone-100" />
              <button
                onClick={() => {
                  onFitWidth();
                  setZoomMenuOpen(false);
                }}
                className="w-full px-3 py-1.5 text-xs text-left text-teal-700 font-semibold hover:bg-teal-50 cursor-pointer"
              >
                Vừa khung
              </button>
            </div>
          )}
        </div>

        {/* Zoom / Pan LOCK Button */}
        <button
          onClick={onToggleZoomLock}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
            isZoomLocked
              ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
              : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-200'
          }`}
          title={
            isZoomLocked
              ? 'Mở khóa thu phóng & kéo trang'
              : 'Khóa cố định mức thu phóng & vị trí trang'
          }
        >
          {isZoomLocked ? (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Đã khóa</span>
            </>
          ) : (
            <Unlock className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Right: Undo/Redo, Ruler, Tape Toggle, Flashcards, Bookmark, More */}
      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-1.5 rounded-lg hover:bg-stone-100 disabled:opacity-30 text-stone-700 cursor-pointer disabled:cursor-default"
          title="Hoàn tác (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-1.5 rounded-lg hover:bg-stone-100 disabled:opacity-30 text-stone-700 cursor-pointer disabled:cursor-default"
          title="Làm lại (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-stone-200 mx-0.5" />

        {/* Ruler Toggle */}
        <button
          onClick={onToggleRuler}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            rulerVisible
              ? 'bg-teal-700 text-white shadow-sm'
              : 'hover:bg-stone-100 text-stone-700'
          }`}
          title="Bật / tắt thước kẻ tương tác"
        >
          <Ruler className="w-4 h-4" />
          <span className="hidden xl:inline">Thước</span>
        </button>

        {/* Stylus-Only / Palm Rejection Toggle */}
        <button
          onClick={onToggleStylusOnly}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            stylusOnly
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200'
          }`}
          title={
            stylusOnly
              ? 'Đang chỉ nhận bút cảm ứng (chống tì tay) — nhấn để cho phép vẽ bằng tay'
              : 'Đang nhận cả bút & tay — nhấn để bật chế độ Chỉ bút'
          }
        >
          <PenTool className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{stylusOnly ? 'Chỉ bút' : 'Bút & Tay'}</span>
        </button>

        {/* Reveal/Hide All Study Tapes */}
        {hasTapes && (
          <button
            onClick={onToggleAllTapes}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold hover:bg-pink-50 text-pink-700 transition-colors cursor-pointer"
            title={allTapesRevealed ? 'Che tất cả băng che' : 'Hiện tất cả băng che'}
          >
            {allTapesRevealed ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Flashcards */}
        <button
          onClick={onToggleFlashcards}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            flashcardOpen
              ? 'bg-amber-100 text-amber-900'
              : 'hover:bg-stone-100 text-stone-700'
          }`}
          title="Flashcards của sổ này"
        >
          <Layers className="w-4 h-4 text-amber-600" />
          {flashcardCount > 0 && (
            <span className="text-[11px] font-bold">{flashcardCount}</span>
          )}
        </button>

        {/* Bookmark */}
        <button
          onClick={onToggleBookmark}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            bookmarked
              ? 'text-rose-500 bg-rose-50'
              : 'text-stone-600 hover:bg-stone-100'
          }`}
          title={bookmarked ? 'Bỏ đánh dấu trang' : 'Đánh dấu trang này'}
        >
          <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-rose-500' : ''}`} />
        </button>

        {/* Search */}
        <button
          onClick={onOpenSearch}
          className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer hidden sm:flex"
          title="Tìm kiếm (Ctrl+K)"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Fullscreen Toggle */}
        <button
          onClick={onToggleFullscreen}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            isFullscreen
              ? 'bg-teal-700 text-white shadow-sm'
              : 'hover:bg-stone-100 text-stone-700'
          }`}
          title={isFullscreen ? 'Thoát toàn màn hình' : 'Phóng to toàn màn hình'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>

        {/* More / Export Menu */}
        <div className="relative">
          <button
            onClick={() => setMoreMenuOpen((v) => !v)}
            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-700 cursor-pointer"
            title="Thêm & Xuất file"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {moreMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMoreMenuOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1.5 w-52 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-50">
                <button
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenPageSettings();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Settings2 className="w-4 h-4 text-teal-700" />
                  Đổi mẫu & màu giấy
                </button>
                <button
                  onClick={() => {
                    setMoreMenuOpen(false);
                    appendPdfRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4 text-amber-600" />
                  Chèn thêm trang từ PDF
                </button>
                <div className="my-1 border-t border-stone-100" />
                <button
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onExportPng();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-blue-600" />
                  Xuất trang này (PNG)
                </button>
                <button
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onExportPdf();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-red-600" />
                  Xuất toàn bộ sổ (PDF)
                </button>
              </div>
            </>
          )}
          <input
            ref={appendPdfRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onAppendPdf(file);
              e.target.value = '';
            }}
          />
          <Download className="hidden" />
        </div>
      </div>
    </header>
  );
};
