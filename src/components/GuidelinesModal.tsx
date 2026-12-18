import React from 'react';
import { Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { UiLanguage } from '../../shared/types';
import { getCopy } from '../lib/i18n';

interface GuidelinesModalProps {
  open: boolean;
  onClose: () => void;
  uiLang: UiLanguage;
}

export const GuidelinesModal: React.FC<GuidelinesModalProps> = ({ open, onClose, uiLang }) => {
  if (!open) return null;

  const copy = getCopy(uiLang);

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="animate-modal-in max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/12 bg-slate-950 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
            <h3 className="text-lg font-bold text-white">{copy.guidelinesTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="flex items-center gap-1.5 font-bold text-white">
              <Lock className="h-4 w-4 text-emerald-400" />
              {copy.guidelinesHistoryTitle}
            </p>
            <p className="mt-1 text-slate-400">{copy.guidelinesHistoryDesc}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="flex items-center gap-1.5 font-bold text-white">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              {copy.guidelinesModTitle}
            </p>
            <p className="mt-1 text-slate-400">{copy.guidelinesModDesc}</p>
          </div>

          <ul className="list-disc space-y-1.5 pl-5 text-slate-400">
            <li>{copy.guidelineLi1}</li>
            <li>{copy.guidelineLi2}</li>
            <li>{copy.guidelineLi3}</li>
          </ul>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/15 active:scale-95"
          >
            {copy.gotItBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
