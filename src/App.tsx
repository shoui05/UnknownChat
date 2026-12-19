import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ChatResumedPayload,
  FriendEntry,
  FriendPresenceMap,
  FriendUnlockState,
  IncomingInvite,
  LiveStats,
  MatchFoundPayload,
  MatchPreferences,
  ReportReason,
  SiteControlConfig,
  TalkAgainInvitePayload,
  TalkAgainStatus,
  TalkAgainStatusPayload,
  ThemeId,
  UiLanguage,
  WireMessage,
} from '../shared/types';
import { THEME_CONFIG, getCopy } from './lib/i18n';
import { soundEngine } from './lib/sound';
import {
  clearActiveRoomId,
  getOrCreateAnonId,
  getOrCreatePeerId,
  loadActiveRoomId,
  loadAgeConfirmed,
  loadBlockedIds,
  loadFriends,
  loadPreferences,
  loadSoundEnabled,
  loadTheme,
  loadUiLanguage,
  saveActiveRoomId,
  saveAgeConfirmed,
  saveBlockedIds,
  saveFriends,
  savePreferences,
  saveSoundEnabled,
  saveTheme,
  saveUiLanguage,
} from './lib/storage';
import { Header } from './components/Header';
import { AmbientBackground } from './components/AmbientBackground';
import { LandingView } from './components/LandingView';
import { ChatView, type ChatScreenPhase } from './components/ChatView';
import { FriendsDrawer } from './components/FriendsDrawer';
import { ReportModal } from './components/ReportModal';
import { GuidelinesModal, type LegalSection } from './components/GuidelinesModal';
import { InviteToast } from './components/InviteToast';

const INITIAL_UNLOCK: FriendUnlockState = {
  totalMessages: 0,
  myMessages: 0,
  partnerMessages: 0,
  unlocked: false,
  iRequested: false,
  partnerRequested: false,
  becameFriends: false,
};

