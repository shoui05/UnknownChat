import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe2,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  PRESET_INTERESTS,
  type AdSlot,
  type ChatLanguagePref,
  type LiveStats,
  type MatchPreferences,
  type RegionPref,
  type ThemeId,
  type UiLanguage,
} from '../../shared/types';
import { MOODS, THEME_CONFIG, getCopy } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'dark' | 'light' | 'auto';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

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
  onOpenLegal?: (section: 'safety' | 'terms' | 'privacy') => void;
  ads?: AdSlot[];
  uiLang: UiLanguage;
  theme: ThemeId;
}

const TURNSTILE_KEY =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_TURNSTILE_SITE_KEY || '';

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
  onOpenLegal,
  ads = [],
  uiLang,
  theme,
}) => {
  const [customTag, setCustomTag] = useState('');
  const [ageError, setAgeError] = useState(false);
  const [showInterests, setShowInterests] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaVerifying, setCaptchaVerifying] = useState(false);
  const [captchaError, setCaptchaError] = useState(false);
  const [pulseHistory, setPulseHistory] = useState<number[]>([stats.onlineUsers]);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetRef = useRef<string | null>(null);
  const ageSectionRef = useRef<HTMLDivElement | null>(null);
  const captchaSectionRef = useRef<HTMLDivElement | null>(null);

  const copy = getCopy(uiLang);
  const themeStyle = THEME_CONFIG[theme];
  const regionPref: RegionPref = prefs.regionPref === 'bd' ? 'bd' : 'worldwide';
  const activeAd = ads.find((ad) => ad.enabled);

  // Keep a real short history of observed online counts for the live sparkline.
  useEffect(() => {
    setPulseHistory((prev) => {
      const next = [...prev, stats.onlineUsers];
      return next.length > 28 ? next.slice(next.length - 28) : next;
    });
  }, [stats.onlineUsers]);

  // Optional real Cloudflare Turnstile widget when a site key is configured.
  useEffect(() => {
    if (step !== 'setup' || !TURNSTILE_KEY) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      if (turnstileWidgetRef.current) return;
      try {
        turnstileWidgetRef.current = window.turnstile.render(turnstileRef.current, {
          sitekey: TURNSTILE_KEY,
          theme: 'dark',
          callback: () => {
            setCaptchaVerified(true);
            setCaptchaError(false);
          },
          'expired-callback': () => setCaptchaVerified(false),
          'error-callback': () => {
            setCaptchaVerified(false);
            setCaptchaError(true);
          },
        });
      } catch {
        setCaptchaError(true);
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-uc-turnstile="true"]',
      );
      if (existing) {
        existing.addEventListener('load', renderWidget);
      } else {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.ucTurnstile = 'true';
        script.addEventListener('load', renderWidget);
        script.addEventListener('error', () => setCaptchaError(true));
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [step]);

  const openLegal = (section: 'safety' | 'terms' | 'privacy') => {
    if (onOpenLegal) onOpenLegal(section);
    else onOpenGuidelines();
  };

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

  const handleHumanTap = () => {
    if (captchaVerified || captchaVerifying) return;
    setCaptchaVerifying(true);
    setCaptchaError(false);
    window.setTimeout(() => {
      setCaptchaVerifying(false);
      setCaptchaVerified(true);
    }, 650);
  };

  const handleFindStranger = () => {
    let ok = true;
    if (!ageConfirmed) {
      setAgeError(true);
      ok = false;
      ageSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      setAgeError(false);
    }
    if (!captchaVerified) {
      setCaptchaError(true);
      ok = false;
      if (ageConfirmed) {
        captchaSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    if (!ok) return;
    onStartChat();
  };

  const sparkline = useMemo(() => {
    const series = pulseHistory.length > 1 ? pulseHistory : [stats.onlineUsers, stats.onlineUsers];
    const max = Math.max(...series, 1);
    const min = Math.min(...series);
    const range = Math.max(max - min, 1);
    const points = series.map((value, idx) => {
      const x = (idx / (series.length - 1)) * 200;
      const y = 50 - ((value - min) / range) * 38;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: points.join(' '),
      area: `0,56 ${points.join(' ')} 200,56`,
    };
  }, [pulseHistory, stats.onlineUsers]);

  /* ------------------------------------------------------------------ */
  /* Welcome — original editorial hero + live signal panel               */
  /* ------------------------------------------------------------------ */
  if (step === 'welcome') {
    const steps = [
      {
        num: '01',
        title: copy.howStep1Title,
        desc: copy.howStep1Desc,
        icon: Sparkles,
      },
      {
        num: '02',
        title: copy.howStep2Title,
        desc: copy.howStep2Desc,
        icon: Zap,
      },
      {
        num: '03',
        title: copy.howStep3Title,
        desc: copy.howStep3Desc,
        icon: MessageCircle,
      },
    ];

    return (
      <main className="flex w-full flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-6 pt-5 sm:px-6 lg:pt-9">
          <div className="grid flex-1 items-center gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
            {/* Left: editorial hero */}
            <section className="min-w-0">
              <div className="animate-fade-up flex items-center gap-3">
                <BrandLogo className="h-11 w-11 drop-shadow-[0_10px_28px_rgba(52,227,176,0.3)] sm:h-12 sm:w-12" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="uc-display text-lg font-extrabold text-white sm:text-xl">
                      UnknownChat
                    </span>
                    <span className="rounded-md border border-mint-400/30 bg-mint-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-mint-300">
                      BD
                    </span>
                  </div>
                  <p className="uc-eyebrow mt-0.5">Anonymous · Live · 18+</p>
                </div>
              </div>

              <div className="animate-fade-up anim-delay-1 mt-7 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-3 pr-4 text-xs text-slate-300 backdrop-blur-md sm:text-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-mint-400" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-mint-400" />
                </span>
                <span className="font-mono-code font-semibold text-white">
                  {stats.onlineUsers}
                </span>
                <span>{copy.onlineNow}</span>
                <span className="text-slate-600">·</span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <span className="font-mono-code font-medium text-iris-300">
                    {stats.activeChats}
                  </span>
                  {copy.inChat}
                </span>
              </div>

              <h1 className="uc-display animate-fade-up anim-delay-2 mt-5 text-[2.1rem] font-extrabold leading-[1.06] text-white min-[400px]:text-[2.35rem] sm:text-6xl">
                {copy.heroLine1}
                <br />
                <span className="bg-gradient-to-r from-mint-300 via-mint-400 to-iris-300 bg-clip-text text-transparent">
                  {copy.heroLine2}
                </span>
              </h1>

              <p className="animate-fade-up anim-delay-3 mt-4 max-w-xl text-sm leading-relaxed text-slate-300/90 sm:text-base">
                {copy.heroSub}
              </p>

              <div className="animate-fade-up anim-delay-4 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => onChangeStep('setup')}
                  className={`uc-btn group relative min-h-[54px] w-full overflow-hidden bg-gradient-to-r px-8 text-base font-extrabold shadow-[0_16px_40px_-16px_rgba(52,227,176,0.55)] sm:w-auto ${themeStyle.accentBtn}`}
                >
                  <span className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-md" />
                  <span className="relative">{copy.startChatting}</span>
                  <ArrowRight className="relative h-5 w-5 transition-transform group-hover:translate-x-1" />
                </button>
                <span className="inline-flex items-center justify-center gap-2 text-xs text-slate-400 sm:text-sm">
                  <Clock className="h-4 w-4 text-mint-400" />
                  ~5 seconds · no signup
                </span>
              </div>

              <div className="animate-fade-up anim-delay-5 mt-6 flex flex-wrap items-center gap-2">
                {copy.trustPills.map((label, idx) => {
                  const Icon = idx === 0 ? Sparkles : idx === 1 ? Lock : ShieldCheck;
                  return (
                    <div
                      key={label}
                      className="uc-chip px-3 py-1.5 text-xs font-medium"
                    >
                      <Icon className={`h-3.5 w-3.5 ${themeStyle.accentText}`} />
                      <span>{label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right: live signal panel */}
            <aside className="animate-fade-up anim-delay-3 min-w-0">
              <div className="uc-panel overflow-hidden p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300">
                      <Radio className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{copy.liveSignalTitle}</p>
                      <p className="text-[11px] text-slate-400">{copy.liveSignalSub}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-400/25 bg-mint-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-mint-200">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400" />
                    {copy.liveNow}
                  </span>
                </div>

                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    <div className="uc-display font-mono-code text-5xl font-bold leading-none text-white">
                      {stats.onlineUsers}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {copy.onlineNow} · {copy.liveObserved}
                    </p>
                  </div>
                  <div className="w-28 shrink-0 sm:w-48">
                    <svg
                      viewBox="0 0 200 56"
                      preserveAspectRatio="none"
                      className="h-14 w-full"
                      role="img"
                      aria-label="Recently observed online users"
                    >
                      <defs>
                        <linearGradient id="uc-pulse-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5decc0" stopOpacity="0.32" />
                          <stop offset="100%" stopColor="#5decc0" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <polygon points={sparkline.area} fill="url(#uc-pulse-fill)" />
                      <polyline
                        points={sparkline.line}
                        fill="none"
                        stroke="#5decc0"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2">
                  <div className="uc-panel-soft px-3 py-2.5">
                    <p className="font-mono-code text-lg font-semibold text-mint-300">
                      {stats.onlineUsers}
                    </p>
                    <p className="text-[11px] text-slate-400">{copy.onlineNow}</p>
                  </div>
                  <div className="uc-panel-soft px-3 py-2.5">
                    <p className="font-mono-code text-lg font-semibold text-iris-300">
                      {stats.activeChats}
                    </p>
                    <p className="text-[11px] text-slate-400">{copy.inChat}</p>
                  </div>
                  <div className="uc-panel-soft px-3 py-2.5">
                    <p className="font-mono-code text-lg font-semibold text-slate-200">
                      {stats.waitingInQueue}
                    </p>
                    <p className="text-[11px] text-slate-400">{copy.inQueue}</p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-mint-400" />
                    <p className="text-sm font-bold text-white">{copy.privacyHeading}</p>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {copy.privacyBullets.map((line) => (
                      <li key={line} className="flex items-start gap-2 text-xs leading-relaxed text-slate-400">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-400" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {activeAd && (
                  <a
                    href={activeAd.url}
                    target={activeAd.url.startsWith('http') ? '_blank' : undefined}
                    rel="noopener noreferrer sponsored"
                    className="mt-4 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition hover:border-white/15 hover:bg-white/[0.05]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-iris-500/70 to-mint-500/70 font-mono-code text-xs font-bold text-white">
                      AD
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="uc-eyebrow block !text-[9px]">{copy.sponsoredLabel}</span>
                      <span className="mt-0.5 block truncate text-sm font-semibold text-white">
                        {activeAd.title}
                      </span>
                      {activeAd.description && (
                        <span className="mt-0.5 block line-clamp-2 text-xs text-slate-400">
                          {activeAd.description}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full border border-mint-400/30 bg-mint-400/10 px-3 py-1.5 text-xs font-bold text-mint-200">
                      {activeAd.cta}
                    </span>
                  </a>
                )}
              </div>
            </aside>
          </div>

          {/* How it works */}
          <section id="how-it-works" className="animate-fade-up anim-delay-5 mt-10 sm:mt-12">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-mint-400" />
              <p className="uc-eyebrow">{copy.howItWorksTitle}</p>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {steps.map((s) => (
                <div
                  key={s.num}
                  className="uc-panel-soft group relative overflow-hidden p-4 transition hover:border-white/15 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-mint-300">
                      <s.icon className="h-4 w-4" />
                    </span>
                    <span className="uc-display font-mono-code text-xs font-bold text-slate-500">
                      {s.num}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-bold text-white">{s.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-10 border-t border-white/[0.07] pt-6 sm:mt-12">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              <div className="col-span-2 sm:col-span-1">
                <div className="flex items-center gap-2">
                  <BrandLogo className="h-8 w-8" />
                  <span className="uc-display text-sm font-extrabold text-white">UnknownChat</span>
                  <span className="rounded border border-mint-400/25 bg-mint-400/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-mint-300">
                    BD
                  </span>
                </div>
                <p className="mt-2.5 max-w-[15rem] text-xs leading-relaxed text-slate-400">
                  {copy.footerNote}
                </p>
              </div>
              <div>
                <p className="uc-eyebrow">{copy.footerProduct}</p>
                <ul className="mt-2.5 space-y-2 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => onChangeStep('setup')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerStartChat}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('how-it-works')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                      }
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerHowItWorks}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('safety')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerGuidelines}
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="uc-eyebrow">{copy.footerLegal}</p>
                <ul className="mt-2.5 space-y-2 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('terms')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerTerms}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('privacy')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerPrivacy}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('safety')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerSafety}
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="uc-eyebrow">{copy.footerCommunity}</p>
                <ul className="mt-2.5 space-y-2 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('safety')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerSafety}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openLegal('safety')}
                      className="text-slate-300 transition hover:text-mint-300"
                    >
                      {copy.footerReport}
                    </button>
                  </li>
                </ul>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-1 border-t border-white/[0.05] pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>© {new Date().getFullYear()} UnknownChat BD. {copy.footerRights}</span>
              <span className="font-mono-code">18+ · zero-history · anonymous</span>
            </div>
          </footer>
        </div>
      </main>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Setup — "Before you start" (chat setup only, no guidelines dump)    */
  /* ------------------------------------------------------------------ */
  return (
    <main className="flex w-full flex-1 flex-col px-3 pb-4 pt-3 sm:px-5 sm:pb-6 sm:pt-6">
      <div className="animate-fade-up mx-auto w-full max-w-2xl">
        <div className="mb-3 flex items-center gap-2.5 sm:mb-4 sm:gap-3">
          <button
            type="button"
            onClick={() => onChangeStep('welcome')}
            className="uc-btn uc-btn-ghost h-9 w-9 shrink-0 !p-0 sm:h-10 sm:w-10"
            aria-label={copy.backBtn}
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="uc-display text-lg font-extrabold text-white sm:text-2xl">
              {copy.setupTitle}
            </h2>
            <p className="text-[11px] text-slate-400 sm:text-sm">{copy.setupSub}</p>
          </div>
          <BrandLogo className="hidden h-10 w-10 shrink-0 sm:block" />
        </div>

        <div className="uc-panel p-3.5 sm:p-6">
          {/* Region */}
          <div>
            <p className="uc-eyebrow">{copy.regionTitle}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-2.5 sm:gap-2.5">
              {(
                [
                  {
                    id: 'worldwide' as RegionPref,
                    label: copy.regionWorldwide,
                    desc: copy.regionWorldwideDesc,
                    icon: Globe2,
                  },
                  {
                    id: 'bd' as RegionPref,
                    label: copy.regionBd,
                    desc: copy.regionBdDesc,
                    icon: MapPin,
                  },
                ] as const
              ).map((opt) => {
                const selected = regionPref === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePrefs({ ...prefs, regionPref: opt.id })}
                    className={`flex min-h-[62px] items-center gap-2 rounded-2xl border p-2.5 text-left transition sm:min-h-[72px] sm:gap-3 sm:p-3.5 ${
                      selected
                        ? `${themeStyle.accentSoft} shadow-[0_10px_30px_-18px_rgba(52,227,176,0.6)]`
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border sm:h-9 sm:w-9 ${
                        selected
                          ? 'border-white/15 bg-white/10 text-white'
                          : 'border-white/10 bg-white/[0.04] text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 text-[13px] font-bold leading-tight text-white sm:gap-1.5 sm:text-sm">
                        {opt.label}
                        {selected && <Check className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-snug text-slate-400 sm:text-[11px]">
                        {opt.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interests */}
          <div className="mt-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3 sm:mt-4 sm:p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2.5 min-[480px]:flex-nowrap min-[480px]:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${themeStyle.accentSoft}`}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold leading-tight text-white">
                    <span>{copy.matchByInterests}</span>
                    <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono-code text-[10px] font-medium text-slate-300">
                      {prefs.interests.length}/6
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-400">
                    {copy.matchByInterestsDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInterests((v) => !v)}
                className={`uc-btn h-9 w-full shrink-0 whitespace-nowrap px-3 text-xs min-[480px]:w-auto ${
                  showInterests ? 'uc-btn-ghost' : `${themeStyle.accentSoft} border`
                }`}
              >
                {showInterests ? copy.doneBtn : copy.chooseInterests}
                {showInterests ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {!showInterests && prefs.interests.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {prefs.interests.map((tag) => (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${themeStyle.accentSoft}`}
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() => toggleInterest(tag)}
                      className="opacity-70 transition hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {showInterests && (
              <div className="animate-fade-in mt-3.5">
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
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                          active
                            ? `${themeStyle.accentSoft}`
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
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
                      className={`flex min-h-[42px] flex-1 rounded-xl border border-white/10 bg-ink-950/60 px-3 py-2 text-base text-white placeholder-slate-500 focus:border-white/25 focus:outline-none focus:ring-2 ${themeStyle.ring}`}
                    />
                    <button
                      type="submit"
                      className="uc-btn uc-btn-ghost h-[42px] !rounded-xl px-3.5 text-sm"
                      aria-label={copy.addCustomTag}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Language + mood */}
          <div className="mt-3 grid gap-3 sm:mt-4 sm:grid-cols-2 sm:gap-4">
            <div>
              <p className="uc-eyebrow">{copy.pickLang}</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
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
                      className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold leading-tight transition sm:text-xs ${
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
            <div>
              <p className="uc-eyebrow">{copy.pickMood}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MOODS.map((m) => {
                  const selected = prefs.mood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangePrefs({ ...prefs, mood: m.id })}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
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
          </div>

          {/* Age confirmation + legal links */}
          <div ref={ageSectionRef} className="mt-3 scroll-mt-4 sm:mt-4">
            <button
              type="button"
              onClick={() => {
                const next = !ageConfirmed;
                onToggleAgeConfirmed(next);
                if (next) setAgeError(false);
              }}
              className={`flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition sm:gap-3 sm:p-3.5 ${
                ageError
                  ? 'border-coral-400/60 bg-coral-400/10'
                  : ageConfirmed
                    ? 'border-mint-400/35 bg-mint-400/[0.08]'
                    : 'border-white/10 bg-white/[0.025] hover:border-white/20'
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                  ageConfirmed
                    ? 'border-mint-400 bg-mint-400 text-ink-950'
                    : 'border-slate-500 bg-transparent'
                }`}
              >
                {ageConfirmed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </span>
              <span className="text-[13px] leading-relaxed text-slate-300 sm:text-sm">
                {copy.ageConfirmTermsPrefix}{' '}
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    openLegal('terms');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      openLegal('terms');
                    }
                  }}
                  className="font-semibold text-mint-300 underline decoration-mint-400/40 underline-offset-2 hover:text-mint-200"
                >
                  {copy.termsLinkLabel}
                </span>{' '}
                {copy.andWord}{' '}
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    openLegal('privacy');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      openLegal('privacy');
                    }
                  }}
                  className="font-semibold text-mint-300 underline decoration-mint-400/40 underline-offset-2 hover:text-mint-200"
                >
                  {copy.privacyLinkLabel}
                </span>
                .
                <span className="mt-1 block text-xs text-slate-400">
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      openLegal('safety');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        openLegal('safety');
                      }
                    }}
                    className="underline decoration-slate-500 underline-offset-2 hover:text-white"
                  >
                    {copy.safetyRulesLabel}
                  </span>
                </span>
              </span>
            </button>
            {ageError && (
              <p className="mt-1.5 pl-1 text-xs font-medium text-coral-400">
                {copy.ageMustConfirm}
              </p>
            )}
          </div>

          {/* Human verification (Turnstile when configured, local check otherwise) */}
          <div ref={captchaSectionRef} className="mt-3 scroll-mt-4 sm:mt-4">
            <p className="uc-eyebrow flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-mint-400" />
              {copy.captchaTitle}
            </p>
            {TURNSTILE_KEY ? (
              <div
                ref={turnstileRef}
                className={`mt-2 flex min-h-[60px] items-center justify-center rounded-2xl border p-2.5 sm:min-h-[68px] sm:p-3 ${
                  captchaError ? 'border-coral-400/50 bg-coral-400/[0.06]' : 'border-white/10 bg-white/[0.02]'
                }`}
              />
            ) : (
              <button
                type="button"
                onClick={handleHumanTap}
                disabled={captchaVerified || captchaVerifying}
                className={`mt-2 flex min-h-[56px] w-full items-center gap-2.5 rounded-2xl border p-2.5 text-left transition sm:min-h-[68px] sm:gap-3 sm:p-3.5 ${
                  captchaError
                    ? 'border-coral-400/60 bg-coral-400/10'
                    : captchaVerified
                      ? 'border-mint-400/35 bg-mint-400/[0.08]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition sm:h-9 sm:w-9 ${
                    captchaVerified
                      ? 'border-mint-400 bg-mint-400 text-ink-950'
                      : captchaVerifying
                        ? 'border-mint-400/40 bg-mint-400/10 text-mint-300'
                        : 'border-white/15 bg-white/[0.05] text-slate-300'
                  }`}
                >
                  {captchaVerified ? (
                    <Check className="h-5 w-5 stroke-[3]" />
                  ) : captchaVerifying ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-mint-400/30 border-t-mint-400" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-white">
                    {captchaVerified
                      ? copy.captchaVerified
                      : captchaVerifying
                        ? copy.captchaVerifying
                        : copy.captchaTap}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-400">{copy.captchaNote}</span>
                </span>
                <span className="hidden shrink-0 font-mono-code text-[10px] uppercase tracking-wider text-slate-500 sm:block">
                  Human check
                </span>
              </button>
            )}
            {captchaError && (
              <p className="mt-1.5 pl-1 text-xs font-medium text-coral-400">
                {copy.captchaMustVerify}
              </p>
            )}
          </div>

          {/* Start CTA — pinned to the bottom of the screen on mobile so no scrolling is needed */}
          <div className="sticky bottom-0 z-20 -mx-3.5 -mb-3.5 mt-3 rounded-b-3xl border-t border-white/[0.08] bg-[#0a0c17]/95 px-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-14px_34px_-16px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:static sm:mx-0 sm:mb-0 sm:mt-5 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
            {(ageError || captchaError) && (
              <p className="mb-2 text-center text-xs font-medium text-coral-400" role="alert">
                {ageError ? copy.ageMustConfirm : copy.captchaMustVerify}
              </p>
            )}
            <button
              type="button"
              onClick={handleFindStranger}
              className={`uc-btn relative min-h-[52px] w-full overflow-hidden bg-gradient-to-r px-6 py-3 text-base font-extrabold shadow-[0_16px_40px_-16px_rgba(52,227,176,0.55)] sm:min-h-[54px] sm:py-3.5 ${themeStyle.accentBtn}`}
            >
              <span className="animate-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-md" />
              <span className="relative">{copy.findStranger}</span>
              <ArrowRight className="relative h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
