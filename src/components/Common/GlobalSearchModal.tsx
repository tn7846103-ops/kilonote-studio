import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, Layers, Search, Tag, X } from 'lucide-react';
import { Flashcard, Notebook, Page } from '../../types/models';

interface GlobalSearchModalProps {
  open: boolean;
  notebooks: Notebook[];
  pages: Page[];
  flashcards: Flashcard[];
  onClose: () => void;
  onJumpToNotebook: (notebookId: string, pageId?: string, openFlashcards?: boolean) => void;
}

interface SearchHit {
  id: string;
  kind: 'notebook' | 'text' | 'flashcard';
  title: string;
  snippet: string;
  notebookId: string;
  notebookTitle: string;
  pageId?: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  notebooks,
  pages,
  flashcards,
  onClose,
  onJumpToNotebook,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const notebookMap = useMemo(() => {
    const m = new Map<string, Notebook>();
    notebooks.forEach((n) => m.set(n.id, n));
    return m;
  }, [notebooks]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: SearchHit[] = [];

    // Notebooks by title or tag
    for (const nb of notebooks) {
      const titleMatch = nb.title.toLowerCase().includes(q);
      const tagMatch = nb.tags.some((t) => t.toLowerCase().includes(q));
      if (titleMatch || tagMatch) {
        results.push({
          id: `nb_${nb.id}`,
          kind: 'notebook',
          title: nb.title,
          snippet: tagMatch
            ? `Thẻ: ${nb.tags.map((t) => `#${t}`).join(' ')}`
            : `${nb.pageCount} trang`,
          notebookId: nb.id,
          notebookTitle: nb.title,
        });
      }
    }

    // Page text boxes & page tags
    for (const page of pages) {
      const nb = notebookMap.get(page.notebookId);
      if (!nb) continue;
      if (page.tags.some((t) => t.toLowerCase().includes(q))) {
        results.push({
          id: `ptag_${page.id}`,
          kind: 'text',
          title: `${nb.title} — Trang ${page.order + 1}`,
          snippet: `Thẻ trang: ${page.tags.map((t) => `#${t}`).join(' ')}`,
          notebookId: nb.id,
          notebookTitle: nb.title,
          pageId: page.id,
        });
      }
      for (const tb of page.textBoxes) {
        if (tb.text.toLowerCase().includes(q)) {
          results.push({
            id: `tb_${tb.id}`,
            kind: 'text',
            title: `${nb.title} — Trang ${page.order + 1}`,
            snippet: tb.text.replace(/\s+/g, ' ').slice(0, 140),
            notebookId: nb.id,
            notebookTitle: nb.title,
            pageId: page.id,
          });
        }
      }
    }

    // Flashcards
    for (const fc of flashcards) {
      const nb = notebookMap.get(fc.notebookId);
      if (!nb) continue;
      if (
        fc.front.toLowerCase().includes(q) ||
        fc.back.toLowerCase().includes(q) ||
        fc.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        results.push({
          id: `fc_${fc.id}`,
          kind: 'flashcard',
          title: `Flashcard: ${fc.front.slice(0, 60)}`,
          snippet: fc.back.slice(0, 120),
          notebookId: nb.id,
          notebookTitle: nb.title,
          pageId: fc.pageId ?? undefined,
        });
      }
    }

    return results.slice(0, 40);
  }, [query, notebooks, pages, flashcards, notebookMap]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/40 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-stone-200">
          <Search className="w-5 h-5 text-stone-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên sổ, thẻ (#tag), nội dung ghi chú hoặc flashcard..."
            className="flex-1 text-sm outline-none text-stone-800 placeholder:text-stone-400"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-sm text-stone-400">
              Nhập từ khóa để tìm xuyên suốt toàn bộ sổ tay, văn bản và thẻ ghi nhớ.
            </div>
          ) : hits.length === 0 ? (
            <div className="py-10 text-center text-sm text-stone-500">
              Không tìm thấy kết quả nào cho "{query}".
            </div>
          ) : (
            <div className="space-y-1">
              {hits.map((hit) => (
                <button
                  key={hit.id}
                  onClick={() => {
                    onJumpToNotebook(
                      hit.notebookId,
                      hit.pageId,
                      hit.kind === 'flashcard'
                    );
                    onClose();
                  }}
                  className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-teal-50/80 text-left transition-colors cursor-pointer"
                >
                  <div className="mt-0.5 p-1.5 rounded-lg bg-stone-100 text-teal-700 shrink-0">
                    {hit.kind === 'notebook' ? (
                      <BookOpen className="w-4 h-4" />
                    ) : hit.kind === 'flashcard' ? (
                      <Layers className="w-4 h-4" />
                    ) : hit.snippet.startsWith('Thẻ trang:') ? (
                      <Tag className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-stone-800 truncate">
                      {hit.title}
                    </div>
                    <div className="text-xs text-stone-500 line-clamp-2 mt-0.5">
                      {hit.snippet}
                    </div>
                    <div className="text-[11px] text-teal-700 mt-1 font-medium">
                      {hit.kind === 'notebook'
                        ? 'Sổ tay'
                        : hit.kind === 'flashcard'
                        ? `Flashcard • ${hit.notebookTitle}`
                        : `Nội dung trang • ${hit.notebookTitle}`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
