import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Copy,
  Download,
  FileUp,
  Folder as FolderIcon,
  FolderPlus,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { getCoverDesign } from '../../constants/templates';
import { Folder, Notebook, PaperColor, PaperTemplate } from '../../types/models';
import { CreateNotebookModal, NotebookCoverArt } from './CreateNotebookModal';

interface BookshelfViewProps {
  folders: Folder[];
  notebooks: Notebook[];
  flashcardCounts: Map<string, number>;
  onOpenNotebook: (notebookId: string) => void;
  onCreateNotebook: (data: {
    title: string;
    folderId: string | null;
    coverId: string;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
    tags: string[];
  }) => Promise<void>;
  onUpdateNotebook: (notebook: Notebook) => Promise<void>;
  onDuplicateNotebook: (notebookId: string) => Promise<void>;
  onDeleteNotebook: (notebookId: string) => Promise<void>;
  onCreateFolder: (name: string) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onImportPdfAsNotebook: (file: File, folderId: string | null) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File, mode: 'merge' | 'replace') => Promise<void>;
  onOpenGlobalSearch: () => void;
  onOpenAllFlashcards: () => void;
  totalFlashcards: number;
}

type FilterMode =
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'folder'; folderId: string }
  | { type: 'tag'; tag: string };

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  folders,
  notebooks,
  flashcardCounts,
  onOpenNotebook,
  onCreateNotebook,
  onUpdateNotebook,
  onDuplicateNotebook,
  onDeleteNotebook,
  onCreateFolder,
  onDeleteFolder,
  onImportPdfAsNotebook,
  onExportBackup,
  onImportBackup,
  onOpenGlobalSearch,
  onOpenAllFlashcards,
  totalFlashcards,
}) => {
  const [filter, setFilter] = useState<FilterMode>({ type: 'all' });
  const [sortBy, setSortBy] = useState<'updated' | 'title'>('updated');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingNb, setEditingNb] = useState<Notebook | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [backupFilePending, setBackupFilePending] = useState<File | null>(null);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    notebooks.forEach((n) => {
      n.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [notebooks]);

  const filteredNotebooks = useMemo(() => {
    let list = [...notebooks];
    if (filter.type === 'favorites') {
      list = list.filter((n) => n.favorite);
    } else if (filter.type === 'folder') {
      list = list.filter((n) => n.folderId === filter.folderId);
    } else if (filter.type === 'tag') {
      list = list.filter((n) => n.tags.includes(filter.tag));
    }

    if (sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    } else {
      list.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return list;
  }, [notebooks, filter, sortBy]);

  const heading = useMemo(() => {
    if (filter.type === 'all') return 'Tất cả sổ tay';
    if (filter.type === 'favorites') return 'Sổ tay yêu thích';
    if (filter.type === 'folder') {
      return folders.find((f) => f.id === filter.folderId)?.name ?? 'Thư mục';
    }
    return `#${filter.tag}`;
  }, [filter, folders]);

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    await onCreateFolder(clean);
    setNewFolderName('');
    setNewFolderOpen(false);
  };

  return (
    <div
      className="h-full w-full flex bg-[#F6F3EE] text-stone-800 overflow-hidden"
      onClick={() => menuOpenId && setMenuOpenId(null)}
    >
      {/* Left Sidebar */}
      <aside className="w-64 shrink-0 bg-[#EFEBE3] border-r border-stone-200/90 flex flex-col">
        <div className="px-5 py-4 flex items-center gap-2.5 border-b border-stone-200/80">
          <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-[15px] leading-tight text-stone-900">
              KiloNote Studio
            </div>
            <div className="text-[11px] text-stone-500">Ghi chú & học tập thông minh</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {/* Primary filters */}
          <div className="space-y-0.5">
            <button
              onClick={() => setFilter({ type: 'all' })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                filter.type === 'all'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-stone-200/60'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4" /> Tất cả sổ tay
              </span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  filter.type === 'all' ? 'bg-white/20' : 'bg-stone-300/60 text-stone-600'
                }`}
              >
                {notebooks.length}
              </span>
            </button>
            <button
              onClick={() => setFilter({ type: 'favorites' })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                filter.type === 'favorites'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-stone-200/60'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Star className="w-4 h-4" /> Yêu thích
              </span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  filter.type === 'favorites' ? 'bg-white/20' : 'bg-stone-300/60 text-stone-600'
                }`}
              >
                {notebooks.filter((n) => n.favorite).length}
              </span>
            </button>
            <button
              onClick={onOpenAllFlashcards}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-200/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-amber-600" /> Ôn Flashcards
              </span>
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {totalFlashcards}
              </span>
            </button>
          </div>

          {/* Folders */}
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Thư mục
              </span>
              <button
                onClick={() => setNewFolderOpen((v) => !v)}
                className="p-1 rounded-md hover:bg-stone-200 text-stone-500 cursor-pointer"
                title="Thêm thư mục"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            {newFolderOpen && (
              <form onSubmit={handleFolderSubmit} className="px-2 mb-2 flex gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Tên thư mục..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs outline-none focus:border-teal-600"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium cursor-pointer"
                >
                  Lưu
                </button>
              </form>
            )}
            <div className="space-y-0.5">
              {folders.map((folder) => {
                const active = filter.type === 'folder' && filter.folderId === folder.id;
                const count = notebooks.filter((n) => n.folderId === folder.id).length;
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between px-3 py-1.5 rounded-xl text-sm transition-colors ${
                      active
                        ? 'bg-teal-700 text-white font-medium'
                        : 'text-stone-700 hover:bg-stone-200/60'
                    }`}
                  >
                    <button
                      onClick={() => setFilter({ type: 'folder', folderId: folder.id })}
                      className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      <FolderIcon
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? '#FFFFFF' : folder.color }}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-xs ${active ? 'text-white/80' : 'text-stone-400'}`}
                      >
                        {count}
                      </span>
                      <button
                        onClick={() => {
                          if (confirm(`Xóa thư mục "${folder.name}"? Các sổ bên trong vẫn được giữ lại.`)) {
                            onDeleteFolder(folder.id);
                            if (active) setFilter({ type: 'all' });
                          }
                        }}
                        className={`opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-black/10 cursor-pointer ${
                          active ? 'text-white' : 'text-stone-500'
                        }`}
                        title="Xóa thư mục"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tags */}
          {allTags.length > 0 && (
            <div>
              <div className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Thẻ (Tags)
              </div>
              <div className="flex flex-wrap gap-1.5 px-2">
                {allTags.map(([tag, count]) => {
                  const active = filter.type === 'tag' && filter.tag === tag;
                  return (
                    <button
                      key={tag}
                      onClick={() =>
                        setFilter(active ? { type: 'all' } : { type: 'tag', tag })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'bg-white/75 text-stone-700 border border-stone-200 hover:border-teal-400'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      {tag}
                      <span className="opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Backup / Restore Footer */}
        <div className="p-3 border-t border-stone-200/80 space-y-1.5">
          <button
            onClick={onExportBackup}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-teal-700" />
            Sao lưu JSON
          </button>
          <button
            onClick={() => backupInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-stone-600" />
            Khôi phục JSON
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,.kilonote.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setBackupFilePending(file);
              e.target.value = '';
            }}
          />
          <p className="text-[10px] text-center text-stone-400 pt-1">
            Tự động lưu cục bộ bằng IndexedDB
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="px-7 py-4 border-b border-stone-200/80 bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-stone-900">{heading}</h1>
            <p className="text-xs text-stone-500 mt-0.5">
              {filteredNotebooks.length} sổ tay
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={onOpenGlobalSearch}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-stone-200 hover:border-teal-400 text-sm text-stone-500 min-w-[210px] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span className="flex-1 text-left">Tìm kiếm...</span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 border border-stone-200 text-stone-500">
                Ctrl K
              </kbd>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updated' | 'title')}
              className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-700 outline-none cursor-pointer"
            >
              <option value="updated">Mới cập nhật</option>
              <option value="title">Tên A - Z</option>
            </select>

            <button
              onClick={() => pdfInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4" /> Nhập PDF
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  await onImportPdfAsNotebook(
                    file,
                    filter.type === 'folder' ? filter.folderId : null
                  );
                }
                e.target.value = '';
              }}
            />

            <button
              onClick={() => {
                setEditingNb(null);
                setCreateOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tạo sổ mới
            </button>
          </div>
        </header>

        {/* Notebook Grid */}
        <section className="flex-1 overflow-y-auto p-7">
          {filteredNotebooks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                <BookOpen className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-stone-800 text-base">Chưa có sổ tay nào ở đây</h3>
              <p className="text-sm text-stone-500 mt-1 mb-5">
                Tạo một cuốn sổ mới với mẫu giấy yêu thích hoặc nhập trực tiếp file PDF để ghi chú.
              </p>
              <div className="flex gap-2.5">
                <button
                  onClick={() => {
                    setEditingNb(null);
                    setCreateOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 cursor-pointer"
                >
                  + Tạo sổ tay
                </button>
                <button
                  onClick={() => pdfInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-white border border-stone-300 text-stone-700 text-sm font-semibold hover:bg-stone-50 cursor-pointer"
                >
                  Nhập PDF
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
              {filteredNotebooks.map((nb) => {
                const cover = getCoverDesign(nb.coverId);
                const fcCount = flashcardCounts.get(nb.id) ?? 0;
                const menuOpen = menuOpenId === nb.id;
                return (
                  <div key={nb.id} className="group relative flex flex-col">
                    {/* Cover Card */}
                    <div
                      onClick={() => onOpenNotebook(nb.id)}
                      className="relative aspect-[3/4] rounded-r-xl rounded-l-sm overflow-hidden notebook-cover-shadow border border-black/10 cursor-pointer transition-transform duration-200 group-hover:-translate-y-1"
                    >
                      <NotebookCoverArt cover={cover} title={nb.title} />

                      {/* Badges */}
                      <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
                        {nb.hasPdf && (
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold shadow">
                            PDF
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateNotebook({
                              ...nb,
                              favorite: !nb.favorite,
                              updatedAt: Date.now(),
                            });
                          }}
                          className={`p-1 rounded-full backdrop-blur-sm transition-opacity cursor-pointer ${
                            nb.favorite
                              ? 'bg-amber-400/90 text-white opacity-100'
                              : 'bg-black/25 text-white opacity-0 group-hover:opacity-100'
                          }`}
                          title={nb.favorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                        >
                          <Star className={`w-3.5 h-3.5 ${nb.favorite ? 'fill-white' : ''}`} />
                        </button>
                      </div>

                      {/* Page count chip */}
                      <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/40 text-white text-[10px] font-semibold backdrop-blur-[2px]">
                        {nb.pageCount} trang
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="mt-2.5 flex items-start justify-between gap-1">
                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => onOpenNotebook(nb.id)}
                      >
                        <h3 className="font-semibold text-sm text-stone-800 truncate group-hover:text-teal-800">
                          {nb.title}
                        </h3>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5">
                          <span>
                            {new Date(nb.updatedAt).toLocaleDateString('vi-VN', {
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </span>
                          {fcCount > 0 && (
                            <span className="text-amber-700 font-medium">
                              • {fcCount} thẻ
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Menu button */}
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setMenuOpenId(menuOpen ? null : nb.id)}
                          className="p-1 rounded-lg hover:bg-stone-200/80 text-stone-500 cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {menuOpen && (
                          <div className="absolute right-0 bottom-full mb-1 w-44 bg-white rounded-xl shadow-xl border border-stone-200 py-1 z-30">
                            <button
                              onClick={() => {
                                setMenuOpenId(null);
                                setEditingNb(nb);
                                setCreateOpen(true);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 hover:bg-stone-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Chỉnh sửa bìa / tên
                            </button>
                            <button
                              onClick={() => {
                                setMenuOpenId(null);
                                onDuplicateNotebook(nb.id);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 hover:bg-stone-50 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" /> Nhân bản sổ
                            </button>
                            <div className="my-1 border-t border-stone-100" />
                            <button
                              onClick={() => {
                                setMenuOpenId(null);
                                if (confirm(`Xóa vĩnh viễn sổ "${nb.title}"?`)) {
                                  onDeleteNotebook(nb.id);
                                }
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Xóa sổ tay
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {nb.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {nb.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            onClick={() => setFilter({ type: 'tag', tag })}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-stone-200/70 text-stone-600 hover:bg-teal-100 hover:text-teal-800 cursor-pointer"
                          >
                            #{tag}
                          </span>
                        ))}
                        {nb.tags.length > 2 && (
                          <span className="text-[10px] text-stone-400">
                            +{nb.tags.length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Create / Edit Modal */}
      <CreateNotebookModal
        open={createOpen}
        folders={folders}
        editingNotebook={editingNb}
        defaultFolderId={filter.type === 'folder' ? filter.folderId : null}
        onClose={() => {
          setCreateOpen(false);
          setEditingNb(null);
        }}
        onSubmit={async (data) => {
          if (editingNb) {
            await onUpdateNotebook({
              ...editingNb,
              ...data,
              updatedAt: Date.now(),
            });
          } else {
            await onCreateNotebook(data);
          }
          setCreateOpen(false);
          setEditingNb(null);
        }}
      />

      {/* Restore JSON Mode Modal */}
      {backupFilePending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 max-w-md w-full p-6">
            <h3 className="text-base font-bold text-stone-900">Khôi phục dữ liệu từ JSON</h3>
            <p className="text-sm text-stone-600 mt-1.5">
              File đã chọn: <span className="font-semibold">{backupFilePending.name}</span>.
              Bạn muốn khôi phục theo chế độ nào?
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={async () => {
                  const file = backupFilePending;
                  setBackupFilePending(null);
                  await onImportBackup(file, 'merge');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                Gộp với dữ liệu hiện có (An toàn)
              </button>
              <button
                onClick={async () => {
                  const file = backupFilePending;
                  setBackupFilePending(null);
                  if (confirm('Chế độ thay thế sẽ xóa toàn bộ sổ tay hiện tại trước khi khôi phục. Tiếp tục?')) {
                    await onImportBackup(file, 'replace');
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-sm font-semibold cursor-pointer"
              >
                Thay thế toàn bộ dữ liệu hiện tại
              </button>
              <button
                onClick={() => setBackupFilePending(null)}
                className="w-full py-2 px-4 rounded-xl text-stone-500 hover:bg-stone-100 text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
