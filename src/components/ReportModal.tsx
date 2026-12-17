import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { ReportReason } from '../../shared/types';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: ReportReason, details: string, alsoBlock: boolean) => void;
}

const REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: 'harassment', label: 'Harassment, hate speech, or abuse' },
  { id: 'spam', label: 'Spam, phishing links, or bot scam' },
  { id: 'explicit', label: 'Explicit / non-consensual sexual content' },
  { id: 'underage', label: 'Underage user (< 18 years old)' },
  { id: 'other', label: 'Other rule violation' },
];

export const ReportModal: React.FC<ReportModalProps> = ({ open, onClose, onSubmit }) => {
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/12 bg-slate-950 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-rose-400">
            <ShieldAlert className="h-5 w-5" />
            <h3 className="text-base font-bold text-white">Report & End Chat</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Only when you submit a report, the last 50 messages of this session are buffered briefly
          for safety review. Otherwise, nothing is ever saved.
        </p>

        <div className="mt-4 space-y-2">
          {REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReason(r.id)}
              className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                reason === r.id
                  ? 'border-rose-500/50 bg-rose-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20'
              }`}
            >
              <span>{r.label}</span>
              <span
                className={`h-3 w-3 rounded-full border ${
                  reason === r.id ? 'border-rose-400 bg-rose-400' : 'border-slate-600'
                }`}
              />
            </button>
          ))}
        </div>

        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Optional details..."
          maxLength={250}
          rows={2}
          className="mt-3 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-white/25 focus:outline-none"
        />

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={alsoBlock}
            onChange={(e) => setAlsoBlock(e.target.checked)}
            className="rounded border-white/20 bg-slate-900"
          />
          <span>Block this anonymous user from matching with me again</span>
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.06]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSubmit(reason, details, alsoBlock);
              setDetails('');
            }}
            className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-400"
          >
            Submit Report
          </button>
        </div>
      </div>
    </div>
  );
};
