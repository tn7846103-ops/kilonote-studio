import React, { useEffect, useState } from 'react';
import { X, Check, Plus } from 'lucide-react';
import {
  COVER_DESIGNS,
  CoverDesign,
  PAPER_COLOR_LIST,
  PAPER_TEMPLATES,
} from '../../constants/templates';
import { Folder, Notebook, PaperColor, PaperTemplate } from '../../types/models';

export const NotebookCoverArt: React.FC<{
  cover: CoverDesign;
  title?: string;
  compact?: boolean;
}> = ({ cover, title, compact }) => {
  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: cover.bg }}
    >
      {/* Pattern */}
      {cover.pattern === 'grid' && (
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage: `linear-gradient(${cover.accent} 1px, transparent 1px), linear-gradient(90deg, ${cover.accent} 1px, transparent 1px)`,
            backgroundSize: compact ? '12px 12px' : '18px 18px',
          }}
        />
      )}
      {cover.pattern === 'dots' && (
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `radial-gradient(${cover.accent} 1.4px, transparent 1.4px)`,
            backgroundSize: compact ? '11px 11px' : '16px 16px',
          }}
        />
      )}
      {cover.pattern === 'stripes' && (
        <div
          className="absolute inset-0 opacity-18"
          style={{
            backgroundImage: `repeating-linear-gradient(45deg, ${cover.accent}, ${cover.accent} 2px, transparent 2px, transparent 14px)`,
          }}
        />
      )}
      {cover.pattern === 'arch' && (
        <div
          className="absolute inset-x-4 bottom-0 top-6 rounded-t-full border-2 opacity-25"
          style={{ borderColor: cover.accent }}
        />
      )}
      {cover.pattern === 'wave' && (
        <svg
          className="absolute bottom-0 left-0 w-full opacity-25"
          viewBox="0 0 200 70"
          preserveAspectRatio="none"
        >
          <path d="M0 30 Q50 5 100 30 T200 30 L200 70 L0 70 Z" fill={cover.accent} />
        </svg>
      )}

      {/* Spine */}
      <div
        className="absolute inset-y-0 left-0"
        style={{
          width: compact ? '8px' : '14px',
          backgroundColor: cover.spine,
          boxShadow: 'inset -1px 0 3px rgba(0,0,0,0.12)',
        }}
      />

      {/* Center label band */}
      {!compact && (
        <div className="relative z-10 h-full flex flex-col justify-center px-6 pl-8">
          <div
            className="rounded-lg px-3.5 py-3 backdrop-blur-[2px] border"
            style={{
              backgroundColor: 'rgba(255,255,255,0.42)',
              borderColor: 'rgba(255,255,255,0.55)',
            }}
          >
            <div
              className="w-7 h-1 rounded-full mb-2"
              style={{ backgroundColor: cover.accent }}
            />
            <div
              className="font-semibold text-[15px] leading-snug line-clamp-3"
              style={{ color: cover.textColor }}
            >
              {title || 'Sổ tay mới'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface CreateNotebookModalProps {
  open: boolean;
  folders: Folder[];
  editingNotebook?: Notebook | null;
  defaultFolderId?: string | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    folderId: string | null;
    coverId: string;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
    tags: string[];
  }) => void;
}

export const CreateNotebookModal: React.FC<CreateNotebookModalProps> = ({
  open,
  folders,
  editingNotebook,
  defaultFolderId = null,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [folderId, setFolderId] = useState<string | null>(defaultFolderId);
  const [coverId, setCoverId] = useState(COVER_DESIGNS[0].id);
  const [template, setTemplate] = useState<PaperTemplate>('ruled');
  const [paperColor, setPaperColor] = useState<PaperColor>('cream');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    if (editingNotebook) {
      setTitle(editingNotebook.title);
      setFolderId(editingNotebook.folderId);
      setCoverId(editingNotebook.coverId);
      setTemplate(editingNotebook.defaultTemplate);
      setPaperColor(editingNotebook.defaultPaperColor);
      setTags(editingNotebook.tags);
    } else {
      setTitle('');
      setFolderId(defaultFolderId);
      setCoverId(COVER_DESIGNS[Math.floor(Math.random() * COVER_DESIGNS.length)].id);
      setTemplate('ruled');
      setPaperColor('cream');
      setTags([]);
    }
    setTagInput('');
  }, [open, editingNotebook, defaultFolderId]);

  if (!open) return null;

  const selectedCover = COVER_DESIGNS.find((c) => c.id === coverId) ?? COVER_DESIGNS[0];

  const handleAddTag = () => {
    const clean = tagInput.trim().toLowerCase();
    if (!clean || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags([...tags, clean]);
    setTagInput('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || 'Sổ tay chưa đặt tên';
    onSubmit({
      title: finalTitle,
      folderId,
      coverId,
      defaultTemplate: template,
      defaultPaperColor: paperColor,
      tags,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col border border-stone-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-stone-50/60">
          <h2 className="text-lg font-bold text-stone-800">
            {editingNotebook ? 'Chỉnh sửa sổ tay' : 'Tạo sổ tay mới'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-500 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-[170px_1fr] gap-6 items-start">
            {/* Live Cover Preview */}
            <div className="mx-auto md:mx-0">
              <div className="w-[162px] h-[216px] rounded-r-xl rounded-l-sm overflow-hidden notebook-cover-shadow border border-black/10">
                <NotebookCoverArt cover={selectedCover} title={title || 'Tên sổ tay'} />
              </div>
              <p className="text-center text-xs text-stone-500 mt-2 font-medium">
                {selectedCover.name}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  Tên sổ tay
                </label>
                <input
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Giải tích 1, Ghi chú họp tuần..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  Thư mục
                </label>
                <select
                  value={folderId ?? ''}
                  onChange={(e) => setFolderId(e.target.value || null)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none text-sm bg-white"
                >
                  <option value="">Không phân thư mục</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  Thẻ (Tags)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Nhập thẻ rồi nhấn Enter..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 focus:border-teal-600 outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Thêm
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
                          className="hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cover Selector */}
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-2">Chọn mẫu bìa</label>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {COVER_DESIGNS.map((c) => {
                const active = c.id === coverId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCoverId(c.id)}
                    title={c.name}
                    className={`relative h-14 rounded-r-md rounded-l-[2px] overflow-hidden border-2 transition-all cursor-pointer ${
                      active
                        ? 'border-teal-600 scale-105 shadow-md'
                        : 'border-black/10 hover:scale-105'
                    }`}
                  >
                    <NotebookCoverArt cover={c} compact />
                    {active && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <Check className="w-4 h-4 text-white drop-shadow" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Paper Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-2">
                Mẫu giấy mặc định
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PAPER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                      template === tpl.id
                        ? 'border-teal-600 bg-teal-50 text-teal-900 font-semibold'
                        : 'border-stone-200 hover:border-stone-300 text-stone-700'
                    }`}
                  >
                    <div>{tpl.name}</div>
                    <div className="text-[10px] font-normal text-stone-500 mt-0.5 truncate">
                      {tpl.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-2">
                Màu giấy mặc định
              </label>
              <div className="flex flex-wrap gap-2.5">
                {PAPER_COLOR_LIST.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => setPaperColor(pc.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                      paperColor === pc.id
                        ? 'border-teal-600 bg-teal-50 font-semibold text-teal-900'
                        : 'border-stone-200 hover:border-stone-300 text-stone-700'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                      style={{ backgroundColor: pc.bg }}
                    />
                    {pc.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-sm font-medium cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {editingNotebook ? 'Lưu thay đổi' : 'Tạo sổ tay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
