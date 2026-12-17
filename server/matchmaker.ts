import type { Server, Socket } from 'socket.io';
import type {
  FriendPresenceMap,
  FriendPresenceStatus,
  FriendUnlockState,
  LiveStats,
  MatchFoundPayload,
  MatchPreferences,
  ReportReason,
  WireMessage,
} from '../shared/types';
import { pickIcebreaker, pickPromptCard } from './icebreakers';
import {
  checkMessageRateLimit,
  clearRateLimit,
  isInQuietZone,
  recordModerationReport,
  sanitizeAndFilterMessage,
} from './moderation';
import { generateDemoReply } from './demoCompanion';

interface UserSession {
  socketId: string;
  anonId: string;
  peerId: string;
  isLocalDev: boolean;
  blockedIds: Set<string>;
  friendIds: Set<string>;
  roomId: string | null;
  queuePrefs: MatchPreferences | null;
  queueJoinedAt: number;
  lastPartnerPeerId: string | null;
  lastMatchEndedAt: number;
}

interface ChatRoom {
  id: string;
  peerA: string; // socketId
  peerB: string | null; // null if demo companion
  isDemoCompanion: boolean;
  isFriendMatch: boolean;
  demoPeerId: string;
  demoAnonId: string;
  demoMsgCount: number;
  sharedInterests: string[];
  languagePref: MatchPreferences['languagePref'];
  messages: WireMessage[];
  msgCountByPeerId: Map<string, number>;
  friendRequests: Set<string>; // socketIds
  becameFriends: boolean;
  demoTimers: Set<NodeJS.Timeout>;
}

interface PendingInvite {
  id: string;
  fromAnonId: string;
  fromSocketId: string;
  toAnonId: string;
  expiresAt: number;
  timer: NodeJS.Timeout;
}

const MAX_ROOM_MESSAGES = 200;
const INTEREST_WAIT_WINDOW_MS = 4000;
const DEMO_COMPANION_ANON_ID = 'demo_companion_bd';
const DEMO_COMPANION_PEER_ID = 'demo_peer_bd';

export class MatchmakerEngine {
  private io: Server;
  private sessions = new Map<string, UserSession>(); // socketId -> session
  private socketsByAnon = new Map<string, Set<string>>(); // anonId -> socketIds
  private queue: string[] = []; // socketIds waiting in queue
  private rooms = new Map<string, ChatRoom>(); // roomId -> room
  private pendingInvites = new Map<string, PendingInvite>();
  private queueSweepInterval: NodeJS.Timeout;
  private statsInterval: NodeJS.Timeout;

  constructor(io: Server) {
    this.io = io;

    // Periodically sweep queue so users waiting > 4s without exact interest match still pair smoothly
    this.queueSweepInterval = setInterval(() => {
      this.tryMatchQueue();
    }, 1200);

    // Broadcast live stats periodically
    this.statsInterval = setInterval(() => {
      this.broadcastStats();
    }, 4000);
  }

  public dispose(): void {
    clearInterval(this.queueSweepInterval);
    clearInterval(this.statsInterval);
  }

  public getStats(): LiveStats {
    return {
      onlineUsers: this.sessions.size,
      activeChats: this.rooms.size,
      waitingInQueue: this.queue.length,
    };
  }

  private broadcastStats(): void {
    this.io.emit('stats:update', this.getStats());
  }

