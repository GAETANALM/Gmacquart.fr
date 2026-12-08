import React, { useEffect, useMemo, useState } from 'react';
import { MediaTrack, WorkbookFamily, WorkbookItem } from '../types';
import { WORKBOOK_FAMILY_META } from '../data/siteStudioDefaults';

/* ============================================================================
 * 1. MODALE DÉTAIL CRÉATION (PARTAGÉE ENTRE CRÉATIONS & PAGES THÉMATIQUES)
 * ========================================================================== */

export interface CreationDetailModalProps {
  item: WorkbookItem | null;
  tracks: MediaTrack[];
  onClose: () => void;
  onPlayMedia: (trackId: string) => void;
  onDiscussTopic: (topic: string) => void;
}

export const CreationDetailModal: React.FC<CreationDetailModalProps> = ({
  item,
  tracks,
  onClose,
  onPlayMedia,
  onDiscussTopic,
}) => {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1D18]/80 backdrop-blur-md p-3 sm:p-6 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto atelier-card border border-[#163029]/20 rounded-3xl p-5 sm:p-8 space-y-6 shadow-2xl animate-kiosk-fade"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#163029]/10">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#8A562C]">
              <span>{item.familyLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0369A1]">
                {item.status === 'termine' ? 'Réalisation terminée' : 'Chantier en cours'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[#3D5E52]">{item.yearLabel}</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {item.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#E2EFE6] border border-[#163029]/15 text-xs font-semibold text-[#11241E] hover:bg-[#D5E7DB] shrink-0"
          >
            Fermer ✕
          </button>
        </div>

        {item.imageSrc && (
          <div className="rounded-2xl overflow-hidden bg-[#0F231C]/5 border border-[#163029]/10 flex items-center justify-center">
            <img
              src={item.imageSrc}
              alt={item.imageAlt || item.title}
              referrerPolicy="no-referrer"
              className="w-auto max-w-full max-h-[40vh] object-contain mx-auto block"
            />
          </div>
        )}

        <p className="text-base text-[#1F3A30] leading-[1.78] max-w-[65ch]">{item.story}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#163029]/10">
          <div className="space-y-2.5">
            <p className="font-mono text-xs font-semibold text-[#8A562C]">
              Matériaux &amp; outils mobilisés
            </p>
            <ul className="space-y-2 text-sm text-[#244237]">
              {item.materials.map((mat, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-[#8A562C] font-bold">
                    ·
                  </span>
                  <span>{mat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-xs font-semibold text-[#1E5643]">Étapes sur l’établi</p>
            <ol className="space-y-2 text-sm text-[#244237]">
              {item.steps.map((st, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs font-semibold text-[#0369A1] mt-0.5"
                  >
                    —
                  </span>
                  <span>{st}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="pt-3 border-t border-[#163029]/10 flex flex-wrap items-center justify-between gap-3">
          {item.linkedMediaId && tracks.some((t) => t.id === item.linkedMediaId) && (
            <button
              type="button"
              onClick={() => onPlayMedia(item.linkedMediaId!)}
              className="min-h-[42px] px-4 py-2 rounded-xl atelier-sky border border-[#0284C7]/35 text-xs font-semibold text-[#0369A1] hover:border-[#0284C7]"
            >
              ▶ Écouter / Voir le média lié
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onDiscussTopic(`Création : ${item.title}`);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
          >
            Poser une question sur cette création →
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. PAGE CRÉATIONS (TOUTES LES RÉALISATIONS CLASSÉES PAR THÈME)
 * ========================================================================== */

interface WorkbookSectionViewProps {
  items: WorkbookItem[];
  tracks: MediaTrack[];
  onPlayMedia: (trackId: string) => void;
  onOpenAdmin: () => void;
  onDiscussTopic: (topic: string) => void;
  hideHeader?: boolean;
}

export const WorkbookSectionView: React.FC<WorkbookSectionViewProps> = ({
  items,
  tracks,
  onPlayMedia,
  onOpenAdmin,
  onDiscussTopic,
  hideHeader = false,
}) => {
  const [selectedFamily, setSelectedFamily] = useState<'all' | WorkbookFamily>('all');
  const [featuredFirst, setFeaturedFirst] = useState(true);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  const visibleItems = useMemo(() => {
    const filtered =
      selectedFamily === 'all' ? items : items.filter((w) => w.family === selectedFamily);
    return featuredFirst
      ? [...filtered].sort((a, b) => Number(b.featured) - Number(a.featured))
      : filtered;
  }, [items, selectedFamily, featuredFirst]);

  const activeItem = useMemo(
    () => items.find((w) => w.id === activeItemId) || null,
    [items, activeItemId]
  );

  return (
    <section id="site-creations" className="space-y-8 min-w-0">
      {!hideHeader && (
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl min-w-0">
            <p className="text-xs font-mono font-medium text-[#8A562C]">
              Créations &amp; réalisations concrètes
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#11241E] prose-readable hover-text-lift">
              Toutes mes créations, classées par grand thème
            </h2>
            <p className="text-sm sm:text-base text-[#2F4E42] leading-[1.72] prose-readable hover-text-lift">
              Menuiserie et réseau miniature HO, patronage paramétrique Seamly2D, ordinateurs zombis
              sous Linux, pièces imprimées en 3D, images de drone, créations sonores et cuisine sur
              braise : chaque fiche détaille les étapes et les matériaux.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFeaturedFirst((p) => !p)}
              aria-pressed={featuredFirst}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                featuredFirst
                  ? 'bg-[#8A562C] border-[#8A562C] text-white'
                  : 'atelier-card border-[#163029]/15 text-[#142822]'
              }`}
            >
              {featuredFirst ? '★ Mises en avant d’abord' : 'Ordre chronologique'}
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap"
            >
              + Ajouter une création
            </button>
          </div>
        </div>
      )}

      {/* 4 Families Filter Bar */}
      <div className="atelier-card border border-[#163029]/12 rounded-2xl p-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filtrer les créations par famille"
          className="flex flex-wrap items-center gap-1.5"
        >
          {WORKBOOK_FAMILY_META.map((fam) => {
            const isSelected = selectedFamily === fam.id;
            const count =
              fam.id === 'all' ? items.length : items.filter((w) => w.family === fam.id).length;
            return (
              <button
                key={fam.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedFamily(fam.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#163029] text-[#F4FAF6] font-semibold shadow-xs'
                    : 'text-[#2E4D41] hover:bg-[#DCECE1]/70 hover:text-[#11241E]'
                }`}
              >
                <span>{fam.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isSelected ? 'text-[#86EFAC]' : 'text-[#3D5E52]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {hideHeader && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 px-1">
            <button
              type="button"
              onClick={() => setFeaturedFirst((p) => !p)}
              aria-pressed={featuredFirst}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                featuredFirst
                  ? 'bg-[#8A562C] border-[#8A562C] text-white'
                  : 'bg-white border-[#163029]/15 text-[#142822]'
              }`}
            >
              {featuredFirst ? '★ Mises en avant d’abord' : 'Ordre chronologique'}
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap"
            >
              + Ajouter une création
            </button>
          </div>
        )}
      </div>

      {/* Creations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
        {visibleItems.map((item) => {
          const cardSurface =
            item.tone === 'wood'
              ? 'atelier-wood border-[#B47846]/28'
              : item.tone === 'sky'
                ? 'atelier-sky border-[#0284C7]/24'
                : 'atelier-card border-[#163029]/12';
          const hasMedia =
            item.linkedMediaId && tracks.some((t) => t.id === item.linkedMediaId);

          return (
            <article
              key={item.id}
              className={`hover-card-lift rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0 ${cardSurface} ${
                item.featured ? 'ring-1 ring-[#B47846]/60' : ''
              }`}
            >
              <div className="space-y-3 min-w-0">
                {item.imageSrc && (
                  <button
                    type="button"
                    onClick={() => setActiveItemId(item.id)}
                    className="hover-photo-frame w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5 cursor-pointer"
                  >
                    <img
                      src={item.imageSrc}
                      alt={item.imageAlt || item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-auto h-auto max-w-full max-h-56 object-contain rounded-lg mx-auto block"
                    />
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#3D5E52]">
                  {item.featured && (
                    <>
                      <span className="text-[#8A562C] font-semibold">★ En avant</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="text-[#0369A1] font-medium">{item.familyLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.status === 'termine' ? 'Terminé' : 'En cours'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.yearLabel}</span>
                </div>

                <h3 className="font-display text-lg font-semibold text-[#11241E] leading-snug prose-readable hover-text-lift">
                  {item.title}
                </h3>

                <p className="text-sm text-[#244237] leading-[1.68] prose-readable">
                  {item.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#163029]/10 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveItemId(item.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors"
                >
                  Ouvrir la fiche →
                </button>

                {hasMedia && (
                  <button
                    type="button"
                    onClick={() => onPlayMedia(item.linkedMediaId!)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/80 border border-[#0284C7]/35 text-xs font-semibold text-[#0369A1] hover:bg-white"
                  >
                    ▶ Écouter
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Creation Detail Sheet Modal */}
      <CreationDetailModal
        item={activeItem}
        tracks={tracks}
        onClose={() => setActiveItemId(null)}
        onPlayMedia={onPlayMedia}
        onDiscussTopic={onDiscussTopic}
      />
    </section>
  );
};
