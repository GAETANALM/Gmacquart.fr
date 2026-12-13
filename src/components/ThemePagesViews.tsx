import React, { Suspense, useMemo, useRef, useState } from 'react';
import {
  GalleryPhotoItem,
  MediaTrack,
  PersonalDossier,
  SiteContentConfig,
  WorkbookItem,
} from '../types';
import type { PageId } from '../data/navigationConfig';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { CreationDetailModal } from './BlogWorkbookAdminViews';
import { MusicLibraryView } from './MusicLibraryView';
import { PageBlockRenderer } from './PageBlockRenderer';
import { AppErrorBoundary } from './AppErrorBoundary';
import {
  PageBlockAction,
  PageModuleBlock,
  resolvePageBlocks,
} from '../data/pageBlocksStore';
import { UnifiedPlaylist, UnifiedPlaylistTrack } from '../data/playlistLibrary';
import {
  AdminSiteSettings,
  DEFAULT_CREATION_MEDIA_SHOWCASE_CARDS,
  DEFAULT_MEDIA_DISCIPLINE_CARDS,
  INITIAL_ADMIN_SITE_SETTINGS,
  resolveManagedCard,
  sanitizeExternalUrl,
} from '../data/adminBackofficeStore';
import theseePcPhiloUrl from '../assets/images/thesee_bateau_pc_philo_1796466111501.webp';
import tourZombieUrl from '../assets/images/tour_zombie_composants_linux_1796238337850.webp';
import espritCritiqueBoussoleUrl from '../assets/images/esprit_critique_boussole_1796489939578.webp';
import cerveauAssistantUrl from '../assets/images/cerveau_cybernetique_assistant_1796238336723.webp';
import caricaturePolyvalentUrl from '../assets/images/caricature_polyvalent_android_1796238940645.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';

const Model3DViewer = lazyWithRetry(
  () => import('./Model3DViewer').then((m) => ({ default: m.Model3DViewer })),
  'Model3DViewer'
);

export type DedicatedThemePageId =
  | 'intellectuel'
  | 'atelier'
  | 'tech-ia'
  | 'visites-nature'
  | 'cuisine'
  | 'creation-media';

export interface ThemeLightboxItem {
  src: string;
  categoryLabel: string;
  title: string;
  caption?: string;
}

interface ThemePagesViewsProps {
  themePage: DedicatedThemePageId;
  dossier: PersonalDossier;
  primaryPhotoSrc?: string;
  secondaryPhotoSrc: string;
  bench?: SiteContentConfig['bench'];
  galleryItems: GalleryPhotoItem[];
  workbookItems: WorkbookItem[];
  mediaTracks: MediaTrack[];
  onPlayMedia: (trackId: string, autoPlay?: boolean) => void;
  playlists: UnifiedPlaylist[];
  activePlaylistId: string;
  activeTrackId: string;
  isMediaPlaying: boolean;
  onPlayPlaylistTrack: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onToggleMediaPlay: () => void;
  onStepTrack: (delta: 1 | -1) => void;
  onOpenBottomPlayer: () => void;
  onCreatePlaylist: (input: {
    title: string;
    description: string;
    tags: string[];
    externalUrl?: string;
  }) => string;
  onDeletePlaylist: (playlistId: string) => void;
  onUpdatePlaylistTags: (playlistId: string, nextTags: string[]) => void;
  onAddTrackToPlaylist: (playlistId: string, track: UnifiedPlaylistTrack) => void;
  onAddLocalFilesToPlaylist: (playlistId: string, files: FileList) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onNavigatePage: (page: PageId) => void;
  onOpenLightbox: (items: ThemeLightboxItem[], index: number) => void;
  onDiscussTopic: (topic: string) => void;
  adminSettings?: AdminSiteSettings;
  onOpenLocalPlaylists?: () => void;
  standaloneModule?: PageModuleBlock;
  renderFallbackModule?: (block: PageModuleBlock) => React.ReactNode;
}

