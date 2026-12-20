import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { Flashcard, FlashcardRating } from '../../types/models';

interface FlashcardDrawerProps {
  open: boolean;
  title?: string;
  notebookId: string | null;
  currentPageId: string | null;
  flashcards: Flashcard[];
  initialFrontDraft?: string;
  onClearDraft?: () => void;
  onClose: () => void;
  onSaveCard: (card: Omit<Flashcard, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onRateCard: (card: Flashcard, rating: FlashcardRating) => Promise<void>;
  onJumpToPage?: (notebookId: string, pageId: string) => void;
}

const RATING_BADGES: Record<FlashcardRating, { label: string; cls: string }> = {
  new: { label: 'Mới', cls: 'bg-stone-100 text-stone-600' },
  again: { label: 'Chưa nhớ', cls: 'bg-red-100 text-red-700' },
  good: { label: 'Tạm nhớ', cls: 'bg-amber-100 text-amber-800' },
  easy: { label: 'Rất thuộc', cls: 'bg-emerald-100 text-emerald-700' },
};

export const FlashcardDrawer: React.FC<FlashcardDrawerProps> = ({
  open,
  title = 'Flashcards ôn tập',
  notebookId,
  currentPageId,
  flashcards,
  initialFrontDraft,
  onClearDraft,
  onClose,
  onSaveCard,
  onDeleteCard,
  onRateCard,
  onJumpToPage,
}) => {
  const [tab, setTab] = useState<'list' | 'review'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [tagsText, setTagsText] = useState('');

  // Review state
  const [reviewIdx, setReviewIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (open && initialFrontDraft) {
      setTab('list');
      setEditingId(null);
      setFront(initialFrontDraft);
      setBack('');
      setTagsText('');
      setFormOpen(true);
      onClearDraft?.();
    }
  }, [open, initialFrontDraft, onClearDraft]);

  const stats = useMemo(() => {
    const easy = flashcards.filter((c) => c.rating === 'easy').length;
    const good = flashcards.filter((c) => c.rating === 'good').length;
    const again = flashcards.filter((c) => c.rating === 'again').length;
    return { total: flashcards.length, easy, good, again };
  }, [flashcards]);

  if (!open) return null;

  const activeCard = flashcards[reviewIdx] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    const existing = flashcards.find((c) => c.id === editingId);
    const targetNb = existing?.notebookId ?? notebookId ?? flashcards[0]?.notebookId;
    if (!targetNb) return;

    const tags = tagsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    await onSaveCard({
      id: editingId ?? undefined,
      notebookId: targetNb,
      pageId: existing ? existing.pageId : currentPageId,
      front: front.trim(),
      back: back.trim(),
      tags,
      rating: existing?.rating ?? 'new',
      reviews: existing?.reviews ?? 0,
      lastReviewedAt: existing?.lastReviewedAt ?? null,
    });

