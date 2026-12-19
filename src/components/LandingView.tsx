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
import {
  PRESET_INTERESTS,
  type ChatLanguagePref,
  type LiveStats,
  type MatchPreferences,
  type ThemeId,
  type UiLanguage,
} from '../../shared/types';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';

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

  // STEP 1: Minimal, centered hero card (reference-style)
  if (step === 'welcome') {
    return (
      <main className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6">
        <div className="m-auto flex w-full max-w-[420px] flex-col">
          <div className="animate-fade-up rounded-[28px] border border-white/[0.08] bg-slate-900/60 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-7">
            {/* Brand lockup */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center gap-2">
                <span className="relative flex h-6 w-9 items-center">
                  <span className="absolute left-0 h-5 w-5 rounded-full bg-emerald-500 ring-2 ring-slate-900" />
                  <span className="absolute left-3.5 h-5 w-5 rounded-full bg-rose-500 ring-2 ring-slate-900" />
                </span>
                <span className="text-sm font-bold tracking-wide text-slate-200">
                  UnknownChat <span className="font-medium text-slate-500">BD</span>
                </span>
              </div>
            </div>

            <h1 className="mt-5 text-balance text-[2rem] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[2.4rem]">
              {copy.heroTitle}
            </h1>

            <p className="mx-auto mt-3 max-w-[340px] text-sm font-medium leading-relaxed text-slate-400 sm:text-base">
              {copy.heroSub}
            </p>

            {/* Live online count */}
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <strong className="font-mono-code font-extrabold text-white">
                {stats.onlineUsers.toLocaleString()}
              </strong>
              <span className="text-slate-400">{copy.onlineNow}</span>
            </div>

            {/* Two-part primary CTA */}
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onChangeStep('setup')}
                className={`group relative flex h-[54px] flex-1 items-center justify-center overflow-hidden rounded-full bg-gradient-to-r px-5 text-base font-extrabold shadow-xl transition hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
              >
                <span className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-md" />
                <span className="relative">{copy.startChatting}</span>
              </button>
              <button
                type="button"
                aria-label={copy.startChatting}
                onClick={() => onChangeStep('setup')}
                className={`group flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full bg-gradient-to-r shadow-xl transition hover:brightness-110 active:scale-95 ${themeStyle.accentBtn}`}
              >
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            {/* Zero-history badge */}
            <div className="mt-5 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
                <Lock className="h-3.5 w-3.5" />
                {copy.zeroHistoryBadge}
              </span>
            </div>

            {/* Quick trust checks */}
            <ul className="mt-3.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-300 sm:text-sm">
              {copy.heroChecks.map((label) => (
                <li key={label} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={3} />
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <p className="mx-auto mt-4 max-w-[360px] text-xs leading-relaxed text-slate-500">
              {copy.privacyNote}
            </p>
          </div>

          {/* Footer links */}
          <div className="mt-5 flex items-center justify-center gap-4 text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={onOpenGuidelines}
              className="transition hover:text-slate-200"
            >
              {copy.footerRules}
            </button>
            <span className="text-slate-700">·</span>
            <button
              type="button"
              onClick={onOpenGuidelines}
              className="transition hover:text-slate-200"
            >
              {copy.footerHow}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // STEP 2: "Before you start" — compact rules, who to meet, vibe, consent
  const rules = [
    { tag: copy.ruleAgeTag, text: copy.ruleAgeText },
    { tag: copy.ruleRespectTag, text: copy.ruleRespectText },
    { tag: copy.ruleCleanTag, text: copy.ruleCleanText },
    { tag: copy.rulePrivateTag, text: copy.rulePrivateText },
    { tag: copy.ruleReportTag, text: copy.ruleReportText },
  ];

  const languageOptions: Array<{ id: ChatLanguagePref; icon: string; label: string }> = [
    { id: 'any', icon: '🌍', label: copy.langAny },
    { id: 'bn', icon: '🇧🇩', label: copy.langBn },
    { id: 'en', icon: '🇬🇧', label: copy.langEn },
  ];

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

        {/* Quick rules */}
        <section className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
          <ul className="space-y-2">
            {rules.map((r) => (
              <li key={r.tag} className="flex items-start gap-2.5 text-sm leading-snug">
                <span className="mt-0.5 w-[72px] shrink-0 text-[11px] font-bold uppercase tracking-wide text-emerald-400">
                  {r.tag}
                </span>
                <span className="text-slate-300">{r.text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-white/[0.06] pt-3 text-xs leading-relaxed text-slate-500">
            {copy.rulesNote}
          </p>
        </section>

        {/* Who do you want to meet */}
        <section className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur-xl sm:p-4">
          <p className="text-sm font-bold text-slate-200">{copy.whoMeet}</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {languageOptions.map((opt) => {
              const selected = prefs.languagePref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, languagePref: opt.id })}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold transition active:scale-[0.98] ${
                    selected
                      ? themeStyle.accentSoft
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{opt.icon}</span>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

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
                      className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-200 transition hover:bg-white/[0.12] active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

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
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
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
          className={`mt-3 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r px-5 py-3 text-base font-extrabold shadow-xl transition hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
        >
          <span>{copy.findStranger}</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </main>
  );
};
