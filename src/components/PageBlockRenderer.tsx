import React, { useMemo, useState } from 'react';
import type { PageId } from '../data/navigationConfig';
import { GalleryPhotoItem, WorkbookItem } from '../types';
import {
  ALL_DEFAULT_MANAGED_CARDS,
  AdminSiteSettings,
  PublicPageId,
  resolveManagedCard,
  sanitizeExternalUrl,
  sanitizeImageSrc,
} from '../data/adminBackofficeStore';
import { UnifiedPlaylist } from '../data/playlistLibrary';
import {
  PageBlock,
  PageBlockAction,
  PageCardItem,
  PageCardsGridBlock,
  PageCtaBannerBlock,
  PageHeaderBlock,
  PageHeroExplainBlock,
  PageMediaSelectionBlock,
  PageModuleBlock,
  PagePhotosSelectionBlock,
  PageTextColumnsBlock,
  getBlockToneSurface,
  sortBlocksByGrid,
} from '../data/pageBlocksStore';
import { ManagedCustomCardsSection, PageOverrideBanner } from './ManagedCustomCardsSection';

export interface PageLightboxItem {
  src: string;
  categoryLabel: string;
  title: string;
  caption?: string;
}

export interface PageBlockRendererProps {
  pageId: PublicPageId;
  blocks: PageBlock[];
  adminSettings: AdminSiteSettings;
  onNavigatePage: (page: PageId) => void;
  onDiscussTopic: (topic: string) => void;
  onOpenLightbox?: (items: PageLightboxItem[], index: number) => void;
  onSpecialAction?: (action: NonNullable<PageBlockAction['specialAction']>) => void;
  renderModule?: (block: PageModuleBlock) => React.ReactNode;
  sectionId?: string;
  galleryItems?: GalleryPhotoItem[];
  workbookItems?: WorkbookItem[];
  playlists?: UnifiedPlaylist[];
  onPlayPlaylistTrack?: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  isPreviewMode?: boolean;
}

const COMPACT_ROW_START: Record<number, string> = {
  1: 'md:row-start-1',
  2: 'md:row-start-2',
  3: 'md:row-start-3',
  4: 'md:row-start-4',
  5: 'md:row-start-5',
  6: 'md:row-start-6',
  7: 'md:row-start-7',
  8: 'md:row-start-8',
  9: 'md:row-start-9',
  10: 'md:row-start-10',
  11: 'md:row-start-11',
  12: 'md:row-start-12',
  13: 'md:row-start-13',
  14: 'md:row-start-14',
  15: 'md:row-start-15',
  16: 'md:row-start-16',
  17: 'md:row-start-17',
  18: 'md:row-start-18',
  19: 'md:row-start-19',
  20: 'md:row-start-20',
};

const COMPACT_ROW_END: Record<number, string> = {
  2: 'md:row-end-2',
  3: 'md:row-end-3',
  4: 'md:row-end-4',
  5: 'md:row-end-5',
  6: 'md:row-end-6',
  7: 'md:row-end-7',
  8: 'md:row-end-8',
  9: 'md:row-end-9',
  10: 'md:row-end-10',
  11: 'md:row-end-11',
  12: 'md:row-end-12',
  13: 'md:row-end-13',
  14: 'md:row-end-14',
  15: 'md:row-end-15',
  16: 'md:row-end-16',
  17: 'md:row-end-17',
  18: 'md:row-end-18',
  19: 'md:row-end-19',
  20: 'md:row-end-20',
  21: 'md:row-end-21',
};

interface CompactPlacement {
  colClass: string;
  rowClass: string;
}

