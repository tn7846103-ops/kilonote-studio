import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PAPER_COLOR_LIST, PAPER_TEMPLATES } from '../../constants/templates';
import { PaperColor, PaperTemplate } from '../../types/models';

interface PageSettingsModalProps {
  open: boolean;
  currentTemplate: PaperTemplate;
  currentPaperColor: PaperColor;
  onClose: () => void;
  onApply: (template: PaperTemplate, paperColor: PaperColor, applyToAll: boolean) => void;
}

export const PageSettingsModal: React.FC<PageSettingsModalProps> = ({
  open,
  currentTemplate,
  currentPaperColor,
  onClose,
  onApply,
}) => {
  const [template, setTemplate] = useState<PaperTemplate>(currentTemplate);
  const [paperColor, setPaperColor] = useState<PaperColor>(currentPaperColor);
  const [applyToAll, setApplyToAll] = useState(false);

  React.useEffect(() => {
    if (open) {
      setTemplate(currentTemplate);
      setPaperColor(currentPaperColor);
      setApplyToAll(false);
    }
  }, [open, currentTemplate, currentPaperColor]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 max-w-lg w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 bg-stone-50">
          <h3 className="font-bold text-stone-800">Mẫu giấy & Màu nền</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-stone-200 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
              Mẫu giấy
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PAPER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => setTemplate(tpl.id)}
                  className={`text-left px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    template === tpl.id
                      ? 'border-teal-600 bg-teal-50 text-teal-900 font-bold'
                      : 'border-stone-200 hover:border-stone-300 text-stone-700'
                  }`}
                >
                  <div>{tpl.name}</div>
                  <div className="text-[11px] font-normal text-stone-500 mt-0.5">
                    {tpl.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
              Màu giấy
            </div>
            <div className="flex flex-wrap gap-2">
              {PAPER_COLOR_LIST.map((pc) => (
                <button
                  key={pc.id}
                  onClick={() => setPaperColor(pc.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                    paperColor === pc.id
                      ? 'border-teal-600 bg-teal-50 font-bold text-teal-900'
                      : 'border-stone-200 text-stone-700 hover:border-stone-300'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-stone-300"
                    style={{ backgroundColor: pc.bg }}
                  />
                  {pc.name}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-stone-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={applyToAll}
              onChange={(e) => setApplyToAll(e.target.checked)}
              className="accent-teal-700"
            />
            Áp dụng cho tất cả các trang trong sổ này
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-300 text-sm text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              onClick={() => {
                onApply(template, paperColor, applyToAll);
                onClose();
              }}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              Áp dụng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
