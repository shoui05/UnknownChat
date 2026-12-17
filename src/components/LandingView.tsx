import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Globe2,
  Lock,
  Plus,
  Shield,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  PRESET_INTERESTS,
  type ChatLanguagePref,
  type MatchPreferences,
  type ThemeId,
  type UiLanguage,
} from '../../shared/types';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';

interface LandingViewProps {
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

  const handleStart = () => {
    if (!ageConfirmed) {
      setAgeError(true);
      return;
    }
    setAgeError(false);
    onStartChat();
  };

  const badgeIcons = [Zap, Lock, Shield, Users];

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left Hero Column */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur-md">
            <Sparkles className={`h-3.5 w-3.5 ${themeStyle.accentText}`} />
            <span>{copy.tagline}</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
            {copy.heroTitle}
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300/90 sm:text-base">
            {copy.heroSub}
          </p>

          {/* Feature Grid */}
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {copy.privacyBadges.map((item, idx) => {
              const Icon = badgeIcons[idx];
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5 backdrop-blur-sm transition hover:border-white/15 hover:bg-white/[0.05]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-lg border ${themeStyle.accentSoft}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white sm:text-sm">{item.title}</h3>
                      <p className="text-[11px] leading-snug text-slate-400">{item.desc}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Match Setup Card */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-white/12 bg-slate-900/65 p-5 shadow-2xl backdrop-blur-2xl sm:p-6">
            {/* Mood Selection */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {copy.pickMood}
              </label>
              <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MOODS.map((m) => {
                  const selected = prefs.mood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangePrefs({ ...prefs, mood: m.id })}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selected
                          ? `${themeStyle.accentSoft} shadow-sm`
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="text-base">{m.emoji}</span>
                      <span className="truncate">{uiLang === 'bn' ? m.bn : m.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat Language Preference */}
            <div className="mt-5">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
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
                      className={`rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition ${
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

            {/* Interests Picker */}
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {copy.pickInterests}
                </label>
                <span className="font-mono-code text-[11px] text-slate-400">
                  {prefs.interests.length}/6
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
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

                {/* Custom user-added tags */}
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

              {/* Add custom interest input */}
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

            {/* 18+ Confirmation */}
            <div className="mt-5">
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

            {/* Start Chat CTA */}
            <button
              type="button"
              onClick={handleStart}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-5 py-3.5 text-sm font-extrabold shadow-lg transition active:scale-[0.99] ${themeStyle.accentBtn}`}
            >
              <span>{copy.startChatting}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
