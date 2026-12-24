import React, { useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Copy,
  PanelLeftClose,
  Plus,
  Trash2,
} from 'lucide-react';
import { PAPER_COLORS } from '../../constants/templates';
import { AssetRecord, Page } from '../../types/models';
import { drawPaperBackground, drawShape, drawStroke } from '../../utils/canvasRender';
import { renderPdfPageToCanvas } from '../../utils/pdfService';

interface PageThumbProps {
  page: Page;
  assetsMap: Map<string, AssetRecord>;
}

const PageThumbnailCanvasInner: React.FC<PageThumbProps> = ({ page, assetsMap }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const thumbW = 132;
      const scale = thumbW / page.width;
      const thumbH = Math.round(page.height * scale);
      canvas.width = thumbW * 1.5;
      canvas.height = thumbH * 1.5;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const drawVectorLayers = () => {
        ctx.save();
        ctx.scale(scale * 1.5, scale * 1.5);
        const isDark = PAPER_COLORS[page.paperColor]?.isDark ?? false;
        for (const sh of page.shapes) drawShape(ctx, sh);
        for (const st of page.strokes) drawStroke(ctx, st, isDark);
        for (const tb of page.textBoxes) {
          if (tb.bgColor && tb.bgColor !== 'transparent') {
            ctx.fillStyle = tb.bgColor;
            ctx.fillRect(tb.x, tb.y, tb.width, tb.height);
          }
          ctx.fillStyle = tb.color;
          ctx.globalAlpha = 0.65;
          ctx.fillRect(tb.x + 6, tb.y + 8, Math.min(tb.width - 12, tb.text.length * 6), 6);
          if (tb.text.length > 24) {
            ctx.fillRect(tb.x + 6, tb.y + 20, Math.min(tb.width - 12, 180), 5);
          }
          ctx.globalAlpha = 1;
        }
        for (const tape of page.tapes) {
          if (!tape.revealed) {
            ctx.fillStyle = '#FDE68A';
            ctx.fillRect(tape.x, tape.y, tape.width, tape.height);
          }
        }
        ctx.restore();
      };

      if (page.pdfBg) {
        const pdfAsset = assetsMap.get(page.pdfBg.assetId);
        if (pdfAsset) {
          renderPdfPageToCanvas(
            pdfAsset.id,
            pdfAsset.data,
            page.pdfBg.pageIndex,
            canvas,
            thumbW * 1.5,
            thumbH * 1.5,
            1
          )
            .then(drawVectorLayers)
            .catch(() => {
              ctx.save();
              ctx.scale(scale * 1.5, scale * 1.5);
              drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
              ctx.restore();
              drawVectorLayers();
            });
          return;
        }
      }

      ctx.save();
      ctx.scale(scale * 1.5, scale * 1.5);
      drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
      ctx.restore();
      drawVectorLayers();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [page, assetsMap]);

  return <canvas ref={canvasRef} className="w-full h-auto block bg-white" />;
};

const PageThumbnailCanvas = React.memo(PageThumbnailCanvasInner);

interface PageSidebarProps {
  pages: Page[];
  currentPageId: string;
  assetsMap: Map<string, AssetRecord>;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, direction: -1 | 1) => void;
  onToggleBookmark: (pageId: string) => void;
  onClose: () => void;
}

export const PageSidebar: React.FC<PageSidebarProps> = ({
  pages,
  currentPageId,
  assetsMap,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onToggleBookmark,
  onClose,
}) => {
  return (
    <aside className="w-48 shrink-0 bg-[#F4F1EA] border-r border-stone-200 flex flex-col overflow-hidden z-20">
      <div className="p-2.5 border-b border-stone-200 flex items-center justify-between gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 truncate">
          Các trang ({pages.length})
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onAddPage}
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold cursor-pointer"
            title="Thêm trang mới"
          >
            <Plus className="w-3 h-3" /> Mới
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-stone-200/80 text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
            title="Ẩn danh sách trang"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {pages.map((p, idx) => {
          const active = p.id === currentPageId;
          return (
            <div key={p.id} className="group relative">
              <div
                onClick={() => onSelectPage(p.id)}
                className={`rounded-lg overflow-hidden cursor-pointer border-2 transition-all bg-white shadow-xs ${
                  active
                    ? 'border-teal-600 ring-2 ring-teal-200'
                    : 'border-stone-200 hover:border-stone-400'
                }`}
              >
                <PageThumbnailCanvas page={p} assetsMap={assetsMap} />
              </div>

              {/* Bookmark badge */}
              <button
                onClick={() => onToggleBookmark(p.id)}
                className={`absolute top-1.5 right-1.5 p-1 rounded-md transition-opacity cursor-pointer ${
                  p.bookmarked
                    ? 'bg-rose-500 text-white opacity-100 shadow-xs'
                    : 'bg-black/30 text-white opacity-0 group-hover:opacity-100'
                }`}
                title="Đánh dấu trang"
              >
                <Bookmark className={`w-3 h-3 ${p.bookmarked ? 'fill-white' : ''}`} />
              </button>

              {/* Footer row */}
              <div className="flex items-center justify-between mt-1 px-0.5">
                <span
                  className={`text-[11px] font-bold ${
                    active ? 'text-teal-800' : 'text-stone-500'
                  }`}
                >
                  {idx + 1}
                  {p.pdfBg ? ' · PDF' : ''}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => onMovePage(p.id, -1)}
                    disabled={idx === 0}
                    className="p-0.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                    title="Chuyển lên"
                  >
                    <ArrowUp className="w-3 h-3 text-stone-600" />
                  </button>
                  <button
                    onClick={() => onMovePage(p.id, 1)}
                    disabled={idx === pages.length - 1}
                    className="p-0.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                    title="Chuyển xuống"
                  >
                    <ArrowDown className="w-3 h-3 text-stone-600" />
                  </button>
                  <button
                    onClick={() => onDuplicatePage(p.id)}
                    className="p-0.5 rounded hover:bg-stone-200 cursor-pointer"
                    title="Nhân bản trang"
                  >
                    <Copy className="w-3 h-3 text-stone-600" />
                  </button>
                  <button
                    onClick={() => {
                      if (pages.length <= 1) return;
                      if (confirm(`Xóa trang ${idx + 1}?`)) {
                        onDeletePage(p.id);
                      }
                    }}
                    disabled={pages.length <= 1}
                    className="p-0.5 rounded hover:bg-red-100 disabled:opacity-30 cursor-pointer"
                    title="Xóa trang"
                  >
                    <Trash2 className="w-3 h-3 text-red-600" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        <button
          onClick={onAddPage}
          className="w-full py-3 rounded-lg border-2 border-dashed border-stone-300 hover:border-teal-500 hover:bg-teal-50/50 text-stone-500 hover:text-teal-700 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Thêm trang mới
        </button>
      </div>
    </aside>
  );
};
