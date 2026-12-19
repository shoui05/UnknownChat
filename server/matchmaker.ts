import type { Server, Socket } from 'socket.io';
import type {
  AdminActiveUser,
  ChatResumedPayload,
  FriendPresenceMap,
  FriendPresenceStatus,
  FriendUnlockState,
  LiveStats,
  MatchFoundPayload,
  MatchPreferences,
  ReportReason,
  WireMessage,
} from '../shared/types';
import {
  recordChatCompleted,
  recordChatStarted,
  recordMessage,
  recordVisit,
  updateOnlinePeak,
} from './analytics';
import { pickIcebreaker, pickPromptCard } from './icebreakers';
import {
  checkMessageRateLimit,
  clearRateLimit,
  getPublicSiteConfig,
  getSiteConfig,
  isBanned,
  isInQuietZone,
  recordModerationReport,
  sanitizeAndFilterMessage,
  type ModerationReportRecord,
} from './moderation';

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
  connectedAt: number;
  lastPartnerPeerId: string | null;
  lastMatchEndedAt: number;
  lastNextAt: number;
}

interface RoomPeerInfo {
  peerId: string;
  anonId: string;
  mood: MatchPreferences['mood'];
  language: MatchPreferences['languagePref'];
}

interface ChatRoom {
  id: string;
  peerA: string; // socketId
  peerB: string; // socketId
  peerInfoA: RoomPeerInfo;
  peerInfoB: RoomPeerInfo;
  prefsA: MatchPreferences;
  prefsB: MatchPreferences;
  icebreaker: string;
  isFriendMatch: boolean;
  sharedInterests: string[];
  languagePref: MatchPreferences['languagePref'];
  createdAt: number;
  messages: WireMessage[];
  msgCountByPeerId: Map<string, number>;
  friendRequests: Set<string>; // socketIds
  becameFriends: boolean;
}

interface PendingTalkAgain {
  key: string;
  anonA: string;
  anonB: string;
  prefsA: MatchPreferences;
  prefsB: MatchPreferences;
  sharedInterests: string[];
  isFriendMatch: boolean;
  requested: Set<string>;
  expiresAt: number;
  timer: NodeJS.Timeout;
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
const TALK_AGAIN_WINDOW_MS = 60 * 1000;

export class MatchmakerEngine {
  private io: Server;
  private sessions = new Map<string, UserSession>(); // socketId -> session
  private socketsByAnon = new Map<string, Set<string>>(); // anonId -> socketIds
  private queue: string[] = []; // socketIds waiting in queue
  private rooms = new Map<string, ChatRoom>(); // roomId -> room
  private pendingInvites = new Map<string, PendingInvite>();
  private pendingTalkAgain = new Map<string, PendingTalkAgain>();
  private disconnectTimers = new Map<string, NodeJS.Timeout>(); // `${roomId}:${slot}`
  private queueSweepInterval: NodeJS.Timeout;
  private statsInterval: NodeJS.Timeout;
  private onReportCallback?: (report: ModerationReportRecord) => void;
  private disconnectGraceMs: number;

  constructor(
    io: Server,
    onReport?: (report: ModerationReportRecord) => void,
    disconnectGraceMs = 15000,
  ) {
    this.io = io;
    this.onReportCallback = onReport;
    this.disconnectGraceMs = disconnectGraceMs;

    this.queueSweepInterval = setInterval(() => {
      this.tryMatchQueue();
      this.broadcastQueuePositions();
    }, 1200);

    this.statsInterval = setInterval(() => {
      this.broadcastStats();
    }, 4000);
  }

  public kickAnonUser(anonId: string): void {
    const sockets = this.socketsByAnon.get(anonId);
    if (!sockets) return;
    for (const sid of Array.from(sockets)) {
      this.removeFromQueue(sid);
      const s = this.sessions.get(sid);
      if (s?.roomId) {
        this.endRoom(s.roomId, sid, 'reported');
      }
      this.io.to(sid).emit('chat:error', {
        message: 'Your session has been suspended by moderation.',
      });
      const live = this.getLiveSocket(sid);
      if (live) {
        live.disconnect(true);
      } else {
        this.cleanupSession(sid);
      }
    }
    this.broadcastStats();
  }

