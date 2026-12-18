import React, { useState } from 'react';
import { Check, Edit2, Send, Trash2, Users, X } from 'lucide-react';
import type {
  FriendEntry,
  FriendPresenceMap,
  ThemeId,
  UiLanguage,
} from '../../shared/types';
import { THEME_CONFIG, getCopy } from '../lib/i18n';

interface FriendsDrawerProps {
  open: boolean;
  onClose: () => void;
  friends: FriendEntry[];
  presence: FriendPresenceMap;
  onRenameFriend: (anonId: string, nickname: string) => void;
  onRemoveFriend: (anonId: string) => void;
  onInviteFriend: (anonId: string) => void;
  inviteStatusBanner: string | null;
  uiLang: UiLanguage;
  theme: ThemeId;
}

export const FriendsDrawer: React.FC<FriendsDrawerProps> = ({
  open,
  onClose,
  friends,
  presence,
  onRenameFriend,
  onRemoveFriend,
  onInviteFriend,
  inviteStatusBanner,
  uiLang,
  theme,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!open) return null;

  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="animate-drawer-in flex h-full w-full max-w-md flex-col border-l border-white/12 bg-slate-950/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Users className={`h-5 w-5 ${themeStyle.accentText}`} />
            <h2 className="text-lg font-bold text-white">{copy.friendsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition hover:bg-white/[0.08] hover:text-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {inviteStatusBanner && (
          <div className="animate-fade-in border-b border-emerald-500/30 bg-emerald-500/12 px-5 py-2.5 text-sm font-medium text-emerald-200">
            {inviteStatusBanner}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">
          {friends.length === 0 ? (
            <div className="animate-fade-up mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
              <Users className="animate-float-soft mx-auto h-10 w-10 text-slate-500" />
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{copy.friendsEmpty}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {friends.map((friend) => {
                const status = presence[friend.anonId] || 'offline';
                const isEditing = editingId === friend.anonId;

                return (
                  <div
                    key={friend.anonId}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 transition hover:border-white/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            status === 'online'
                              ? 'bg-emerald-400'
                              : status === 'in_chat'
                                ? 'bg-amber-400'
                                : 'bg-slate-600'
                          }`}
                        />
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (draftName.trim()) {
                                onRenameFriend(friend.anonId, draftName.trim());
                              }
                              setEditingId(null);
                            }}
                            className="flex items-center gap-1"
                          >
                            <input
                              type="text"
                              value={draftName}
                              onChange={(e) => setDraftName(e.target.value)}
                              maxLength={24}
                              autoFocus
                              className="w-36 rounded-lg border border-white/20 bg-slate-900 px-2.5 py-1.5 text-sm text-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </form>
                        ) : (
                          <div className="min-w-0">
                            <p className="truncate text-base font-bold text-white">
                              {friend.nickname}
                            </p>
                            <p className="text-xs text-slate-400">
                              {status === 'online'
                                ? copy.statusOnline
                                : status === 'in_chat'
                                  ? copy.statusInChat
                                  : copy.statusOffline}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {status === 'online' && (
                          <button
                            type="button"
                            onClick={() => onInviteFriend(friend.anonId)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition active:scale-95 ${themeStyle.accentSoft}`}
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>{copy.inviteBtn}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(friend.anonId);
                            setDraftName(friend.nickname);
                          }}
                          className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.08] hover:text-white"
                          title={copy.renameTitle}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(friend.anonId)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          title={copy.removeTitle}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {friend.sharedInterests.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {friend.sharedInterests.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
