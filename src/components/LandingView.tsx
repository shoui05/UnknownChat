import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Globe2,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';
import {
  PRESET_INTERESTS,
  type LiveStats,
  type MatchPreferences,
  type ThemeId,
  type UiLanguage,
} from '../../shared/types';

interface LandingViewProps {
  step: 'welcome' | 'setup';
  onChangeStep: (step: 'welcome' | 'setup') => void;
  stats: LiveStats;
  prefs: MatchPreferences;
  onChangePrefs: (prefs: MatchPreferences) => void;
  ageConfirmed: boolean;
  onToggleAgeConfirmed: (ok: boolean) => void;
  onStartChat: () => void;
  onOpenGuidelines: () => void;
  uiLang: UiLanguage;
  theme: ThemeId;
}

export const LandingView: React.FC<LandingViewProps> = ({
  step,
  onChangeStep,
  stats,
  prefs,
  onChangePrefs,
  ageConfirmed,
  onToggleAgeConfirmed,
  onStartChat,
  onOpenGuidelines,
  uiLang,
  theme,
}) => {
  const [customTag, setCustomTag] = useState('');
  const [ageError, setAgeError] = useState(false);
  const [showInterests, setShowInterests] = useState(false);

  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];

  const toggleInterest = (tag: string) => {
    const exists = prefs.interests.some((t) => t.toLowerCase() === tag.toLowerCase());
    if (exists) {
      onChangePrefs({
        ...prefs,
        interests: prefs.interests.filter((t) => t.toLowerCase() !== tag.toLowerCase()),
      });
    } else if (prefs.interests.length < 6) {
      onChangePrefs({
        ...prefs,
        interests: [...prefs.interests, tag],
      });
    }
  };

  const addCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customTag.trim().slice(0, 22);
    if (!cleaned) return;
    if (
      !prefs.interests.some((t) => t.toLowerCase() === cleaned.toLowerCase()) &&
      prefs.interests.length < 6
    ) {
      onChangePrefs({
        ...prefs,
        interests: [...prefs.interests, cleaned],
      });
    }
    setCustomTag('');
  };

  const handleFindStranger = () => {
    if (!ageConfirmed) {
      setAgeError(true);
      return;
    }
    setAgeError(false);
    onStartChat();
  };

  // STEP 1: Brand-led landing with its own asymmetric layout and atmosphere.
  if (step === 'welcome') {
    return (
      <>
        <main className="relative flex w-full flex-1 flex-col overflow-hidden px-4 py-6 sm:px-6 sm:py-8">
          {/* Abstract constellation brand logo - original design, no copied motifs */}
          <BrandLogo className="h-12 w-12 drop-shadow-[0_8px_24px_rgba(16,185,129,0.2)]" />

          <div className="welcome-orbit pointer-events-none absolute -right-28 top-1/2 h-[28rem] w-[28rem] -translate-y-1/2 rounded-full border border-emerald-300/[0.08]" />
          <div className="welcome-orbit welcome-orbit-delayed pointer-events-none absolute -right-16 top-1/2 h-[21rem] w-[21rem] -translate-y-1/2 rounded-full border border-teal-200/[0.07]" />
          <div className="relative m-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1fr_390px] lg:gap-16">
            <section className="animate-fade-up max-w-2xl text-center lg:text-left">
              <div className="flex items-center justify-center gap-3 lg:justify-start">
                <div className="text-left">
                  <p className="text-base font-extrabold tracking-tight text-white">UnknownChat</p>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-300/70">Bangladesh</p>
                </div>
              </div>
              <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[0.06] px-3.5 py-1.5 text-xs font-semibold text-emerald-200/90">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                </span>
                {stats.onlineUsers.toLocaleString()} {copy.onlineNow}
              </p>
              <h1 className="mt-5 text-balance text-[2.5rem] font-extrabold leading-[1.06] tracking-[-0.045em] text-white sm:text-5xl lg:text-[3.7rem]">
                {copy.heroTitle}
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg lg:mx-0">
                {copy.heroSub}
              </p>
              <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-3 text-sm font-medium text-slate-300 lg:justify-start">
                {copy.heroChecks.map((label) => (
                  <li key={label} className="inline-flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-300" strokeWidth={2.5} />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
              {/* Safety rules prominently displayed as check items in welcome step */}
              <div className="mt-8 space-y-2 text-sm text-slate-300 lg:text-left">
                {copy.safetyRulesLabel.split('·').map((rule, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                    <span className="flex-1">{rule}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="animate-fade-up relative mx-auto w-full max-w-[390px] lg:mx-0" style={{ animationDelay: '100ms' }}>
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-emerald-400/[0.12] via-transparent to-cyan-400/[0.08] blur-2xl" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-slate-900/75 p-6 shadow-[0_28px_100px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300">
                    <Lock className="h-3.5 w-3.5 text-emerald-300" /> {copy.zeroHistoryBadge}
                  </span>
                  <span className="font-mono-code text-xs text-slate-600">01 / 02</span>
                </div>
                <div className="mt-7 flex items-center gap-3">
                  <div className="flex -space-x-2">
                    <span className="h-9 w-9 rounded-full border-2 border-slate-900 bg-gradient-to-br from-emerald-300 to-teal-600" />
                    <span className="h-9 w-9 rounded-full border-2 border-slate-900 bg-gradient-to-br from-cyan-200 to-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{copy.chatIntroLine}</p>
                    <p className="mt-0.5 text-xs text-slate-500">No account. Just a conversation.</p>
                  </div>
                </div>
                <p className="mt-6 border-l-2 border-emerald-300/50 pl-3 text-sm leading-relaxed text-slate-400">
                  {copy.privacyNote}
                </p>
                <button
                  type="button"
                  onClick={() => onChangeStep('setup')}
                  className={`group mt-7 flex min-h-[54px] w-full items-center justify-between rounded-2xl bg-gradient-to-r px-5 text-base font-extrabold shadow-lg transition hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
                >
                  <span>{copy.startChatting}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10">
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              </div>
              <p className="mt-4 text-center text-xs text-slate-600">{copy.footerHow}</p>
            </section>
          </div>
        </main>

        {/* Step 2: Matching preferences only - full safety guidance in modal */}
        <main className="flex w-full flex-1 flex-col px-4 py-5 sm:px-6">
          <div className="animate-fade-up m-auto w-full max-w-[460px]">
            {/* Heading */}
            <div className="mb-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeStep('welcome')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95"
                title={copy.backBtn}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {copy.beforeStart}
              </h2>
            </div>

            {/* Who do you want to meet */}
            <section className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
              <p className="text-sm font-bold text-slate-200">{copy.whoMeet}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(['any', 'bn', 'en'] as const).map((lang) => {
                  const langMap: Record<
                    string,
                    { icon: string; labelKey: 'langAny' | 'langBn' | 'langEn' }
                  > = {
                    any: { icon: '🌍', labelKey: 'langAny' },
                    bn: { icon: '🇧🇩', labelKey: 'langBn' },
                    en: { icon: '🇬🇧', labelKey: 'langEn' },
                  };
                  const opt = langMap[lang];
                  const selected = prefs.languagePref === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onChangePrefs({ ...prefs, languagePref: lang })}
                      className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold transition active:scale-[0.98] ${
                        selected
                          ? themeStyle.accentSoft
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>{opt.icon}</span>
                      <span className="truncate">{copy[opt.labelKey]}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Match by interests (collapsible) */}
            <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setShowInterests((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-base">
                    ✨
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-200">
                      {copy.matchInterests}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {prefs.interests.length > 0
                        ? prefs.interests.map((t) => `#${t}`).join('  ')
                        : copy.matchInterestsSub}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      prefs.interests.length > 0
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {prefs.interests.length > 0 ? `${prefs.interests.length}/6` : copy.addBtn}
                  </span>
                  {showInterests ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </span>
              </button>

              {showInterests && (
                <div className="animate-fade-in border-t border-white/[0.06] p-3">
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_INTERESTS.map((tag) => {
                      const active = prefs.interests.some(
                        (t) => t.toLowerCase() === tag.toLowerCase(),
                      );
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleInterest(tag)}
                          className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                            active
                              ? themeStyle.accentSoft
                              : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {tag}
                        </button>
                      );
                    })}
                    {prefs.interests
                      .filter(
                        (t) =>
                          !PRESET_INTERESTS.some((p) => p.toLowerCase() === t.toLowerCase()),
                      )
                      .map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleInterest(tag)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${themeStyle.accentSoft}`}
                        >
                          <span>{tag}</span>
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                  </div>

                  {prefs.interests.length < 6 && (
                    <form onSubmit={addCustomTag} className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={customTag}
                        onChange={(e) => setCustomTag(e.target.value)}
                        placeholder={copy.addCustomTag}
                        maxLength={22}
                        className={`flex min-h-[42px] flex-1 rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
                      />
                      <button
                        type="submit"
                        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-200 transition:hover:bg-white/[0.12] active:scale-95"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

              {/* Vibe */}
              <section className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-200">
                  <Globe2 className="h-4 w-4 text-slate-400" />
                  <span>{copy.vibeLabel}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {MOODS.map((m) => {
                    const selected = prefs.mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangePrefs({ ...prefs, mood: m.id })}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition active:scale-[0.98] ${
                          selected
                            ? themeStyle.accentSoft
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{m.emoji}</span>
                        <span>{uiLang === 'bn' ? m.bn : m.en}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 18+ Consent */}
              <button
                type="button"
                onClick={() => {
                  const next = !ageConfirmed;
                  onToggleAgeConfirmed(next);
                  if (next) setAgeError(false);
                }}
                className={`mt-3 flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                  ageError
                    ? 'border-rose-500/60 bg-rose-500/10'
                  : ageConfirmed
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-white/[0.08] bg-slate-900/60 hover:border-white/20'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition ${
                    ageConfirmed
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : 'border-slate-500 bg-transparent'
                }`}
                >
                  {ageConfirmed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <span className="text-sm leading-relaxed text-slate-300">
                  {copy.ageConfirmLabel}{' '}
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenGuidelines();
                    }}
                    className="underline decoration-slate-500 underline-offset-2 hover:text-white"
                  >
                    {copy.safetyRulesLabel}
                  </span>
                </span>
              </button>
              {ageError && (
                <p className="mt-1.5 px-1 text-xs font-medium text-rose-400">{copy.ageMustConfirm}</p>
              )}

              {/* Connect CTA */}
              <button
                type="button"
                onClick={handleFindStranger}
                className={`mt-3 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r px-5 py-3 text-base font-extrabold shadow-xl transition:hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
              >
                <span>{copy.findStranger}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </main>
        </>
      )
  }

  // STEP 2: Matching preferences only. Full safety guidance lives in the safety modal.
  return (
    <main className="flex w-full flex-1 flex-col px-4 py-5 sm:px-6">
      <div className="animate-fade-up m-auto w-full max-w-[460px]">
        {/* Heading */}
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChangeStep('welcome')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95"
            title={copy.backBtn}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            {copy.beforeStart}
          </h2>
        </div>

        {/* Who do you want to meet */}
        <section className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
          <p className="text-sm font-bold text-slate-200">{copy.whoMeet}</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {(['any', 'bn', 'en'] as const).map((lang) => {
              const langMap: Record<
                string,
                { icon: string; labelKey: 'langAny' | 'langBn' | 'langEn' }
              > = {
                any: { icon: '🌍', labelKey: 'langAny' },
                bn: { icon: '🇧🇩', labelKey: 'langBn' },
                en: { icon: '🇬🇧', labelKey: 'langEn' },
              };
              const opt = langMap[lang];
              const selected = prefs.languagePref === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, languagePref: lang })}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold transition active:scale-[0.98] ${
                    selected
                      ? themeStyle.accentSoft
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{opt.icon}</span>
                  <span className="truncate">{copy[opt.labelKey]}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Match by interests (collapsible) */}
        <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.02]">
          <button
            type="button"
            onClick={() => setShowInterests((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-base">
                ✨
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-200">
                  {copy.matchInterests}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {prefs.interests.length > 0
                    ? prefs.interests.map((t) => `#${t}`).join('  ')
                    : copy.matchInterestsSub}
                </span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  prefs.interests.length > 0
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-white/10 text-slate-200'
                }`}
              >
                {prefs.interests.length > 0 ? `${prefs.interests.length}/6` : copy.addBtn}
              </span>
              {showInterests ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </span>
          </button>

          {showInterests && (
            <div className="animate-fade-in border-t border-white/[0.06] p-3">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_INTERESTS.map((tag) => {
                  const active = prefs.interests.some(
                    (t) => t.toLowerCase() === tag.toLowerCase(),
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                        active
                          ? themeStyle.accentSoft
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {tag}
                    </button>
                  );
                })}
                {prefs.interests
                  .filter(
                    (t) =>
                      !PRESET_INTERESTS.some((p) => p.toLowerCase() === t.toLowerCase()),
                  )
                  .map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${themeStyle.accentSoft}`}
                    >
                      <span>{tag}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
              </div>

              {prefs.interests.length < 6 && (
                <form onSubmit={addCustomTag} className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    placeholder={copy.addCustomTag}
                    maxLength={22}
                    className={`flex min-h-[42px] flex-1 rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
                  />
                  <button
                    type="submit"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-200 transition:hover:bg-white/[0.12] active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

          {/* Vibe */}
          <section className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-200">
              <Globe2 className="h-4 w-4 text-slate-400" />
              <span>{copy.vibeLabel}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {MOODS.map((m) => {
                const selected = prefs.mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangePrefs({ ...prefs, mood: m.id })}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition active:scale-[0.98] ${
                      selected
                        ? themeStyle.accentSoft
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{uiLang === 'bn' ? m.bn : m.en}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 18+ Consent */}
          <button
            type="button"
            onClick={() => {
              const next = !ageConfirmed;
              onToggleAgeConfirmed(next);
              if (next) setAgeError(false);
            }}
            className={`mt-3 flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
              ageError
                ? 'border-rose-500/60 bg-rose-500/10'
                : ageConfirmed
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-white/[0.08] bg-slate-900/60 hover:border-white/20'
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition ${
                ageConfirmed
                  ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                  : 'border-slate-500 bg-transparent'
            }`}
          >
            {ageConfirmed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
          <span className="text-sm leading-relaxed text-slate-300">
            {copy.ageConfirmLabel}{' '}
            <span
              onClick={(e) => {
                e.stopPropagation();
                onOpenGuidelines();
              }}
              className="underline decoration-slate-500 underline-offset-2 hover:text-white"
            >
              {copy.safetyRulesLabel}
            </span>
          </span>
        </button>
        {ageError && (
          <p className="mt-1.5 px-1 text-xs font-medium text-rose-400">{copy.ageMustConfirm}</p>
        )}

        {/* Connect CTA */}
        <button
          type="button"
          onClick={handleFindStranger}
          className={`mt-3 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r px-5 py-3 text-base font-extrabold shadow-xl transition:hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
        >
          <span>{copy.findStranger}</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </main>
  );
};