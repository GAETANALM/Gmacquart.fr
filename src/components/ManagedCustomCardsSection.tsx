import React from 'react';
import {
  AdminSiteSettings,
  ManagedCardItem,
  PublicPageId,
  getCardSurfaceClasses,
  getCustomCardsForPage,
  sanitizeExternalUrl,
  sanitizeImageSrc,
} from '../data/adminBackofficeStore';
import type { PageId } from '../data/navigationConfig';

interface ManagedCustomCardsSectionProps {
  pageId: PublicPageId;
  adminSettings: AdminSiteSettings;
  onNavigatePage: (page: PageId) => void;
  heading?: string;
}

export const ManagedCustomCardsSection: React.FC<ManagedCustomCardsSectionProps> = ({
  pageId,
  adminSettings,
  onNavigatePage,
  heading = 'Cartes & liens ajoutés',
}) => {
  const cards = getCustomCardsForPage(adminSettings, pageId);
  if (cards.length === 0) return null;

  const renderCard = (card: ManagedCardItem) => {
    const toneStyle = getCardSurfaceClasses(card.tone);
    const safeUrl = sanitizeExternalUrl(card.externalUrl);
    const safeImg = sanitizeImageSrc(card.imageSrc);

    return (
      <article
        key={card.id}
        className={`hover-card-lift rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0 transition-all ${toneStyle.surface}`}
      >
        <div className="space-y-2.5 min-w-0">
          {safeImg && (
            <div className="w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5">
              <img
                src={safeImg}
                alt={card.imageAlt || card.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-auto h-auto max-w-full max-h-52 object-contain rounded-lg mx-auto block"
              />
            </div>
          )}

          {card.kicker && (
            <p className={`font-mono text-[11px] font-medium ${toneStyle.kicker}`}>{card.kicker}</p>
          )}
          <h3 className="font-display text-base sm:text-lg font-semibold text-[#11241E] leading-snug break-words">
            {card.title}
          </h3>
          {card.description && (
            <p className="text-xs sm:text-sm text-[#244237] leading-relaxed break-words">
              {card.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap"
            >
              {card.ctaLabel || 'Ouvrir le lien ↗'}
            </a>
          )}
          {!safeUrl && card.targetPage && (
            <button
              type="button"
              onClick={() => onNavigatePage(card.targetPage as PageId)}
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
            >
              {card.ctaLabel || 'Ouvrir →'}
            </button>
          )}
          {safeUrl && card.targetPage && (
            <button
              type="button"
              onClick={() => onNavigatePage(card.targetPage as PageId)}
              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 rounded-xl border border-[#163029]/15 bg-white/75 text-xs font-semibold text-[#122922] hover:border-[#0284C7]/50 transition-colors whitespace-nowrap"
            >
              Voir la page →
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <section aria-label={heading} className="space-y-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[#11241E]">{heading}</h2>
        <span className="font-mono text-[11px] text-[#3D5E52] tabular-nums">
          {cards.length} {cards.length > 1 ? 'éléments' : 'élément'}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(renderCard)}
      </div>
    </section>
  );
};

interface PageOverrideBannerProps {
  pageId: PublicPageId;
  adminSettings: AdminSiteSettings;
}

export const PageOverrideBanner: React.FC<PageOverrideBannerProps> = ({
  pageId,
  adminSettings,
}) => {
  const ov = adminSettings.pages[pageId];
  if (!ov || (!ov.heroKicker?.trim() && !ov.heroTitle?.trim() && !ov.heroIntro?.trim())) {
    return null;
  }

  return (
    <section className="atelier-sky border border-[#0284C7]/24 rounded-2xl p-4 sm:p-5 space-y-1.5">
      {ov.heroKicker?.trim() && (
        <p className="font-mono text-[11px] font-semibold text-[#0369A1]">{ov.heroKicker}</p>
      )}
      {ov.heroTitle?.trim() && (
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[#0F2734]">
          {ov.heroTitle}
        </h2>
      )}
      {ov.heroIntro?.trim() && (
        <p className="text-xs sm:text-sm text-[#244237] leading-relaxed">{ov.heroIntro}</p>
      )}
    </section>
  );
};
