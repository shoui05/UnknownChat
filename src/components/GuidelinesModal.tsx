import React from 'react';
import { Lock, ShieldCheck, Sparkles, X } from 'lucide-react';

interface GuidelinesModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuidelinesModal: React.FC<GuidelinesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-white/12 bg-slate-950 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
            <h3 className="text-base font-bold text-white">Safety, Privacy & Community Rules</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-300">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <p className="flex items-center gap-1.5 font-bold text-white">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Zero-History Traceless Architecture
            </p>
            <p className="mt-1 text-slate-400">
              No accounts, phone numbers, or emails. Conversations exist purely in volatile server
              RAM and are permanently wiped the instant either user leaves or taps Next.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <p className="flex items-center gap-1.5 font-bold text-white">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Smart Moderation & Quiet Zone
            </p>
            <p className="mt-1 text-slate-400">
              Users must be 18+. Harassment, hate speech, spam links, and explicit solicitation are
              blocked automatically. Repeat offenders are isolated into the Quiet Zone queue.
            </p>
          </div>

          <ul className="list-disc space-y-1.5 pl-5 text-slate-400">
            <li>Never share your real phone number, password, OTP, or home address.</li>
            <li>Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white">Esc</kbd> twice to skip quickly, or <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white">Alt+B</kbd> to blur your chat screen instantly.</li>
            <li>Reporting a chat sends only the last 50 messages to temporary moderation review.</li>
          </ul>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 px-5 py-2 text-xs font-bold text-white transition hover:bg-white/15"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
