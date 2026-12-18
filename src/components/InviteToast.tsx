import React from 'react';
import { Check, UserCheck, X } from 'lucide-react';
import type { IncomingInvite, UiLanguage } from '../../shared/types';
import { getCopy } from '../lib/i18n';

interface InviteToastProps {
  invite: IncomingInvite | null;
  friendNickname: string;
  onRespond: (accept: boolean) => void;
  uiLang: UiLanguage;
}

export const InviteToast: React.FC<InviteToastProps> = ({
  invite,
  friendNickname,
  onRespond,
  uiLang,
}) => {
  if (!invite) return null;

  const copy = getCopy(uiLang);

  return (
    <div className="animate-toast-in fixed bottom-4 left-4 right-4 z-50 rounded-2xl border border-emerald-500/40 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-4 sm:w-96">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
          <UserCheck className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-white">{copy.inviteTitle}</p>
          <p className="mt-0.5 text-sm text-slate-300">
            <span className="font-semibold text-emerald-300">{friendNickname}</span>{' '}
            {copy.inviteWantsToChat}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onRespond(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 active:scale-95"
            >
              <Check className="h-4 w-4" />
              {copy.acceptBtn}
            </button>
            <button
              type="button"
              onClick={() => onRespond(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/10 active:scale-95"
            >
              <X className="h-4 w-4" />
              {copy.declineBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