  public registerSocket(socket: Socket): void {
    const host = String(socket.handshake.headers.host || '');
    const isLocalDev =
      process.env.NODE_ENV !== 'production' ||
      host.includes('localhost') ||
      host.includes('127.0.0.1');

    socket.on(
      'session:init',
      (payload: { anonId: string; peerId: string; blockedIds?: string[]; friendIds?: string[] }) => {
        if (!payload?.anonId || !payload?.peerId) return;

        const existing = this.sessions.get(socket.id);
        if (existing) {
          this.removeAnonMapping(existing.anonId, socket.id);
        }

        const session: UserSession = {
          socketId: socket.id,
          anonId: String(payload.anonId).slice(0, 64),
          peerId: String(payload.peerId).slice(0, 64),
          isLocalDev,
          blockedIds: new Set((payload.blockedIds || []).slice(0, 500)),
          friendIds: new Set((payload.friendIds || []).slice(0, 500)),
          roomId: existing?.roomId || null,
          queuePrefs: existing?.queuePrefs || null,
          queueJoinedAt: existing?.queueJoinedAt || 0,
          lastPartnerPeerId: existing?.lastPartnerPeerId || null,
          lastMatchEndedAt: existing?.lastMatchEndedAt || 0,
        };

        this.sessions.set(socket.id, session);
        this.addAnonMapping(session.anonId, socket.id);

        socket.emit('stats:update', this.getStats());
        this.sendFriendPresenceTo(session);
        this.notifyFriendsOfPresence(session.anonId);
      },
    );

    socket.on('friends:sync', (payload: { friendIds?: string[]; blockedIds?: string[] }) => {
      const session = this.sessions.get(socket.id);
      if (!session) return;
      if (Array.isArray(payload.friendIds)) {
        session.friendIds = new Set(payload.friendIds.slice(0, 500));
      }
      if (Array.isArray(payload.blockedIds)) {
        session.blockedIds = new Set(payload.blockedIds.slice(0, 500));
      }
      this.sendFriendPresenceTo(session);
    });

    socket.on('queue:join', (prefs: MatchPreferences) => {
      const session = this.sessions.get(socket.id);
      if (!session) return;

      if (session.roomId) {
        this.endRoom(session.roomId, socket.id, 'you_left');
      }

      session.queuePrefs = this.normalizePrefs(prefs);
      session.queueJoinedAt = Date.now();

      if (!this.queue.includes(socket.id)) {
        this.queue.push(socket.id);
      }

      socket.emit('queue:waiting', {
        position: this.queue.indexOf(socket.id) + 1,
        quietZone: isInQuietZone(session.anonId),
      });

      this.tryMatchQueue();
      this.broadcastStats();
    });

    socket.on('queue:leave', () => {
      this.removeFromQueue(socket.id);
      this.broadcastStats();
    });

    socket.on('queue:start_demo', (prefs: MatchPreferences) => {
      const session = this.sessions.get(socket.id);
      if (!session) return;

      this.removeFromQueue(socket.id);
      if (session.roomId) {
        this.endRoom(session.roomId, socket.id, 'you_left');
      }

      const norm = this.normalizePrefs(prefs);
      this.createDemoRoom(session, norm);
      this.broadcastStats();
    });

    socket.on('chat:message', (payload: { text: string; replyToId?: string }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      const rate = checkMessageRateLimit(socket.id);
      if (!rate.allowed) {
        socket.emit('chat:error', {
          message: 'Slow down a little! You are sending messages too fast.',
        });
        return;
      }

      const filtered = sanitizeAndFilterMessage(payload?.text, session.anonId);
      if (!filtered.ok) {
        socket.emit('chat:error', {
          message: filtered.reason,
          quietZoned: filtered.quietZoned,
        });
        return;
      }

      let replyTo: WireMessage['replyTo'] | undefined;
      if (payload?.replyToId) {
        const ref = room.messages.find((m) => m.id === payload.replyToId);
        if (ref) {
          replyTo = {
            id: ref.id,
            text: ref.text.slice(0, 120),
            fromPeerId: ref.fromPeerId,
          };
        }
      }

      const msg: WireMessage = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fromPeerId: session.peerId,
        fromAnonId: session.anonId,
        text: filtered.text,
        timestamp: Date.now(),
        replyTo,
        reactions: {},
      };

      room.messages.push(msg);
      if (room.messages.length > MAX_ROOM_MESSAGES) {
        room.messages.shift();
      }

      const prevCount = room.msgCountByPeerId.get(session.peerId) || 0;
      room.msgCountByPeerId.set(session.peerId, prevCount + 1);

      this.emitToRoom(room, 'chat:message', msg);
      this.broadcastFriendUnlockState(room);

      if (room.isDemoCompanion) {
        this.scheduleDemoReply(room, session, msg);
      }
    });