function computeCompactPlacements(blocks: PageBlock[]): Record<string, CompactPlacement> {
  const ordered = sortBlocksByGrid(blocks);
  // Active rows = grid rows where at least one visible block starts
  const activeStartRows = Array.from(
    new Set(ordered.map((b) => b.grid?.row || 1))
  ).sort((a, b) => a - b);

  const rowToCompactIndex = new Map<number, number>();
  activeStartRows.forEach((rawRow, idx) => {
    rowToCompactIndex.set(rawRow, idx + 1);
  });

  const result: Record<string, CompactPlacement> = {};

  for (const blk of ordered) {
    const g = blk.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    const startIdx = Math.max(1, Math.min(20, rowToCompactIndex.get(g.row) || 1));
    const rawEnd = g.row + g.rowSpan - 1;
    // Count how many active start rows fall inside [g.row, rawEnd]
    const spannedTracks = activeStartRows.filter((r) => r >= g.row && r <= rawEnd).length;
    const compactSpan = Math.max(1, Math.min(20 - startIdx + 1, spannedTracks));
    const endIdx = Math.max(startIdx + 1, Math.min(21, startIdx + compactSpan));

    // Never mix col-start-* with col-span-* (Tailwind shorthand resets grid-column-start)
    const colClass =
      g.colSpan === 2
        ? 'md:col-start-1 md:col-end-3'
        : g.col === 2
          ? 'md:col-start-2 md:col-end-3'
          : 'md:col-start-1 md:col-end-2';

    const startCls = COMPACT_ROW_START[startIdx] || 'md:row-start-1';
    const endCls = COMPACT_ROW_END[endIdx] || 'md:row-end-2';
    result[blk.id] = {
      colClass,
      rowClass: `${startCls} ${endCls}`.trim(),
    };
  }

  return result;
}

