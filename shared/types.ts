export type ChatLanguagePref = 'any' | 'bn' | 'en';
export type UiLanguage = 'en' | 'bn';
export type MoodId = 'chill' | 'deep' | 'funny' | 'vent' | 'debate';
export type ThemeId = 'midnight' | 'emerald' | 'chai' | 'neon';
export type ReportReason = 'spam' | 'harassment' | 'explicit' | 'underage' | 'other';
export type FriendPresenceStatus = 'online' | 'in_chat' | 'offline';

export interface MatchPreferences {
  languagePref: ChatLanguagePref;
  mood: MoodId;
  interests: string[];
}

export interface ReplyReference {
  id: string;
  text: string;
  fromSelf: boolean;
}

export interface WireMessage {
  id: string;
  fromPeerId: string;
  fromAnonId: string;
  text: string;
  timestamp: number;
  seenAt?: number;
  replyTo?: {
    id: string;
    text: string;
    fromPeerId: string;
  };
  reactions: Record<string, string[]>; // emoji -> list of peerIds
  card?: {
    type: 'icebreaker' | 'would_you_rather' | 'truth_or_dare';
    title: string;
    options?: string[];
    votes?: Record<number, string[]>; // optionIndex -> list of peerIds
  };
}

export interface MatchFoundPayload {
  roomId: string;
  partnerPeerId: string;
  partnerAnonId: string;
  sharedInterests: string[];
  partnerMood: MoodId;
  partnerLanguage: ChatLanguagePref;
  isFriendMatch: boolean;
  icebreakerSuggestion: string;
}

export interface ChatResumedPayload {
  matchInfo: MatchFoundPayload;
  messages: WireMessage[];
  unlockState: FriendUnlockState;
}

export interface FriendEntry {
  anonId: string;
  nickname: string;
  addedAt: number;
  sharedInterests: string[];
}

export interface FriendPresenceMap {
  [anonId: string]: FriendPresenceStatus;
}

export interface LiveStats {
  onlineUsers: number;
  activeChats: number;
  waitingInQueue: number;
}

export interface FriendUnlockState {
  totalMessages: number;
  myMessages: number;
  partnerMessages: number;
  unlocked: boolean;
  iRequested: boolean;
  partnerRequested: boolean;
  becameFriends: boolean;
}

export interface IncomingInvite {
  inviteId: string;
  fromAnonId: string;
  expiresAt: number;
}

export const PRESET_INTERESTS = [
  'Adda',
  'Late Night',
  'Music',
  'Cricket',
  'Tech & Coding',
  'University',
  'Movies & Anime',
  'Gaming',
  'Books & Poetry',
  'Memes',
  'Travel',
  'Food & Chai',
] as const;

export const REACTION_EMOJIS = ['❤️', '😂', '🔥', '😮', '👍', '😢'] as const;

export interface ModerationReportSummary {
  id: string;
  roomId: string;
  reporterAnonId: string;
  reportedAnonId: string;
  reason: ReportReason;
  details?: string;
  createdAt: number;
  resolved: boolean;
  last50Messages: Array<{
    fromAnonId: string;
    text: string;
    timestamp: number;
  }>;
}

export interface SiteControlConfig {
  maintenanceMode: boolean;
  announcement: string;
}

export interface AdminMetricSample {
  t: number;
  online: number;
  activeChats: number;
  waiting: number;
}

export interface AdminRoomSummary {
  id: string;
  createdAt: number;
  messageCount: number;
  isFriendMatch: boolean;
  language: ChatLanguagePref;
  peerAnonIds: [string, string];
}

export interface AdminAuditEntry {
  id: string;
  at: number;
  action: string;
  detail: string;
}

export interface AdminSystemInfo {
  uptimeSec: number;
  memoryMb: number;
  nodeVersion: string;
  totalMessages: number;
  messagesLastMinute: number;
}

export interface AdminDashboardSnapshot {
  stats: LiveStats;
  moderation: {
    activeReports: number;
    unresolvedReports: number;
    quietZoneActiveCount: number;
    bannedCount: number;
  };
  config: SiteControlConfig;
  reports: ModerationReportSummary[];
  flaggedUsers: Array<{
    anonId: string;
    violations: number;
    reportsReceived: number;
    quietZoneUntil: number;
    bannedUntil: number;
  }>;
  rooms: AdminRoomSummary[];
  metrics: AdminMetricSample[];
  auditLog: AdminAuditEntry[];
  system: AdminSystemInfo;
}
