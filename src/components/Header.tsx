import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette, ShieldCheck, Users, Volume2, VolumeX } from 'lucide-react';
import type {
  FriendEntry,
  FriendPresenceMap,
  LiveStats,
  ThemeId,
  UiLanguage,
} from '../../shared/types';
import { THEME_CONFIG, getCopy } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  stats: LiveStats;
  connected: boolean;
  uiLang: UiLanguage;
  onToggleUiLang: () => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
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
  friends,
  presence,
  onOpenFriends,
  onOpenGuidelines,
  onGoHome,
}) => {
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const copy = getCopy(uiLang);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const handle = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setThemeMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setThemeMenuOpen(false);
    document.addEventListener('mousedown', handle);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handle);
      document.removeEventListener('keydown', onKey);
    };
  }, [themeMenuOpen]);

  const onlineFriendsCount = friends.filter(
    (f) => presence[f.anonId] === 'online' || presence[f.anonId] === 'in_chat',
  ).length;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#06070e]/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2.5 sm:gap-3 sm:px-6">
        {/* Brand */}
        <button
          onClick={onGoHome}
          className="group flex min-w-0 items-center gap-2 text-left focus:outline-none sm:gap-2.5"
          title="UnknownChat BD"
        >
          <div className="relative h-9 w-9 shrink-0 transition group-hover:scale-105 sm:h-10 sm:w-10">
            <BrandLogo className="h-full w-full drop-shadow-[0_6px_16px_rgba(52,227,176,0.3)]" />
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#06070e] ${
                connected ? 'bg-mint-400' : 'bg-amber-400 animate-pulse'
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="uc-display truncate text-[15px] font-bold tracking-tight text-white sm:text-lg">
                UnknownChat
              </span>
              <span className="hidden rounded-md border border-mint-400/25 bg-mint-400/10 px-1.5 py-0.5 font-mono-code text-[10px] font-semibold uppercase tracking-wider text-mint-300 sm:inline-block">
                BD
              </span>
            </div>
            <div className="hidden items-center gap-2 text-[11px] text-slate-400 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-mint-400 animate-pulse" />
                <span className="font-mono-code font-medium text-slate-200">{stats.onlineUsers}</span>{' '}
                {copy.onlineNow}
              </span>
              <span className="text-slate-600">·</span>
              <span>
                <span className="font-mono-code font-medium text-slate-300">{stats.activeChats}</span>{' '}
                {copy.inChat}
              </span>
            </div>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            onClick={onToggleUiLang}
            className="flex h-9 items-center rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-200 transition hover:border-mint-400/30 hover:bg-mint-400/10 hover:text-mint-200 active:scale-95 sm:px-3 sm:text-[13px]"
            title="Switch UI Language (English / বাংলা)"
          >
            {uiLang === 'en' ? 'বাংলা' : 'EN'}
          </button>

          {/* Theme Picker */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setThemeMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-mint-400/30 hover:bg-mint-400/10 hover:text-mint-200 active:scale-95"
              title="Change Theme"
            >
              <Palette className="h-[18px] w-[18px]" />
            </button>
            {themeMenuOpen && (
              <div
                role="menu"
                className="animate-pop-in absolute right-0 z-40 mt-2 w-52 origin-top-right rounded-2xl border border-white/10 bg-[#0b0e1a]/95 p-1.5 shadow-2xl backdrop-blur-xl"
              >
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Theme
                </p>
                {(Object.keys(THEME_CONFIG) as ThemeId[]).map((tid) => {
                  const t = THEME_CONFIG[tid];
                  const active = theme === tid;
                  return (
                    <button
                      key={tid}
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onChangeTheme(tid);
                        setThemeMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                        active
                          ? 'bg-white/[0.08] text-white'
                          : 'text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <span>{uiLang === 'bn' ? t.nameBn : t.name}</span>
                      {active && <Check className={`h-4 w-4 ${t.accentText}`} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sound toggle */}
          <button
            onClick={onToggleSound}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-mint-400/30 hover:bg-mint-400/10 hover:text-mint-200 active:scale-95 sm:flex"
            title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
          >
            {soundEnabled ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px] text-slate-500" />}
          </button>

          {/* Safety Rules */}
          <button
            onClick={onOpenGuidelines}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-mint-400/30 hover:bg-mint-400/10 hover:text-mint-200 active:scale-95"
            title="Safety & Privacy"
            aria-label="Safety & Privacy"
          >
            <ShieldCheck className="h-[18px] w-[18px]" />
          </button>

          {/* Friends Drawer */}
          <button
            onClick={onOpenFriends}
            className="relative flex h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 text-xs font-semibold text-slate-100 transition hover:border-mint-400/30 hover:bg-mint-400/10 active:scale-95 sm:px-3 sm:text-[13px]"
            title={copy.friendsTitle}
          >
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">{friends.length}</span>
            {onlineFriendsCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-mint-400 px-1 font-mono-code text-[10px] font-bold text-[#03130f]">
                {onlineFriendsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