    socket.on('chat:typing', (payload: { isTyping: boolean }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room || room.isDemoCompanion) return;

      const partnerId = this.getPartnerSocketId(room, socket.id);
      if (partnerId) {
        this.io.to(partnerId).emit('chat:typing', { isTyping: Boolean(payload?.isTyping) });
      }
    });

    socket.on('chat:react', (payload: { messageId: string; emoji: string }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      const msg = room.messages.find((m) => m.id === payload?.messageId);
      if (!msg || typeof payload.emoji !== 'string' || payload.emoji.length > 8) return;

      const list = msg.reactions[payload.emoji] || [];
      const idx = list.indexOf(session.peerId);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.push(session.peerId);
      }
      if (list.length === 0) {
        delete msg.reactions[payload.emoji];
      } else {
        msg.reactions[payload.emoji] = list;
      }

      this.emitToRoom(room, 'chat:message_update', msg);
    });

    socket.on('chat:card', (payload: { kind: 'icebreaker' | 'would_you_rather' | 'truth_or_dare' }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      const rate = checkMessageRateLimit(socket.id);
      if (!rate.allowed) {
        socket.emit('chat:error', { message: 'Wait a moment before sending another card.' });
        return;
      }

      const kind =
        payload?.kind === 'would_you_rather' || payload?.kind === 'truth_or_dare'
          ? payload.kind
          : 'icebreaker';
      const template = pickPromptCard(kind, room.languagePref);

      const msg: WireMessage = {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fromPeerId: session.peerId,
        fromAnonId: session.anonId,
        text: template.title,
        timestamp: Date.now(),
        reactions: {},
        card: {
          type: template.type,
          title: template.title,
          options: template.options,
          votes: template.options ? { 0: [], 1: [] } : undefined,
        },
      };

      room.messages.push(msg);
      if (room.messages.length > MAX_ROOM_MESSAGES) {
        room.messages.shift();
      }
      this.emitToRoom(room, 'chat:message', msg);

      if (room.isDemoCompanion && msg.card?.options) {
        const timer = setTimeout(() => {
          room.demoTimers.delete(timer);
          if (!this.rooms.has(room.id) || !msg.card?.votes) return;
          const choice = Math.random() > 0.5 ? 0 : 1;
          msg.card.votes[choice] = [...(msg.card.votes[choice] || []), room.demoPeerId];
          this.emitToRoom(room, 'chat:message_update', msg);
        }, 1200);
        room.demoTimers.add(timer);
      }
    });

    socket.on('chat:card_vote', (payload: { messageId: string; optionIndex: number }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      const msg = room.messages.find((m) => m.id === payload?.messageId);
      if (!msg?.card?.options || !msg.card.votes) return;
      const idx = Number(payload.optionIndex);
      if (idx !== 0 && idx !== 1) return;

      for (const optIdx of [0, 1]) {
        const voters = msg.card.votes[optIdx] || [];
        msg.card.votes[optIdx] = voters.filter((p) => p !== session.peerId);
      }
      msg.card.votes[idx] = [...(msg.card.votes[idx] || []), session.peerId];

      this.emitToRoom(room, 'chat:message_update', msg);
    });

    socket.on('chat:next', () => {
      const session = this.sessions.get(socket.id);
      if (!session) return;
      if (session.roomId) {
        this.endRoom(session.roomId, socket.id, 'you_left');
      }
      this.broadcastStats();
    });

    socket.on(
      'chat:report',
      (payload: { reason: ReportReason; details?: string; alsoBlock?: boolean }) => {
        const session = this.sessions.get(socket.id);
        if (!session || !session.roomId) return;
        const room = this.rooms.get(session.roomId);
        if (!room) return;

        const partnerSession = this.getPartnerSession(room, socket.id);
        const reportedAnonId = partnerSession ? partnerSession.anonId : room.demoAnonId;

        if (!room.isDemoCompanion && partnerSession) {
          recordModerationReport({
            roomId: room.id,
            reporterAnonId: session.anonId,
            reportedAnonId,
            reason: payload?.reason || 'other',
            details: payload?.details,
            roomMessages: room.messages,
          });
          if (payload?.alsoBlock) {
            session.blockedIds.add(reportedAnonId);
          }
        }

        this.endRoom(room.id, socket.id, 'reported');
        this.broadcastStats();
      },
    );

    socket.on('friend:request', () => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room || room.becameFriends) return;

      const unlock = this.computeUnlockState(room, session.peerId);
      if (!unlock.unlocked) return;

      room.friendRequests.add(socket.id);

      if (room.isDemoCompanion) {
        room.becameFriends = true;
        socket.emit('friend:accepted', {
          friendAnonId: room.demoAnonId,
          sharedInterests: room.sharedInterests,
        });
        this.broadcastFriendUnlockState(room);
        return;
      }

      const partnerSession = this.getPartnerSession(room, socket.id);
      if (!partnerSession) return;

      if (room.friendRequests.has(partnerSession.socketId)) {
        room.becameFriends = true;
        session.friendIds.add(partnerSession.anonId);
        partnerSession.friendIds.add(session.anonId);

        this.io.to(session.socketId).emit('friend:accepted', {
          friendAnonId: partnerSession.anonId,
          sharedInterests: room.sharedInterests,
        });
        this.io.to(partnerSession.socketId).emit('friend:accepted', {
          friendAnonId: session.anonId,
          sharedInterests: room.sharedInterests,
        });
        this.sendFriendPresenceTo(session);
        this.sendFriendPresenceTo(partnerSession);
      }

      this.broadcastFriendUnlockState(room);
    });

    socket.on('invite:send', (payload: { toAnonId: string }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !payload?.toAnonId) return;

      const targetAnonId = String(payload.toAnonId);
      if (targetAnonId === DEMO_COMPANION_ANON_ID) {
        this.removeFromQueue(socket.id);
        if (session.roomId) this.endRoom(session.roomId, socket.id, 'you_left');
        this.createDemoRoom(session, session.queuePrefs || { languagePref: 'any', mood: 'chill', interests: ['Adda'] }, true);
        return;
      }

      const targetSockets = this.socketsByAnon.get(targetAnonId);
      if (!targetSockets || targetSockets.size === 0) {
        socket.emit('invite:status', {
          inviteId: '',
          status: 'unavailable',
          message: 'Friend is currently offline.',
        });
        return;
      }

      // Prefer an idle socket (not in a room)
      let targetSession: UserSession | undefined;
      for (const sid of targetSockets) {
        const cand = this.sessions.get(sid);
        if (cand && !cand.blockedIds.has(session.anonId)) {
          targetSession = cand;
          if (!cand.roomId) break;
        }
      }

      if (!targetSession) {
        socket.emit('invite:status', {
          inviteId: '',
          status: 'unavailable',
          message: 'Unable to invite this user right now.',
        });
        return;
      }

      if (targetSession.roomId) {
        socket.emit('invite:status', {
          inviteId: '',
          status: 'unavailable',
          message: 'Your friend is currently in another chat.',
        });
        return;
      }

      const inviteId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const expiresAt = Date.now() + 30000;
      const timer = setTimeout(() => {
        this.pendingInvites.delete(inviteId);
      }, 30000);

      this.pendingInvites.set(inviteId, {
        id: inviteId,
        fromAnonId: session.anonId,
        fromSocketId: session.socketId,
        toAnonId: targetAnonId,
        expiresAt,
        timer,
      });

      this.io.to(targetSession.socketId).emit('invite:incoming', {
        inviteId,
        fromAnonId: session.anonId,
        expiresAt,
      });

      socket.emit('invite:status', {
        inviteId,
        status: 'sent',
        message: 'Re-invite sent! Waiting for them to accept...',
      });
    });

    socket.on('invite:respond', (payload: { inviteId: string; accept: boolean }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !payload?.inviteId) return;

      const invite = this.pendingInvites.get(payload.inviteId);
      if (!invite || invite.toAnonId !== session.anonId) return;

      clearTimeout(invite.timer);
      this.pendingInvites.delete(invite.id);

      const sender = this.sessions.get(invite.fromSocketId);
      if (!sender) {
        socket.emit('invite:status', {
          inviteId: invite.id,
          status: 'unavailable',
          message: 'Your friend went offline.',
        });
        return;
      }

      if (!payload.accept) {
        this.io.to(sender.socketId).emit('invite:status', {
          inviteId: invite.id,
          status: 'declined',
          message: 'Your friend is busy right now.',
        });
        return;
      }

      // Accept & connect both immediately
      this.removeFromQueue(sender.socketId);
      this.removeFromQueue(session.socketId);
      if (sender.roomId) this.endRoom(sender.roomId, sender.socketId, 'you_left');
      if (session.roomId) this.endRoom(session.roomId, session.socketId, 'you_left');

      this.io.to(sender.socketId).emit('invite:status', {
        inviteId: invite.id,
        status: 'accepted',
      });

      this.createPairRoom(sender, session, [], true);
      this.broadcastStats();
    });

    socket.on('disconnect', () => {
      const session = this.sessions.get(socket.id);
      clearRateLimit(socket.id);
      this.removeFromQueue(socket.id);

      if (session) {
        if (session.roomId) {
          this.endRoom(session.roomId, socket.id, 'disconnected');
        }
        this.removeAnonMapping(session.anonId, socket.id);
        this.sessions.delete(socket.id);
        this.notifyFriendsOfPresence(session.anonId);
      }

      this.broadcastStats();
    });
  }

  private normalizePrefs(prefs: MatchPreferences): MatchPreferences {
    const languagePref =
      prefs?.languagePref === 'bn' || prefs?.languagePref === 'en' ? prefs.languagePref : 'any';
    const validMoods = ['chill', 'deep', 'funny', 'vent', 'debate'];
    const mood = validMoods.includes(prefs?.mood) ? prefs.mood : 'chill';
    const interests = Array.isArray(prefs?.interests)
      ? prefs.interests
          .map((s) => String(s).trim().slice(0, 24))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    return { languagePref, mood, interests };
  }

  private addAnonMapping(anonId: string, socketId: string): void {
    const set = this.socketsByAnon.get(anonId) || new Set<string>();
    set.add(socketId);
    this.socketsByAnon.set(anonId, set);
  }

  private removeAnonMapping(anonId: string, socketId: string): void {
    const set = this.socketsByAnon.get(anonId);
    if (!set) return;
    set.delete(socketId);
    if (set.size === 0) {
      this.socketsByAnon.delete(anonId);
    }
  }

  private removeFromQueue(socketId: string): void {
    const idx = this.queue.indexOf(socketId);
    if (idx >= 0) {
      this.queue.splice(idx, 1);
    }
    const session = this.sessions.get(socketId);
    if (session) {
      session.queuePrefs = null;
    }
  }

  private tryMatchQueue(): void {
    if (this.queue.length < 2) return;

    const now = Date.now();
    const matched = new Set<string>();

    for (let i = 0; i < this.queue.length; i++) {
      const idA = this.queue[i];
      if (matched.has(idA)) continue;
      const a = this.sessions.get(idA);
      if (!a || !a.queuePrefs) continue;

      let bestIdx = -1;
      let bestScore = -Infinity;
      let bestShared: string[] = [];

      const aQuiet = isInQuietZone(a.anonId);
      const aWaitedMs = now - a.queueJoinedAt;

      for (let j = i + 1; j < this.queue.length; j++) {
        const idB = this.queue[j];
        if (matched.has(idB)) continue;
        const b = this.sessions.get(idB);
        if (!b || !b.queuePrefs) continue;

        // Prevent same user in two tabs from matching themselves in production,
        // while allowing multi-tab testing on localhost.
        if (a.anonId === b.anonId && !(a.isLocalDev && b.isLocalDev)) {
          continue;
        }
        if (a.peerId === b.peerId) continue;

        // Block check
        if (a.blockedIds.has(b.anonId) || b.blockedIds.has(a.anonId)) continue;

        // Quiet Zone isolation
        const bQuiet = isInQuietZone(b.anonId);
        if (aQuiet !== bQuiet) continue;

        // Language compatibility
        const langA = a.queuePrefs.languagePref;
        const langB = b.queuePrefs.languagePref;
        const langCompatible = langA === 'any' || langB === 'any' || langA === langB;
        if (!langCompatible && aWaitedMs < 12000) continue;

        // Avoid instant re-match after hitting Next unless waiting >= 5s
        const justEndedTogether =
          a.lastPartnerPeerId === b.peerId &&
          now - a.lastMatchEndedAt < 5000 &&
          this.queue.length > 2;
        if (justEndedTogether) continue;

        const shared = this.computeSharedInterests(a.queuePrefs.interests, b.queuePrefs.interests);
        const sameMood = a.queuePrefs.mood === b.queuePrefs.mood ? 1 : 0;

        // If user has interests and no overlap yet, wait briefly (up to 4s) for a better match
        const bWaitedMs = now - b.queueJoinedAt;
        const eitherHasInterests =
          a.queuePrefs.interests.length > 0 && b.queuePrefs.interests.length > 0;
        if (
          eitherHasInterests &&
          shared.length === 0 &&
          aWaitedMs < INTEREST_WAIT_WINDOW_MS &&
          bWaitedMs < INTEREST_WAIT_WINDOW_MS
        ) {
          continue;
        }

        const score = shared.length * 10 + sameMood * 3 + (langA === langB ? 2 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = j;
          bestShared = shared;
        }
      }

      if (bestIdx >= 0) {
        const idB = this.queue[bestIdx];
        const b = this.sessions.get(idB)!;
        matched.add(idA);
        matched.add(idB);
        this.createPairRoom(a, b, bestShared, false);
      }
    }

    if (matched.size > 0) {
      this.queue = this.queue.filter((id) => !matched.has(id));
    }
  }

  private computeSharedInterests(a: string[], b: string[]): string[] {
    const bMap = new Map(b.map((item) => [item.toLowerCase(), item]));
    const shared: string[] = [];
    for (const item of a) {
      if (bMap.has(item.toLowerCase())) {
        shared.push(item);
      }
    }
    return shared;
  }

  private createPairRoom(
    a: UserSession,
    b: UserSession,
    sharedInterests: string[],
    isFriendMatch: boolean,
  ): void {
    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const prefsA = a.queuePrefs || { languagePref: 'any', mood: 'chill', interests: [] };
    const prefsB = b.queuePrefs || { languagePref: 'any', mood: 'chill', interests: [] };

    const effectiveLang =
      prefsA.languagePref === prefsB.languagePref
        ? prefsA.languagePref
        : prefsA.languagePref !== 'any'
          ? prefsA.languagePref
          : prefsB.languagePref;

    const room: ChatRoom = {
      id: roomId,
      peerA: a.socketId,
      peerB: b.socketId,
      isDemoCompanion: false,
      isFriendMatch,
      demoPeerId: '',
      demoAnonId: '',
      demoMsgCount: 0,
      sharedInterests,
      languagePref: effectiveLang,
      messages: [],
      msgCountByPeerId: new Map(),
      friendRequests: new Set(),
      becameFriends: isFriendMatch,
      demoTimers: new Set(),
    };

    a.roomId = roomId;
    b.roomId = roomId;
    a.queuePrefs = null;
    b.queuePrefs = null;
    this.rooms.set(roomId, room);

    const icebreaker = pickIcebreaker(effectiveLang);

    const payloadA: MatchFoundPayload = {
      roomId,
      partnerPeerId: b.peerId,
      partnerAnonId: b.anonId,
      sharedInterests,
      partnerMood: prefsB.mood,
      partnerLanguage: prefsB.languagePref,
      isFriendMatch,
      isDemoCompanion: false,
      icebreakerSuggestion: icebreaker,
    };

    const payloadB: MatchFoundPayload = {
      roomId,
      partnerPeerId: a.peerId,
      partnerAnonId: a.anonId,
      sharedInterests,
      partnerMood: prefsA.mood,
      partnerLanguage: prefsA.languagePref,
      isFriendMatch,
      isDemoCompanion: false,
      icebreakerSuggestion: icebreaker,
    };

    this.io.to(a.socketId).emit('match:found', payloadA);
    this.io.to(b.socketId).emit('match:found', payloadB);
    this.broadcastFriendUnlockState(room);

    this.notifyFriendsOfPresence(a.anonId);
    this.notifyFriendsOfPresence(b.anonId);
  }

  private createDemoRoom(
    a: UserSession,
    prefs: MatchPreferences,
    isFriendMatch = false,
  ): void {
    const roomId = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const room: ChatRoom = {
      id: roomId,
      peerA: a.socketId,
      peerB: null,
      isDemoCompanion: true,
      isFriendMatch,
      demoPeerId: DEMO_COMPANION_PEER_ID,
      demoAnonId: DEMO_COMPANION_ANON_ID,
      demoMsgCount: 0,
      sharedInterests: prefs.interests.slice(0, 3),
      languagePref: prefs.languagePref,
      messages: [],
      msgCountByPeerId: new Map(),
      friendRequests: new Set(),
      becameFriends: isFriendMatch,
      demoTimers: new Set(),
    };

    a.roomId = roomId;
    a.queuePrefs = null;
    this.rooms.set(roomId, room);

    const payload: MatchFoundPayload = {
      roomId,
      partnerPeerId: DEMO_COMPANION_PEER_ID,
      partnerAnonId: DEMO_COMPANION_ANON_ID,
      sharedInterests: room.sharedInterests,
      partnerMood: prefs.mood,
      partnerLanguage: prefs.languagePref,
      isFriendMatch,
      isDemoCompanion: true,
      icebreakerSuggestion: pickIcebreaker(prefs.languagePref),
    };

    this.io.to(a.socketId).emit('match:found', payload);
    this.broadcastFriendUnlockState(room);
    this.notifyFriendsOfPresence(a.anonId);

    // Send a warm initial greeting from Demo Companion
    const greetTimer = setTimeout(() => {
      room.demoTimers.delete(greetTimer);
      if (!this.rooms.has(room.id)) return;
      const greetText =
        prefs.languagePref === 'bn'
          ? 'হাই! আমি ডেমো স্ট্রেঞ্জার—রিয়েল স্ট্রেঞ্জারের জন্য অপেক্ষা না করেই আপনি সব ফিচার (রিয়্যাকশন, রিপ্লাই, গেম কার্ড, অ্যাড ফ্রেন্ড) টেস্ট করতে পারেন! কেমন আছেন?'
          : 'Hey! I am the Demo Stranger so you can test reactions, replies, prompt cards, and friend unlock right away. How is your day going?';

      const msg: WireMessage = {
        id: `dm_${Date.now()}`,
        fromPeerId: room.demoPeerId,
        fromAnonId: room.demoAnonId,
        text: greetText,
        timestamp: Date.now(),
        reactions: {},
      };
      room.messages.push(msg);
      room.msgCountByPeerId.set(room.demoPeerId, 1);
      this.io.to(a.socketId).emit('chat:message', msg);
      this.broadcastFriendUnlockState(room);
    }, 650);
    room.demoTimers.add(greetTimer);
  }

  private scheduleDemoReply(room: ChatRoom, user: UserSession, userMsg: WireMessage): void {
    const typingStart = setTimeout(() => {
      room.demoTimers.delete(typingStart);
      if (!this.rooms.has(room.id)) return;
      this.io.to(user.socketId).emit('chat:typing', { isTyping: true });
    }, 350);
    room.demoTimers.add(typingStart);

    const replyTimer = setTimeout(() => {
      room.demoTimers.delete(replyTimer);
      if (!this.rooms.has(room.id)) return;
      this.io.to(user.socketId).emit('chat:typing', { isTyping: false });

      room.demoMsgCount += 1;
      const replyText = generateDemoReply(userMsg.text, room.languagePref, room.demoMsgCount);

      const replyMsg: WireMessage = {
        id: `dm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fromPeerId: room.demoPeerId,
        fromAnonId: room.demoAnonId,
        text: replyText,
        timestamp: Date.now(),
        reactions: {},
      };
      room.messages.push(replyMsg);
      const prev = room.msgCountByPeerId.get(room.demoPeerId) || 0;
      room.msgCountByPeerId.set(room.demoPeerId, prev + 1);

      this.io.to(user.socketId).emit('chat:message', replyMsg);
      this.broadcastFriendUnlockState(room);
    }, 1150);
    room.demoTimers.add(replyTimer);
  }

  private endRoom(
    roomId: string,
    initiatorSocketId: string,
    reason: 'you_left' | 'reported' | 'disconnected',
  ): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    for (const timer of room.demoTimers) {
      clearTimeout(timer);
    }
    room.demoTimers.clear();

    const sessionA = this.sessions.get(room.peerA);
    const sessionB = room.peerB ? this.sessions.get(room.peerB) : undefined;

    const now = Date.now();
    if (sessionA) {
      sessionA.roomId = null;
      sessionA.lastMatchEndedAt = now;
      if (sessionB) sessionA.lastPartnerPeerId = sessionB.peerId;
    }
    if (sessionB) {
      sessionB.roomId = null;
      sessionB.lastMatchEndedAt = now;
      if (sessionA) sessionB.lastPartnerPeerId = sessionA.peerId;
    }

    // Traceless wipe: drop in-memory messages immediately
    room.messages.length = 0;
    this.rooms.delete(roomId);

    if (sessionA) {
      const msgReason =
        sessionA.socketId === initiatorSocketId
          ? reason
          : reason === 'disconnected'
            ? 'disconnected'
            : 'partner_left';
      this.io.to(sessionA.socketId).emit('chat:ended', { reason: msgReason });
      this.notifyFriendsOfPresence(sessionA.anonId);
    }
    if (sessionB) {
      const msgReason =
        sessionB.socketId === initiatorSocketId
          ? reason
          : reason === 'disconnected'
            ? 'disconnected'
            : 'partner_left';
      this.io.to(sessionB.socketId).emit('chat:ended', { reason: msgReason });
      this.notifyFriendsOfPresence(sessionB.anonId);
    }
  }

  private getPartnerSocketId(room: ChatRoom, socketId: string): string | null {
    if (room.peerA === socketId) return room.peerB;
    if (room.peerB === socketId) return room.peerA;
    return null;
  }

  private getPartnerSession(room: ChatRoom, socketId: string): UserSession | undefined {
    const partnerId = this.getPartnerSocketId(room, socketId);
    return partnerId ? this.sessions.get(partnerId) : undefined;
  }

  private emitToRoom(room: ChatRoom, event: string, payload: unknown): void {
    this.io.to(room.peerA).emit(event, payload);
    if (room.peerB) {
      this.io.to(room.peerB).emit(event, payload);
    }
  }

  private computeUnlockState(room: ChatRoom, myPeerId: string): FriendUnlockState {
    const myMessages = room.msgCountByPeerId.get(myPeerId) || 0;
    let partnerMessages = 0;
    for (const [pid, count] of room.msgCountByPeerId.entries()) {
      if (pid !== myPeerId) partnerMessages += count;
    }
    const totalMessages = myMessages + partnerMessages;
    const unlocked = room.isFriendMatch || (totalMessages >= 10 && myMessages >= 3 && partnerMessages >= 3);

    const mySocketId =
      this.sessions.get(room.peerA)?.peerId === myPeerId ? room.peerA : room.peerB || '';
    const partnerSocketId = mySocketId === room.peerA ? room.peerB : room.peerA;

    return {
      totalMessages,
      myMessages,
      partnerMessages,
      unlocked,
      iRequested: room.friendRequests.has(mySocketId),
      partnerRequested: partnerSocketId ? room.friendRequests.has(partnerSocketId) : false,
      becameFriends: room.becameFriends,
    };
  }

  private broadcastFriendUnlockState(room: ChatRoom): void {
    const sA = this.sessions.get(room.peerA);
    if (sA) {
      this.io.to(sA.socketId).emit('friend:unlock_state', this.computeUnlockState(room, sA.peerId));
    }
    if (room.peerB) {
      const sB = this.sessions.get(room.peerB);
      if (sB) {
        this.io.to(sB.socketId).emit('friend:unlock_state', this.computeUnlockState(room, sB.peerId));
      }
    }
  }

  private getAnonPresence(anonId: string): FriendPresenceStatus {
    if (anonId === DEMO_COMPANION_ANON_ID) return 'online';
    const sockets = this.socketsByAnon.get(anonId);
    if (!sockets || sockets.size === 0) return 'offline';
    for (const sid of sockets) {
      const s = this.sessions.get(sid);
      if (s && !s.roomId) return 'online';
    }
    return 'in_chat';
  }

  private sendFriendPresenceTo(session: UserSession): void {
    const map: FriendPresenceMap = {};
    for (const friendId of session.friendIds) {
      map[friendId] = this.getAnonPresence(friendId);
    }
    this.io.to(session.socketId).emit('presence:update', map);
  }

  private notifyFriendsOfPresence(changedAnonId: string): void {
    const status = this.getAnonPresence(changedAnonId);
    for (const session of this.sessions.values()) {
      if (session.friendIds.has(changedAnonId)) {
        this.io.to(session.socketId).emit('presence:update', { [changedAnonId]: status });
      }
    }
  }
}