export const ThemePagesViews: React.FC<ThemePagesViewsProps> = ({
  themePage,
  dossier,
  primaryPhotoSrc,
  secondaryPhotoSrc,
  bench,
  galleryItems,
  workbookItems,
  mediaTracks,
  onPlayMedia,
  playlists,
  activePlaylistId,
  activeTrackId,
  isMediaPlaying,
  onPlayPlaylistTrack,
  onToggleMediaPlay,
  onStepTrack,
  onOpenBottomPlayer,
  onCreatePlaylist,
  onDeletePlaylist,
  onUpdatePlaylistTags,
  onAddTrackToPlaylist,
  onAddLocalFilesToPlaylist,
  onRemoveTrackFromPlaylist,
  onNavigatePage,
  onOpenLightbox,
  onDiscussTopic,
  adminSettings,
  onOpenLocalPlaylists,
  standaloneModule,
  renderFallbackModule,
}) => {
  const effectiveAdminSettings = adminSettings || INITIAL_ADMIN_SITE_SETTINGS;
  const [activeCreationId, setActiveCreationId] = useState<string | null>(null);
  const [kioskIndex, setKioskIndex] = useState(0);
  const [atelierPhotoFilter, setAtelierPhotoFilter] = useState<
    'tous' | 'modelisme-ho' | 'impression-3d' | 'jardin'
  >('tous');
  const [seasonSplit, setSeasonSplit] = useState<number>(50);
  const [visitPhotoFilter, setVisitPhotoFilter] = useState<
    'tous' | 'bretagne-mer' | 'patrimoine-saisons' | 'rails-aviation'
  >('tous');
  const [cuisinePhotoFilter, setCuisinePhotoFilter] = useState<
    'tous' | 'table-four' | 'potager-bocaux'
  >('tous');
  const [mediaDisciplineFilter, setMediaDisciplineFilter] = useState<
    'tous' | 'musique' | 'photo-video' | 'jeux-video' | 'conception-3d' | 'visuel-web'
  >('tous');
  const kioskRailRef = useRef<HTMLDivElement | null>(null);

  const paragraphs = useMemo(
    () =>
      dossier.whoIAm
        .split('\n\n')
        .map((p) => p.trim())
        .filter(Boolean),
    [dossier.whoIAm]
  );

  const activeCreation = useMemo(
    () => workbookItems.find((item) => item.id === activeCreationId) || null,
    [workbookItems, activeCreationId]
  );

  const openPhotoGroup = (photos: GalleryPhotoItem[], clickedIndex: number) => {
    const items: ThemeLightboxItem[] = photos
      .filter((p) => Boolean(p.src))
      .map((p) => ({
        src: p.src!,
        categoryLabel: p.categoryLabel,
        title: p.title,
        caption: p.caption,
      }));
    if (items.length === 0) return;
    onOpenLightbox(items, Math.min(clickedIndex, items.length - 1));
  };

  const scrollKioskTo = (nextIndex: number, total: number) => {
    if (total <= 0) return;
    const bounded = (nextIndex + total) % total;
    setKioskIndex(bounded);
    const rail = kioskRailRef.current;
    if (!rail) return;
    const child = rail.children.item(bounded) as HTMLElement | null;
    if (child) {
      rail.scrollTo({
        left: Math.max(0, child.offsetLeft - rail.offsetLeft),
        behavior: 'smooth',
      });
    }
  };

  const syncKioskScroll = () => {
    const rail = kioskRailRef.current;
    if (!rail || rail.children.length === 0) return;
    const center = rail.scrollLeft + rail.clientWidth / 2;
    let closest = 0;
    let bestDist = Infinity;
    Array.from(rail.children).forEach((el, idx) => {
      const node = el as HTMLElement;
      const nodeCenter = node.offsetLeft - rail.offsetLeft + node.clientWidth / 2;
      const dist = Math.abs(nodeCenter - center);
      if (dist < bestDist) {
        bestDist = dist;
        closest = idx;
      }
    });
    setKioskIndex(closest);
  };

  const scrollToLocalPlaylists = () => {
    if (onOpenLocalPlaylists) {
      onOpenLocalPlaylists();
      return;
    }
    document
      .getElementById('mediatheque-locale')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSpecialAction = (action: NonNullable<PageBlockAction['specialAction']>) => {
    if (action === 'open-playlists') {
      scrollToLocalPlaylists();
      return;
    }
    if (action === 'open-3d-viewer') {
      if (themePage !== 'creation-media') {
        onNavigatePage('creation-media');
        window.setTimeout(() => {
          document
            .getElementById('lecteur-3d')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
      } else {
        document
          .getElementById('lecteur-3d')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    if (action === 'open-admin') {
      onNavigatePage('admin');
      return;
    }
    if (action === 'open-diaporama') {
      const photos = galleryItems.filter((g) => Boolean(g.src));
      if (photos.length > 0) {
        openPhotoGroup(photos, 0);
      }
    }
  };

  const renderLinkedCreations = (
    items: WorkbookItem[],
    heading: string,
    emptyHint?: string
  ) => {
    if (items.length === 0 && !emptyHint) return null;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#11241E]">
              {heading}
            </h3>
            <p className="text-xs text-[#3D5E52] tabular-nums">
              {items.length} fiche{items.length > 1 ? 's' : ''} documentée
              {items.length > 1 ? 's' : ''} dans ce thème
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigatePage('creations')}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#0369A1] hover:underline whitespace-nowrap"
          >
            Voir toutes les créations →
          </button>
        </div>

        {items.length === 0 ? (
          <div className="atelier-card border border-[#163029]/12 rounded-2xl p-5 text-sm text-[#2F4E42]">
            {emptyHint}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {items.map((item) => {
              const cardSurface =
                item.tone === 'wood'
                  ? 'atelier-wood border-[#B47846]/28'
                  : item.tone === 'sky'
                    ? 'atelier-sky border-[#0284C7]/24'
                    : 'atelier-card border-[#163029]/12';
              const hasMedia =
                item.linkedMediaId && mediaTracks.some((t) => t.id === item.linkedMediaId);

              return (
                <article
                  key={item.id}
                  className={`hover-card-lift rounded-2xl border p-4 flex flex-col justify-between gap-3.5 min-w-0 ${cardSurface}`}
                >
                  <div className="space-y-2.5 min-w-0">
                    {item.imageSrc && (
                      <button
                        type="button"
                        onClick={() => setActiveCreationId(item.id)}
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
                      <span>{item.status === 'termine' ? 'Terminé' : 'En cours'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.yearLabel}</span>
                    </div>

                    <h4 className="font-display text-base sm:text-lg font-semibold text-[#11241E] leading-snug">
                      {item.title}
                    </h4>

                    <p className="text-xs sm:text-sm text-[#244237] leading-[1.65]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#163029]/10 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCreationId(item.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors"
                    >
                      Ouvrir la fiche →
                    </button>

                    {hasMedia && (
                      <button
                        type="button"
                        onClick={() => onPlayMedia(item.linkedMediaId!, true)}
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
        )}
      </div>
    );
  };

  const renderIntellectuelKiosk = () => {
    const intellectualChapters = [
      {
        label: 'Polyvalence',
        heading: 'La polyvalence assumée',
        src: secondaryPhotoSrc,
        photoLabel:
          'Couteau suisse de la polyvalence : bois, couture, drone, rail HO, jardinage, philo & bricolage',
        text: paragraphs[0] || '',
      },
      {
        label: 'Philosophie',
        heading: 'Le bateau de Thésée & le tournevis',
        src: theseePcPhiloUrl,
        photoLabel: 'Le bateau de Thésée face au vieux PC ouvert à 17h55',
        text:
          paragraphs[2] ||
          dossier.whatMotivatesMe ||
          'Entre le bateau de Thésée et un vieux PC dont j’ai changé la RAM, le disque et l’OS… est-ce encore la même machine, ou juste une façon têtue de négocier avec l’obsolescence ?',
      },
      {
        label: 'Esprit critique',
        heading: 'Comprendre avant de croire',
        src: espritCritiqueBoussoleUrl,
        photoLabel: 'Loupe en laiton, pied à coulisse et carnets de méthode sur établi en chêne',
        text: 'Démonter un objet apprend vite une règle qui vaut aussi pour les idées : avant d’adopter une certitude ou de répéter un slogan, mieux vaut regarder comment c’est assemblé dessous. Entre vulgarisation scientifique, histoire des techniques et sciences humaines, j’aime croiser les sources, repérer mes propres biais et accepter de dire « je ne sais pas encore » — sans cynisme, juste par honnêteté intellectuelle.',
      },
    ];
    const currentChap = intellectualChapters[kioskIndex] || intellectualChapters[0];

    return (
      <div className="space-y-4 w-full min-w-0">
        <div className="atelier-card border border-[#163029]/12 rounded-2xl p-3 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {intellectualChapters.map((chap, idx) => {
              const isActive = idx === kioskIndex;
              return (
                <button
                  key={chap.label}
                  type="button"
                  onClick={() => scrollKioskTo(idx, intellectualChapters.length)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'text-[#2F4E42] hover:bg-[#E6F1EA] hover:text-[#11241E]'
                  }`}
                >
                  {chap.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
            <span className="text-[11px] font-mono text-[#5A4230] hidden sm:inline">
              Glissez les fiches horizontalement
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollKioskTo(kioskIndex - 1, intellectualChapters.length)}
                aria-label="Chapitre précédent"
                className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-[#E6F1EA] border border-[#163029]/15 text-xs font-semibold text-[#11241E] hover:border-[#0284C7]/50"
              >
                ←
              </button>
              <span className="font-mono text-xs text-[#3D5E52] tabular-nums px-1">
                {kioskIndex + 1} / {intellectualChapters.length}
              </span>
              <button
                type="button"
                onClick={() => scrollKioskTo(kioskIndex + 1, intellectualChapters.length)}
                aria-label="Chapitre suivant"
                className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
              >
                →
              </button>
            </div>
          </div>
        </div>

        <div
          ref={kioskRailRef}
          onScroll={syncKioskScroll}
          aria-label={`Lecture kiosque : ${currentChap.heading}`}
          className="flex items-start gap-4 overflow-x-auto touch-snap-rail no-scrollbar pb-2"
        >
          {intellectualChapters.map((chap, chapIdx) => (
            <article
              key={chap.label}
              className="w-[92%] sm:w-full shrink-0 touch-snap-card min-w-0 atelier-card border border-[#163029]/12 rounded-3xl p-5 sm:p-8"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-6 items-center">
                <div className="lg:col-span-5 min-w-0 w-full flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLightbox(
                        intellectualChapters.map((c) => ({
                          src: c.src,
                          categoryLabel: 'Intellectuel & Philosophie',
                          title: c.heading,
                          caption: c.photoLabel,
                        })),
                        chapIdx
                      )
                    }
                    className="hover-photo-frame group w-full max-w-md lg:max-w-full min-w-0 p-2.5 rounded-2xl atelier-wood border border-[#B47846]/30 hover:border-[#0284C7]/55 transition-all cursor-zoom-in text-left overflow-hidden"
                    aria-label={`Agrandir ${chap.photoLabel}`}
                  >
                    <div className="w-full min-w-0 overflow-hidden rounded-xl flex items-center justify-center bg-[#F4EFE8] p-1.5">
                      <img
                        src={chap.src}
                        alt={chap.photoLabel}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="w-auto h-auto max-w-full max-h-[340px] sm:max-h-[400px] object-contain group-hover:scale-[1.02] transition-transform duration-300 rounded-lg mx-auto block"
                      />
                    </div>
                    <div className="px-1.5 pt-2 pb-0.5 flex items-center justify-between gap-2 text-xs text-[#5A4230]">
                      <span className="truncate min-w-0">{chap.photoLabel}</span>
                      <span className="font-mono font-medium text-[#0369A1] group-hover:underline shrink-0">
                        Agrandir
                      </span>
                    </div>
                  </button>
                </div>

                <div className="lg:col-span-7 min-w-0 space-y-3">
                  <p className="font-mono text-xs font-medium text-[#8A562C]">{chap.label}</p>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E] prose-readable">
                    {chap.heading}
                  </h3>
                  <p className="text-[16px] sm:text-[17px] text-[#1D362D] leading-[1.82] max-w-[60ch] prose-readable">
                    {chap.text}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  };

  const renderAtelierPhotos = (block: PageModuleBlock) => {
    const rawAtelierPhotos = galleryItems.filter((g) => g.category === 'bricolage-jardin');

    const getAtelierPhotoBucket = (
      photo: GalleryPhotoItem
    ): 'modelisme-ho' | 'impression-3d' | 'jardin' => {
      if (photo.id.startsWith('gal-3d-')) return 'impression-3d';
      if (photo.id.startsWith('gal-ho-')) return 'modelisme-ho';
      return 'jardin';
    };

    const getAtelierBucketLabel = (
      bucket: 'modelisme-ho' | 'impression-3d' | 'jardin'
    ): string => {
      if (bucket === 'impression-3d') return 'Impression 3D';
      if (bucket === 'modelisme-ho') return 'Train & Modélisme HO';
      return 'Jardin';
    };

    const orderedAtelierPhotos = [
      ...rawAtelierPhotos.filter((p) => getAtelierPhotoBucket(p) === 'modelisme-ho'),
      ...rawAtelierPhotos.filter((p) => getAtelierPhotoBucket(p) === 'impression-3d'),
      ...rawAtelierPhotos.filter((p) => getAtelierPhotoBucket(p) === 'jardin'),
    ];

    const filteredAtelierPhotos =
      atelierPhotoFilter === 'tous'
        ? orderedAtelierPhotos
        : orderedAtelierPhotos.filter((p) => getAtelierPhotoBucket(p) === atelierPhotoFilter);

    const hoCount = orderedAtelierPhotos.filter(
      (p) => getAtelierPhotoBucket(p) === 'modelisme-ho'
    ).length;
    const print3dCount = orderedAtelierPhotos.filter(
      (p) => getAtelierPhotoBucket(p) === 'impression-3d'
    ).length;
    const jardinCount = orderedAtelierPhotos.filter(
      (p) => getAtelierPhotoBucket(p) === 'jardin'
    ).length;

    return (
      <div className="space-y-5 pt-2 border-t border-[#163029]/12 min-w-0">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono font-semibold text-[#8A562C]">
              {block.kicker || 'Bibliothèque atelier'}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {block.title || 'Train modélisme HO, impression 3D & établi'}
            </h3>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <p className="text-xs sm:text-sm text-[#4A3525] tabular-nums">
                {filteredAtelierPhotos.length} cliché
                {filteredAtelierPhotos.length > 1 ? 's' : ''} · Cliquer pour agrandir en plein écran
              </p>
              <button
                type="button"
                onClick={() => handleSpecialAction('open-3d-viewer')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
              >
                Ouvrir le lecteur d’objets 3D →
              </button>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer la bibliothèque atelier"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'tous', label: `Tout voir (${orderedAtelierPhotos.length})` },
                { id: 'modelisme-ho', label: `Train & Modélisme HO (${hoCount})` },
                { id: 'impression-3d', label: `Impression 3D (${print3dCount})` },
                ...(jardinCount > 0
                  ? [{ id: 'jardin' as const, label: `Jardin (${jardinCount})` }]
                  : []),
              ] as const
            ).map((tab) => {
              const active = atelierPhotoFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAtelierPhotoFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#163029] text-[#F4FAF6] shadow-sm'
                      : 'bg-[#F4FAF6] border border-[#163029]/12 text-[#244237] hover:border-[#8A562C]/50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredAtelierPhotos.map((photo, idx) => {
            const bucket = getAtelierPhotoBucket(photo);
            const bucketTone =
              bucket === 'impression-3d'
                ? 'text-[#8A562C]'
                : bucket === 'modelisme-ho'
                  ? 'text-[#0369A1]'
                  : 'text-[#1E5643]';

            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => openPhotoGroup(filteredAtelierPhotos, idx)}
                className="hover-card-lift group text-left atelier-wood border border-[#B47846]/25 hover:border-[#8A562C]/60 rounded-2xl p-3 flex flex-col gap-2.5 min-w-0 cursor-zoom-in"
              >
                {photo.src && (
                  <div className="w-full rounded-xl overflow-hidden bg-[#23170E]/6 flex items-center justify-center p-1.5">
                    <img
                      src={photo.src}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-auto h-auto max-w-full max-h-60 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                    />
                  </div>
                )}
                <div className="space-y-1 px-0.5">
                  <p className={`font-mono text-[11px] font-semibold ${bucketTone}`}>
                    {getAtelierBucketLabel(bucket)}
                  </p>
                  <p className="font-display text-sm sm:text-base font-semibold text-[#1E140C] leading-snug">
                    {photo.title}
                  </p>
                  <p className="text-xs text-[#4A3525] leading-relaxed">{photo.caption}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderVisitesSeasonComparator = (block: PageModuleBlock) => {
    const visitPhotos = galleryItems.filter((g) => g.category === 'visites-monuments-nature');
    const springPhoto = visitPhotos.find((p) => p.id === 'gal-manoir-printemps');
    const autumnPhoto = visitPhotos.find((p) => p.id === 'gal-manoir-automne');
    if (!springPhoto?.src || !autumnPhoto?.src) return null;

    return (
      <div className="atelier-sage-panel border border-[#1E5643]/22 rounded-3xl p-5 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="font-mono text-xs font-semibold text-[#1E5643]">
              {block.kicker || 'Comparateur de saisons · Vue aérienne'}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {block.title || 'Un même domaine breton, printemps ↔ automne'}
            </h3>
            <p className="text-xs sm:text-sm text-[#2F4E42] leading-relaxed">
              {block.subtitle ||
                'Faites glisser le curseur pour voir les haies et le bâti changer de palette d’une saison à l’autre.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {[
              { label: 'Printemps', value: 100 },
              { label: '50 / 50', value: 50 },
              { label: 'Automne', value: 0 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setSeasonSplit(preset.value)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${
                  seasonSplit === preset.value
                    ? 'bg-[#163029] text-[#F4FAF6]'
                    : 'bg-white/80 border border-[#163029]/14 text-[#11241E] hover:bg-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => openPhotoGroup([springPhoto, autumnPhoto], 0)}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white/80 border border-[#0284C7]/30 text-xs font-semibold text-[#0369A1] hover:bg-white"
            >
              Plein écran
            </button>
          </div>
        </div>

        <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[54vh] rounded-2xl overflow-hidden border border-[#163029]/18 bg-[#0F231C] select-none">
          <img
            src={autumnPhoto.src}
            alt={autumnPhoto.title}
            referrerPolicy="no-referrer"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover block"
          />
          <img
            src={springPhoto.src}
            alt={springPhoto.title}
            referrerPolicy="no-referrer"
            decoding="async"
            style={{ clipPath: `inset(0 ${100 - seasonSplit}% 0 0)` }}
            className="absolute inset-0 w-full h-full object-cover block"
          />
          <div
            aria-hidden="true"
            style={{ left: `${seasonSplit}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.65)] pointer-events-none"
          />
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#163029]/82 text-[#F4FAF6] text-[11px] font-mono font-semibold pointer-events-none">
            Printemps
          </span>
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#8A562C]/88 text-white text-[11px] font-mono font-semibold pointer-events-none">
            Automne
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-[#1E5643] shrink-0">Printemps</span>
          <input
            type="range"
            min={0}
            max={100}
            value={seasonSplit}
            onChange={(e) => setSeasonSplit(Number(e.target.value))}
            aria-label="Curseur de comparaison entre le printemps et l’automne"
            className="w-full accent-[#163029] cursor-ew-resize"
          />
          <span className="text-xs font-mono text-[#8A562C] shrink-0">Automne</span>
        </div>
      </div>
    );
  };

  const renderVisitesPhotos = (block: PageModuleBlock) => {
    const visitPhotos = galleryItems.filter((g) => g.category === 'visites-monuments-nature');
    const getVisitBucket = (
      photo: GalleryPhotoItem
    ): 'bretagne-mer' | 'patrimoine-saisons' | 'rails-aviation' => {
      if (photo.id === 'gal-tgv-391' || photo.id === 'gal-concorde') {
        return 'rails-aviation';
      }
      if (photo.id === 'gal-st-malo' || photo.id === 'gal-fort-la-latte') {
        return 'bretagne-mer';
      }
      return 'patrimoine-saisons';
    };

    const filteredVisitPhotos =
      visitPhotoFilter === 'tous'
        ? visitPhotos
        : visitPhotos.filter((p) => getVisitBucket(p) === visitPhotoFilter);

    return (
      <div className="space-y-5 min-w-0">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            {block.kicker && (
              <p className="text-xs font-mono font-semibold text-[#0369A1]">{block.kicker}</p>
            )}
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {block.title || 'Monuments, Bretagne, trains & nature en photos'}
            </h3>
            <p className="text-xs sm:text-sm text-[#3D5E52] tabular-nums">
              {filteredVisitPhotos.length} cliché{filteredVisitPhotos.length > 1 ? 's' : ''} ·
              Cliquer pour agrandir en plein écran
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer les photos de visites et nature"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'tous', label: 'Tout voir' },
                { id: 'bretagne-mer', label: 'Côte d’Émeraude' },
                { id: 'patrimoine-saisons', label: 'Patrimoine & Saisons' },
                { id: 'rails-aviation', label: 'Trains & Aviation' },
              ] as const
            ).map((tab) => {
              const active = visitPhotoFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setVisitPhotoFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'bg-[#F4FAF6] border border-[#163029]/12 text-[#244237] hover:border-[#0284C7]/45'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredVisitPhotos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => openPhotoGroup(filteredVisitPhotos, idx)}
              className="hover-card-lift group text-left atelier-card border border-[#163029]/12 hover:border-[#0284C7]/50 rounded-2xl p-3 flex flex-col gap-2.5 min-w-0 cursor-zoom-in"
            >
              {photo.src && (
                <div className="w-full rounded-xl overflow-hidden bg-[#0F231C]/6 flex items-center justify-center p-1.5">
                  <img
                    src={photo.src}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-auto h-auto max-w-full max-h-60 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                  />
                </div>
              )}
              <div className="space-y-1 px-0.5">
                <p className="font-display text-sm sm:text-base font-semibold text-[#11241E] leading-snug">
                  {photo.title}
                </p>
                <p className="text-xs text-[#2F4E42] leading-relaxed">{photo.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderCuisinePhotos = (block: PageModuleBlock) => {
    const cuisinePhotos = galleryItems.filter((g) => g.category === 'cuisine-gastronomie');
    const potagerBocauxIds = new Set([
      'gal-cuisine-bocaux-sauces',
      'gal-cuisine-romarin-deshydrateur',
      'gal-cuisine-recolte-printemps',
      'gal-cuisine-oignons-haricots',
      'gal-cuisine-courgettes-aubergine',
      'gal-cuisine-retour-potager',
      'gal-cuisine-carre-aromatiques',
    ]);

    const getCuisinePhotoBucket = (
      photo: GalleryPhotoItem
    ): 'table-four' | 'potager-bocaux' =>
      potagerBocauxIds.has(photo.id) ? 'potager-bocaux' : 'table-four';

    const filteredCuisinePhotos =
      cuisinePhotoFilter === 'tous'
        ? cuisinePhotos
        : cuisinePhotos.filter((p) => getCuisinePhotoBucket(p) === cuisinePhotoFilter);

    const tableFourCount = cuisinePhotos.filter(
      (p) => getCuisinePhotoBucket(p) === 'table-four'
    ).length;
    const potagerCount = cuisinePhotos.filter(
      (p) => getCuisinePhotoBucket(p) === 'potager-bocaux'
    ).length;

    return (
      <div className="space-y-5 pt-2 border-t border-[#163029]/12 min-w-0">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono font-semibold text-[#8A562C]">
              {block.kicker || 'Bibliothèque cuisine'}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {block.title || 'Côté table, four, braise & récoltes'}
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3525] tabular-nums">
              {filteredCuisinePhotos.length} cliché
              {filteredCuisinePhotos.length > 1 ? 's' : ''} · Cliquer pour agrandir en plein écran
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer la bibliothèque cuisine"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'tous', label: `Tout voir (${cuisinePhotos.length})` },
                { id: 'table-four', label: `Table, four & braise (${tableFourCount})` },
                { id: 'potager-bocaux', label: `Potager & bocaux (${potagerCount})` },
              ] as const
            ).map((tab) => {
              const active = cuisinePhotoFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCuisinePhotoFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#8A562C] text-white shadow-sm'
                      : 'bg-white/80 text-[#4A3525] border border-[#B47846]/25 hover:border-[#8A562C]/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredCuisinePhotos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => openPhotoGroup(filteredCuisinePhotos, idx)}
              className="hover-card-lift group text-left atelier-wood border border-[#B47846]/25 hover:border-[#8A562C]/60 rounded-2xl p-3 flex flex-col gap-2.5 min-w-0 cursor-zoom-in"
            >
              {photo.src && (
                <div className="w-full rounded-xl overflow-hidden bg-[#23170E]/6 flex items-center justify-center p-1.5">
                  <img
                    src={photo.src}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-auto h-auto max-w-full max-h-60 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                  />
                </div>
              )}
              <div className="space-y-1 px-0.5">
                <p className="font-display text-sm sm:text-base font-semibold text-[#1E140C] leading-snug">
                  {photo.title}
                </p>
                <p className="text-xs text-[#4A3525] leading-relaxed">{photo.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderMediaDisciplines = (block: PageModuleBlock) => {
    const managedDisciplineCards = DEFAULT_MEDIA_DISCIPLINE_CARDS.map((card) =>
      resolveManagedCard(card, effectiveAdminSettings)
    ).filter((c): c is NonNullable<typeof c> => c !== null && c.pageId === 'creation-media');
    if (managedDisciplineCards.length === 0) return null;

    const filteredDisciplines =
      mediaDisciplineFilter === 'tous'
        ? managedDisciplineCards
        : managedDisciplineCards.filter((d) => (d.tags || []).includes(mediaDisciplineFilter));

    return (
      <div className="space-y-5 pt-2 border-t border-[#163029]/12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono font-semibold text-[#0369A1]">
              {block.kicker || 'Terrains d’expérimentation'}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {block.title || 'Ce qu’on explore dans cette partie média'}
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer les disciplines de création média"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'tous', label: `Tout voir (${managedDisciplineCards.length})` },
                { id: 'musique', label: 'Musique' },
                { id: 'photo-video', label: 'Photo & Vidéo' },
                { id: 'jeux-video', label: 'Jeux vidéo' },
                { id: 'conception-3d', label: 'Conception 3D' },
                { id: 'visuel-web', label: 'Visuel & Web' },
              ] as const
            ).map((tab) => {
              const isActive = mediaDisciplineFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setMediaDisciplineFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap tabular-nums ${
                    isActive
                      ? 'bg-[#0369A1] text-white shadow-sm'
                      : 'bg-white/85 text-[#1B4254] border border-[#0284C7]/25 hover:border-[#0284C7]/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredDisciplines.map((item) => (
            <article
              key={item.id}
              className="hover-card-lift rounded-2xl bg-white/90 border border-[#0284C7]/22 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="font-semibold text-[#0369A1]">{item.kicker}</span>
                </div>
                <h4 className="font-display text-lg font-semibold text-[#0F2734] leading-snug">
                  {item.title}
                </h4>
                <p className="text-xs sm:text-[13px] text-[#284857] leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-2 border-t border-[#0284C7]/15 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onDiscussTopic(`Création média — ${item.title}`)}
                  className="text-xs font-semibold text-[#0369A1] hover:text-[#075985] transition-colors"
                >
                  En discuter →
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  };

  const renderMediaPlatforms = (block: PageModuleBlock) => {
    const rawSunoCard = resolveManagedCard(
      DEFAULT_CREATION_MEDIA_SHOWCASE_CARDS[0],
      effectiveAdminSettings
    );
    const sunoShowcaseCard = rawSunoCard?.pageId === 'creation-media' ? rawSunoCard : null;
    const rawYoutubeCard = resolveManagedCard(
      DEFAULT_CREATION_MEDIA_SHOWCASE_CARDS[1],
      effectiveAdminSettings
    );
    const youtubeShowcaseCard =
      rawYoutubeCard?.pageId === 'creation-media' ? rawYoutubeCard : null;
    if (!sunoShowcaseCard && !youtubeShowcaseCard) return null;

    const liveSunoPlaylists = playlists.filter(
      (pl) =>
        pl.source === 'suno' ||
        pl.id.startsWith('pl-suno-') ||
        pl.tracks.some((tr) => tr.kind === 'suno-embed')
    );
    const liveYoutubePlaylists = playlists.filter(
      (pl) =>
        pl.source === 'youtube' ||
        pl.id.startsWith('pl-yt-') ||
        pl.tracks.some((tr) => tr.kind === 'youtube-embed')
    );

    const sunoTrackCount = liveSunoPlaylists.reduce((acc, a) => acc + a.tracks.length, 0);
    const youtubeVideoCount = liveYoutubePlaylists.reduce((acc, pl) => acc + pl.tracks.length, 0);
    const firstSunoPlaylist = liveSunoPlaylists.find((p) => p.tracks.length > 0) || liveSunoPlaylists[0];
    const firstYouTubePlaylist =
      liveYoutubePlaylists.find((p) => p.tracks.length > 0) || liveYoutubePlaylists[0];
    const sunoHref =
      sanitizeExternalUrl(sunoShowcaseCard?.externalUrl) || 'https://suno.com/@gaetanmacquart';
    const youtubeHref =
      sanitizeExternalUrl(youtubeShowcaseCard?.externalUrl) ||
      'https://www.youtube.com/@chambresdhotesbbmanoirducl238';

    return (
      <div className="space-y-5 pt-2 border-t border-[#163029]/12">
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold text-[#0369A1]">
            {block.kicker || 'Plateformes & diffusions · Accès direct'}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
            {block.title || 'Mes musiques sur Suno & mes vidéos sur YouTube'}
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {sunoShowcaseCard && (
            <article className="hover-card-lift atelier-sky rounded-3xl border border-[#0284C7]/28 p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-[#0284C7]/25 bg-[#0F231C]/12 shrink-0">
                    <img
                      src={
                        sunoShowcaseCard.imageSrc ||
                        firstSunoPlaylist?.coverUrl ||
                        creationMediaStudioUrl
                      }
                      alt={sunoShowcaseCard.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = creationMediaStudioUrl;
                      }}
                      className="w-full h-full object-contain bg-[#0F231C]/10 block"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-[11px] font-semibold text-[#0369A1] tabular-nums">
                      {sunoShowcaseCard.kicker} · {liveSunoPlaylists.length} album
                      {liveSunoPlaylists.length > 1 ? 's' : ''} · {sunoTrackCount} titre
                      {sunoTrackCount > 1 ? 's' : ''}
                    </p>
                    <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#0F2734] leading-snug">
                      {sunoShowcaseCard.title}
                    </h4>
                    <p className="text-xs sm:text-[13px] text-[#284857] leading-relaxed">
                      {sunoShowcaseCard.description}
                    </p>
                  </div>
                </div>

                {liveSunoPlaylists.length > 0 && (
                  <div className="rounded-2xl bg-white/85 border border-[#0284C7]/18 p-3.5 space-y-2">
                    <p className="font-mono text-[10px] font-semibold text-[#355A6B] uppercase tracking-wider">
                      Playlists &amp; albums Suno ({liveSunoPlaylists.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {liveSunoPlaylists.map((alb) => {
                        const albUrl = sanitizeExternalUrl(alb.externalUrl) || sunoHref;
                        return (
                          <a
                            key={alb.id}
                            href={albUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EEF6FA] border border-[#0284C7]/20 text-xs font-semibold text-[#0F2734] hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
                          >
                            <span>{alb.title}</span>
                            <span className="text-[10px] text-[#0369A1]" aria-hidden="true">
                              ↗
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#0284C7]/18 flex flex-wrap items-center gap-2.5">
                <a
                  href={sunoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs sm:text-sm font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
                >
                  {sunoShowcaseCard.ctaLabel || 'Ouvrir mon profil Suno ↗'}
                </a>
                {firstSunoPlaylist?.tracks[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayPlaylistTrack(
                        firstSunoPlaylist.id,
                        firstSunoPlaylist.tracks[0].id,
                        true
                      );
                      scrollToLocalPlaylists();
                    }}
                    className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-white/90 border border-[#0284C7]/35 text-[#0369A1] text-xs sm:text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap"
                  >
                    ▶ Écouter ici
                  </button>
                )}
              </div>
            </article>
          )}

          {youtubeShowcaseCard && (
            <article className="hover-card-lift atelier-wood rounded-3xl border border-[#B47846]/30 p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-[#B47846]/30 bg-[#23170E]/12 shrink-0">
                    <img
                      src={
                        youtubeShowcaseCard.imageSrc ||
                        firstYouTubePlaylist?.coverUrl ||
                        creationMediaStudioUrl
                      }
                      alt={youtubeShowcaseCard.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = creationMediaStudioUrl;
                      }}
                      className="w-full h-full object-contain bg-[#23170E]/10 block"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-[11px] font-semibold text-[#8A562C] tabular-nums">
                      {youtubeShowcaseCard.kicker} · {liveYoutubePlaylists.length} playlist
                      {liveYoutubePlaylists.length > 1 ? 's' : ''} · {youtubeVideoCount} vidéo
                      {youtubeVideoCount > 1 ? 's' : ''}
                    </p>
                    <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#23170E] leading-snug">
                      {youtubeShowcaseCard.title}
                    </h4>
                    <p className="text-xs sm:text-[13px] text-[#4C3625] leading-relaxed">
                      {youtubeShowcaseCard.description}
                    </p>
                  </div>
                </div>

                {liveYoutubePlaylists.length > 0 && (
                  <div className="rounded-2xl bg-white/85 border border-[#B47846]/22 p-3.5 space-y-2">
                    <p className="font-mono text-[10px] font-semibold text-[#7A4B26] uppercase tracking-wider">
                      Playlists YouTube ({liveYoutubePlaylists.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {liveYoutubePlaylists.map((ytPl) => {
                        const plUrl = sanitizeExternalUrl(ytPl.externalUrl) || youtubeHref;
                        return (
                          <a
                            key={ytPl.id}
                            href={plUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F9EFE5] border border-[#B47846]/25 text-xs font-semibold text-[#23170E] hover:border-[#8A562C] hover:text-[#8A562C] transition-colors"
                          >
                            <span>{ytPl.title.replace(' (YouTube)', '')}</span>
                            <span className="text-[10px] text-[#8A562C]" aria-hidden="true">
                              ↗
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#B47846]/22 flex flex-wrap items-center gap-2.5">
                <a
                  href={youtubeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap"
                >
                  {youtubeShowcaseCard.ctaLabel || 'Ouvrir la chaîne YouTube ↗'}
                </a>
                <a
                  href="https://www.youtube.com/@chambresdhotesbbmanoirducl238/playlists"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-xl bg-white/90 border border-[#B47846]/35 text-[#7A4B26] text-xs sm:text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap"
                >
                  Toutes les playlists ↗
                </a>
                {firstYouTubePlaylist?.tracks[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlayPlaylistTrack(
                        firstYouTubePlaylist.id,
                        firstYouTubePlaylist.tracks[0].id,
                        true
                      );
                      scrollToLocalPlaylists();
                    }}
                    className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-white/90 border border-[#163029]/25 text-[#11241E] text-xs sm:text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap"
                  >
                    ▶ Regarder ici
                  </button>
                )}
              </div>
            </article>
          )}
        </div>
      </div>
    );
  };

  const renderMediaVisualGallery = (block: PageModuleBlock) => {
    const visualGalleryItems: ThemeLightboxItem[] = [
      {
        src: creationMediaStudioUrl,
        categoryLabel: 'Studio multimédia',
        title: 'Le coin création média',
        caption:
          'Clavier MIDI, manette, boîtier photo, casque studio, modélisation 3D et montage vidéo réunis sur un même bureau.',
      },
      {
        src: caricaturePolyvalentUrl,
        categoryLabel: 'Illustration & autodérision',
        title: 'Couteau suisse de l’atelier',
        caption:
          'Clin d’œil illustré sur la polyvalence entre outillage, informatique et bricolage du quotidien.',
      },
      {
        src: tourZombieUrl,
        categoryLabel: 'Clin d’œil visuel · Tech',
        title: 'Anatomie d’un PC zombi sous Linux',
        caption:
          'Mise en scène graphique autour de la récupération matérielle et du réemploi sous système libre.',
      },
      {
        src: cerveauAssistantUrl,
        categoryLabel: 'Illustration · IA & 3D',
        title: 'Un cerveau secondaire de poche',
        caption:
          'Illustration réalisée pour accompagner les réflexions autour d’un assistant personnel souverain et utile.',
      },
    ];

    return (
      <div className="space-y-5 pt-2 border-t border-[#163029]/12">
        <div className="space-y-1">
          <p className="text-xs font-mono font-semibold text-[#0369A1]">
            {block.kicker || 'Aperçus visuels & clins d’œil'}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
            {block.title || 'Studio, illustrations & mises en scène de l’univers G. M.'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visualGalleryItems.map((item, idx) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onOpenLightbox(visualGalleryItems, idx)}
              className="hover-card-lift group text-left rounded-2xl bg-white/90 border border-[#0284C7]/20 hover:border-[#0284C7]/60 p-3 flex flex-col gap-3 transition-all cursor-zoom-in"
            >
              <div className="w-full rounded-xl overflow-hidden bg-[#EEF5F8] flex items-center justify-center p-1.5">
                <img
                  src={item.src}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="w-auto h-auto max-w-full max-h-56 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                />
              </div>
              <div className="space-y-1 px-0.5">
                <p className="text-[11px] font-mono font-medium text-[#0369A1]">
                  {item.categoryLabel}
                </p>
                <p className="font-display text-sm font-semibold text-[#11241E] leading-snug">
                  {item.title}
                </p>
                {item.caption && (
                  <p className="text-xs text-[#3D5B4E] leading-relaxed line-clamp-3">
                    {item.caption}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderModule = (block: PageModuleBlock): React.ReactNode => {
    switch (block.moduleId) {
      case 'intellectuel-kiosk':
        return renderIntellectuelKiosk();
      case 'atelier-creations':
        return renderLinkedCreations(
          workbookItems.filter((w) => w.family === 'bricolage-couture-modelisme-jardin'),
          block.title || 'Créations de l’atelier'
        );
      case 'atelier-photos':
        return renderAtelierPhotos(block);
      case 'tech-creations':
        return renderLinkedCreations(
          workbookItems.filter((w) => w.family === 'informatique-tech-ia'),
          block.title || 'Réalisations Tech & IA'
        );
      case 'visites-season-comparator':
        return renderVisitesSeasonComparator(block);
      case 'visites-creations':
        return renderLinkedCreations(
          workbookItems.filter((w) => w.family === 'visites-monuments-nature'),
          block.title || 'Carnet de visites & survols'
        );
      case 'visites-photos':
        return renderVisitesPhotos(block);
      case 'cuisine-creations':
        return renderLinkedCreations(
          workbookItems.filter((w) => w.family === 'cuisine-gastronomie'),
          block.title || 'Fiches cuisine & braise'
        );
      case 'cuisine-photos':
        return renderCuisinePhotos(block);
      case 'media-disciplines':
        return renderMediaDisciplines(block);
      case 'media-platforms':
        return renderMediaPlatforms(block);
      case 'media-music-library':
        if (!effectiveAdminSettings.ui.showMusicLibrary) return null;
        return (
          <div
            id="mediatheque-locale"
            className="pt-2 border-t border-[#163029]/12 scroll-mt-24"
          >
            <div id="album-histoire-musique">
              <MusicLibraryView
                playlists={playlists}
                activePlaylistId={activePlaylistId}
                activeTrackId={activeTrackId}
                isPlaying={isMediaPlaying}
                onPlayPlaylistTrack={onPlayPlaylistTrack}
                onTogglePlay={onToggleMediaPlay}
                onStepTrack={onStepTrack}
                onOpenBottomPlayer={onOpenBottomPlayer}
                onCreatePlaylist={onCreatePlaylist}
                onDeletePlaylist={onDeletePlaylist}
                onUpdatePlaylistTags={onUpdatePlaylistTags}
                onAddTrackToPlaylist={onAddTrackToPlaylist}
                onAddLocalFilesToPlaylist={onAddLocalFilesToPlaylist}
                onRemoveTrackFromPlaylist={onRemoveTrackFromPlaylist}
              />
            </div>
          </div>
        );
      case 'media-3d-viewer':
        if (!effectiveAdminSettings.ui.show3dViewer) return null;
        return (
          <div className="pt-2 border-t border-[#163029]/12">
            <AppErrorBoundary
              title="Lecteur 3D momentanément indisponible"
              description="Le rendu 3D WebGL n’a pas pu démarrer sur ce navigateur. Vous pouvez réessayer ou poursuivre votre visite."
            >
              <Suspense
                fallback={
                  <div className="rounded-3xl atelier-card border border-[#163029]/15 p-8 text-center space-y-2">
                    <p className="font-mono text-xs font-semibold text-[#0369A1]">
                      Chargement du module 3D…
                    </p>
                    <p className="text-sm text-[#2C473C]">
                      Préparation du lecteur WebGL et des modèles 3MF de l’atelier.
                    </p>
                  </div>
                }
              >
                <Model3DViewer
                  models3d={effectiveAdminSettings.models3d}
                  onDiscussTopic={onDiscussTopic}
                />
              </Suspense>
            </AppErrorBoundary>
          </div>
        );
      case 'media-visual-gallery':
        return renderMediaVisualGallery(block);
      case 'media-creations':
        return renderLinkedCreations(
          workbookItems.filter((w) => w.family === 'audio-visuel'),
          block.title || 'Fiches & projets Création média'
        );
      default:
        return renderFallbackModule ? renderFallbackModule(block) : null;
    }
  };

  const resolvedBlocks = useMemo(
    () =>
      standaloneModule
        ? []
        : resolvePageBlocks(themePage, effectiveAdminSettings, {
            dossier,
            primaryPhotoSrc,
            homePrimaryCtaLabel: effectiveAdminSettings.ui.homePrimaryCtaLabel,
            homePlaylistsCtaLabel: effectiveAdminSettings.ui.homePlaylistsCtaLabel,
            showHomePlaylistsCta: effectiveAdminSettings.ui.showHomePlaylistsCta,
            bench,
          }),
    [standaloneModule, themePage, effectiveAdminSettings, dossier, primaryPhotoSrc, bench]
  );

  return (
    <>
      {standaloneModule ? (
        renderModule(standaloneModule)
      ) : (
        <PageBlockRenderer
          pageId={themePage}
          blocks={resolvedBlocks}
          adminSettings={effectiveAdminSettings}
          onNavigatePage={onNavigatePage}
          onDiscussTopic={onDiscussTopic}
          onOpenLightbox={onOpenLightbox}
          onSpecialAction={handleSpecialAction}
          renderModule={renderModule}
          sectionId={`site-${themePage}`}
          galleryItems={galleryItems}
          workbookItems={workbookItems}
          playlists={playlists}
          onPlayPlaylistTrack={onPlayPlaylistTrack}
        />
      )}

      <CreationDetailModal
        item={activeCreation}
        tracks={mediaTracks}
        onClose={() => setActiveCreationId(null)}
        onPlayMedia={(id) => onPlayMedia(id, true)}
        onDiscussTopic={onDiscussTopic}
      />
    </>
  );
};