  public dispose(): void {
    clearInterval(this.queueSweepInterval);
    clearInterval(this.statsInterval);
    for (const invite of this.pendingInvites.values()) {
      clearTimeout(invite.timer);
    }
    this.pendingInvites.clear();
    for (const pending of this.pendingTalkAgain.values()) {
      clearTimeout(pending.timer);
    }
    this.pendingTalkAgain.clear();
    for (const timer of this.disconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.disconnectTimers.clear();
  }

  public getStats(): LiveStats {
    return {
      onlineUsers: this.sessions.size,
      activeChats: this.rooms.size,
      waitingInQueue: this.queue.length,
    };
  }

  public getActiveUsers(): AdminActiveUser[] {
    const byAnon = new Map<string, AdminActiveUser>();
    for (const session of this.sessions.values()) {
      const state: AdminActiveUser['state'] = session.roomId
        ? 'chatting'
        : this.queue.includes(session.socketId)
          ? 'waiting'
          : 'idle';
      const existing = byAnon.get(session.anonId);
      if (!existing) {
        byAnon.set(session.anonId, {
          anonId: session.anonId,
          state,
          connectedAt: session.connectedAt,
          socketCount: 1,
        });
      } else {
        existing.socketCount += 1;
        existing.connectedAt = Math.min(existing.connectedAt, session.connectedAt);
        if (state === 'chatting' || (state === 'waiting' && existing.state === 'idle')) {
          existing.state = state;
        }
      }
    }
    return Array.from(byAnon.values())
      .sort((a, b) => b.connectedAt - a.connectedAt)
      .slice(0, 200);
  }

  private broadcastStats(): void {
    const stats = this.getStats();
    updateOnlinePeak(stats.onlineUsers);
    this.io.emit('stats:update', stats);
  }

  private cancelPendingTalkAgainFor(anonId: string): void {
    for (const [key, pending] of this.pendingTalkAgain.entries()) {
      if (pending.anonA === anonId || pending.anonB === anonId) {
        clearTimeout(pending.timer);
        this.pendingTalkAgain.delete(key);
      }
    }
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
          connectedAt: existing?.connectedAt || Date.now(),
          lastPartnerPeerId: existing?.lastPartnerPeerId || null,
          lastMatchEndedAt: existing?.lastMatchEndedAt || 0,
          lastNextAt: existing?.lastNextAt || 0,
        };

        this.sessions.set(socket.id, session);
        this.addAnonMapping(session.anonId, socket.id);
        recordVisit(session.anonId);
        updateOnlinePeak(this.getStats().onlineUsers);

        socket.emit('stats:update', this.getStats());
        socket.emit('site:config', getPublicSiteConfig());
        this.sendFriendPresenceTo(session);
        this.notifyFriendsOfPresence(session.anonId);
      },
    );

    socket.on('chat:resume', (payload: { roomId?: string }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !payload?.roomId) {
        socket.emit('chat:resume_failed');
        return;
      }

      const roomId = String(payload.roomId);
      const room = this.rooms.get(roomId);
      if (!room) {
        socket.emit('chat:resume_failed');
        return;
      }

      // Identify which side of the room belongs to this tab (peerId survives refresh)
      let slot: 'A' | 'B' | null = null;
      if (room.peerInfoA.peerId === session.peerId) slot = 'A';
      else if (room.peerInfoB.peerId === session.peerId) slot = 'B';

      // Fallback for same-device reloads where peerId changed: only claim a slot
      // whose previous socket is no longer connected.
      if (!slot) {
        if (room.peerInfoA.anonId === session.anonId && !this.isSocketConnected(room.peerA)) {
          slot = 'A';
        } else if (
          room.peerInfoB.anonId === session.anonId &&
          !this.isSocketConnected(room.peerB)
        ) {
          slot = 'B';
        }
      }

      if (!slot) {
        socket.emit('chat:resume_failed');
        return;
      }

      const oldSocketId = slot === 'A' ? room.peerA : room.peerB;
      const timerKey = `${roomId}:${slot}`;
      const pendingTimer = this.disconnectTimers.get(timerKey);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        this.disconnectTimers.delete(timerKey);
      }

