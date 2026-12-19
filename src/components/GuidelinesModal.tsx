import React, { useEffect, useState } from 'react';
import { FileText, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { UiLanguage } from '../../shared/types';
import { getCopy } from '../lib/i18n';

export type LegalSection = 'safety' | 'terms' | 'privacy';

interface GuidelinesModalProps {
  open: boolean;
  onClose: () => void;
  uiLang: UiLanguage;
  initialSection?: LegalSection;
}

const TAB_ICONS: Record<LegalSection, React.ReactNode> = {
  safety: <ShieldCheck className="h-4 w-4" />,
  terms: <FileText className="h-4 w-4" />,
  privacy: <Lock className="h-4 w-4" />,
};

export const GuidelinesModal: React.FC<GuidelinesModalProps> = ({
  open,
  onClose,
  uiLang,
  initialSection = 'safety',
}) => {
  const [tab, setTab] = useState<LegalSection>(initialSection);

  useEffect(() => {
    if (open) setTab(initialSection);
  }, [open, initialSection]);

  if (!open) return null;

  const copy = getCopy(uiLang);

  const tabs: Array<{ id: LegalSection; label: string }> = [
    { id: 'safety', label: copy.legalSafetyTab },
    { id: 'terms', label: copy.legalTermsTab },
    { id: 'privacy', label: copy.legalPrivacyTab },
  ];

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={copy.guidelinesTitle}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="animate-modal-in flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0a0d18] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-mint-400/25 bg-mint-400/10 text-mint-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h3 className="uc-display text-lg font-bold text-white">{copy.guidelinesTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-white/[0.07] px-4 pt-3 sm:px-5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-t-xl border-b-2 px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-mint-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {TAB_ICONS[t.id]}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-slate-300 sm:px-6">
          {tab === 'safety' && (
            <>
              <div className="uc-panel-soft p-4">
                <p className="flex items-center gap-1.5 font-bold text-white">
                  <Lock className="h-4 w-4 text-mint-300" />
                  {copy.guidelinesHistoryTitle}
                </p>
                <p className="mt-1 text-slate-400">{copy.guidelinesHistoryDesc}</p>
              </div>

              <div className="uc-panel-soft p-4">
                <p className="flex items-center gap-1.5 font-bold text-white">
                  <Sparkles className="h-4 w-4 text-iris-300" />
                  {copy.guidelinesModTitle}
                </p>
                <p className="mt-1 text-slate-400">{copy.guidelinesModDesc}</p>
              </div>

              <ul className="list-disc space-y-1.5 pl-5 text-slate-400">
                <li>{copy.guidelineLi1}</li>
                <li>{copy.guidelineLi2}</li>
                <li>{copy.guidelineLi3}</li>
              </ul>
            </>
          )}

          {tab === 'terms' && (
            <>
              <p className="text-slate-400">{copy.legalTermsIntro}</p>
              <ul className="list-disc space-y-2 pl-5 text-slate-300">
                {copy.legalTermsPoints.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <p className="text-slate-400">{copy.legalPrivacyIntro}</p>
              <ul className="list-disc space-y-2 pl-5 text-slate-300">
                {copy.legalPrivacyPoints.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-white/[0.07] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="uc-btn uc-btn-primary px-5 py-2.5 text-sm"
          >
            {copy.gotItBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