export function App() {
  const myAnonId = useMemo(() => getOrCreateAnonId(), []);
  const myPeerId = useMemo(() => getOrCreatePeerId(), []);

  const [uiLang, setUiLang] = useState<UiLanguage>(() => loadUiLanguage());
  const [theme, setTheme] = useState<ThemeId>(() => loadTheme());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const val = loadSoundEnabled();
    soundEngine.enabled = val;
    return val;
  });
  const [ageConfirmed, setAgeConfirmed] = useState<boolean>(() => loadAgeConfirmed());

  const [prefs, setPrefs] = useState<MatchPreferences>(() => loadPreferences());
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriends());
  const [blockedIds, setBlockedIds] = useState<string[]>(() => loadBlockedIds());
  const [presence, setPresence] = useState<FriendPresenceMap>({});

  const [connected, setConnected] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; offsetTop: number } | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteControlConfig>({
    maintenanceMode: false,
    announcement: '',
    features: {
      interestMatching: true,
      friendRequests: true,
      promptCards: true,
      talkAgain: true,
      adsEnabled: true,
    },
    ads: [],
  });
  const [stats, setStats] = useState<LiveStats>({
    onlineUsers: 1,
    activeChats: 0,
    waitingInQueue: 0,
  });

  const [view, setView] = useState<'landing' | 'chat'>('landing');
  const [landingStep, setLandingStep] = useState<'welcome' | 'setup'>('welcome');
  const [chatPhase, setChatPhase] = useState<ChatScreenPhase>('searching');
  const [queueQuietZone, setQueueQuietZone] = useState(false);
  const [queuePosition, setQueuePosition] = useState(0);
  const [matchInfo, setMatchInfo] = useState<MatchFoundPayload | null>(null);
  const [messages, setMessages] = useState<WireMessage[]>([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [endedReason, setEndedReason] = useState<
    'partner_left' | 'you_left' | 'reported' | 'disconnected' | null
  >(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [unlockState, setUnlockState] = useState<FriendUnlockState>(INITIAL_UNLOCK);

  const [friendsOpen, setFriendsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [legalSection, setLegalSection] = useState<LegalSection>('safety');
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);
  const [inviteStatusBanner, setInviteStatusBanner] = useState<string | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [talkAgainStatus, setTalkAgainStatus] = useState<TalkAgainStatus>('idle');
  const [talkAgainExpiresAt, setTalkAgainExpiresAt] = useState<number | null>(null);
  const [talkAgainInvited, setTalkAgainInvited] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const searchingRef = useRef(false);
  const friendsRef = useRef(friends);
  const blockedRef = useRef(blockedIds);
  const viewRef = useRef(view);
  const chatPhaseRef = useRef(chatPhase);
  const landingStepRef = useRef(landingStep);
  const navStackRef = useRef<string[]>(['landing']);
  const pendingNavIntentRef = useRef<'none' | 'leave-to-landing' | 'goto-setup'>('none');
  const overlayPushedRef = useRef(false);
  const overlayOpenRef = useRef(false);
  const screenRef = useRef<'landing' | 'setup' | 'chat'>('landing');
  friendsRef.current = friends;
  blockedRef.current = blockedIds;
  viewRef.current = view;
  chatPhaseRef.current = chatPhase;
  landingStepRef.current = landingStep;
  screenRef.current = view === 'chat' ? 'chat' : landingStep === 'setup' ? 'setup' : 'landing';

  const anyOverlayOpen = friendsOpen || reportOpen || guidelinesOpen;

  const pushScreen = useCallback((kind: 'setup' | 'chat') => {
    const stack = navStackRef.current;
    if (stack[stack.length - 1] === kind) return;
    stack.push(kind);
    window.history.pushState({ uc: kind }, '');
  }, []);

  // Seed the base history entry + sync stack with any state restored on refresh
  useEffect(() => {
    const state = window.history.state as { uc?: string } | null;
    if (!state || typeof state.uc !== 'string') {
      window.history.replaceState({ uc: 'landing' }, '');
      navStackRef.current = ['landing'];
    } else if (state.uc === 'chat') {
      navStackRef.current = ['landing', 'chat'];
    } else if (state.uc === 'setup') {
      navStackRef.current = ['landing', 'setup'];
    }
  }, []);

  // Modals/drawers get one history entry so the phone back button closes them first
  useEffect(() => {
    overlayOpenRef.current = anyOverlayOpen;
    if (anyOverlayOpen && !overlayPushedRef.current) {
      overlayPushedRef.current = true;
      navStackRef.current.push('overlay');
      window.history.pushState({ uc: 'overlay' }, '');
    } else if (!anyOverlayOpen && overlayPushedRef.current) {
      overlayPushedRef.current = false;
      if (navStackRef.current[navStackRef.current.length - 1] === 'overlay') {
        window.history.back();
      }
    }
  }, [anyOverlayOpen]);

  // Browser back button handling: overlays close first, active chats ask before leaving
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const raw = (e.state as { uc?: string } | null)?.uc;
      const target = raw === 'setup' || raw === 'chat' || raw === 'overlay' ? raw : 'landing';

      const stack = navStackRef.current;
      const idx = stack.lastIndexOf(target);
      navStackRef.current = idx >= 0 ? stack.slice(0, idx + 1) : ['landing'];

      const intent = pendingNavIntentRef.current;
      if (intent !== 'none') {
        pendingNavIntentRef.current = 'none';
        if (intent === 'leave-to-landing') {
          navStackRef.current = ['landing'];
          setView('landing');
          setLandingStep('welcome');
          return;
        }
        setView('landing');
        setLandingStep('setup');
        if (navStackRef.current[navStackRef.current.length - 1] !== 'setup') {
          navStackRef.current.push('setup');
          window.history.pushState({ uc: 'setup' }, '');
        }
        return;
      }

      if (overlayOpenRef.current) {
        overlayPushedRef.current = false;
        setFriendsOpen(false);
        setReportOpen(false);
        setGuidelinesOpen(false);
        const screen = screenRef.current;
        if (target !== screen) {
          navStackRef.current.push(screen);
          window.history.pushState({ uc: screen }, '');
        }
        return;
      }

      const screen = screenRef.current;

      if (screen === 'chat') {
        if (chatPhaseRef.current === 'connected') {
          if (target !== 'chat') {
            navStackRef.current.push('chat');
            window.history.pushState({ uc: 'chat' }, '');
          }
          setLeaveConfirmOpen(true);
          return;
        }
        if (chatPhaseRef.current === 'searching') {
          searchingRef.current = false;
          socketRef.current?.emit('queue:leave');
          setQueuePosition(0);
        }
        setLeaveConfirmOpen(false);
        setView('landing');
        setLandingStep(target === 'setup' ? 'setup' : 'welcome');
        return;
      }

      if (screen === 'setup') {
        if (target === 'landing') setLandingStep('welcome');
        else if (target === 'setup') setLandingStep('setup');
        return;
      }

      if (target === 'setup') setLandingStep('setup');
      else if (target === 'landing') setLandingStep('welcome');
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Track the visual viewport so the composer stays glued to the mobile keyboard
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      const height = Math.round(vv ? vv.height : window.innerHeight);
      const offsetTop = Math.round(vv ? vv.offsetTop : 0);
      setViewport((prev) =>
        prev && prev.height === height && prev.offsetTop === offsetTop
          ? prev
          : { height, offsetTop },
      );
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Socket.IO initialization
  useEffect(() => {
    const socket = io('/', {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 15,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('session:init', {
        anonId: myAnonId,
        peerId: myPeerId,
        blockedIds: blockedRef.current,
        friendIds: friendsRef.current.map((f) => f.anonId),
      });
      // If this tab was in a chat (page refresh or network blip), rejoin it
      const savedRoomId = loadActiveRoomId();
      if (savedRoomId) {
        socket.emit('chat:resume', { roomId: savedRoomId });
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('stats:update', (nextStats: LiveStats) => {
      setStats(nextStats);
    });

    socket.on('site:config', (config: SiteControlConfig) => {
      setSiteConfig(config);
    });

    socket.on('queue:waiting', (payload: { position: number; quietZone: boolean }) => {
      setQueueQuietZone(Boolean(payload.quietZone));
      setQueuePosition(Number(payload.position) || 0);
    });

    socket.on('match:found', (payload: MatchFoundPayload) => {
      searchingRef.current = false;
      saveActiveRoomId(payload.roomId);
      setView('chat');
      setChatPhase('connected');
      setMatchInfo(payload);
      setMessages([]);
      setPartnerTyping(false);
      setEndedReason(null);
      setErrorBanner(null);
      setUnlockState(INITIAL_UNLOCK);
      setFriendsOpen(false);
      setLeaveConfirmOpen(false);
      setQueuePosition(0);
      setTalkAgainStatus('idle');
      setTalkAgainInvited(false);
      setTalkAgainExpiresAt(null);
      if (screenRef.current !== 'chat') {
        navStackRef.current.push('chat');
        window.history.pushState({ uc: 'chat' }, '');
      }
      soundEngine.playMatch();
    });

    socket.on('chat:resumed', (payload: ChatResumedPayload) => {
      searchingRef.current = false;
      saveActiveRoomId(payload.matchInfo.roomId);
      setView('chat');
      setChatPhase('connected');
      setMatchInfo(payload.matchInfo);
      setMessages(Array.isArray(payload.messages) ? payload.messages : []);
      setUnlockState(payload.unlockState || INITIAL_UNLOCK);
      setPartnerTyping(false);
      setEndedReason(null);
      setErrorBanner(null);
      setFriendsOpen(false);
      setLeaveConfirmOpen(false);
      setQueuePosition(0);
      setTalkAgainStatus('idle');
      setTalkAgainInvited(false);
      setTalkAgainExpiresAt(null);
      if (screenRef.current !== 'chat') {
        navStackRef.current.push('chat');
        window.history.pushState({ uc: 'chat' }, '');
      }
    });

    socket.on('chat:resume_failed', () => {
      clearActiveRoomId();
      if (viewRef.current === 'chat' && chatPhaseRef.current === 'connected') {
        setChatPhase('ended');
        setEndedReason('disconnected');
        setPartnerTyping(false);
      }
    });

    socket.on('chat:message', (msg: WireMessage) => {
      setMessages((prev) => [...prev, msg]);
      if (msg.fromPeerId !== myPeerId) {
        soundEngine.playMessage();
      }
    });

    socket.on('chat:message_update', (updated: WireMessage) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    });

    socket.on(
      'chat:messages_seen',
      (payload: { messageIds: string[]; seenAt: number }) => {
        const seenSet = new Set(payload.messageIds);
        setMessages((prev) =>
          prev.map((m) => (seenSet.has(m.id) ? { ...m, seenAt: payload.seenAt } : m)),
        );
      },
    );

    socket.on('chat:typing', (payload: { isTyping: boolean }) => {
      setPartnerTyping(Boolean(payload.isTyping));
    });

    socket.on('chat:error', (payload: { message: string }) => {
      setErrorBanner(payload.message);
      window.setTimeout(() => {
        setErrorBanner((cur) => (cur === payload.message ? null : cur));
      }, 4500);
    });

    socket.on(
      'chat:ended',
      (payload: { reason: 'partner_left' | 'you_left' | 'reported' | 'disconnected' }) => {
        if (searchingRef.current) return;
        clearActiveRoomId();
        setChatPhase('ended');
        setPartnerTyping(false);
        setEndedReason(payload.reason);
        setLeaveConfirmOpen(false);
        setTalkAgainStatus('idle');
        setTalkAgainInvited(false);
        setTalkAgainExpiresAt(null);
        soundEngine.playEnd();
      },
    );

    socket.on('chat:talk_again_status', (payload: TalkAgainStatusPayload) => {
      setTalkAgainStatus(payload.status);
      if (
        payload.status === 'matched' ||
        payload.status === 'expired' ||
        payload.status === 'unavailable'
      ) {
        setTalkAgainInvited(false);
      }
    });

    socket.on('chat:talk_again_invite', (payload: TalkAgainInvitePayload) => {
      setTalkAgainInvited(true);
      setTalkAgainExpiresAt(payload.expiresAt);
    });

    socket.on('friend:unlock_state', (state: FriendUnlockState) => {
      setUnlockState(state);
    });

    socket.on(
      'friend:accepted',
      (payload: { friendAnonId: string; sharedInterests: string[] }) => {
        soundEngine.playFriend();
        setFriends((prev) => {
          if (prev.some((f) => f.anonId === payload.friendAnonId)) return prev;
          const entry: FriendEntry = {
            anonId: payload.friendAnonId,
            nickname: `Stranger #${prev.length + 1}`,
            addedAt: Date.now(),
            sharedInterests: payload.sharedInterests || [],
          };
          const next = [entry, ...prev];
          saveFriends(next);
          return next;
        });
      },
    );

    socket.on('presence:update', (map: FriendPresenceMap) => {
      setPresence((prev) => ({ ...prev, ...map }));
    });

    socket.on('invite:incoming', (invite: IncomingInvite) => {
      setIncomingInvite(invite);
      soundEngine.playFriend();
    });

    socket.on(
      'invite:status',
      (payload: { inviteId: string; status: string; message?: string }) => {
        if (payload.message) {
          setInviteStatusBanner(payload.message);
          window.setTimeout(() => setInviteStatusBanner(null), 4000);
        }
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [myAnonId, myPeerId]);

  useEffect(() => {
    saveFriends(friends);
    saveBlockedIds(blockedIds);
    socketRef.current?.emit('friends:sync', {
      friendIds: friends.map((f) => f.anonId),
      blockedIds,
    });
  }, [friends, blockedIds]);

  const handleChangePrefs = (next: MatchPreferences) => {
    setPrefs(next);
    savePreferences(next);
  };

  const handleToggleUiLang = () => {
    const next = uiLang === 'en' ? 'bn' : 'en';
    setUiLang(next);
    saveUiLanguage(next);
  };

  const handleChangeTheme = (next: ThemeId) => {
    setTheme(next);
    saveTheme(next);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.enabled = next;
    saveSoundEnabled(next);
  };

  const handleToggleAgeConfirmed = (ok: boolean) => {
    setAgeConfirmed(ok);
    saveAgeConfirmed(ok);
  };

  const leaveChatToLanding = useCallback(
    (intent: 'leave-to-landing' | 'goto-setup' = 'leave-to-landing') => {
      const steps = navStackRef.current.length - 1;
      const current = screenRef.current;
      setView('landing');
      setLandingStep(intent === 'goto-setup' ? 'setup' : 'welcome');
      setLeaveConfirmOpen(false);
      setTalkAgainStatus('idle');
      setTalkAgainInvited(false);
      setTalkAgainExpiresAt(null);
      if (current === 'chat' && steps > 0) {
        pendingNavIntentRef.current = intent;
        window.history.go(-steps);
      } else if (current === 'chat') {
        window.history.replaceState({ uc: intent === 'goto-setup' ? 'setup' : 'landing' }, '');
        navStackRef.current = intent === 'goto-setup' ? ['landing', 'setup'] : ['landing'];
      }
    },
    [],
  );

  const handleChangeStep = (step: 'welcome' | 'setup') => {
    if (step === landingStep) return;
    if (step === 'setup') {
      setLandingStep('setup');
      pushScreen('setup');
      return;
    }
    if (navStackRef.current[navStackRef.current.length - 1] === 'setup') {
      window.history.back();
    } else {
      setLandingStep('welcome');
    }
  };

  const startSearching = useCallback(() => {
    searchingRef.current = true;
    clearActiveRoomId();
    setView('chat');
    setChatPhase('searching');
    setMatchInfo(null);
    setMessages([]);
    setEndedReason(null);
    setErrorBanner(null);
    setQueuePosition(0);
    setLeaveConfirmOpen(false);
    setTalkAgainStatus('idle');
    setTalkAgainInvited(false);
    setTalkAgainExpiresAt(null);
    if (screenRef.current !== 'chat') {
      navStackRef.current.push('chat');
      window.history.pushState({ uc: 'chat' }, '');
    }
    socketRef.current?.emit('queue:join', prefs);
  }, [prefs]);

  const handleCancelSearch = () => {
    searchingRef.current = false;
    socketRef.current?.emit('queue:leave');
    setQueuePosition(0);
    leaveChatToLanding('leave-to-landing');
  };

  const handleEditPrefsFromQueue = () => {
    searchingRef.current = false;
    socketRef.current?.emit('queue:leave');
    setQueuePosition(0);
    leaveChatToLanding('goto-setup');
  };

  const handleGoHome = () => {
    if (viewRef.current === 'landing') {
      if (landingStepRef.current === 'setup') {
        if (navStackRef.current[navStackRef.current.length - 1] === 'setup') {
          window.history.back();
        } else {
          setLandingStep('welcome');
        }
      }
      return;
    }
    searchingRef.current = false;
    clearActiveRoomId();
    setQueuePosition(0);
    if (chatPhaseRef.current === 'searching') {
      socketRef.current?.emit('queue:leave');
    } else if (chatPhaseRef.current === 'connected') {
      socketRef.current?.emit('chat:next');
    }
    leaveChatToLanding('leave-to-landing');
  };

  const handleNextChat = () => {
    searchingRef.current = true;
    clearActiveRoomId();
    socketRef.current?.emit('chat:next');
    setChatPhase('searching');
    setMatchInfo(null);
    setMessages([]);
    setPartnerTyping(false);
    setEndedReason(null);
    setQueuePosition(0);
    setLeaveConfirmOpen(false);
    setTalkAgainStatus('idle');
    setTalkAgainInvited(false);
    setTalkAgainExpiresAt(null);
    socketRef.current?.emit('queue:join', prefs);
  };

  const handleTalkAgain = useCallback(() => {
    setTalkAgainStatus('waiting');
    socketRef.current?.emit('chat:talk_again');
  }, []);

  const handleLeaveConfirmLeave = () => {
    searchingRef.current = false;
    clearActiveRoomId();
    if (viewRef.current === 'chat' && chatPhaseRef.current === 'connected') {
      socketRef.current?.emit('chat:next');
    }
    leaveChatToLanding('leave-to-landing');
  };

  const handleLeaveConfirmStay = () => {
    setLeaveConfirmOpen(false);
  };

  const openLegal = useCallback((section: LegalSection) => {
    setLegalSection(section);
    setGuidelinesOpen(true);
  }, []);

  const handleMarkSeen = useCallback((messageIds: string[]) => {
    if (messageIds.length === 0) return;
    socketRef.current?.emit('chat:seen', { messageIds });
  }, []);

  const handleReportSubmit = (reason: ReportReason, details: string, alsoBlock: boolean) => {
    if (alsoBlock && matchInfo?.partnerAnonId) {
      setBlockedIds((prev) =>
        prev.includes(matchInfo.partnerAnonId) ? prev : [...prev, matchInfo.partnerAnonId],
      );
    }
    socketRef.current?.emit('chat:report', { reason, details, alsoBlock });
    setReportOpen(false);
  };

  const handleRenameFriend = (anonId: string, nickname: string) => {
    setFriends((prev) =>
      prev.map((f) => (f.anonId === anonId ? { ...f, nickname } : f)),
    );
  };

  const handleRemoveFriend = (anonId: string) => {
    setFriends((prev) => prev.filter((f) => f.anonId !== anonId));
  };

  const handleInviteFriend = (anonId: string) => {
    socketRef.current?.emit('invite:send', { toAnonId: anonId });
  };

  const handleRespondInvite = (accept: boolean) => {
    if (!incomingInvite) return;
    socketRef.current?.emit('invite:respond', {
      inviteId: incomingInvite.inviteId,
      accept,
    });
    setIncomingInvite(null);
  };

  const copy = getCopy(uiLang);

  useEffect(() => {
    if (!incomingInvite) return;
    const remaining = incomingInvite.expiresAt - Date.now();
    if (remaining <= 0) {
      setIncomingInvite(null);
      return;
    }
    const timer = window.setTimeout(() => setIncomingInvite(null), remaining);
    return () => window.clearTimeout(timer);
  }, [incomingInvite]);

  const incomingFriendNickname = useMemo(() => {
    if (!incomingInvite) return copy.friendFallback;
    return (
      friends.find((f) => f.anonId === incomingInvite.fromAnonId)?.nickname ||
      copy.yourFriendFallback
    );
  }, [incomingInvite, friends, copy]);

  const themeStyle = THEME_CONFIG[theme];

  return (
    <div
      className={`relative flex h-[100dvh] w-full flex-col overflow-hidden ${themeStyle.bg} text-slate-100`}
      style={
        viewport
          ? {
              height: `${viewport.height}px`,
              transform: viewport.offsetTop ? `translateY(${viewport.offsetTop}px)` : undefined,
            }
          : undefined
      }
    >
      {/* Midnight Ink ambient backdrop */}
      <AmbientBackground />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {(view === 'landing' || chatPhase === 'searching') && (
          <Header
            stats={stats}
            connected={connected}
            uiLang={uiLang}
            onToggleUiLang={handleToggleUiLang}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            friends={friends}
            presence={presence}
            onOpenFriends={() => setFriendsOpen(true)}
            onOpenGuidelines={() => openLegal('safety')}
            onGoHome={handleGoHome}
          />
        )}

        {siteConfig.announcement && (
          <div className="animate-fade-in shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-center text-sm font-medium text-amber-200">
            {siteConfig.announcement}
          </div>
        )}

        {siteConfig.maintenanceMode && (
          <div className="animate-fade-in shrink-0 border-b border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-center text-sm font-semibold text-rose-200">
            {copy.maintenanceBanner}
          </div>
        )}

        {view === 'landing' ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <LandingView
              step={landingStep}
              onChangeStep={handleChangeStep}
              stats={stats}
              prefs={prefs}
              onChangePrefs={handleChangePrefs}
              ageConfirmed={ageConfirmed}
              onToggleAgeConfirmed={handleToggleAgeConfirmed}
              onStartChat={startSearching}
              onOpenGuidelines={() => openLegal('safety')}
              onOpenLegal={openLegal}
              ads={siteConfig.ads}
              uiLang={uiLang}
              theme={theme}
            />
          </div>
        ) : (
          <ChatView
            phase={chatPhase}
            myPeerId={myPeerId}
            stats={stats}
            queueQuietZone={queueQuietZone}
            queuePosition={queuePosition}
            matchInfo={matchInfo}
            messages={messages}
            partnerTyping={partnerTyping}
            endedReason={endedReason}
            errorBanner={errorBanner}
            unlockState={unlockState}
            uiLang={uiLang}
            theme={theme}
            onCancelSearch={handleCancelSearch}
            onEditPrefs={handleEditPrefsFromQueue}
            onSendMessage={(text, replyToId) =>
              socketRef.current?.emit('chat:message', { text, replyToId })
            }
            onMarkSeen={handleMarkSeen}
            onTypingChange={(isTyping) =>
              socketRef.current?.emit('chat:typing', { isTyping })
            }
            onReactMessage={(messageId, emoji) =>
              socketRef.current?.emit('chat:react', { messageId, emoji })
            }
            onSendCard={(kind) => socketRef.current?.emit('chat:card', { kind })}
            onVoteCard={(messageId, optionIndex) =>
              socketRef.current?.emit('chat:card_vote', { messageId, optionIndex })
            }
            onRequestFriend={() => socketRef.current?.emit('friend:request')}
            onNextChat={handleNextChat}
            onFindNew={startSearching}
            onOpenReport={() => setReportOpen(true)}
            onGoHome={handleGoHome}
            features={siteConfig.features}
            talkAgainStatus={talkAgainStatus}
            talkAgainInvited={talkAgainInvited}
            talkAgainExpiresAt={talkAgainExpiresAt}
            onTalkAgain={handleTalkAgain}
            onRequestLeave={() => setLeaveConfirmOpen(true)}
            leaveConfirmOpen={leaveConfirmOpen}
            onLeaveConfirm={handleLeaveConfirmLeave}
            onLeaveStay={handleLeaveConfirmStay}
          />
        )}
      </div>

      <FriendsDrawer
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        friends={friends}
        presence={presence}
        onRenameFriend={handleRenameFriend}
        onRemoveFriend={handleRemoveFriend}
        onInviteFriend={handleInviteFriend}
        inviteStatusBanner={inviteStatusBanner}
        uiLang={uiLang}
        theme={theme}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        onSubmit={handleReportSubmit}
        uiLang={uiLang}
      />

      <GuidelinesModal
        open={guidelinesOpen}
        onClose={() => setGuidelinesOpen(false)}
        uiLang={uiLang}
        initialSection={legalSection}
      />

      <InviteToast
        invite={incomingInvite}
        friendNickname={incomingFriendNickname}
        onRespond={handleRespondInvite}
        uiLang={uiLang}
      />
    </div>
  );
}

export default App;
