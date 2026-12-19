import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  CornerUpLeft,
  Dices,
  Download,
  Flame,
  HelpCircle,
  Home,
  Loader2,
  LogOut,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import {
  REACTION_EMOJIS,
  type FeatureToggles,
  type FriendUnlockState,
  type LiveStats,
  type MatchFoundPayload,
  type TalkAgainStatus,
  type ThemeId,
  type UiLanguage,
  type WireMessage,
} from '../../shared/types';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';

export type ChatScreenPhase = 'searching' | 'connected' | 'ended';

interface ChatViewProps {
  phase: ChatScreenPhase;
  myPeerId: string;
  stats: LiveStats;
  queueQuietZone: boolean;
  queuePosition: number;
  matchInfo: MatchFoundPayload | null;
  messages: WireMessage[];
  partnerTyping: boolean;
  endedReason: 'partner_left' | 'you_left' | 'reported' | 'disconnected' | null;
  errorBanner: string | null;
  unlockState: FriendUnlockState;
  uiLang: UiLanguage;
  theme: ThemeId;
  onCancelSearch: () => void;
  onEditPrefs: () => void;
  onSendMessage: (text: string, replyToId?: string) => void;
  onMarkSeen: (messageIds: string[]) => void;
  onTypingChange: (isTyping: boolean) => void;
  onReactMessage: (messageId: string, emoji: string) => void;
  onSendCard: (kind: 'icebreaker' | 'would_you_rather' | 'truth_or_dare') => void;
  onVoteCard: (messageId: string, optionIndex: number) => void;
  onRequestFriend: () => void;
  onNextChat: () => void;
  onFindNew: () => void;
  onOpenReport: () => void;
  onGoHome: () => void;
  features: FeatureToggles;
  talkAgainStatus: TalkAgainStatus;
  talkAgainInvited: boolean;
  talkAgainExpiresAt: number | null;
  onTalkAgain: () => void;
  onRequestLeave: () => void;
  leaveConfirmOpen: boolean;
  onLeaveConfirm: () => void;
  onLeaveStay: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  phase,
  myPeerId,
  stats,
  queueQuietZone,
  queuePosition,
  matchInfo,
  messages,
  partnerTyping,
  endedReason,
  errorBanner,
  unlockState,
  uiLang,
  theme,
  onCancelSearch,
  onEditPrefs,
  onSendMessage,
  onMarkSeen,
  onTypingChange,
  onReactMessage,
  onSendCard,
  onVoteCard,
  onRequestFriend,
  onNextChat,
  onFindNew,
  onOpenReport,
  onGoHome,
  features,
  talkAgainStatus,
  talkAgainInvited,
  talkAgainExpiresAt,
  onTalkAgain,
  onRequestLeave,
  leaveConfirmOpen,
  onLeaveConfirm,
  onLeaveStay,
}) => {
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<WireMessage | null>(null);
  const [confirmNext, setConfirmNext] = useState(false);
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [swipeState, setSwipeState] = useState<{ id: string; offset: number } | null>(null);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [savedChat, setSavedChat] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const swipeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    lastX: number;
    horizontal: boolean;
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const typingTimeoutRef = useRef<number | null>(null);
  const typingActiveRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const nextConfirmTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];
  const talkAgainSecondsLeft = talkAgainExpiresAt
    ? Math.max(0, Math.ceil((talkAgainExpiresAt - nowTick) / 1000))
    : 60;

  // Track waiting timer while searching
  useEffect(() => {
    if (phase !== 'searching') {
      setWaitSeconds(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setWaitSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Smooth auto-scroll that never scrolls the page itself
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    scrollToBottom(messages.length > 0 ? 'smooth' : 'auto');
  }, [messages.length, partnerTyping, phase, scrollToBottom]);

  // Keep the latest messages in view when the mobile keyboard opens/closes
  useEffect(() => {
    if (phase !== 'connected') return;
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      scrollToBottom('auto');
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [phase, scrollToBottom]);

  const handleInputFocus = () => {
    const pinToTop = () => {
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    window.setTimeout(() => {
      pinToTop();
      scrollToBottom('smooth');
    }, 220);
    window.setTimeout(() => {
      pinToTop();
      scrollToBottom('auto');
    }, 520);
  };

  // Focus input on match
  useEffect(() => {
    if (phase === 'connected') {
      setConfirmNext(false);
      setReplyTo(null);
      setActiveActionMsgId(null);
      setCardsOpen(false);
      setSavedChat(false);
      typingActiveRef.current = false;
      const hasMouse =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (hasMouse) {
        setTimeout(() => inputRef.current?.focus(), 80);
      }
    } else {
      typingActiveRef.current = false;
      setCardsOpen(false);
    }
  }, [phase, matchInfo?.roomId]);

  // Emit Seen receipt for unseen partner messages when tab is visible
  const unseenPartnerIds = useMemo(
    () =>
      messages
        .filter((m) => m.fromPeerId !== myPeerId && !m.seenAt)
        .map((m) => m.id),
    [messages, myPeerId],
  );

  useEffect(() => {
    if (phase !== 'connected' || unseenPartnerIds.length === 0) return;
    const emitIfVisible = () => {
      if (document.visibilityState === 'visible') {
        onMarkSeen(unseenPartnerIds);
      }
    };
    emitIfVisible();
    document.addEventListener('visibilitychange', emitIfVisible);
    window.addEventListener('focus', emitIfVisible);
    return () => {
      document.removeEventListener('visibilitychange', emitIfVisible);
      window.removeEventListener('focus', emitIfVisible);
    };
  }, [phase, unseenPartnerIds, onMarkSeen]);

  const handleNextClick = useCallback(() => {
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
  }, [confirmNext, onNextChat]);

  // Clear confirm timers on unmount
  useEffect(() => {
    return () => {
      if (nextConfirmTimerRef.current) window.clearTimeout(nextConfirmTimerRef.current);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  // Countdown ticker for the Talk Again window
  useEffect(() => {
    if (phase !== 'ended' || !talkAgainExpiresAt) return;
    setNowTick(Date.now());
    const timer = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [phase, talkAgainExpiresAt]);

  // Double-Esc shortcut for Next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || phase !== 'connected') return;
      if (leaveConfirmOpen) {
        onLeaveStay();
        return;
      }
      handleNextClick();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleNextClick, leaveConfirmOpen, onLeaveStay]);

  const handleSaveChat = () => {
    if (messages.length === 0) return;
    const lines = messages.map((m) => {
      const who = m.fromPeerId === myPeerId ? copy.youLabel : copy.strangerLabel;
      const time = new Date(m.timestamp).toLocaleString();
      const body = m.card ? `[${m.card.title}]` : m.text;
      return `[${time}] ${who}: ${body}`;
    });
    const blob = new Blob(
      [`UnknownChat BD — ${new Date().toLocaleString()}\n\n${lines.join('\n')}\n`],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unknownchat-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavedChat(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedChat(false), 2600);
  };

  // Swipe-to-reply gesture (touch devices)
  const SWIPE_START_PX = 12;
  const SWIPE_REPLY_PX = 56;
  const SWIPE_MAX_PX = 84;

  const resetSwipe = () => {
    swipeRef.current = null;
    setSwipeState(null);
  };

  const handleSwipeStart = (msg: WireMessage, e: React.TouchEvent) => {
    if (phase !== 'connected' || msg.card) return;
    const touch = e.touches[0];
    if (!touch) return;
    swipeRef.current = {
      id: msg.id,
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      horizontal: false,
      active: true,
    };
    suppressClickRef.current = false;
  };

  const handleSwipeMove = (msgId: string, e: React.TouchEvent) => {
    const sw = swipeRef.current;
    if (!sw || sw.id !== msgId || !sw.active) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - sw.startX;
    const dy = touch.clientY - sw.startY;

    if (!sw.horizontal) {
      if (Math.abs(dx) < SWIPE_START_PX && Math.abs(dy) < SWIPE_START_PX) return;
      if (dx > 0 && Math.abs(dx) > Math.abs(dy)) {
        sw.horizontal = true;
      } else {
        sw.active = false;
        return;
      }
    }

    sw.lastX = touch.clientX;
    const offset = Math.min(SWIPE_MAX_PX, Math.max(0, dx * 0.82));
    setSwipeState({ id: msgId, offset });
  };

  const handleSwipeEnd = (msg: WireMessage) => {
    const sw = swipeRef.current;
    if (!sw || sw.id !== msg.id) return;
    const completed = sw.active && sw.horizontal && sw.lastX - sw.startX >= SWIPE_REPLY_PX;
    swipeRef.current = null;
    setSwipeState(null);

    if (sw.active && sw.horizontal) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }

    if (completed) {
      setReplyTo(msg);
      setActiveActionMsgId(null);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
      inputRef.current?.focus();
    }
  };

  const handleInputChange = (val: string) => {
    setInputText(val);
    if (phase !== 'connected') return;

    const hasText = val.trim().length > 0;
    const now = Date.now();

    if (hasText) {
      if (!typingActiveRef.current || now - lastTypingSentRef.current > 1500) {
        onTypingChange(true);
        typingActiveRef.current = true;
        lastTypingSentRef.current = now;
      }
    } else if (typingActiveRef.current) {
      onTypingChange(false);
      typingActiveRef.current = false;
    }

    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      if (typingActiveRef.current) {
        onTypingChange(false);
        typingActiveRef.current = false;
      }
    }, 1500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || phase !== 'connected') return;
    onSendMessage(trimmed, replyTo?.id);
    setInputText('');
    setReplyTo(null);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (typingActiveRef.current) {
      onTypingChange(false);
      typingActiveRef.current = false;
    }
    inputRef.current?.focus();
  };

  // Identify latest own message ID and latest seen own message ID for clean Sent/Seen status
  const lastMyMsgId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].fromPeerId === myPeerId && !messages[i].card) {
        return messages[i].id;
      }
    }
    return null;
  }, [messages, myPeerId]);

  const lastSeenMyMsgId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].fromPeerId === myPeerId && !messages[i].card && messages[i].seenAt) {
        return messages[i].id;
      }
    }
    return null;
  }, [messages, myPeerId]);

  // SEARCHING SCREEN (Pure Production, Zero Demo)
  if (phase === 'searching') {
    const mins = Math.floor(waitSeconds / 60);
    const secs = String(waitSeconds % 60).padStart(2, '0');

    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-6">
        <div className="uc-panel animate-fade-up w-full p-6 text-center sm:p-8">
          <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <span className="animate-radar absolute inset-0 rounded-full border border-mint-400/50" />
            <span
              className="animate-radar absolute inset-0 rounded-full border border-iris-400/40"
              style={{ animationDelay: '0.8s' }}
            />
            <div className="animate-float-soft relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05]">
              <Loader2 className={`h-8 w-8 animate-spin ${themeStyle.accentText}`} />
            </div>
          </div>

          <p className="uc-eyebrow mt-5">{copy.matchStatusSearching}</p>
          <h2 className="uc-display mt-2 text-xl font-bold text-white sm:text-2xl">{copy.searchingTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
            {copy.searchingSub}
          </p>

          <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs text-slate-300 sm:text-sm">
            <span className="inline-flex items-center gap-1.5 font-mono-code font-semibold text-white">
              <Clock className="h-3.5 w-3.5 text-mint-300" />
              {mins}:{secs}
            </span>
            <span className="text-slate-600">·</span>
            <span>
              <strong className="font-mono-code text-mint-300">{stats.onlineUsers}</strong>{' '}
              {copy.onlineNow}
            </span>
            <span className="text-slate-600">·</span>
            <span>
              <strong className="font-mono-code text-slate-200">{stats.waitingInQueue}</strong>{' '}
              {copy.inQueue}
            </span>
          </div>

          {queuePosition > 0 && (
            <p className="mt-2.5 text-xs font-medium text-slate-400">
              {copy.queuePositionLabel}:{' '}
              <strong className="font-mono-code text-slate-200">#{queuePosition}</strong>
            </p>
          )}

          {queueQuietZone && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-left text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{copy.searchingQuiet}</span>
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onEditPrefs}
              className="uc-btn uc-btn-ghost min-h-[46px] px-3 py-2 text-sm"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{copy.editPrefs}</span>
            </button>
            <button
              type="button"
              onClick={onCancelSearch}
              className="uc-btn min-h-[46px] border-white/10 bg-transparent px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-white/[0.06] hover:text-white"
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
    <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden sm:px-5 sm:py-3">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden border-white/10 bg-[#080b14]/75 shadow-2xl backdrop-blur-2xl sm:rounded-3xl sm:border">
        {/* Top Chat Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#06070e]/70 px-3 pt-[max(0.65rem,env(safe-area-inset-top))] pb-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            {/* Brand mark as the stranger's avatar with a live status dot */}
            <div className="relative h-9 w-9 shrink-0 sm:h-10 sm:w-10">
              <BrandLogo className="h-full w-full rounded-2xl drop-shadow-[0_6px_16px_rgba(52,227,176,0.28)]" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#06070e] ${
                  phase === 'connected' ? 'bg-mint-400' : 'bg-slate-500'
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              {/* Row 1: title + live status right beside it */}
              <div className="flex min-w-0 items-center gap-2">
                <span className="uc-display truncate text-[15px] font-bold tracking-tight text-white sm:text-base">
                  {matchInfo?.isFriendMatch ? copy.connectedFriendBanner : copy.connectedBanner}
                </span>
                <span
                  aria-live="polite"
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[10px] font-semibold sm:gap-1.5 sm:px-2 sm:text-[11px] ${
                    phase !== 'connected'
                      ? 'border-white/10 bg-white/[0.05] text-slate-400'
                      : partnerTyping
                        ? 'border-iris-400/30 bg-iris-400/10 text-iris-300'
                        : 'border-mint-400/25 bg-mint-400/10 text-mint-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      phase !== 'connected'
                        ? 'bg-slate-500'
                        : partnerTyping
                          ? 'animate-pulse bg-iris-400'
                          : 'animate-pulse bg-mint-400'
                    }`}
                  />
                  <span>
                    {phase !== 'connected'
                      ? copy.statusLeft
                      : partnerTyping
                        ? copy.statusTyping
                        : copy.statusConnected}
                  </span>
                </span>
                {partnerMoodObj && (
                  <span className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-xs text-slate-300 lg:inline-flex">
                    {partnerMoodObj.emoji}{' '}
                    {uiLang === 'bn' ? partnerMoodObj.bn : partnerMoodObj.en}
                  </span>
                )}
              </div>

              {/* Row 2: live online count */}
              <div className="mt-1 flex min-w-0 items-center gap-2 text-[11px] text-slate-400 sm:text-xs">
                <span className="inline-flex shrink-0 items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint-400" />
                  <span className="font-mono-code font-semibold text-mint-300">
                    {stats.onlineUsers}
                  </span>
                  <span>{copy.onlineNow}</span>
                </span>
                {matchInfo && matchInfo.sharedInterests.length > 0 && (
                  <span className="hidden min-w-0 items-center gap-1 md:flex">
                    <span className="text-slate-600">·</span>
                    <span className="shrink-0">{copy.sharedWithYou}</span>
                    {matchInfo.sharedInterests.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="truncate rounded-md bg-white/[0.07] px-1.5 py-0.5 font-medium text-slate-200"
                      >
                        #{tag}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* Friend Unlock */}
            {phase === 'connected' && features.friendRequests && !matchInfo?.isFriendMatch && (
              <div>
                {unlockState.becameFriends ? (
                  <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-mint-400/35 bg-mint-400/15 px-2 text-xs font-bold text-mint-300 sm:h-10 sm:px-2.5">
                    <Check className="h-4 w-4" />
                    <span className="hidden sm:inline">{copy.friendUnlocked}</span>
                  </span>
                ) : unlockState.unlocked ? (
                  <button
                    type="button"
                    onClick={onRequestFriend}
                    disabled={unlockState.iRequested}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2 text-sm font-bold transition active:scale-95 sm:h-10 sm:px-2.5 ${
                      unlockState.partnerRequested
                        ? 'animate-pulse border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : unlockState.iRequested
                          ? 'border-white/10 bg-white/[0.05] text-slate-400'
                          : `${themeStyle.accentSoft} hover:brightness-110`
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {unlockState.partnerRequested
                        ? copy.friendPartnerWaiting
                        : unlockState.iRequested
                          ? copy.friendPending
                          : copy.friendAddBtn}
                    </span>
                  </button>
                ) : (
                  <div
                    className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-400 md:flex"
                    title={`${unlockState.totalMessages}/10`}
                  >
                    <span>{copy.friendProgress}</span>
                    <div className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-mint-400 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Prompt Cards toggle */}
            {phase === 'connected' && features.promptCards && (
              <button
                type="button"
                onClick={() => setCardsOpen((v) => !v)}
                aria-expanded={cardsOpen}
                aria-label={copy.cardsLabel}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 sm:h-10 sm:w-10 ${
                  cardsOpen
                    ? 'border-mint-400/40 bg-mint-400/15 text-mint-300'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white'
                }`}
                title={copy.cardsLabel}
              >
                {cardsOpen ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              </button>
            )}

            {/* Report */}
            {phase === 'connected' && (
              <button
                type="button"
                onClick={onOpenReport}
                aria-label={copy.reportBtn}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-coral-400/40 hover:bg-coral-400/10 hover:text-coral-400 active:scale-95 sm:h-10 sm:w-10"
                title={copy.reportBtn}
              >
                <ShieldAlert className="h-4 w-4" />
              </button>
            )}

            {/* Leave */}
            {phase === 'connected' && (
              <button
                type="button"
                onClick={onRequestLeave}
                className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-sm font-bold text-white transition hover:border-coral-400/35 hover:bg-coral-400/10 hover:text-coral-400 active:scale-95 sm:h-10 sm:px-3"
                title={copy.leaveBtn}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{copy.leaveBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Error / Moderation Alert Banner */}
        {errorBanner && (
          <div className="animate-fade-in flex shrink-0 items-center gap-2 border-b border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-sm font-medium text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Messages Stream */}
        <div
          ref={messagesContainerRef}
          onClick={() => setActiveActionMsgId(null)}
          className="no-scrollbar relative min-h-0 flex-1 overscroll-contain overflow-y-auto px-3 py-3.5 sm:px-5 sm:py-4"
        >
          {/* Icebreaker welcome hint */}
          {matchInfo && messages.length === 0 && (
            <div className="animate-fade-up mx-auto my-4 max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {copy.icebreakerTip}
              </p>
              <p className="mt-2 text-sm font-medium text-slate-200 sm:text-base">
                “{matchInfo.icebreakerSuggestion}”
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSendMessage(matchInfo.icebreakerSuggestion);
                }}
                className={`mt-3 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${themeStyle.accentSoft}`}
              >
                <Send className="h-4 w-4" />
                <span>{copy.sendIcebreaker}</span>
              </button>
              <p className="mt-3 text-xs text-slate-500 sm:hidden">{copy.swipeHint}</p>
            </div>
          )}

          <div className="space-y-2.5">
            {messages.map((msg) => {
              const isMe = msg.fromPeerId === myPeerId;
              const reactionEntries = Object.entries(msg.reactions || {});
              const isActionOpen = activeActionMsgId === msg.id;

              if (msg.card) {
                const totalVotes = msg.card.votes
                  ? (msg.card.votes[0]?.length || 0) + (msg.card.votes[1]?.length || 0)
                  : 0;

                return (
                  <div key={msg.id} className="animate-msg-in flex justify-center py-1">
                    <div className="w-full max-w-md rounded-2xl border border-white/15 bg-gradient-to-b from-white/[0.08] to-white/[0.03] p-4 shadow-lg sm:p-4">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Dices className={`h-4 w-4 ${themeStyle.accentText}`} />
                          {msg.card.type === 'icebreaker'
                            ? copy.cardIcebreaker
                            : msg.card.type === 'would_you_rather'
                              ? copy.cardWouldYouRather
                              : copy.cardTruthOrDare}
                        </span>
                        <span>{isMe ? copy.youLabel : copy.strangerLabel}</span>
                      </div>

                      <p className="mt-2.5 text-base font-semibold text-white">{msg.card.title}</p>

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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onVoteCard(msg.id, idx);
                                }}
                                className={`relative w-full overflow-hidden rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition active:scale-[0.99] ${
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
                                  <span className="flex items-center gap-1.5 font-mono-code text-xs">
                                    {iVoted && (
                                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-white">
                                        {copy.youLabel}
                                      </span>
                                    )}
                                    {partnerVoted && (
                                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                                        {copy.strangerLabel}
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

              const showSentStatus = isMe && msg.id === lastMyMsgId && !msg.seenAt;
              const showSeenStatus = isMe && msg.id === lastSeenMyMsgId;

              const swipeOffset = swipeState?.id === msg.id ? swipeState.offset : 0;
              const swipeArmed = swipeOffset >= SWIPE_REPLY_PX;
              const myReaction = Object.entries(msg.reactions || {}).find(([, ids]) =>
                ids.includes(myPeerId),
              )?.[0];

              return (
                <div
                  key={msg.id}
                  className={`animate-msg-in group flex flex-col ${
                    isMe ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="relative max-w-[88%] sm:max-w-[72%]">
                    {/* Swipe-to-reply hint (touch) */}
                    {phase === 'connected' && (
                      <div
                        className="pointer-events-none absolute left-0 top-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-slate-900/90 text-emerald-300 shadow-lg"
                        style={{
                          opacity: swipeOffset > 4 ? Math.min(1, swipeOffset / SWIPE_REPLY_PX) : 0,
                          transform: `translateY(-50%) scale(${swipeArmed ? 1.1 : 0.85})`,
                          transition: swipeState
                            ? 'none'
                            : 'opacity 180ms ease, transform 180ms ease',
                        }}
                      >
                        <CornerUpLeft className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={`swipe-row will-change-transform ${
                        isMe ? 'flex justify-end' : 'flex justify-start'
                      }`}
                      style={{
                        transform:
                          swipeOffset > 0 ? `translateX(${swipeOffset}px)` : 'translateX(0px)',
                        transition:
                          swipeOffset > 0
                            ? 'none'
                            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      onTouchStart={(e) => handleSwipeStart(msg, e)}
                      onTouchMove={(e) => handleSwipeMove(msg.id, e)}
                      onTouchEnd={() => handleSwipeEnd(msg)}
                      onTouchCancel={resetSwipe}
                    >
                      <div
                        className={`flex max-w-full items-end gap-1.5 ${
                          isMe ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        {/* Bubble */}
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (suppressClickRef.current) return;
                            setActiveActionMsgId((cur) => (cur === msg.id ? null : msg.id));
                          }}
                          className={`cursor-pointer rounded-2xl border px-3.5 py-2 text-sm leading-relaxed shadow-sm transition active:scale-[0.99] sm:px-4 sm:py-2.5 sm:text-base ${
                            isMe
                              ? `bg-gradient-to-br rounded-br-sm ${themeStyle.bubbleMe}`
                              : 'rounded-bl-sm border-white/[0.08] bg-[#121728]/90 text-slate-100'
                          }`}
                        >
                          {msg.replyTo && (
                            <div className="mb-1.5 rounded-lg border-l-2 border-white/40 bg-black/20 px-2.5 py-1 text-xs text-white/80">
                              <span className="font-semibold">
                                {msg.replyTo.fromPeerId === myPeerId
                                  ? copy.youLabel
                                  : copy.strangerLabel}
                                :{' '}
                              </span>
                              <span className="line-clamp-1 opacity-85">{msg.replyTo.text}</span>
                            </div>
                          )}

                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                          {/* Timestamp stays hidden until the message is tapped */}
                          {isActionOpen && (
                            <div
                              className={`mt-1 text-right font-mono-code text-[10px] leading-none ${
                                isMe ? 'text-white/70' : 'text-slate-500'
                              }`}
                            >
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          )}
                        </div>

                        {/* Desktop hover reply */}
                        {phase === 'connected' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReplyTo(msg);
                              inputRef.current?.focus();
                            }}
                            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-900/90 text-slate-300 opacity-0 transition hover:text-white group-hover:opacity-100 sm:flex"
                            title={copy.replyTooltip}
                          >
                            <CornerUpLeft className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mobile + Desktop tap action bar (Reply + Emoji Reactions) */}
                  {phase === 'connected' && isActionOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="animate-pop-in mt-1.5 flex items-center gap-1 rounded-full border border-white/15 bg-slate-900/95 px-2.5 py-1.5 shadow-xl"
                    >
                      {REACTION_EMOJIS.map((emoji) => {
                        const isMine = myReaction === emoji;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            aria-pressed={isMine}
                            onClick={() => {
                              onReactMessage(msg.id, emoji);
                              setActiveActionMsgId(null);
                            }}
                            className={`rounded-full p-1.5 text-lg transition hover:scale-125 hover:bg-white/10 active:scale-95 ${
                              isMine
                                ? 'scale-110 bg-mint-400/25 ring-1 ring-mint-400/70'
                                : ''
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                      <span className="mx-1 h-5 w-px bg-white/15" />
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo(msg);
                          setActiveActionMsgId(null);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
                      >
                        <CornerUpLeft className="h-4 w-4" />
                        <span>{copy.replyBtn}</span>
                      </button>
                    </div>
                  )}

                  {/* Reactions */}
                  {reactionEntries.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5 px-1">
                      {reactionEntries.map(([emoji, peerIds]) => {
                        const iReacted = peerIds.includes(myPeerId);
                        return (
                          <button
                            key={`${emoji}_${peerIds.length}`}
                            type="button"
                            disabled={phase !== 'connected'}
                            onClick={(e) => {
                              e.stopPropagation();
                              onReactMessage(msg.id, emoji);
                            }}
                            className={`animate-reaction-pop inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm transition active:scale-95 ${
                              iReacted
                                ? 'border-mint-400/50 bg-mint-400/20 text-white'
                                : 'border-white/10 bg-white/[0.05] text-slate-300'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span className="font-mono-code text-xs">{peerIds.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Crisp Sent / Seen label under latest message */}
                  {(showSeenStatus || showSentStatus) && (
                    <span
                      className={`mt-0.5 px-1 text-xs font-medium ${
                        showSeenStatus ? 'text-mint-300' : 'text-slate-400'
                      }`}
                    >
                      {showSeenStatus ? copy.seenLabel : copy.sentLabel}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {phase === 'connected' && partnerTyping && (
              <div className="animate-fade-in flex items-center gap-2.5 text-sm text-slate-400">
                <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3">
                  <span className="typing-dot h-2 w-2 rounded-full bg-slate-300" />
                  <span
                    className="typing-dot h-2 w-2 rounded-full bg-slate-300"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="typing-dot h-2 w-2 rounded-full bg-slate-300"
                    style={{ animationDelay: '0.3s' }}
                  />
                </div>
                <span>{copy.typing}</span>
              </div>
            )}

            {/* Friend Unlocked Banner */}
            {unlockState.becameFriends && phase === 'connected' && (
              <div className="animate-pop-in mx-auto my-2 flex max-w-md items-center justify-center gap-2 rounded-2xl border border-mint-400/35 bg-mint-400/10 px-4 py-2.5 text-sm font-semibold text-mint-300">
                <Flame className="h-4 w-4" />
                <span>{copy.friendBecame}</span>
              </div>
            )}

            {/* Chat Ended State */}
            {phase === 'ended' && (() => {
              const endedTitle =
                endedReason === 'reported'
                  ? copy.reportedTitle
                  : endedReason === 'you_left'
                    ? copy.youEndedTitle
                    : endedReason === 'disconnected'
                      ? copy.disconnectedTitle
                      : copy.strangerLeftTitle;
              const endedSub =
                endedReason === 'reported'
                  ? copy.reportedSub
                  : endedReason === 'you_left'
                    ? copy.youEndedSub
                    : endedReason === 'disconnected'
                      ? copy.disconnectedSub
                      : copy.strangerLeftSub;
              const canTalkAgain =
                features.talkAgain &&
                endedReason !== 'reported' &&
                endedReason !== 'disconnected';
              const taWaiting = talkAgainStatus === 'waiting';
              const taClosed =
                talkAgainStatus === 'expired' || talkAgainStatus === 'unavailable';
              const connectedReason = endedReason === 'partner_left' || endedReason === null;

              return (
                <div className="animate-modal-in mx-auto my-4 w-full max-w-md">
                  <div className="uc-panel overflow-hidden p-6 text-center">
                    <span
                      className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
                        endedReason === 'reported'
                          ? 'border-coral-400/30 bg-coral-400/10 text-coral-400'
                          : endedReason === 'disconnected'
                            ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                            : connectedReason
                              ? 'border-mint-400/25 bg-mint-400/10 text-mint-300'
                              : 'border-iris-400/25 bg-iris-400/10 text-iris-300'
                      }`}
                    >
                      {endedReason === 'reported' ? (
                        <ShieldAlert className="h-6 w-6" />
                      ) : endedReason === 'disconnected' ? (
                        <WifiOff className="h-6 w-6" />
                      ) : endedReason === 'you_left' ? (
                        <LogOut className="h-6 w-6" />
                      ) : (
                        <MessageCircle className="h-6 w-6" />
                      )}
                    </span>

                    <h3 className="uc-display mt-4 text-lg font-bold text-white sm:text-xl">
                      {endedTitle}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{endedSub}</p>

                    {canTalkAgain && (
                      <div
                        className={`mt-5 rounded-2xl border p-4 text-center transition ${
                          talkAgainInvited && !taClosed
                            ? 'animate-glow-pulse border-mint-400/50 bg-mint-400/10'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        {talkAgainInvited && !taWaiting && !taClosed && (
                          <p className="mb-2.5 text-sm font-bold text-mint-200">
                            {copy.talkAgainPartnerWants}
                          </p>
                        )}

                        {taClosed ? (
                          <p className="text-sm font-medium text-slate-400">
                            {talkAgainStatus === 'expired'
                              ? copy.talkAgainExpired
                              : copy.talkAgainUnavailable}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={onTalkAgain}
                            disabled={taWaiting}
                            className={`uc-btn w-full py-2.5 text-sm ${
                              taWaiting
                                ? 'cursor-default border-white/10 bg-white/[0.04] text-slate-300'
                                : 'uc-btn-primary'
                            }`}
                          >
                            {taWaiting ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>{copy.talkAgainWaiting}</span>
                              </>
                            ) : (
                              <>
                                <Flame className="h-4 w-4" />
                                <span>{copy.talkAgain}</span>
                              </>
                            )}
                            {talkAgainExpiresAt && (
                              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 font-mono-code text-[11px]">
                                <Clock className="h-3 w-3" />
                                {talkAgainSecondsLeft}s
                              </span>
                            )}
                          </button>
                        )}

                        {!taClosed && (
                          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                            {copy.talkAgainHint}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-5 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={onFindNew}
                          className={`uc-btn uc-btn-primary min-h-[46px] px-5 py-2.5 text-sm`}
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>{copy.newChat}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onGoHome}
                          className="uc-btn uc-btn-ghost min-h-[46px] px-5 py-2.5 text-sm"
                        >
                          <Home className="h-4 w-4" />
                          <span>{copy.backHome}</span>
                        </button>
                      </div>
                      {messages.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSaveChat}
                          className="mx-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{savedChat ? copy.chatSaved : copy.saveChatOnPhone}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Bottom Composer Area (Pinned cleanly above mobile keyboard) */}
        {phase === 'connected' && (
          <div className="shrink-0 border-t border-white/[0.07] bg-[#06070e]/75 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-2.5">
            {replyTo && (
              <div className="animate-fade-up mb-2 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-slate-300">
                <div className="flex items-center gap-2 truncate">
                  <CornerUpLeft className="h-4 w-4 shrink-0 text-mint-300" />
                  <span className="truncate">
                    {copy.replyingTo}{' '}
                    <strong>
                      {replyTo.fromPeerId === myPeerId ? copy.yourselfLabel : copy.strangerLabel}
                    </strong>
                    : {replyTo.text}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="ml-2 shrink-0 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Quick Prompt Cards Panel (collapsible) */}
            {cardsOpen && (
              <div className="animate-fade-up mb-2 grid gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
                <button
                  type="button"
                  onClick={() => {
                    onSendCard('icebreaker');
                    setCardsOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-200 transition hover:bg-white/[0.07] active:scale-[0.99]"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-mint-300" />
                  <span>{copy.cardIcebreaker}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSendCard('would_you_rather');
                    setCardsOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-200 transition hover:bg-white/[0.07] active:scale-[0.99]"
                >
                  <Dices className="h-4 w-4 shrink-0 text-iris-300" />
                  <span>{copy.cardWouldYouRather}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSendCard('truth_or_dare');
                    setCardsOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-200 transition hover:bg-white/[0.07] active:scale-[0.99]"
                >
                  <HelpCircle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>{copy.cardTruthOrDare}</span>
                </button>
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNextClick}
                className={`flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-2xl border font-bold transition active:scale-95 ${
                  confirmNext
                    ? 'border-amber-400/60 bg-amber-500/20 px-3 text-amber-200'
                    : 'w-12 border-white/12 bg-white/[0.05] text-slate-300 hover:border-white/25 hover:text-white sm:w-auto sm:px-3.5'
                }`}
                title={copy.nextTooltip}
              >
                <SkipForward className="h-5 w-5" />
                {confirmNext ? (
                  <span className="text-sm">{copy.nextConfirm}</span>
                ) : (
                  <span className="hidden text-sm sm:inline">{copy.nextBtn}</span>
                )}
              </button>
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => handleInputChange(e.target.value)}
                onFocus={handleInputFocus}
                placeholder={copy.sendPlaceholder}
                maxLength={1000}
                enterKeyHint="send"
                autoComplete="off"
                className={`min-h-[48px] min-w-0 flex-1 rounded-2xl border border-white/12 bg-slate-900/90 px-4 py-2.5 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-r shadow-md transition active:scale-95 disabled:opacity-40 ${themeStyle.accentBtn}`}
                title={copy.sendBtnTitle}
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Leave confirmation dialog (used by browser back + Leave button) */}
      {leaveConfirmOpen && phase === 'connected' && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={copy.leaveConfirmTitle}
          onClick={(e) => e.target === e.currentTarget && onLeaveStay()}
        >
          <div className="animate-modal-in w-full max-w-sm rounded-3xl border border-white/10 bg-[#0a0d18] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-coral-400/30 bg-coral-400/10 text-coral-400">
                <LogOut className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="uc-display text-base font-bold text-white">{copy.leaveConfirmTitle}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{copy.leaveConfirmBody}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLeaveStay}
                className="uc-btn uc-btn-primary min-h-[44px] px-4 py-2.5 text-sm"
              >
                {copy.leaveConfirmStay}
              </button>
              <button
                type="button"
                onClick={onLeaveConfirm}
                className="uc-btn uc-btn-danger min-h-[44px] px-4 py-2.5 text-sm"
              >
                {copy.leaveConfirmLeave}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
