import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CornerUpLeft,
  Dices,
  Flame,
  HelpCircle,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  SkipForward,
  UserPlus,
  X,
} from 'lucide-react';
import {
  REACTION_EMOJIS,
  type FriendUnlockState,
  type MatchFoundPayload,
  type ThemeId,
  type UiLanguage,
  type WireMessage,
} from '../../shared/types';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';

export type ChatScreenPhase = 'searching' | 'connected' | 'ended';

interface ChatViewProps {
  phase: ChatScreenPhase;
  myPeerId: string;
  queueQuietZone: boolean;
  matchInfo: MatchFoundPayload | null;
  messages: WireMessage[];
  partnerTyping: boolean;
  endedReason: 'partner_left' | 'you_left' | 'reported' | 'disconnected' | null;
  errorBanner: string | null;
  unlockState: FriendUnlockState;
  privacyBlur: boolean;
  uiLang: UiLanguage;
  theme: ThemeId;
  onCancelSearch: () => void;
  onStartDemo: () => void;
  onSendMessage: (text: string, replyToId?: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onReactMessage: (messageId: string, emoji: string) => void;
  onSendCard: (kind: 'icebreaker' | 'would_you_rather' | 'truth_or_dare') => void;
  onVoteCard: (messageId: string, optionIndex: number) => void;
  onRequestFriend: () => void;
  onNextChat: () => void;
  onFindNew: () => void;
  onOpenReport: () => void;
  onGoHome: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  phase,
  myPeerId,
  queueQuietZone,
  matchInfo,
  messages,
  partnerTyping,
  endedReason,
  errorBanner,
  unlockState,
  privacyBlur,
  uiLang,
  theme,
  onCancelSearch,
  onStartDemo,
  onSendMessage,
  onTypingChange,
  onReactMessage,
  onSendCard,
  onVoteCard,
  onRequestFriend,
  onNextChat,
  onFindNew,
  onOpenReport,
  onGoHome,
}) => {
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<WireMessage | null>(null);
  const [confirmNext, setConfirmNext] = useState(false);
  const [activeReactMsgId, setActiveReactMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const nextConfirmTimerRef = useRef<number | null>(null);

  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];

  // Auto-scroll on new messages or typing
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, partnerTyping, phase]);

  // Focus input on match
  useEffect(() => {
    if (phase === 'connected') {
      setConfirmNext(false);
      setReplyTo(null);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [phase, matchInfo?.roomId]);

  // Double-Esc shortcut for Next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'connected') {
        handleNextClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleNextClick = () => {
    if (!confirmNext) {
      setConfirmNext(true);
      if (nextConfirmTimerRef.current) window.clearTimeout(nextConfirmTimerRef.current);
      nextConfirmTimerRef.current = window.setTimeout(() => {
        setConfirmNext(false);
      }, 3000);
      return;
    }
    if (nextConfirmTimerRef.current) window.clearTimeout(nextConfirmTimerRef.current);
    setConfirmNext(false);
    onNextChat();
  };

  const handleInputChange = (val: string) => {
    setInputText(val);
    if (phase !== 'connected') return;

    onTypingChange(val.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      onTypingChange(false);
    }, 1500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || phase !== 'connected') return;
    onSendMessage(trimmed, replyTo?.id);
    setInputText('');
    setReplyTo(null);
    onTypingChange(false);
    inputRef.current?.focus();
  };

  // SEARCHING SCREEN
  if (phase === 'searching') {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="relative w-full max-w-md rounded-3xl border border-white/12 bg-slate-900/70 p-7 text-center shadow-2xl backdrop-blur-2xl">
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <span className="animate-radar absolute inset-0 rounded-full border border-emerald-400/50" />
            <span
              className="animate-radar absolute inset-0 rounded-full border border-cyan-400/40"
              style={{ animationDelay: '0.8s' }}
            />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06]">
              <Loader2 className={`h-8 w-8 animate-spin ${themeStyle.accentText}`} />
            </div>
          </div>

          <h2 className="mt-6 text-xl font-bold text-white">{copy.searchingTitle}</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
            {copy.searchingSub}
          </p>

          {queueQuietZone && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-left text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{copy.searchingQuiet}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onStartDemo}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:brightness-110 ${themeStyle.accentSoft}`}
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.tryDemoBtn}</span>
            </button>

            <button
              type="button"
              onClick={onCancelSearch}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
            >
              {copy.cancelSearch}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const partnerMoodObj = MOODS.find((m) => m.id === matchInfo?.partnerMood);
  const progressPct = Math.min(100, Math.round((unlockState.totalMessages / 10) * 100));

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden px-2 py-2 sm:px-5 sm:py-4">
      <div className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-white/12 bg-slate-900/65 shadow-2xl backdrop-blur-2xl">
        {/* Top Chat Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-slate-950/45 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGoHome}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.1] hover:text-white"
              title={copy.backHome}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    phase === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span className="text-xs font-bold text-white sm:text-sm">
                  {matchInfo?.isFriendMatch
                    ? copy.connectedFriendBanner
                    : matchInfo?.isDemoCompanion
                      ? copy.connectedDemoBanner
                      : copy.connectedBanner}
                </span>
                {partnerMoodObj && (
                  <span className="hidden rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] text-slate-300 sm:inline-flex">
                    {partnerMoodObj.emoji}{' '}
                    {uiLang === 'bn' ? partnerMoodObj.bn : partnerMoodObj.en}
                  </span>
                )}
              </div>

              {matchInfo && matchInfo.sharedInterests.length > 0 && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                  <span>{copy.sharedWithYou}</span>
                  {matchInfo.sharedInterests.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-white/[0.08] px-1.5 py-0.2 text-[10px] font-medium text-slate-200"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Not Strangers Anymore Unlock Pill */}
            {phase === 'connected' && !matchInfo?.isFriendMatch && (
              <div>
                {unlockState.becameFriends ? (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{copy.friendUnlocked}</span>
                  </span>
                ) : unlockState.unlocked ? (
                  <button
                    type="button"
                    onClick={onRequestFriend}
                    disabled={unlockState.iRequested}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                      unlockState.partnerRequested
                        ? 'animate-pulse border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : unlockState.iRequested
                          ? 'border-white/10 bg-white/[0.05] text-slate-400'
                          : `${themeStyle.accentSoft} hover:brightness-110`
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>
                      {unlockState.partnerRequested
                        ? copy.friendPartnerWaiting
                        : unlockState.iRequested
                          ? copy.friendPending
                          : copy.friendAddBtn}
                    </span>
                  </button>
                ) : (
                  <div
                    className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-400 sm:flex"
                    title={`${unlockState.totalMessages}/10 messages`}
                  >
                    <span>{copy.friendProgress}</span>
                    <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Report */}
            {phase === 'connected' && !matchInfo?.isDemoCompanion && (
              <button
                type="button"
                onClick={onOpenReport}
                className="flex h-8 items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                title={copy.reportBtn}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.reportBtn}</span>
              </button>
            )}

            {/* Double-tap Next */}
            {phase === 'connected' && (
              <button
                type="button"
                onClick={handleNextClick}
                className={`flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  confirmNext
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.15]'
                }`}
                title="Press Esc twice or click twice"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>{confirmNext ? copy.nextConfirm : copy.nextBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Error / Moderation Alert Banner */}
        {errorBanner && (
          <div className="flex items-center gap-2 border-b border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Messages Stream */}
        <div
          className={`relative flex-1 overflow-y-auto px-3 py-4 sm:px-5 ${
            privacyBlur ? 'select-none blur-md transition duration-200' : 'transition duration-200'
          }`}
        >
          {/* Icebreaker welcome hint */}
          {matchInfo && messages.length === 0 && (
            <div className="mx-auto my-6 max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {copy.icebreakerTip}
              </p>
              <p className="mt-1.5 text-sm font-medium text-slate-200">
                “{matchInfo.icebreakerSuggestion}”
              </p>
              <button
                type="button"
                onClick={() => onSendMessage(matchInfo.icebreakerSuggestion)}
                className={`mt-3 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${themeStyle.accentSoft}`}
              >
                <Send className="h-3 w-3" />
                <span>Send this icebreaker</span>
              </button>
            </div>
          )}

          <div className="space-y-3">
            {messages.map((msg) => {
              const isMe = msg.fromPeerId === myPeerId;
              const reactionEntries = Object.entries(msg.reactions || {});

              // Interactive Prompt Card
              if (msg.card) {
                const totalVotes = msg.card.votes
                  ? (msg.card.votes[0]?.length || 0) + (msg.card.votes[1]?.length || 0)
                  : 0;

                return (
                  <div key={msg.id} className="animate-msg-in flex justify-center py-1">
                    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-gradient-to-b from-white/[0.08] to-white/[0.03] p-4 shadow-lg">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Dices className={`h-3.5 w-3.5 ${themeStyle.accentText}`} />
                          {msg.card.type.replace(/_/g, ' ')}
                        </span>
                        <span>{isMe ? 'You dropped' : 'Stranger dropped'}</span>
                      </div>

                      <p className="mt-2 text-sm font-semibold text-white">{msg.card.title}</p>

                      {msg.card.options && msg.card.votes && (
                        <div className="mt-3 space-y-2">
                          {msg.card.options.map((opt, idx) => {
                            const voters = msg.card!.votes![idx] || [];
                            const iVoted = voters.includes(myPeerId);
                            const partnerVoted = voters.some((p) => p !== myPeerId);
                            const pct =
                              totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0;

                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={phase !== 'connected'}
                                onClick={() => onVoteCard(msg.id, idx)}
                                className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                                  iVoted
                                    ? `${themeStyle.accentSoft}`
                                    : 'border-white/10 bg-slate-950/50 text-slate-200 hover:border-white/25'
                                }`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 bg-white/[0.07] transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex items-center justify-between gap-2">
                                  <span>{opt}</span>
                                  <span className="flex items-center gap-1.5 font-mono-code text-[10px]">
                                    {iVoted && (
                                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-white">
                                        You
                                      </span>
                                    )}
                                    {partnerVoted && (
                                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                                        Stranger
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              // Standard Chat Bubble
              return (
                <div
                  key={msg.id}
                  className={`animate-msg-in group flex flex-col ${
                    isMe ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`flex max-w-[84%] items-end gap-1.5 sm:max-w-[72%] ${
                      isMe ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Bubble */}
                    <div
                      onClick={() =>
                        setActiveReactMsgId((cur) => (cur === msg.id ? null : msg.id))
                      }
                      className={`cursor-pointer rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed shadow-sm transition ${
                        isMe
                          ? `bg-gradient-to-br rounded-br-sm ${themeStyle.bubbleMe}`
                          : 'rounded-bl-sm border-white/10 bg-white/[0.07] text-slate-100'
                      }`}
                    >
                      {msg.replyTo && (
                        <div className="mb-1.5 rounded-lg border-l-2 border-white/40 bg-black/20 px-2.5 py-1 text-[11px] text-white/80">
                          <span className="font-semibold">
                            {msg.replyTo.fromPeerId === myPeerId ? 'You' : 'Stranger'}:{' '}
                          </span>
                          <span className="line-clamp-1 opacity-85">{msg.replyTo.text}</span>
                        </div>
                      )}

                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMe ? 'text-white/70' : 'text-slate-400'
                        }`}
                      >
                        <span>
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Hover / Active Quick Actions */}
                    {phase === 'connected' && (
                      <div
                        className={`flex items-center gap-1 transition ${
                          activeReactMsgId === msg.id
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            inputRef.current?.focus();
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-slate-900/90 text-slate-300 hover:text-white"
                          title="Reply"
                        >
                          <CornerUpLeft className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Quick Reaction Tray when message tapped */}
                  {phase === 'connected' && activeReactMsgId === msg.id && (
                    <div className="mt-1 flex items-center gap-1 rounded-full border border-white/12 bg-slate-900/95 px-2 py-1 shadow-xl">
                      {REACTION_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onReactMessage(msg.id, emoji);
                            setActiveReactMsgId(null);
                          }}
                          className="rounded-full p-1 text-sm transition hover:scale-125 hover:bg-white/10"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Existing Reactions */}
                  {reactionEntries.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1 px-1">
                      {reactionEntries.map(([emoji, peerIds]) => {
                        const iReacted = peerIds.includes(myPeerId);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            disabled={phase !== 'connected'}
                            onClick={() => onReactMessage(msg.id, emoji)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
                              iReacted
                                ? 'border-emerald-400/50 bg-emerald-500/20 text-white'
                                : 'border-white/10 bg-white/[0.05] text-slate-300'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span className="font-mono-code text-[10px]">{peerIds.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {phase === 'connected' && partnerTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300" />
                  <span
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300"
                    style={{ animationDelay: '0.3s' }}
                  />
                </div>
                <span>{copy.typing}</span>
              </div>
            )}

            {/* Friend Unlocked Banner */}
            {unlockState.becameFriends && phase === 'connected' && (
              <div className="mx-auto my-2 flex max-w-md items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-300">
                <Flame className="h-4 w-4" />
                <span>{copy.friendBecame}</span>
              </div>
            )}

            {/* Chat Ended Banner */}
            {phase === 'ended' && (
              <div className="mx-auto my-4 max-w-md rounded-2xl border border-white/12 bg-slate-950/75 p-5 text-center shadow-xl">
                <p className="text-sm font-medium text-slate-200">
                  {endedReason === 'reported'
                    ? copy.endedReported
                    : endedReason === 'you_left'
                      ? copy.endedYou
                      : copy.endedPartner}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onFindNew}
                    className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r px-4 py-2.5 text-xs font-extrabold shadow-lg transition ${themeStyle.accentBtn}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{copy.newMatch}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoHome}
                    className="rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.1] hover:text-white"
                  >
                    {copy.backHome}
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Composer Area */}
        {phase === 'connected' && (
          <div className="border-t border-white/[0.08] bg-slate-950/55 px-3 py-2.5 sm:px-4">
            {/* Reply Preview */}
            {replyTo && (
              <div className="mb-2 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-slate-300">
                <div className="flex items-center gap-2 truncate">
                  <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    Replying to{' '}
                    <strong>{replyTo.fromPeerId === myPeerId ? 'yourself' : 'Stranger'}</strong>:{' '}
                    {replyTo.text}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="ml-2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Quick Prompt Cards Launcher */}
            <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
              <span className="shrink-0 font-semibold text-slate-500">{copy.cardsLabel}</span>
              <button
                type="button"
                onClick={() => onSendCard('icebreaker')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <Sparkles className="h-3 w-3 text-emerald-400" />
                <span>Icebreaker</span>
              </button>
              <button
                type="button"
                onClick={() => onSendCard('would_you_rather')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <Dices className="h-3 w-3 text-cyan-400" />
                <span>Would You Rather</span>
              </button>
              <button
                type="button"
                onClick={() => onSendCard('truth_or_dare')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <HelpCircle className="h-3 w-3 text-amber-400" />
                <span>Truth or Dare</span>
              </button>
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={copy.sendPlaceholder}
                maxLength={1000}
                className={`flex-1 rounded-2xl border border-white/12 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-r shadow-md transition active:scale-95 disabled:opacity-40 ${themeStyle.accentBtn}`}
                title="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
};
