import React from 'react';
import { BookOpen, Plus, X } from 'lucide-react';
import { getCoverDesign } from '../../constants/templates';
import { Notebook } from '../../types/models';

interface NotebookTabsBarProps {
  activeView: 'bookshelf' | 'editor';
  activeNotebookId: string | null;
  openNotebooks: Notebook[];
  onSelectBookshelf: () => void;
  onSelectNotebook: (notebookId: string) => void;
  onCloseTab: (notebookId: string) => void;
  onQuickAddTab: () => void;
}

export const NotebookTabsBar: React.FC<NotebookTabsBarProps> = ({
  activeView,
  activeNotebookId,
  openNotebooks,
  onSelectBookshelf,
  onSelectNotebook,
  onCloseTab,
  onQuickAddTab,
}) => {
  return (
    <div className="h-9 shrink-0 bg-[#E6E1D8] border-b border-stone-300/80 px-2 flex items-end gap-1 overflow-x-auto select-none z-40">
      {/* Pinned Home / Bookshelf Tab */}
      <button
        type="button"
        onClick={onSelectBookshelf}
        className={`flex items-center gap-1.5 px-3 h-7.5 rounded-t-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer border border-b-0 ${
          activeView === 'bookshelf'
            ? 'bg-[#F6F3EE] text-teal-800 border-stone-300 shadow-xs'
            : 'bg-stone-200/60 text-stone-600 border-transparent hover:bg-stone-200'
        }`}
        title="Quay về Kệ sổ"
      >
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span>Kệ sổ</span>
      </button>

      {/* Open Notebook Tabs */}
      {openNotebooks.map((nb) => {
        const isActive = activeView === 'editor' && activeNotebookId === nb.id;
        const cover = getCoverDesign(nb.coverId);
        return (
          <div
            key={nb.id}
            onClick={() => onSelectNotebook(nb.id)}
            role="tab"
            aria-selected={isActive}
            className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 h-7.5 max-w-[200px] min-w-[100px] rounded-t-lg text-xs font-medium transition-colors shrink-0 cursor-pointer border border-b-0 ${
              isActive
                ? 'bg-white text-stone-900 font-semibold border-stone-300 shadow-xs'
                : 'bg-stone-200/55 text-stone-600 border-transparent hover:bg-stone-200/90'
            }`}
            title={nb.title}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
              style={{ backgroundColor: cover.accent }}
            />
            <span className="truncate flex-1">{nb.title}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(nb.id);
              }}
              className={`p-0.5 rounded hover:bg-stone-300/70 text-stone-400 hover:text-stone-700 shrink-0 cursor-pointer transition-opacity ${
                isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
              title="Đóng tab"
              aria-label={`Đóng tab ${nb.title}`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}

      {/* Quick Open / Add Tab Button */}
      <button
        type="button"
        onClick={onQuickAddTab}
        className="flex items-center justify-center w-7 h-7 mb-0.5 rounded-lg text-stone-500 hover:text-teal-800 hover:bg-white/70 shrink-0 cursor-pointer transition-colors"
        title="Mở thêm sổ tay từ Kệ sổ"
        aria-label="Mở thêm sổ tay"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
};