    setFormOpen(false);
    setEditingId(null);
    setFront('');
    setBack('');
    setTagsText('');
  };

  const handleReviewRate = async (rating: FlashcardRating) => {
    if (!activeCard) return;
    await onRateCard(activeCard, rating);
    setFlipped(false);
    if (reviewIdx < flashcards.length - 1) {
      setReviewIdx(reviewIdx + 1);
    } else {
      setReviewIdx(0);
    }
  };

  const progressPct =
    stats.total > 0 ? Math.round(((stats.easy + stats.good * 0.5) / stats.total) * 100) : 0;

  return (
    <aside className="w-[340px] max-w-[92vw] shrink-0 bg-white border-l border-stone-200 flex flex-col shadow-xl z-40">
      {/* Header */}
      <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between bg-amber-50/60">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-600" />
          <h3 className="font-bold text-sm text-stone-800">{title}</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-stone-200/70 text-stone-500 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mastery progress */}
      <div className="px-4 py-2.5 border-b border-stone-100 bg-white">
        <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 mb-1.5">
          <span>Mức độ thành thạo</span>
          <span className="text-emerald-700">{progressPct}%</span>
        </div>
        <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex gap-3 mt-2 text-[10px] font-medium text-stone-500">
          <span>{stats.total} thẻ</span>
          <span className="text-emerald-700">{stats.easy} thuộc</span>
          <span className="text-amber-700">{stats.good} tạm nhớ</span>
          <span className="text-red-600">{stats.again} chưa nhớ</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-2 gap-1.5 border-b border-stone-100">
        <button
          onClick={() => setTab('list')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'list'
              ? 'bg-teal-700 text-white'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Danh sách ({flashcards.length})
        </button>
        <button
          onClick={() => {
            setReviewIdx(0);
            setFlipped(false);
            setTab('review');
          }}
          disabled={flashcards.length === 0}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
            tab === 'review'
              ? 'bg-amber-500 text-white'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          Ôn tập lật thẻ
        </button>
      </div>

      {/* Body */}
      {tab === 'list' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {!formOpen && notebookId && (
            <button
              onClick={() => {
                setEditingId(null);
                setFront('');
                setBack('');
                setTagsText('');
                setFormOpen(true);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border-2 border-dashed border-amber-300 hover:border-amber-500 hover:bg-amber-50 text-amber-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tạo thẻ ghi nhớ mới
            </button>
          )}

          {formOpen && (
            <form
              onSubmit={handleSubmit}
              className="p-3 rounded-xl border border-teal-200 bg-teal-50/40 space-y-2.5"
            >
              <div className="text-xs font-bold text-teal-900">
                {editingId ? 'Sửa Flashcard' : 'Thêm Flashcard mới'}
              </div>
              <textarea
                rows={2}
                required
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="Mặt trước (Câu hỏi / Khái niệm)..."
                className="w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs outline-none focus:border-teal-600 resize-none"
              />
              <textarea
                rows={3}
                required
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Mặt sau (Đáp án / Giải thích)..."
                className="w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs outline-none focus:border-teal-600 resize-none"
              />
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Thẻ cách nhau dấu phẩy (tùy chọn)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs outline-none focus:border-teal-600"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-3 py-1 rounded-lg text-xs text-stone-600 hover:bg-stone-200 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
                >
                  Lưu thẻ
                </button>
              </div>
            </form>
          )}

          {flashcards.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-400">
              Chưa có thẻ ghi nhớ nào. Bạn có thể tạo mới hoặc dùng Lasso chọn nội dung rồi bấm &quot;Tạo Flashcard&quot;.
            </div>
          ) : (
            flashcards.map((card) => {
              const badge = RATING_BADGES[card.rating];
              return (
                <div
                  key={card.id}
                  className="p-3 rounded-xl border border-stone-200 bg-white hover:border-stone-300 shadow-xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-stone-800 leading-snug">
                      {card.front}
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-xs text-stone-600 leading-relaxed whitespace-pre-wrap">
                    {card.back}
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-stone-100">
                    <div className="flex items-center gap-1.5">
                      {card.pageId && onJumpToPage && (
                        <button
                          onClick={() => onJumpToPage(card.notebookId, card.pageId!)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 hover:underline cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" /> Tới trang
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingId(card.id);
                          setFront(card.front);
                          setBack(card.back);
                          setTagsText(card.tags.join(', '));
                          setFormOpen(true);
                        }}
                        className="p-1 rounded hover:bg-stone-100 text-stone-500 cursor-pointer"
                        title="Sửa thẻ"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm('Xóa flashcard này?')) onDeleteCard(card.id);
                        }}
                        className="p-1 rounded hover:bg-red-50 text-red-500 cursor-pointer"
                        title="Xóa thẻ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col p-4 justify-between">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <button
              onClick={() => setTab('list')}
              className="flex items-center gap-1 hover:text-stone-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Danh sách
            </button>
            <span className="font-bold tabular-nums">
              Thẻ {reviewIdx + 1} / {flashcards.length}
            </span>
          </div>

          {activeCard && (
            <div
              className="perspective-1000 my-4 flex-1 min-h-[240px] max-h-[340px] cursor-pointer"
              onClick={() => setFlipped((v) => !v)}
            >
              <div
                className={`relative w-full h-full preserve-3d transition-transform duration-500 ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="absolute inset-0 backface-hidden rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 flex flex-col items-center justify-center text-center shadow-md">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mb-3">
                    Câu hỏi
                  </span>
                  <p className="text-base font-bold text-stone-800 leading-relaxed whitespace-pre-wrap">
                    {activeCard.front}
                  </p>
                  <span className="mt-6 text-[11px] text-stone-400 flex items-center gap-1">
                    <RotateCw className="w-3 h-3" /> Nhấn để lật xem đáp án
                  </span>
                </div>

                {/* Back */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border-2 border-teal-200 bg-gradient-to-br from-teal-50 to-white p-5 flex flex-col items-center justify-center text-center shadow-md">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 mb-3">
                    Đáp án
                  </span>
                  <p className="text-sm font-medium text-stone-800 leading-relaxed whitespace-pre-wrap">
                    {activeCard.back}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Rating buttons */}
          <div className="space-y-2">
            {!flipped ? (
              <button
                onClick={() => setFlipped(true)}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                Hiện đáp án
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleReviewRate('again')}
                  className="py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold cursor-pointer"
                >
                  Chưa nhớ
                </button>
                <button
                  onClick={() => handleReviewRate('good')}
                  className="py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer"
                >
                  Tạm nhớ
                </button>
                <button
                  onClick={() => handleReviewRate('easy')}
                  className="py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Rất thuộc
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
