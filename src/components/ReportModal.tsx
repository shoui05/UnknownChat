import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { ReportReason, UiLanguage } from '../../shared/types';
import { getCopy } from '../lib/i18n';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: ReportReason, details: string, alsoBlock: boolean) => void;
  uiLang: UiLanguage;
}

export const ReportModal: React.FC<ReportModalProps> = ({ open, onClose, onSubmit, uiLang }) => {
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);

  if (!open) return null;

  const copy = getCopy(uiLang);
  const reasons: Array<{ id: ReportReason; label: string }> = [
    { id: 'harassment', label: copy.reasonHarassment },
    { id: 'spam', label: copy.reasonSpam },
    { id: 'explicit', label: copy.reasonExplicit },
    { id: 'underage', label: copy.reasonUnderage },
    { id: 'other', label: copy.reasonOther },
  ];

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="animate-modal-in max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/12 bg-slate-950 p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-rose-400">
            <ShieldAlert className="h-5 w-5" />
            <h3 className="text-lg font-bold text-white">{copy.reportTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-slate-400">{copy.reportDesc}</p>

        <div className="mt-4 space-y-2">
          {reasons.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReason(r.id)}
              className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition active:scale-[0.99] ${
                reason === r.id
                  ? 'border-rose-500/50 bg-rose-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20'
              }`}
            >
              <span>{r.label}</span>
              <span
                className={`h-3.5 w-3.5 rounded-full border ${
                  reason === r.id ? 'border-rose-400 bg-rose-400' : 'border-slate-600'
                }`}
              />
            </button>
          ))}
        </div>

        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={copy.reportPlaceholder}
          maxLength={250}
          rows={2}
          className="mt-3 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none"
        />

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={alsoBlock}
            onChange={(e) => setAlsoBlock(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-slate-900"
          />
          <span>{copy.reportBlockLabel}</span>
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.06] active:scale-95"
          >
            {copy.cancelBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              onSubmit(reason, details, alsoBlock);
              setDetails('');
            }}
            className="rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-400 active:scale-95"
          >
            {copy.submitReportBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
