import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Flame,
  Palette,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  FriendEntry,
  FriendPresenceMap,
  LiveStats,
  ThemeId,
  UiLanguage,
} from '../../shared/types';
import { THEME_CONFIG, getCopy } from '../lib/i18n';

interface HeaderProps {
  stats: LiveStats;
  connected: boolean;
  uiLang: UiLanguage;
  onToggleUiLang: () => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  privacyBlur: boolean;
  onTogglePrivacyBlur: () => void;
  friends: FriendEntry[];
  presence: FriendPresenceMap;
  onOpenFriends: () => void;
  onOpenGuidelines: () => void;
  onGoHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  stats,
  connected,
  uiLang,
  onToggleUiLang,
  theme,
  onChangeTheme,
  soundEnabled,
  onToggleSound,
  privacyBlur,
  onTogglePrivacyBlur,
  friends,
  presence,
  onOpenFriends,
  onOpenGuidelines,
  onGoHome,
}) => {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];

  const onlineFriendsCount = friends.filter(
    (f) => presence[f.anonId] === 'online' || presence[f.anonId] === 'in_chat',
  ).length;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-slate-950/65 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-5 sm:py-2.5">
        {/* Brand */}
        <button
          onClick={onGoHome}
          className="group flex min-w-0 items-center gap-2 text-left focus:outline-none sm:gap-2.5"
          title="UnknownChat BD"
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] shadow-inner transition group-hover:scale-105 sm:h-9 sm:w-9">
            <Flame className={`h-4 w-4 sm:h-5 sm:w-5 ${themeStyle.accentText}`} />
            <span
              className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-slate-950 ${
                connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <span className="truncate text-sm font-extrabold tracking-tight text-white sm:text-lg">
                UnknownChat
              </span>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-1 py-0.5 font-mono-code text-[9px] font-semibold uppercase tracking-wider text-emerald-300 sm:px-1.5 sm:text-[10px]">
                BD
              </span>
            </div>
            <div className="hidden items-center gap-2 text-[11px] text-slate-400 sm:flex">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono-code font-medium text-slate-200">
                  {stats.onlineUsers}
                </span>{' '}
                {copy.onlineNow}
              </span>
              <span className="text-slate-600">•</span>
              <span>
                <span className="font-mono-code font-medium text-slate-300">
                  {stats.activeChats}
                </span>{' '}
                {copy.inChat}
              </span>
            </div>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Mobile live counter pill */}
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-300 sm:hidden">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono-code font-semibold">{stats.onlineUsers}</span>
          </div>

          {/* Language Switch */}
          <button
            onClick={onToggleUiLang}
            className="h-8 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/[0.08] sm:px-2.5 sm:text-xs"
            title="Switch UI Language (English / বাংলা)"
          >
            {uiLang === 'en' ? 'বাংলা' : 'EN'}
          </button>

          {/* Theme Picker */}
          <div className="relative">
            <button
              onClick={() => setThemeMenuOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
              title="Change Theme"
            >
              <Palette className="h-4 w-4" />
            </button>
            {themeMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setThemeMenuOpen(false)}
                />
                <div className="absolute right-0 z-40 mt-2 w-44 rounded-xl border border-white/12 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  {(Object.keys(THEME_CONFIG) as ThemeId[]).map((tid) => {
                    const t = THEME_CONFIG[tid];
                    const active = theme === tid;
                    return (
                      <button
                        key={tid}
                        onClick={() => {
                          onChangeTheme(tid);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                          active
                            ? 'bg-white/12 text-white'
                            : 'text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{uiLang === 'bn' ? t.nameBn : t.name}</span>
                        {active && <span className={`h-2 w-2 rounded-full bg-current ${t.accentText}`} />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Sound toggle */}
          <button
            onClick={onToggleSound}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white sm:flex"
            title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>

          {/* Privacy Blur Shield */}
          <button
            onClick={onTogglePrivacyBlur}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition ${
              privacyBlur
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/[0.08]'
            }`}
            title={privacyBlur ? copy.privacyShieldOn : copy.privacyShieldOff}
          >
            {privacyBlur ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">
              {privacyBlur ? 'Blurred' : 'Shield'}
            </span>
          </button>

          {/* Safety Rules */}
          <button
            onClick={onOpenGuidelines}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white sm:flex"
            title="Safety & Privacy"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>

          {/* Friends Drawer */}
          <button
            onClick={onOpenFriends}
            className="relative flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-xs font-semibold text-slate-100 transition hover:border-white/25 hover:bg-white/[0.1]"
            title={copy.friendsTitle}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{friends.length}</span>
            {onlineFriendsCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 font-mono-code text-[10px] font-bold text-slate-950">
                {onlineFriendsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