      const oldSession = this.sessions.get(oldSocketId);
      if (oldSession) {
        for (const f of oldSession.friendIds) session.friendIds.add(f);
        for (const b of oldSession.blockedIds) session.blockedIds.add(b);
        this.removeAnonMapping(oldSession.anonId, oldSocketId);
        this.sessions.delete(oldSocketId);
        clearRateLimit(oldSocketId);
      }
      if (room.friendRequests.has(oldSocketId)) {
        room.friendRequests.delete(oldSocketId);
        room.friendRequests.add(socket.id);
      }

      if (slot === 'A') {
        room.peerA = socket.id;
      } else {
        room.peerB = socket.id;
      }
      session.roomId = roomId;

      if (oldSocketId !== socket.id) {
        const staleSocket = this.getLiveSocket(oldSocketId);
        if (staleSocket) {
          staleSocket.disconnect(true);
        }
      }

      const partnerInfo = slot === 'A' ? room.peerInfoB : room.peerInfoA;
      const resumed: ChatResumedPayload = {
        matchInfo: {
          roomId,
          partnerPeerId: partnerInfo.peerId,
          partnerAnonId: partnerInfo.anonId,
          sharedInterests: room.sharedInterests,
          partnerMood: partnerInfo.mood,
          partnerLanguage: partnerInfo.language,
          isFriendMatch: room.isFriendMatch,
          icebreakerSuggestion: room.icebreaker,
        },
        messages: room.messages,
        unlockState: this.computeUnlockState(room, session.peerId),
      };