export const PageBlockRenderer: React.FC<PageBlockRendererProps> = ({
  pageId,
  blocks,
  adminSettings,
  onNavigatePage,
  onDiscussTopic,
  onOpenLightbox,
  onSpecialAction,
  renderModule,
  sectionId,
  galleryItems = [],
  workbookItems = [],
  playlists = [],
  onPlayPlaylistTrack,
  isPreviewMode = false,
}) => {
  const [tagFiltersByBlock, setTagFiltersByBlock] = useState<Record<string, string>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleBlocks = useMemo(
    () => sortBlocksByGrid(blocks.filter((block) => block.enabled !== false)),
    [blocks]
  );

  const placements = useMemo(
    () => computeCompactPlacements(visibleBlocks),
    [visibleBlocks]
  );

  const handleActionClick = (action: PageBlockAction) => {
    if (action.specialAction && onSpecialAction) {
      onSpecialAction(action.specialAction);
      return;
    }
    if (action.targetPage) {
      onNavigatePage(action.targetPage as PageId);
      return;
    }
    if (action.discussTopic) {
      onDiscussTopic(action.discussTopic);
    }
  };

  const renderActionControl = (
    action: PageBlockAction,
    surface: ReturnType<typeof getBlockToneSurface>,
    compact = false
  ) => {
    const safeUrl = sanitizeExternalUrl(action.externalUrl);
    const variantClass =
      action.variant === 'primary'
        ? surface.primaryBtn
        : action.variant === 'ghost'
          ? 'bg-white/75 border border-[#163029]/15 text-[#11241E] hover:bg-white'
          : surface.secondaryBtn;
    const baseClass = `inline-flex items-center justify-center ${
      compact ? 'min-h-[38px] px-3.5 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-xs sm:text-sm'
    } rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 ${variantClass}`;

    if (safeUrl) {
      const isInternal = safeUrl.startsWith('/');
      return (
        <a
          key={action.id}
          href={safeUrl}
          target={isInternal ? undefined : '_blank'}
          rel={isInternal ? undefined : 'noopener noreferrer'}
          className={baseClass}
        >
          {action.label}
        </a>
      );
    }

    return (
      <button
        key={action.id}
        type="button"
        onClick={() => handleActionClick(action)}
        className={baseClass}
      >
        {action.label}
      </button>
    );
  };

  const renderHeaderBlock = (block: PageHeaderBlock) => {
    const isFramed = block.tone !== 'card';
    const surface = getBlockToneSurface(block.tone);
    const hasActions = Array.isArray(block.actions) && block.actions.length > 0;

    return (
      <header
        className={`${
          isFramed ? `rounded-3xl border p-5 sm:p-7 ${surface.surface}` : ''
        } w-full min-w-0`}
      >
        <div
          className={`flex flex-col ${
            hasActions ? 'lg:flex-row lg:items-end justify-between gap-5' : 'gap-3'
          } w-full min-w-0`}
        >
          <div className="space-y-2.5 flex-1 min-w-0">
            {block.kicker && (
              <p className={`text-xs font-mono font-medium ${surface.kicker}`}>
                {block.kicker}
              </p>
            )}
            <h2
              className={`font-display text-3xl sm:text-4xl font-semibold tracking-tight prose-readable hover-text-lift text-balance ${surface.heading}`}
            >
              {block.title}
            </h2>
            {block.subtitle && (
              <p className={`w-full text-sm sm:text-base leading-[1.75] prose-readable ${surface.muted}`}>
                {block.subtitle}
              </p>
            )}
          </div>

          {hasActions && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-end">
              {block.actions!.map((act) => renderActionControl(act, surface))}
            </div>
          )}
        </div>
      </header>
    );
  };

  const renderHeroExplainBlock = (block: PageHeroExplainBlock) => {
    const surface = getBlockToneSurface(block.tone);
    const safeImg = sanitizeImageSrc(block.imageSrc);
    const imgKey = `hero-${block.id}`;
    const isImgBroken = Boolean(brokenImages[imgKey]);
    const hasImageColumn = Boolean(safeImg);
    const isHalfCol = block.grid?.colSpan === 1;
    const subColClass = isHalfCol
      ? 'grid-cols-1'
      : block.subItems.length === 3
        ? 'grid-cols-1 md:grid-cols-3'
        : block.subItems.length === 1
          ? 'grid-cols-1'
          : 'grid-cols-1 md:grid-cols-2';

    return (
      <article
        className={`rounded-3xl border p-5 ${isHalfCol ? 'sm:p-6' : 'sm:p-8 lg:p-9'} space-y-6 ${surface.surface}`}
      >
        <div
          className={`grid grid-cols-1 ${
            isHalfCol ? 'gap-5' : 'lg:grid-cols-12 gap-6 lg:gap-9 items-center'
          }`}
        >
          {hasImageColumn && (
            <div className={`${isHalfCol ? '' : 'lg:col-span-5'} min-w-0`}>
              {!isImgBroken ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox?.(
                      [
                        {
                          src: safeImg!,
                          categoryLabel: block.kicker || block.title,
                          title: block.title,
                          caption: block.imageCaption || block.imageAlt || block.description,
                        },
                      ],
                      0
                    )
                  }
                  aria-label={`Agrandir ${block.title}`}
                  className={`hover-photo-frame group w-full rounded-2xl overflow-hidden border flex items-center justify-center p-2 cursor-zoom-in text-left ${surface.photoFrame}`}
                >
                  <img
                    src={safeImg}
                    alt={block.imageAlt || block.title}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                    }
                    className="w-auto h-auto max-w-full max-h-[380px] sm:max-h-[460px] object-contain rounded-xl group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                  />
                </button>
              ) : (
                <div
                  className={`w-full min-h-[220px] rounded-2xl border p-5 flex flex-col items-center justify-center text-center gap-2 ${surface.photoFrame}`}
                >
                  <p className={`text-xs font-semibold ${surface.heading}`}>{block.title}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setBrokenImages((prev) => ({ ...prev, [imgKey]: false }))
                    }
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-white/85 text-xs font-semibold text-[#0369A1]"
                  >
                    Réessayer l’aperçu
                  </button>
                </div>
              )}
              {block.imageCaption && (
                <p className={`pt-2 px-1 text-xs ${surface.muted}`}>{block.imageCaption}</p>
              )}
            </div>
          )}

          <div
            className={`${
              isHalfCol ? '' : hasImageColumn ? 'lg:col-span-7' : 'lg:col-span-12'
            } space-y-4 min-w-0`}
          >
            <div className="space-y-2">
              {block.kicker && (
                <p className={`font-mono text-xs font-semibold ${surface.kicker}`}>
                  {block.kicker}
                </p>
              )}
              <h3
                className={`font-display text-2xl sm:text-3xl font-semibold leading-tight prose-readable ${surface.heading}`}
              >
                {block.title}
              </h3>
              {block.description && (
                <p
                  className={`text-sm sm:text-base leading-[1.78] max-w-[60ch] whitespace-pre-line ${surface.body}`}
                >
                  {block.description}
                </p>
              )}
            </div>

            {block.quote && (
              <p
                className={`pt-2 border-t ${surface.borderSubtle} text-xs sm:text-sm italic leading-relaxed max-w-[58ch] ${surface.muted}`}
              >
                {block.quote}
              </p>
            )}

            {Array.isArray(block.actions) && block.actions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {block.actions.map((act) => renderActionControl(act, surface, true))}
              </div>
            )}
          </div>
        </div>

        {block.subItems.length > 0 && (
          <div
            className={`pt-5 border-t ${surface.borderSubtle} grid ${subColClass} gap-x-8 gap-y-5`}
          >
            {block.subItems.map((sub) => (
              <div
                key={sub.id}
                className={`space-y-1.5 pt-3 border-t ${surface.borderSubtle} md:border-t-0 md:pt-0`}
              >
                <h4 className={`font-display text-base sm:text-lg font-semibold ${surface.heading}`}>
                  {sub.title}
                </h4>
                <p className={`text-xs sm:text-sm leading-[1.72] max-w-[54ch] ${surface.muted}`}>
                  {sub.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  };

  const renderCardsGridBlock = (block: PageCardsGridBlock) => {
    const outerSurface = getBlockToneSurface(block.tone);
    const isHalfCol = block.grid?.colSpan === 1;

    // Resolve linked managed site cards + linked workbook creations
    const linkedManagedCards: PageCardItem[] = (block.linkedCardIds || [])
      .map((cardId) => {
        const base =
          ALL_DEFAULT_MANAGED_CARDS.find((c) => c.id === cardId) ||
          adminSettings.customCards.find((c) => c.id === cardId);
        if (!base) return null;
        const resolved = resolveManagedCard(base, adminSettings);
        if (!resolved) return null;
        return {
          id: `linked-card-${resolved.id}`,
          kicker: resolved.kicker,
          title: resolved.title,
          description: resolved.description,
          imageSrc: resolved.imageSrc,
          imageAlt: resolved.imageAlt,
          tag: resolved.tags?.[0],
          tone: resolved.tone,
          ctaLabel: resolved.ctaLabel,
          targetPage: resolved.targetPage,
          externalUrl: resolved.externalUrl,
        } as PageCardItem;
      })
      .filter((x): x is PageCardItem => Boolean(x));

    const linkedWorkbookCards: PageCardItem[] = (block.linkedWorkbookIds || [])
      .map((wbId) => {
        const wb = workbookItems.find((w) => w.id === wbId && !w.hidden);
        if (!wb) return null;
        return {
          id: `linked-wb-${wb.id}`,
          kicker: `${wb.familyLabel} · ${wb.yearLabel}`,
          title: wb.title,
          description: wb.summary,
          subtitle:
            wb.materials.length > 0
              ? `Matériel : ${wb.materials.slice(0, 2).join(', ')}`
              : undefined,
          imageSrc: wb.imageSrc,
          imageAlt: wb.imageAlt || wb.title,
          tag: wb.status === 'termine' ? 'Terminé' : 'En cours',
          tone: wb.tone,
          ctaLabel: 'Voir dans Créations →',
          targetPage: 'creations',
        } as PageCardItem;
      })
      .filter((x): x is PageCardItem => Boolean(x));

    const allCards = [...linkedManagedCards, ...linkedWorkbookCards, ...block.cards];

    const activeTag = tagFiltersByBlock[block.id] || 'tous';
    const availableTags = Array.from(
      new Set(allCards.map((c) => c.tag?.trim()).filter((t): t is string => Boolean(t)))
    );
    const showFilter = Boolean(block.enableTagFilter) && availableTags.length > 1;
    const filteredCards =
      activeTag === 'tous'
        ? allCards
        : allCards.filter((c) => c.tag?.trim() === activeTag);

    const colClass = isHalfCol
      ? block.columns === 2 && filteredCards.length > 1
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1'
      : block.columns === 4
        ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
        : block.columns === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

    const hasHeaderContent =
      Boolean(block.sectionKicker) || Boolean(block.sectionTitle) || Boolean(block.sectionIntro);

    return (
      <div
        className={`space-y-5 min-w-0 ${
          block.tone !== 'card' ? `rounded-3xl border p-5 sm:p-6 ${outerSurface.surface}` : ''
        }`}
      >
        {(hasHeaderContent || showFilter) && (
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            {hasHeaderContent && (
              <div className="space-y-1 max-w-2xl">
                {block.sectionKicker && (
                  <p className={`font-mono text-xs font-semibold ${outerSurface.kicker}`}>
                    {block.sectionKicker}
                  </p>
                )}
                {block.sectionTitle && (
                  <h3 className={`font-display text-2xl sm:text-3xl font-semibold ${outerSurface.heading}`}>
                    {block.sectionTitle}
                  </h3>
                )}
                {block.sectionIntro && (
                  <p className={`text-xs sm:text-sm leading-relaxed ${outerSurface.muted}`}>
                    {block.sectionIntro}
                  </p>
                )}
              </div>
            )}

            {showFilter && (
              <div
                role="tablist"
                aria-label={block.sectionTitle || 'Filtrer les cartes'}
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTag === 'tous'}
                  onClick={() =>
                    setTagFiltersByBlock((prev) => ({ ...prev, [block.id]: 'tous' }))
                  }
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTag === 'tous'
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'bg-[#F4FAF6] border border-[#163029]/12 text-[#244237] hover:border-[#0284C7]/45'
                  }`}
                >
                  Tous
                </button>
                {availableTags.map((tag) => {
                  const isActive = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() =>
                        setTagFiltersByBlock((prev) => ({ ...prev, [block.id]: tag }))
                      }
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#163029] text-[#F4FAF6]'
                          : 'bg-[#F4FAF6] border border-[#163029]/12 text-[#244237] hover:border-[#0284C7]/45'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#163029]/20 bg-white/60 p-5 text-xs text-[#3D5E52]">
            Aucune carte sélectionnée dans ce bloc pour le moment.
          </div>
        ) : (
          <div className={`grid ${colClass} gap-4 sm:gap-5`}>
            {filteredCards.map((card) => {
              const cardTone = getBlockToneSurface(card.tone || 'card');
              const safeImg = sanitizeImageSrc(card.imageSrc);
              const safeUrl = sanitizeExternalUrl(card.externalUrl);
              const cardImgKey = `card-${block.id}-${card.id}`;

              return (
                <article
                  key={card.id}
                  className={`hover-card-lift rounded-2xl border p-5 flex flex-col justify-between gap-4 min-w-0 ${cardTone.surface}`}
                >
                  <div className="space-y-2.5 min-w-0">
                    {safeImg && !brokenImages[cardImgKey] && (
                      <div className="w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5">
                        <img
                          src={safeImg}
                          alt={card.imageAlt || card.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [cardImgKey]: true }))
                          }
                          className="w-auto h-auto max-w-full max-h-56 sm:max-h-64 object-contain rounded-lg mx-auto block"
                        />
                      </div>
                    )}

                    {card.kicker && (
                      <p className={`font-mono text-[11px] font-semibold ${cardTone.kicker}`}>
                        {card.kicker}
                      </p>
                    )}

                    <h4
                      className={`font-display text-lg font-semibold leading-snug ${cardTone.heading}`}
                    >
                      {card.title}
                    </h4>

                    <p className={`text-xs sm:text-sm leading-[1.72] ${cardTone.body}`}>
                      {card.description}
                    </p>
                  </div>

                  {(card.subtitle || safeUrl || card.targetPage || card.discussTopic) && (
                    <div className={`pt-3 border-t ${cardTone.borderSubtle} space-y-2`}>
                      {card.subtitle && (
                        <p className={`text-[11px] font-mono leading-snug ${cardTone.muted}`}>
                          {card.subtitle}
                        </p>
                      )}

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-block text-xs font-semibold hover:underline ${cardTone.kicker}`}
                        >
                          {card.ctaLabel || 'Ouvrir le lien ↗'}
                        </a>
                      )}

                      {!safeUrl && card.targetPage && (
                        <button
                          type="button"
                          onClick={() => onNavigatePage(card.targetPage as PageId)}
                          className="text-xs font-semibold text-[#0369A1] hover:underline"
                        >
                          {card.ctaLabel || 'Ouvrir →'}
                        </button>
                      )}

                      {!safeUrl && !card.targetPage && card.discussTopic && (
                        <button
                          type="button"
                          onClick={() => onDiscussTopic(card.discussTopic!)}
                          className="text-xs font-semibold text-[#0369A1] hover:underline"
                        >
                          {card.ctaLabel || 'En discuter →'}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderPhotosSelectionBlock = (block: PagePhotosSelectionBlock) => {
    const surface = getBlockToneSurface(block.tone);
    const isHalfCol = block.grid?.colSpan === 1;
    const activePhotos = galleryItems.filter((p) => !p.hidden);
    const chosen =
      block.selectedPhotoIds.length > 0
        ? block.selectedPhotoIds
            .map((id) => activePhotos.find((p) => p.id === id))
            .filter((p): p is GalleryPhotoItem => Boolean(p))
        : isPreviewMode
          ? activePhotos.slice(0, 4)
          : [];

    if (chosen.length === 0 && !isPreviewMode) return null;

    const lightboxItems: PageLightboxItem[] = chosen
      .map((p) => ({
        src: sanitizeImageSrc(p.src) || '',
        categoryLabel: p.categoryLabel,
        title: p.title,
        caption: p.caption,
      }))
      .filter((x) => Boolean(x.src));

    const colClass = isHalfCol
      ? 'grid-cols-1 sm:grid-cols-2'
      : block.columns === 4
        ? 'grid-cols-2 md:grid-cols-4'
        : block.columns === 2
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

    return (
      <article className={`rounded-3xl border p-5 sm:p-6 space-y-4 ${surface.surface}`}>
        {(block.sectionKicker || block.sectionTitle || block.sectionIntro) && (
          <div className="space-y-1">
            {block.sectionKicker && (
              <p className={`font-mono text-xs font-semibold ${surface.kicker}`}>
                {block.sectionKicker}
              </p>
            )}
            {block.sectionTitle && (
              <h3 className={`font-display text-xl sm:text-2xl font-semibold ${surface.heading}`}>
                {block.sectionTitle}
              </h3>
            )}
            {block.sectionIntro && (
              <p className={`text-xs sm:text-sm leading-relaxed ${surface.muted}`}>
                {block.sectionIntro}
              </p>
            )}
          </div>
        )}

        {chosen.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#163029]/20 bg-white/60 p-4 text-xs text-[#3D5E52]">
            Cochez des photos dans cette case pour les afficher ici.
          </div>
        ) : (
          <div className={`grid ${colClass} gap-3.5`}>
            {chosen.map((photo, idx) => {
              const safeSrc = sanitizeImageSrc(photo.src);
              const imgKey = `psel-${block.id}-${photo.id}`;
              return (
                <figure
                  key={photo.id}
                  className="rounded-2xl overflow-hidden border border-[#163029]/12 bg-white/85 flex flex-col"
                >
                  {safeSrc && !brokenImages[imgKey] ? (
                    <button
                      type="button"
                      disabled={block.allowLightbox === false}
                      onClick={() => {
                        if (block.allowLightbox !== false && onOpenLightbox) {
                          onOpenLightbox(lightboxItems, idx);
                        }
                      }}
                      className={`hover-photo-frame w-full rounded-xl overflow-hidden bg-[#0F231C]/6 flex items-center justify-center p-1.5 ${
                        block.allowLightbox !== false ? 'cursor-zoom-in' : 'cursor-default'
                      }`}
                    >
                      <img
                        src={safeSrc}
                        alt={photo.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="w-auto h-auto max-w-full max-h-60 sm:max-h-72 object-contain rounded-lg mx-auto block"
                      />
                    </button>
                  ) : (
                    <div className="w-full min-h-[160px] bg-[#DCE8E0] flex items-center justify-center p-3 text-xs text-[#2D4D41]">
                      {photo.title}
                    </div>
                  )}
                  {(block.showCaptions !== false || photo.title) && (
                    <figcaption className="p-3 space-y-0.5">
                      <p className="text-xs font-semibold text-[#11241E] line-clamp-1">
                        {photo.title}
                      </p>
                      {block.showCaptions !== false && photo.caption && (
                        <p className="text-[11px] text-[#3D5E52] line-clamp-2">
                          {photo.caption}
                        </p>
                      )}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        )}
      </article>
    );
  };

  const renderMediaSelectionBlock = (block: PageMediaSelectionBlock) => {
    const surface = getBlockToneSurface(block.tone);
    const isHalfCol = block.grid?.colSpan === 1;
    const includePlaylists = block.mediaMode === 'playlists' || block.mediaMode === 'both';
    const includeModels = block.mediaMode === 'models3d' || block.mediaMode === 'both';

    const selectedPlaylists = includePlaylists
      ? block.selectedPlaylistIds.length > 0
        ? block.selectedPlaylistIds
            .map((id) => playlists.find((p) => p.id === id))
            .filter((p): p is UnifiedPlaylist => Boolean(p))
        : isPreviewMode
          ? playlists.slice(0, 2)
          : []
      : [];

    const visibleModels = adminSettings.models3d.filter((m) => m.visible);
    const selectedModels = includeModels
      ? block.selectedModel3dIds.length > 0
        ? block.selectedModel3dIds
            .map((id) => visibleModels.find((m) => m.id === id))
            .filter((m): m is NonNullable<typeof m> => Boolean(m))
        : isPreviewMode
          ? visibleModels.slice(0, 2)
          : []
      : [];

    if (selectedPlaylists.length === 0 && selectedModels.length === 0 && !isPreviewMode) {
      return null;
    }

    return (
      <article className={`rounded-3xl border p-5 sm:p-6 space-y-5 ${surface.surface}`}>
        {(block.sectionKicker || block.sectionTitle || block.sectionIntro) && (
          <div className="space-y-1">
            {block.sectionKicker && (
              <p className={`font-mono text-xs font-semibold ${surface.kicker}`}>
                {block.sectionKicker}
              </p>
            )}
            {block.sectionTitle && (
              <h3 className={`font-display text-xl sm:text-2xl font-semibold ${surface.heading}`}>
                {block.sectionTitle}
              </h3>
            )}
            {block.sectionIntro && (
              <p className={`text-xs sm:text-sm leading-relaxed ${surface.muted}`}>
                {block.sectionIntro}
              </p>
            )}
          </div>
        )}

        {selectedPlaylists.length === 0 && selectedModels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#163029]/20 bg-white/60 p-4 text-xs text-[#3D5E52]">
            Cochez des playlists ou des modèles 3D directement dans la case pour les afficher ici.
          </div>
        ) : (
          <div className="space-y-4">
            {selectedPlaylists.length > 0 && (
              <div
                className={`grid grid-cols-1 ${
                  isHalfCol ? '' : 'md:grid-cols-2'
                } gap-3.5`}
              >
                {selectedPlaylists.map((pl) => {
                  const firstTrack = pl.tracks[0];
                  return (
                    <div
                      key={pl.id}
                      className="rounded-2xl border border-[#163029]/12 bg-white/88 p-4 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#0369A1]">
                          <span>{pl.source === 'youtube' ? 'Playlist YouTube' : 'Album Audio'}</span>
                          <span className="tabular-nums">{pl.tracks.length} pistes</span>
                        </div>
                        <h4 className="font-display text-base font-semibold text-[#11241E]">
                          {pl.title}
                        </h4>
                        {pl.description && (
                          <p className="text-xs text-[#3D5E52] line-clamp-2">{pl.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#163029]/10">
                        {firstTrack && onPlayPlaylistTrack && (
                          <button
                            type="button"
                            onClick={() => onPlayPlaylistTrack(pl.id, firstTrack.id, true)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] whitespace-nowrap"
                          >
                            Écouter ({firstTrack.title})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigatePage('creation-media')}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#163029]/15 bg-white text-xs font-semibold text-[#11241E] hover:border-[#0284C7]/50 whitespace-nowrap"
                        >
                          Toutes les pistes →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedModels.length > 0 && (
              <div
                className={`grid grid-cols-1 ${
                  isHalfCol ? '' : 'md:grid-cols-2'
                } gap-3.5`}
              >
                {selectedModels.map((model) => (
                  <div
                    key={model.id}
                    className="rounded-2xl border border-[#163029]/12 bg-white/88 p-4 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#8A562C]">
                        <span>Objet 3D</span>
                        <span>{model.format}</span>
                      </div>
                      <h4 className="font-display text-base font-semibold text-[#11241E]">
                        {model.label}
                      </h4>
                      <p className="text-xs text-[#3D5E52]">{model.subtitle}</p>
                    </div>
                    <div className="pt-2 border-t border-[#163029]/10">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSpecialAction) {
                            onSpecialAction('open-3d-viewer');
                          } else {
                            onNavigatePage('creation-media');
                          }
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap"
                      >
                        Ouvrir dans le lecteur 3D →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderTextColumnsBlock = (block: PageTextColumnsBlock) => {
    const surface = getBlockToneSurface(block.tone);
    const isHalfCol = block.grid?.colSpan === 1;
    const colClass = isHalfCol
      ? block.columns === 2 && block.items.length > 1
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1'
      : block.columns === 4
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
        : block.columns === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : 'grid-cols-1 md:grid-cols-3';

    return (
      <div className={`rounded-3xl border p-5 sm:p-7 space-y-4 ${surface.surface}`}>
        {(block.sectionKicker || block.sectionTitle || block.sectionIntro) && (
          <div className="space-y-1">
            {block.sectionKicker && (
              <p className={`font-mono text-xs font-semibold ${surface.kicker}`}>
                {block.sectionKicker}
              </p>
            )}
            {block.sectionTitle && (
              <h3 className={`font-display text-xl sm:text-2xl font-semibold ${surface.heading}`}>
                {block.sectionTitle}
              </h3>
            )}
            {block.sectionIntro && (
              <p className={`text-xs sm:text-sm leading-relaxed ${surface.muted}`}>
                {block.sectionIntro}
              </p>
            )}
          </div>
        )}

        <div className={`grid ${colClass} gap-5 pt-1`}>
          {block.items.map((col) => (
            <div key={col.id} className={`pt-3 border-t ${surface.borderSubtle} space-y-1.5`}>
              {col.kicker && (
                <p className={`font-mono text-[11px] font-semibold ${surface.kicker}`}>
                  {col.kicker}
                </p>
              )}
              <h4 className={`font-display text-base font-semibold ${surface.heading}`}>
                {col.title}
              </h4>
              <p className={`text-xs sm:text-[13px] leading-[1.68] ${surface.muted}`}>
                {col.body}
              </p>
              {col.highlight && (
                <p className={`text-xs font-medium pt-0.5 ${surface.kicker}`}>{col.highlight}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderCtaBannerBlock = (block: PageCtaBannerBlock) => {
    const surface = getBlockToneSurface(block.tone);
    return (
      <div
        className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${surface.surface}`}
      >
        <div className="space-y-1 max-w-xl">
          {block.kicker && (
            <p className={`font-mono text-xs font-semibold ${surface.kicker}`}>
              {block.kicker}
            </p>
          )}
          {block.title && (
            <p className={`font-display text-base sm:text-lg font-semibold ${surface.heading}`}>
              {block.title}
            </p>
          )}
          {block.description && (
            <p className={`text-sm leading-relaxed ${surface.body}`}>{block.description}</p>
          )}
        </div>
        {block.actions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {block.actions.map((act) => renderActionControl(act, surface, true))}
          </div>
        )}
      </div>
    );
  };

  const renderModuleBlock = (block: PageModuleBlock) => {
    if (block.moduleId === 'custom-cards') {
      return (
        <ManagedCustomCardsSection
          pageId={pageId}
          adminSettings={adminSettings}
          onNavigatePage={onNavigatePage}
        />
      );
    }

    if (!renderModule) {
      if (isPreviewMode) {
        return (
          <div className="rounded-2xl border border-dashed border-[#163029]/22 bg-white/70 p-5 space-y-1">
            <p className="font-mono text-[11px] font-semibold text-[#1E5643]">
              {block.kicker || 'Module intégré'}
            </p>
            <h4 className="font-display text-lg font-semibold text-[#11241E]">
              {block.title || block.moduleId}
            </h4>
            <p className="text-xs text-[#3D5E52]">
              Ce module interactif s’affiche pleinement sur la page publique correspondante.
            </p>
          </div>
        );
      }
      return null;
    }

    const node = renderModule(block);
    if (!node) return null;
    return <>{node}</>;
  };

  const renderBlockContent = (block: PageBlock): React.ReactNode => {
    switch (block.type) {
      case 'header':
        return renderHeaderBlock(block);
      case 'hero-explain':
        return renderHeroExplainBlock(block);
      case 'cards-grid':
        return renderCardsGridBlock(block);
      case 'photos-selection':
        return renderPhotosSelectionBlock(block);
      case 'media-selection':
        return renderMediaSelectionBlock(block);
      case 'text-columns':
        return renderTextColumnsBlock(block);
      case 'cta-banner':
        return renderCtaBannerBlock(block);
      case 'module':
        return renderModuleBlock(block);
      default:
        return null;
    }
  };

  const hasVisibleHeaderBlock = visibleBlocks.some((b) => b.type === 'header');

  return (
    <section id={sectionId} className="space-y-8 min-w-0">
      {!hasVisibleHeaderBlock && (
        <PageOverrideBanner pageId={pageId} adminSettings={adminSettings} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-start min-w-0">
        {visibleBlocks.map((block) => {
          const content = renderBlockContent(block);
          if (!content) return null;
          const place = placements[block.id] || {
            colClass: 'md:col-start-1 md:col-end-3',
            rowClass: '',
          };
          return (
            <div
              key={block.id}
              className={`min-w-0 w-full ${place.colClass} ${place.rowClass}`}
            >
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
};
