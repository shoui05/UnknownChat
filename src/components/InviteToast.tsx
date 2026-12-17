import React from 'react';
import { Check, UserCheck, X } from 'lucide-react';
import type { IncomingInvite } from '../../shared/types';

interface InviteToastProps {
  invite: IncomingInvite | null;
  friendNickname: string;
  onRespond: (accept: boolean) => void;
}

export const InviteToast: React.FC<InviteToastProps> = ({
  invite,
  friendNickname,
  onRespond,
}) => {
  if (!invite) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 rounded-2xl border border-emerald-500/40 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
          <UserCheck className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold text-white">Re-Invite Request</p>
          <p className="mt-0.5 text-xs text-slate-300">
            <span className="font-semibold text-emerald-300">{friendNickname}</span> wants to
            chat with you right now!
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onRespond(true)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              <Check className="h-3.5 w-3.5" />
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespond(false)}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
              Decline
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