      socket.emit('chat:resumed', resumed);
      this.sendFriendPresenceTo(session);
      this.notifyFriendsOfPresence(session.anonId);
      this.broadcastStats();
    });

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

      if (isBanned(session.anonId)) {
        socket.emit('chat:error', {
          message: 'Your anonymous session is temporarily suspended for violating safety rules.',
        });
        socket.emit('chat:ended', { reason: 'reported' });
        return;
      }

      if (getSiteConfig().maintenanceMode) {
        socket.emit('chat:error', {
          message: 'Site is briefly in maintenance mode. Please try again shortly.',
        });
        return;
      }

      if (session.roomId) {
        this.endRoom(session.roomId, socket.id, 'you_left', false);
      }

      this.cancelPendingTalkAgainFor(session.anonId);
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
      recordMessage();
      this.broadcastFriendUnlockState(room);
    });

    socket.on('chat:seen', (payload?: { messageIds?: string[] }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      const targetIds = Array.isArray(payload?.messageIds) ? new Set(payload.messageIds) : null;
      const seenAt = Date.now();
      const updatedIds: string[] = [];

      for (const m of room.messages) {
        if (m.fromPeerId !== session.peerId && !m.seenAt) {
          if (!targetIds || targetIds.has(m.id)) {
            m.seenAt = seenAt;
            updatedIds.push(m.id);
          }
        }
      }

      if (updatedIds.length > 0) {
        this.emitToRoom(room, 'chat:messages_seen', {
          messageIds: updatedIds,
          seenAt,
        });
      }
    });

    socket.on('chat:typing', (payload: { isTyping: boolean }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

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

      // One reaction per user per message: tapping the same emoji removes it,
      // tapping a different emoji replaces their previous reaction.
      const alreadyOnTarget = (msg.reactions[payload.emoji] || []).includes(session.peerId);

      for (const [emojiKey, list] of Object.entries(msg.reactions)) {
        const filtered = list.filter((p) => p !== session.peerId);
        if (filtered.length === 0) {
          delete msg.reactions[emojiKey];
        } else {
          msg.reactions[emojiKey] = filtered;
        }
      }

      if (!alreadyOnTarget) {
        msg.reactions[payload.emoji] = [...(msg.reactions[payload.emoji] || []), session.peerId];
      }

      this.emitToRoom(room, 'chat:message_update', msg);
    });

    socket.on('chat:card', (payload: { kind: 'icebreaker' | 'would_you_rather' | 'truth_or_dare' }) => {
      const session = this.sessions.get(socket.id);
      if (!session || !session.roomId) return;
      const room = this.rooms.get(session.roomId);
      if (!room) return;

      if (!getSiteConfig().features.promptCards) {
        socket.emit('chat:error', { message: 'Prompt cards are temporarily disabled.' });
        return;
      }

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

      const now = Date.now();
      if (now - session.lastNextAt < 1000) return;
      session.lastNextAt = now;

      if (session.roomId) {
        this.endRoom(session.roomId, socket.id, 'you_left', false);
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
        if (partnerSession) {
          const { report } = recordModerationReport({
            roomId: room.id,
            reporterAnonId: session.anonId,
            reportedAnonId: partnerSession.anonId,
            reason: payload?.reason || 'other',
            details: payload?.details,
            roomMessages: room.messages,
          });
          this.onReportCallback?.(report);
          if (payload?.alsoBlock) {
            session.blockedIds.add(partnerSession.anonId);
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

      if (!getSiteConfig().features.friendRequests) {
        socket.emit('chat:error', { message: 'Friend requests are temporarily disabled.' });
        return;
      }

      const unlock = this.computeUnlockState(room, session.peerId);
      if (!unlock.unlocked) return;

      room.friendRequests.add(socket.id);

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

      if (!getSiteConfig().features.friendRequests) {
        socket.emit('invite:status', {
          inviteId: '',
          status: 'unavailable',
          message: 'Friend invites are temporarily disabled.',
        });
        return;
      }

      if (!session.friendIds.has(targetAnonId)) {
        socket.emit('invite:status', {
          inviteId: '',
          status: 'unavailable',
          message: 'You can only invite friends.',
        });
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

      let targetSession: UserSession | undefined;
      for (const sid of targetSockets) {
        const cand = this.sessions.get(sid);
        if (cand && !cand.blockedIds.has(session.anonId)) {
          targetSession = cand;
          if (!cand.roomId) break;
        }
      }

      if (!targetSession || !targetSession.friendIds.has(session.anonId)) {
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

      this.removeFromQueue(sender.socketId);
      this.removeFromQueue(session.socketId);
      if (sender.roomId) this.endRoom(sender.roomId, sender.socketId, 'you_left', false);
      if (session.roomId) this.endRoom(session.roomId, session.socketId, 'you_left', false);

      this.io.to(sender.socketId).emit('invite:status', {
        inviteId: invite.id,
        status: 'accepted',
      });

      this.createPairRoom(sender, session, [], true);
      this.broadcastStats();
    });

    socket.on('chat:talk_again', () => {
      const session = this.sessions.get(socket.id);
      if (!session) return;
      this.handleTalkAgain(session);
    });

    socket.on('disconnect', () => {
      const session = this.sessions.get(socket.id);
      clearRateLimit(socket.id);
      this.removeFromQueue(socket.id);

      if (session) {
        if (session.roomId && this.rooms.has(session.roomId)) {
          // Keep the room alive briefly so a refreshed tab can resume its chat
          this.scheduleDisconnectCleanup(session.roomId, socket.id);
        } else {
          this.cleanupSession(socket.id);
        }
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
    const regionPref = prefs?.regionPref === 'bd' ? 'bd' : 'worldwide';
    return { languagePref, mood, interests, regionPref };
  }

  private handleTalkAgain(requester: UserSession): void {
    const notify = (status: 'waiting' | 'matched' | 'unavailable' | 'expired'): void => {
      this.io.to(requester.socketId).emit('chat:talk_again_status', { status });
    };

    if (!getSiteConfig().features.talkAgain || requester.roomId) {
      notify('unavailable');
      return;
    }

    const now = Date.now();
    let pending: PendingTalkAgain | undefined;
    for (const entry of this.pendingTalkAgain.values()) {
      if (
        entry.expiresAt > now &&
        (entry.anonA === requester.anonId || entry.anonB === requester.anonId)
      ) {
        pending = entry;
        break;
      }
    }

    if (!pending) {
      notify('unavailable');
      return;
    }

    const isA = pending.anonA === requester.anonId;
    const partnerAnonId = isA ? pending.anonB : pending.anonA;
    pending.requested.add(requester.anonId);

    if (pending.requested.has(partnerAnonId)) {
      const partnerSession = this.findAvailableSession(partnerAnonId);
      if (!partnerSession || partnerSession.roomId) {
        clearTimeout(pending.timer);
        this.pendingTalkAgain.delete(pending.key);
        notify('unavailable');
        return;
      }

      clearTimeout(pending.timer);
      this.pendingTalkAgain.delete(pending.key);
      this.removeFromQueue(requester.socketId);
      this.removeFromQueue(partnerSession.socketId);

      requester.queuePrefs = isA ? pending.prefsA : pending.prefsB;
      partnerSession.queuePrefs = isA ? pending.prefsB : pending.prefsA;

      this.io.to(requester.socketId).emit('chat:talk_again_status', { status: 'matched' });
      this.io.to(partnerSession.socketId).emit('chat:talk_again_status', { status: 'matched' });
      this.createPairRoom(
        requester,
        partnerSession,
        pending.sharedInterests,
        pending.isFriendMatch,
      );
      this.broadcastStats();
      return;
    }

    notify('waiting');
    const partnerSession = this.findAvailableSession(partnerAnonId);
    if (partnerSession && !partnerSession.roomId) {
      this.io
        .to(partnerSession.socketId)
        .emit('chat:talk_again_invite', { expiresAt: pending.expiresAt });
    }
  }

  private findAvailableSession(anonId: string): UserSession | undefined {
    const sockets = this.socketsByAnon.get(anonId);
    if (!sockets) return undefined;
    let fallback: UserSession | undefined;
    for (const sid of sockets) {
      const session = this.sessions.get(sid);
      if (!session) continue;
      if (!session.roomId) return session;
      fallback = fallback || session;
    }
    return fallback;
  }

  private emitTalkAgainStatusToAnon(
    anonId: string,
    status: 'waiting' | 'matched' | 'unavailable' | 'expired',
  ): void {
    const sockets = this.socketsByAnon.get(anonId);
    if (!sockets) return;
    for (const sid of sockets) {
      const session = this.sessions.get(sid);
      if (session && !session.roomId) {
        this.io.to(sid).emit('chat:talk_again_status', { status });
      }
    }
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

  private broadcastQueuePositions(): void {
    if (this.queue.length === 0) return;
    this.queue.forEach((socketId, index) => {
      const session = this.sessions.get(socketId);
      if (!session || !session.queuePrefs) return;
      this.io.to(socketId).emit('queue:waiting', {
        position: index + 1,
        quietZone: isInQuietZone(session.anonId),
      });
    });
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

        if (a.anonId === b.anonId && !(a.isLocalDev && b.isLocalDev)) {
          continue;
        }
        if (a.peerId === b.peerId) continue;

        if (a.blockedIds.has(b.anonId) || b.blockedIds.has(a.anonId)) continue;

        const bQuiet = isInQuietZone(b.anonId);
        if (aQuiet !== bQuiet) continue;

        // "Only Bangladesh" users only match other "Only Bangladesh" users.
        const regionA = a.queuePrefs.regionPref === 'bd' ? 'bd' : 'worldwide';
        const regionB = b.queuePrefs.regionPref === 'bd' ? 'bd' : 'worldwide';
        if ((regionA === 'bd') !== (regionB === 'bd')) continue;

        const langA = a.queuePrefs.languagePref;
        const langB = b.queuePrefs.languagePref;
        const langCompatible = langA === 'any' || langB === 'any' || langA === langB;
        if (!langCompatible && aWaitedMs < 12000) continue;

        const justEndedTogether =
          a.lastPartnerPeerId === b.peerId &&
          now - a.lastMatchEndedAt < 5000 &&
          this.queue.length > 2;
        if (justEndedTogether) continue;

        const interestMatching = getSiteConfig().features.interestMatching;
        const interestsA = interestMatching ? a.queuePrefs.interests : [];
        const interestsB = interestMatching ? b.queuePrefs.interests : [];
        const shared = this.computeSharedInterests(interestsA, interestsB);
        const sameMood = a.queuePrefs.mood === b.queuePrefs.mood ? 1 : 0;

        const bWaitedMs = now - b.queueJoinedAt;
        const eitherHasInterests = interestsA.length > 0 && interestsB.length > 0;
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
    const prefsA: MatchPreferences =
      a.queuePrefs || { languagePref: 'any', mood: 'chill', interests: [], regionPref: 'worldwide' };
    const prefsB: MatchPreferences =
      b.queuePrefs || { languagePref: 'any', mood: 'chill', interests: [], regionPref: 'worldwide' };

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
      peerInfoA: {
        peerId: a.peerId,
        anonId: a.anonId,
        mood: prefsA.mood,
        language: prefsA.languagePref,
      },
      peerInfoB: {
        peerId: b.peerId,
        anonId: b.anonId,
        mood: prefsB.mood,
        language: prefsB.languagePref,
      },
      prefsA,
      prefsB,
      icebreaker: pickIcebreaker(effectiveLang),
      isFriendMatch,
      sharedInterests,
      languagePref: effectiveLang,
      createdAt: Date.now(),
      messages: [],
      msgCountByPeerId: new Map(),
      friendRequests: new Set(),
      becameFriends: isFriendMatch,
    };

    a.roomId = roomId;
    b.roomId = roomId;
    a.queuePrefs = null;
    b.queuePrefs = null;
    this.cancelPendingTalkAgainFor(a.anonId);
    this.cancelPendingTalkAgainFor(b.anonId);
    this.rooms.set(roomId, room);
    recordChatStarted();

    const icebreaker = room.icebreaker;

    const payloadA: MatchFoundPayload = {
      roomId,
      partnerPeerId: b.peerId,
      partnerAnonId: b.anonId,
      sharedInterests,
      partnerMood: prefsB.mood,
      partnerLanguage: prefsB.languagePref,
      isFriendMatch,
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
      icebreakerSuggestion: icebreaker,
    };

    this.io.to(a.socketId).emit('match:found', payloadA);
    this.io.to(b.socketId).emit('match:found', payloadB);
    this.broadcastFriendUnlockState(room);

    this.notifyFriendsOfPresence(a.anonId);
    this.notifyFriendsOfPresence(b.anonId);
  }

  private endRoom(
    roomId: string,
    initiatorSocketId: string,
    reason: 'you_left' | 'reported' | 'disconnected',
    notifyInitiator = true,
  ): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    // Clear any pending "temporary disconnect" timers for this room
    for (const slot of ['A', 'B'] as const) {
      const key = `${roomId}:${slot}`;
      const timer = this.disconnectTimers.get(key);
      if (timer) {
        clearTimeout(timer);
        this.disconnectTimers.delete(key);
      }
    }

    const sessionA = this.sessions.get(room.peerA);
    const sessionB = this.sessions.get(room.peerB);

    const now = Date.now();
    const ghostSocketIds: string[] = [];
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

    room.messages.length = 0;
    this.rooms.delete(roomId);
    recordChatCompleted(now - room.createdAt);

    // Give both sides a 60-second window to mutually tap "Talk Again".
    if (reason !== 'reported' && reason !== 'disconnected' && getSiteConfig().features.talkAgain) {
      const anonA = room.peerInfoA.anonId;
      const anonB = room.peerInfoB.anonId;
      if (anonA && anonB && anonA !== anonB) {
        this.cancelPendingTalkAgainFor(anonA);
        this.cancelPendingTalkAgainFor(anonB);
        const key = [anonA, anonB].sort().join('|');
        const expiresAt = now + TALK_AGAIN_WINDOW_MS;
        const timer = setTimeout(() => {
          this.pendingTalkAgain.delete(key);
          this.emitTalkAgainStatusToAnon(anonA, 'expired');
          this.emitTalkAgainStatusToAnon(anonB, 'expired');
        }, TALK_AGAIN_WINDOW_MS);
        timer.unref?.();
        this.pendingTalkAgain.set(key, {
          key,
          anonA,
          anonB,
          prefsA: room.prefsA,
          prefsB: room.prefsB,
          sharedInterests: room.sharedInterests,
          isFriendMatch: room.isFriendMatch,
          requested: new Set(),
          expiresAt,
          timer,
        });
      }
    }

    if (sessionA) {
      const isInitiator = sessionA.socketId === initiatorSocketId;
      if (notifyInitiator || !isInitiator) {
        const msgReason = isInitiator
          ? reason
          : reason === 'disconnected'
            ? 'disconnected'
            : 'partner_left';
        this.io.to(sessionA.socketId).emit('chat:ended', { reason: msgReason });
      }
      this.notifyFriendsOfPresence(sessionA.anonId);
    }
    if (sessionB) {
      const isInitiator = sessionB.socketId === initiatorSocketId;
      if (notifyInitiator || !isInitiator) {
        const msgReason = isInitiator
          ? reason
          : reason === 'disconnected'
            ? 'disconnected'
            : 'partner_left';
        this.io.to(sessionB.socketId).emit('chat:ended', { reason: msgReason });
      }
      this.notifyFriendsOfPresence(sessionB.anonId);
    }

    // Remove any ghost sessions left behind by a temporarily disconnected peer
    if (sessionA && !this.isSocketConnected(sessionA.socketId)) ghostSocketIds.push(sessionA.socketId);
    if (sessionB && !this.isSocketConnected(sessionB.socketId)) ghostSocketIds.push(sessionB.socketId);
    for (const sid of ghostSocketIds) {
      this.cleanupSession(sid);
    }
  }

  private getLiveSocket(socketId: string): Socket | undefined {
    const ns = this.io.sockets as unknown as { sockets?: Map<string, Socket> } | undefined;
    return ns?.sockets?.get(socketId);
  }

  private isSocketConnected(socketId: string): boolean {
    const ns = this.io.sockets as unknown as { sockets?: Map<string, Socket> } | undefined;
    // Test harnesses have no socket registry - assume connected there.
    if (!ns?.sockets) return true;
    return ns.sockets.has(socketId);
  }

  private cleanupSession(socketId: string): void {
    const session = this.sessions.get(socketId);
    if (!session) return;
    session.roomId = null;
    this.removeAnonMapping(session.anonId, socketId);
    this.sessions.delete(socketId);
    clearRateLimit(socketId);
    this.notifyFriendsOfPresence(session.anonId);
  }

  private scheduleDisconnectCleanup(roomId: string, socketId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) {
      this.cleanupSession(socketId);
      return;
    }
    const slot: 'A' | 'B' | null =
      room.peerA === socketId ? 'A' : room.peerB === socketId ? 'B' : null;
    if (!slot) {
      this.cleanupSession(socketId);
      return;
    }

    const key = `${roomId}:${slot}`;
    const existing = this.disconnectTimers.get(key);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      this.disconnectTimers.delete(key);
      const currentRoom = this.rooms.get(roomId);
      const stillBound =
        currentRoom &&
        (slot === 'A' ? currentRoom.peerA === socketId : currentRoom.peerB === socketId);
      if (currentRoom && stillBound) {
        this.endRoom(roomId, socketId, 'disconnected');
      }
      this.cleanupSession(socketId);
      this.broadcastStats();
    }, this.disconnectGraceMs);

    this.disconnectTimers.set(key, timer);
  }

  private getPartnerSocketId(room: ChatRoom, socketId: string): string {
    return room.peerA === socketId ? room.peerB : room.peerA;
  }

  private getPartnerSession(room: ChatRoom, socketId: string): UserSession | undefined {
    const partnerId = this.getPartnerSocketId(room, socketId);
    return this.sessions.get(partnerId);
  }

  private emitToRoom(room: ChatRoom, event: string, payload: unknown): void {
    this.io.to(room.peerA).emit(event, payload);
    this.io.to(room.peerB).emit(event, payload);
  }

  private computeUnlockState(room: ChatRoom, myPeerId: string): FriendUnlockState {
    const myMessages = room.msgCountByPeerId.get(myPeerId) || 0;
    let partnerMessages = 0;
    for (const [pid, count] of room.msgCountByPeerId.entries()) {
      if (pid !== myPeerId) partnerMessages += count;
    }
    const totalMessages = myMessages + partnerMessages;
    const unlocked =
      room.isFriendMatch || (totalMessages >= 10 && myMessages >= 3 && partnerMessages >= 3);

    const mySocketId =
      this.sessions.get(room.peerA)?.peerId === myPeerId ? room.peerA : room.peerB;
    const partnerSocketId = mySocketId === room.peerA ? room.peerB : room.peerA;

    return {
      totalMessages,
      myMessages,
      partnerMessages,
      unlocked,
      iRequested: room.friendRequests.has(mySocketId),
      partnerRequested: room.friendRequests.has(partnerSocketId),
      becameFriends: room.becameFriends,
    };
  }

  private broadcastFriendUnlockState(room: ChatRoom): void {
    const sA = this.sessions.get(room.peerA);
    if (sA) {
      this.io.to(sA.socketId).emit('friend:unlock_state', this.computeUnlockState(room, sA.peerId));
    }
    const sB = this.sessions.get(room.peerB);
    if (sB) {
      this.io.to(sB.socketId).emit('friend:unlock_state', this.computeUnlockState(room, sB.peerId));
    }
  }

  private getAnonPresence(anonId: string): FriendPresenceStatus {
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
