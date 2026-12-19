import type { FriendEntry, MatchPreferences, ThemeId, UiLanguage } from '../../shared/types';

const KEYS = {
  ANON_ID: 'uc_anon_id_v1',
  PEER_ID: 'uc_tab_peer_id_v1',
  FRIENDS: 'uc_friends_v1',
  BLOCKED: 'uc_blocked_v1',
  PREFS: 'uc_prefs_v1',
  THEME: 'uc_theme_v1',
  UI_LANG: 'uc_ui_lang_v1',
  SOUND: 'uc_sound_v1',
  AGE_OK: 'uc_age_confirmed_v1',
  ACTIVE_ROOM: 'uc_active_room_v1',
};

function randomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateAnonId(): string {
  let id = localStorage.getItem(KEYS.ANON_ID);
  if (!id) {
    id = randomId('anon');
    localStorage.setItem(KEYS.ANON_ID, id);
  }
  return id;
}

export function getOrCreatePeerId(): string {
  let id = sessionStorage.getItem(KEYS.PEER_ID);
  if (!id) {
    id = randomId('peer');
    sessionStorage.setItem(KEYS.PEER_ID, id);
  }
  return id;
}

export function loadFriends(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.FRIENDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFriends(friends: FriendEntry[]): void {
  localStorage.setItem(KEYS.FRIENDS, JSON.stringify(friends));
}

export function loadBlockedIds(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.BLOCKED);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBlockedIds(ids: string[]): void {
  localStorage.setItem(KEYS.BLOCKED, JSON.stringify(ids));
}

export function loadPreferences(): MatchPreferences {
  const defaults: MatchPreferences = {
    languagePref: 'any',
    mood: 'chill',
    interests: ['Adda', 'Late Night'],
    regionPref: 'worldwide',
  };
  try {
    const raw = localStorage.getItem(KEYS.PREFS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      languagePref: parsed.languagePref || 'any',
      mood: parsed.mood || 'chill',
      interests: Array.isArray(parsed.interests) ? parsed.interests : [],
      regionPref: parsed.regionPref === 'bd' ? 'bd' : 'worldwide',
    };
  } catch {
    return defaults;
  }
}

export function savePreferences(prefs: MatchPreferences): void {
  localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
}

export function loadTheme(): ThemeId {
  const t = localStorage.getItem(KEYS.THEME) as ThemeId | null;
  if (t && ['midnight', 'emerald', 'chai', 'neon'].includes(t)) return t;
  return 'midnight';
}

export function saveTheme(theme: ThemeId): void {
  localStorage.setItem(KEYS.THEME, theme);
}

export function loadUiLanguage(): UiLanguage {
  const l = localStorage.getItem(KEYS.UI_LANG);
  return l === 'bn' ? 'bn' : 'en';
}

export function saveUiLanguage(lang: UiLanguage): void {
  localStorage.setItem(KEYS.UI_LANG, lang);
}

export function loadSoundEnabled(): boolean {
  const s = localStorage.getItem(KEYS.SOUND);
  return s !== 'false';
}

export function saveSoundEnabled(enabled: boolean): void {
  localStorage.setItem(KEYS.SOUND, String(enabled));
}

export function loadAgeConfirmed(): boolean {
  return localStorage.getItem(KEYS.AGE_OK) === 'true';
}

export function saveAgeConfirmed(ok: boolean): void {
  localStorage.setItem(KEYS.AGE_OK, String(ok));
}

export function loadActiveRoomId(): string | null {
  try {
    return sessionStorage.getItem(KEYS.ACTIVE_ROOM);
  } catch {
    return null;
  }
}

export function saveActiveRoomId(roomId: string): void {
  try {
    sessionStorage.setItem(KEYS.ACTIVE_ROOM, roomId);
  } catch {
    // storage unavailable (private mode) - resume simply won't work
  }
}

export function clearActiveRoomId(): void {
  try {
    sessionStorage.removeItem(KEYS.ACTIVE_ROOM);
  } catch {
    // ignore
  }
}
