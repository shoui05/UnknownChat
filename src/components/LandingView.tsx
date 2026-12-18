import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Globe2,
  Lock,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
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
import { BrandLogo } from './BrandLogo';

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

  // STEP 1: Premium hero screen (scrolls only if a very small screen needs it)
  if (step === 'welcome') {
    const steps = [
      {
        title: copy.howStep1Title,
        desc: copy.howStep1Desc,
        icon: Sparkles,
        color: 'text-emerald-400',
      },
      {
        title: copy.howStep2Title,
        desc: copy.howStep2Desc,
        icon: Zap,
        color: 'text-cyan-400',
      },
      {
        title: copy.howStep3Title,
        desc: copy.howStep3Desc,
        icon: MessageCircle,
        color: 'text-amber-400',
      },
    ];

    return (
      <main className="flex w-full flex-1 flex-col px-4 py-5 sm:px-6">
        <div className="m-auto flex w-full max-w-3xl flex-col items-center text-center">
          <BrandLogo className="animate-float-soft mb-4 h-16 w-16 drop-shadow-[0_10px_30px_rgba(16,185,129,0.35)] sm:h-20 sm:w-20" />

          <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-slate-300 backdrop-blur-md sm:text-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{copy.tagline}</span>
            <span className="text-slate-600">•</span>
            <span className="font-mono-code font-semibold text-white">
              {stats.onlineUsers} {copy.onlineNow}
            </span>
          </div>

          <h1 className="animate-fade-up anim-delay-1 mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-5xl">
            {copy.heroTitle}
          </h1>

          <p className="animate-fade-up anim-delay-2 mt-3 max-w-lg text-sm leading-relaxed text-slate-300/90 sm:text-base">
            {copy.heroSub}
          </p>

          {/* Primary CTA immediately above the fold */}
          <div className="animate-fade-up anim-delay-3 mt-6 flex w-full max-w-[280px] flex-col items-center gap-3 sm:max-w-xs">
            <button
              type="button"
              onClick={() => onChangeStep('setup')}
              className={`group relative flex min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r px-6 py-3.5 text-base font-extrabold shadow-xl transition hover:brightness-110 active:scale-[0.98] ${themeStyle.accentBtn}`}
            >
              <span className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-md" />
              <span className="relative">{copy.startChatting}</span>
              <ArrowRight className="relative h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          {/* Compact inline trust pills */}
          <div className="animate-fade-up anim-delay-4 mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            {copy.trustPills.map((label, idx) => {
              const Icon = idx === 0 ? Sparkles : idx === 1 ? Lock : ShieldCheck;
              return (
                <div
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300"
                >
                  <Icon className={`h-3.5 w-3.5 ${themeStyle.accentText}`} />
                  <span>{label}</span>
                </div>
              );
            })}
          </div>

          {/* How it works */}
          <div className="animate-fade-up anim-delay-5 mt-7 w-full">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
              {copy.howItWorksTitle}
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 text-left sm:grid-cols-3 sm:gap-2.5">
              {steps.map((s, idx) => (
                <div
                  key={s.title}
                  className={`animate-fade-up anim-delay-${idx + 3} flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 transition hover:border-white/20 hover:bg-white/[0.06]`}
                >
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05]">
                    <s.icon className={`h-4 w-4 ${s.color}`} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-800 font-mono-code text-[10px] font-bold text-slate-200">
                      {idx + 1}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-white">{s.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-slate-400">
                      {s.desc}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  // STEP 2: Focused Preferences & 18+ Gate before matching
  return (
    <main className="flex w-full flex-1 flex-col px-3 py-4 sm:px-5">
      <div className="animate-fade-up m-auto w-full max-w-xl rounded-3xl border border-white/12 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-2xl sm:p-6">
        {/* Step header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <button
            type="button"
            onClick={() => onChangeStep('welcome')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.1] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{copy.backBtn}</span>
          </button>
          <div className="text-right">
            <h2 className="text-base font-bold text-white sm:text-lg">{copy.step2Title}</h2>
            <p className="text-xs text-slate-400">{copy.step2Sub}</p>
          </div>
        </div>

        {/* Language Preference */}
        <div className="mt-4">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Globe2 className="h-4 w-4" />
            {copy.pickLang}
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'any', label: copy.langAny },
                { id: 'bn', label: copy.langBn },
                { id: 'en', label: copy.langEn },
              ] as Array<{ id: ChatLanguagePref; label: string }>
            ).map((opt) => {
              const selected = prefs.languagePref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, languagePref: opt.id })}
                  className={`min-h-[42px] rounded-xl border px-2 py-2 text-center text-sm font-semibold transition ${
                    selected
                      ? `${themeStyle.accentSoft}`
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mood Picker */}
        <div className="mt-4">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {copy.pickMood}
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5 sm:gap-2">
            {MOODS.map((m) => {
              const selected = prefs.mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangePrefs({ ...prefs, mood: m.id })}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold transition ${
                    selected
                      ? `${themeStyle.accentSoft}`
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{uiLang === 'bn' ? m.bn : m.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Interests Section (keeps setup screen compact on phones) */}
        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3">
          <button
            type="button"
            onClick={() => setShowInterests((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {copy.pickInterests}
              </span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono-code text-[10px] text-slate-300">
                {prefs.interests.length}/6
              </span>
            </div>
            {showInterests ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {/* Selected tags preview when collapsed */}
          {!showInterests && prefs.interests.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {prefs.interests.map((tag) => (
                <span
                  key={tag}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium ${themeStyle.accentSoft}`}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {showInterests && (
            <div className="mt-3">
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
                          ? `${themeStyle.accentSoft}`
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
                    className={`flex min-h-[42px] flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
                  />
                  <button
                    type="submit"
                    className="flex min-h-[42px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] px-3.5 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.12]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* 18+ Confirmation */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => {
              const next = !ageConfirmed;
              onToggleAgeConfirmed(next);
              if (next) setAgeError(false);
            }}
            className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition ${
              ageError
                ? 'border-rose-500/60 bg-rose-500/10'
                : ageConfirmed
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20'
            }`}
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                ageConfirmed
                  ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                  : 'border-slate-500 bg-transparent'
              }`}
            >
              {ageConfirmed && <Check className="h-3 w-3 stroke-[3]" />}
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
            <p className="mt-1.5 text-xs font-medium text-rose-400">
              {copy.ageMustConfirm}
            </p>
          )}
        </div>

        {/* Connect CTA */}
        <button
          type="button"
          onClick={handleFindStranger}
          className={`mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 py-3 text-base font-extrabold shadow-lg transition active:scale-[0.98] ${themeStyle.accentBtn}`}
        >
          <span>{copy.findStranger}</span>
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </main>
  );
};
