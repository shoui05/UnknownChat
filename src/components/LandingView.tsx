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
  ShieldCheck,
  Sparkles,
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

  // STEP 1: Zero-scroll clean Hero screen
  if (step === 'welcome') {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-4 text-center sm:px-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{copy.tagline}</span>
          <span className="text-slate-600">•</span>
          <span className="font-mono-code font-semibold text-white">
            {stats.onlineUsers} {copy.onlineNow}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl sm:leading-[1.1]">
          {copy.heroTitle}
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300/90 sm:text-base">
          {copy.heroSub}
        </p>

        {/* Primary CTA immediately above the fold */}
        <div className="mt-7 flex w-full max-w-xs flex-col items-center gap-3 sm:max-w-sm">
          <button
            type="button"
            onClick={() => onChangeStep('setup')}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r px-6 py-3.5 text-base font-extrabold shadow-xl transition active:scale-[0.98] ${themeStyle.accentBtn}`}
          >
            <span>{copy.startChatting}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* Compact inline trust pills */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {copy.trustPills.map((label, idx) => {
            const Icon = idx === 0 ? Sparkles : idx === 1 ? Lock : ShieldCheck;
            return (
              <div
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-slate-300 sm:text-xs"
              >
                <Icon className={`h-3.5 w-3.5 ${themeStyle.accentText}`} />
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      </main>
    );
  }

  // STEP 2: Focused Preferences & 18+ Gate before matching
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-3 py-4 sm:px-5">
      <div className="w-full rounded-3xl border border-white/12 bg-slate-900/75 p-4 shadow-2xl backdrop-blur-2xl sm:p-6">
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
            <h2 className="text-sm font-bold text-white sm:text-base">{copy.step2Title}</h2>
            <p className="text-[11px] text-slate-400">{copy.step2Sub}</p>
          </div>
        </div>

        {/* Language Preference */}
        <div className="mt-4">
          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Globe2 className="h-3.5 w-3.5" />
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
                  className={`min-h-[40px] rounded-xl border px-2 py-2 text-center text-xs font-semibold transition ${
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
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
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
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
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
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${themeStyle.accentSoft}`}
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
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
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
                    className={`flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.12]"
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
            <span className="text-xs leading-relaxed text-slate-300">
              {copy.ageConfirmLabel}{' '}
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGuidelines();
                }}
                className="underline decoration-slate-500 underline-offset-2 hover:text-white"
              >
                Safety Rules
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
          className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 py-3 text-sm font-extrabold shadow-lg transition active:scale-[0.98] ${themeStyle.accentBtn}`}
        >
          <span>{copy.findStranger}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </main>
  );
};
