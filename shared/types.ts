export type ChatLanguagePref = 'any' | 'bn' | 'en';
export type UiLanguage = 'en' | 'bn';
export type MoodId = 'chill' | 'deep' | 'funny' | 'vent' | 'debate';
export type ThemeId = 'midnight' | 'emerald' | 'chai' | 'neon';
export type RegionPref = 'worldwide' | 'bd';
export type ReportReason = 'spam' | 'harassment' | 'explicit' | 'underage' | 'other';
export type FriendPresenceStatus = 'online' | 'in_chat' | 'offline';

export interface MatchPreferences {
  languagePref: ChatLanguagePref;
  mood: MoodId;
  interests: string[];
  /** 'bd' only matches other 'bd' users; 'worldwide' matches anyone. */
  regionPref?: RegionPref;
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

export interface FeatureToggles {
  interestMatching: boolean;
  friendRequests: boolean;
  promptCards: boolean;
  talkAgain: boolean;
  adsEnabled: boolean;
}

export type TalkAgainStatus = 'idle' | 'waiting' | 'matched' | 'unavailable' | 'expired';

export interface TalkAgainStatusPayload {
  status: TalkAgainStatus;
}

export interface TalkAgainInvitePayload {
  expiresAt: number;
}

export interface AdSlot {
  id: string;
  title: string;
  description: string;
  url: string;
  cta: string;
  enabled: boolean;
}

export interface SiteControlConfig {
  maintenanceMode: boolean;
  announcement: string;
  features: FeatureToggles;
  ads: AdSlot[];
}

export interface DailyAnalyticsBucket {
  date: string; // YYYY-MM-DD
  newUsers: number;
  activeUsers: number;
  chatsStarted: number;
  chatsCompleted: number;
  messagesSent: number;
  reports: number;
}

export interface AnalyticsSnapshot {
  totals: {
    uniqueUsers: number;
    chatsStarted: number;
    chatsCompleted: number;
    messagesSent: number;
    reportsTotal: number;
    reportsUnresolved: number;
  };
  today: DailyAnalyticsBucket;
  daily: DailyAnalyticsBucket[];
  engagement: {
    completionRate: number;
    avgMessagesPerChat: number;
    avgChatDurationSec: number;
    avgDailyActiveUsers: number;
  };
  live: LiveStats & { peakOnlineToday: number };
}

export interface ApiErrorEntry {
  id: string;
  timestamp: number;
  method: string;
  path: string;
  status: number;
  message: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  actor: string;
  role: 'owner' | 'moderator' | 'system';
  action: string;
  target: string;
  detail: string;
}

export interface SystemSnapshot {
  health: {
    status: 'operational' | 'degraded';
    uptimeSeconds: number;
    memoryRssMb: number;
    memoryHeapUsedMb: number;
    cpuCount: number;
    loadAverage1m: number;
    nodeVersion: string;
    platform: string;
    database: {
      mode: 'in-memory';
      status: string;
      note: string;
    };
  };
  requests: {
    total: number;
    errors: number;
    errorRate: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
  };
  errors: ApiErrorEntry[];
  auditLogs: AuditLogEntry[];
}

export interface AdminActiveUser {
  anonId: string;
  state: 'waiting' | 'chatting' | 'idle';
  connectedAt: number;
  socketCount: number;
}

export type AdminRole = 'owner' | 'moderator';

export interface AdminPermissions {
  canModerate: boolean;
  canManageSettings: boolean;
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
  analytics: AnalyticsSnapshot;
  system: SystemSnapshot;
  activeUsers: AdminActiveUser[];
  role: AdminRole;
  permissions: AdminPermissions;
}
