import { PersonalDossier, SiteContentConfig } from '../types';
import { AdminSiteSettings, PublicPageId } from './adminBackofficeStore';
import atelierPcZombisUrl from '../assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import atelierMultimediaDroneUrl from '../assets/images/atelier_multimedia_drone_1796466111694.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import cabinetPhiloEtabliUrl from '../assets/images/cabinet_philo_etabli_1796489939235.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import theseePcPhiloUrl from '../assets/images/thesee_bateau_pc_philo_1796466111501.webp';

import {
  GRID_ROWS,
  clampGrid,
  gridsOverlap,
  findFirstFreeGridSlot,
  sortBlocksByGrid,
  normalizeBlocksGrid,
  placeBlockOnGrid,
  compactBlocksSideBySide,
} from './gridGeometry';
import type { PageBlockGrid } from './gridGeometry';

export {
  GRID_ROWS,
  clampGrid,
  gridsOverlap,
  findFirstFreeGridSlot,
  sortBlocksByGrid,
  normalizeBlocksGrid,
  placeBlockOnGrid,
  compactBlocksSideBySide,
};
export type { PageBlockGrid };

export type PageBlockTone = 'card' | 'sage' | 'forest' | 'wood' | 'sky';

export type PageBlockType =
  | 'header'
  | 'hero-explain'
  | 'cards-grid'
  | 'photos-selection'
  | 'media-selection'
  | 'text-columns'
  | 'cta-banner'
  | 'module';

export type PageModuleId =
  | 'accueil-themes'
  | 'accueil-cross-views'
  | 'parcours-kiosk'
  | 'photos-gallery'
  | 'creations-catalog'
  | 'idees-board'
  | 'outils-inventory'
  | 'references-directory'
  | 'contact-messenger'
  | 'custom-cards'
  | 'intellectuel-kiosk'
  | 'atelier-creations'
  | 'atelier-photos'
  | 'tech-creations'
  | 'visites-season-comparator'
  | 'visites-creations'
  | 'visites-photos'
  | 'cuisine-creations'
  | 'cuisine-photos'
  | 'media-disciplines'
  | 'media-platforms'
  | 'media-music-library'
  | 'media-3d-viewer'
  | 'media-visual-gallery'
  | 'media-creations';


export interface PageBlockAction {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  targetPage?: PublicPageId;
  externalUrl?: string;
  discussTopic?: string;
  specialAction?: 'open-playlists' | 'open-diaporama' | 'open-3d-viewer' | 'open-admin';
}

export interface PageHeroSubItem {
  id: string;
  title: string;
  detail: string;
}

export interface PageCardItem {
  id: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  description: string;
  imageSrc?: string;
  imageAlt?: string;
  localMediaKey?: string;
  tag?: string;
  tone?: PageBlockTone;
  ctaLabel?: string;
  targetPage?: PublicPageId;
  externalUrl?: string;
  discussTopic?: string;
}

export interface PageTextColumnItem {
  id: string;
  kicker?: string;
  title: string;
  body: string;
  highlight?: string;
}

interface BasePageBlock {
  id: string;
  type: PageBlockType;
  enabled?: boolean;
  tone: PageBlockTone;
  grid?: PageBlockGrid;
}

export interface PageHeaderBlock extends BasePageBlock {
  type: 'header';
  kicker: string;
  title: string;
  subtitle?: string;
  actions?: PageBlockAction[];
}

export interface PageHeroExplainBlock extends BasePageBlock {
  type: 'hero-explain';
  kicker?: string;
  title: string;
  description: string;
  quote?: string;
  imageSrc?: string;
  imageAlt?: string;
  imageCaption?: string;
  localMediaKey?: string;
  subItems: PageHeroSubItem[];
  actions?: PageBlockAction[];
}

export interface PageCardsGridBlock extends BasePageBlock {
  type: 'cards-grid';
  sectionKicker?: string;
  sectionTitle?: string;
  sectionIntro?: string;
  columns?: 2 | 3 | 4;
  enableTagFilter?: boolean;
  linkedCardIds?: string[];
  linkedWorkbookIds?: string[];
  cards: PageCardItem[];
}

export interface PagePhotosSelectionBlock extends BasePageBlock {
  type: 'photos-selection';
  sectionKicker?: string;
  sectionTitle?: string;
  sectionIntro?: string;
  columns?: 2 | 3 | 4;
  selectedPhotoIds: string[];
  showCaptions?: boolean;
  allowLightbox?: boolean;
}

export interface PageMediaSelectionBlock extends BasePageBlock {
  type: 'media-selection';
  sectionKicker?: string;
  sectionTitle?: string;
  sectionIntro?: string;
  mediaMode: 'both' | 'playlists' | 'models3d';
  selectedPlaylistIds: string[];
  selectedModel3dIds: string[];
}

export interface PageTextColumnsBlock extends BasePageBlock {
  type: 'text-columns';
  sectionKicker?: string;
  sectionTitle?: string;
  sectionIntro?: string;
  columns?: 2 | 3 | 4;
  items: PageTextColumnItem[];
}

export interface PageCtaBannerBlock extends BasePageBlock {
  type: 'cta-banner';
  kicker?: string;
  title: string;
  description?: string;
  actions: PageBlockAction[];
}

export interface PageModuleBlock extends BasePageBlock {
  type: 'module';
  moduleId: PageModuleId;
  kicker?: string;
  title?: string;
  subtitle?: string;
}

export type PageBlock =
  | PageHeaderBlock
  | PageHeroExplainBlock
  | PageCardsGridBlock
  | PagePhotosSelectionBlock
  | PageMediaSelectionBlock
  | PageTextColumnsBlock
  | PageCtaBannerBlock
  | PageModuleBlock;

export const PAGE_BLOCK_TONE_OPTIONS: { id: PageBlockTone; label: string; swatch: string }[] = [
  { id: 'card', label: 'Papier clair', swatch: '#FAFDFB' },
  { id: 'sage', label: 'Sauge douce', swatch: '#E2EFE6' },
  { id: 'forest', label: 'Sapin profond', swatch: '#163029' },
  { id: 'wood', label: 'Chêne chaud', swatch: '#F5ECE1' },
  { id: 'sky', label: 'Bleu breton', swatch: '#E0F2FE' },
];

export const PAGE_BLOCK_TYPE_LABELS: Record<PageBlockType, string> = {
  header: 'En-tête de page',
  'hero-explain': 'Image + Explication',
  'cards-grid': 'Grille de cartes',
  'photos-selection': 'Sélection photos',
  'media-selection': 'Playlists & Objets 3D',
  'text-columns': 'Colonnes de texte',
  'cta-banner': 'Bandeau passerelle',
  module: 'Module interactif',
};

export const GRID_SIZE_PRESETS: {
  id: string;
  label: string;
  colSpan: 1 | 2;
  rowSpan: number;
}[] = [
  { id: '1x1', label: '1×1', colSpan: 1, rowSpan: 1 },
  { id: '2x1', label: '2×1', colSpan: 2, rowSpan: 1 },
  { id: '1x2', label: '1×2', colSpan: 1, rowSpan: 2 },
  { id: '2x2', label: '2×2', colSpan: 2, rowSpan: 2 },
  { id: '1x3', label: '1×3', colSpan: 1, rowSpan: 3 },
  { id: '2x3', label: '2×3', colSpan: 2, rowSpan: 3 },
];

export const PAGE_MODULE_OPTIONS: { id: PageModuleId; label: string; hint: string }[] = [
  { id: 'accueil-themes', label: 'Accueil · Grands thèmes', hint: '6 univers + bandeau média' },
  { id: 'accueil-cross-views', label: 'Accueil · Photos & Créations', hint: 'Aperçus transversaux' },
  { id: 'intellectuel-kiosk', label: 'Intellectuel · Kiosque', hint: 'Pistes philo & esprit critique' },
  { id: 'atelier-creations', label: 'Atelier · Fiches créations', hint: 'Bois, HO, couture & jardin' },
  { id: 'atelier-photos', label: 'Atelier · Photothèque', hint: 'Filtres HO, 3D & jardin' },
  { id: 'tech-creations', label: 'Tech & IA · Réalisations', hint: 'Fiches PC zombis & IA locale' },
  { id: 'parcours-kiosk', label: 'Parcours · Frise interactive', hint: 'Expériences vécues sans CV' },
  { id: 'visites-season-comparator', label: 'Visites · Printemps / Automne', hint: 'Comparateur interactif' },
  { id: 'visites-creations', label: 'Visites · Fiches', hint: 'Survols & patrimoine' },
  { id: 'visites-photos', label: 'Visites · Photos Bretagne', hint: 'Côte d’Émeraude, rails & ciel' },
  { id: 'cuisine-creations', label: 'Cuisine · Fiches', hint: 'Cocotte, braise & jardin' },
  { id: 'cuisine-photos', label: 'Cuisine · Photothèque', hint: 'Plats & récoltes potager' },
  { id: 'media-disciplines', label: 'Média · Disciplines', hint: 'Musique, photo/vidéo, jeux, 3D' },
  { id: 'media-platforms', label: 'Média · Suno & YouTube', hint: 'Chaînes et albums directs' },
  { id: 'media-music-library', label: 'Média · Médiathèque audio/vidéo', hint: 'Playlists & lecteur intégré' },
  { id: 'media-3d-viewer', label: 'Média · Visionneuse 3D', hint: 'Lecteur WebGL (.3mf/.stl/.glb)' },
  { id: 'media-visual-gallery', label: 'Média · Galerie atelier', hint: 'Clins d’œil visuels' },
  { id: 'media-creations', label: 'Média · Fiches liées', hint: 'Créations sonores & 3D' },
  { id: 'photos-gallery', label: 'Photothèque complète', hint: 'Toutes les photos filtrables' },
  { id: 'creations-catalog', label: 'Catalogue Créations', hint: 'Toutes les fiches par famille' },
  { id: 'idees-board', label: 'Boîte à idées & Votes', hint: 'Suggestions & notes cochées' },
  { id: 'outils-inventory', label: 'Outils utilisés', hint: 'Inventaire libre & matériel' },
  { id: 'references-directory', label: 'Références', hint: 'Sources & favoris commentés' },
  { id: 'contact-messenger', label: 'Messagerie visiteurs', hint: 'Formulaire & messages publics' },
  { id: 'custom-cards', label: 'Cartes ajoutées (Admin)', hint: 'Cartes et liens personnalisés' },
];

export const getBlockToneSurface = (tone: PageBlockTone = 'card') => {
  switch (tone) {
    case 'sage':
      return {
        surface: 'atelier-sage-panel border-[#1E5643]/24 text-[#11241E]',
        kicker: 'text-[#1E5643]',
        heading: 'text-[#11241E]',
        body: 'text-[#244237]',
        muted: 'text-[#3D5E52]',
        borderSubtle: 'border-[#163029]/12',
        photoFrame: 'bg-[#F4FAF6] border-[#1E5643]/20',
        primaryBtn: 'bg-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]',
        secondaryBtn: 'bg-white/85 border border-[#163029]/18 text-[#11241E] hover:border-[#0284C7]',
      };
    case 'forest':
      return {
        surface: 'bg-[#163029] border-[#86EFAC]/25 text-[#F4FAF6]',
        kicker: 'text-[#7DD3FC]',
        heading: 'text-white',
        body: 'text-[#E3F2E9]',
        muted: 'text-[#BFE0CD]',
        borderSubtle: 'border-white/15',
        photoFrame: 'bg-[#0E201A] border-[#86EFAC]/25',
        primaryBtn: 'bg-[#7DD3FC] text-[#0E201A] hover:bg-[#BAE6FD]',
        secondaryBtn: 'bg-[#0E201A] border border-[#86EFAC]/30 text-white hover:border-[#7DD3FC]',
      };
    case 'wood':
      return {
        surface: 'atelier-wood border-[#B47846]/30 text-[#23170E]',
        kicker: 'text-[#8A562C]',
        heading: 'text-[#23170E]',
        body: 'text-[#3F2A1A]',
        muted: 'text-[#61422A]',
        borderSubtle: 'border-[#8A562C]/18',
        photoFrame: 'bg-[#FCF7F0] border-[#B47846]/25',
        primaryBtn: 'bg-[#8A562C] text-white hover:bg-[#704420]',
        secondaryBtn: 'bg-white/85 border border-[#B47846]/30 text-[#23170E] hover:border-[#8A562C]',
      };
    case 'sky':
      return {
        surface: 'atelier-sky border-[#0284C7]/24 text-[#0F2734]',
        kicker: 'text-[#0369A1]',
        heading: 'text-[#0F2734]',
        body: 'text-[#1E3E4F]',
        muted: 'text-[#355A6B]',
        borderSubtle: 'border-[#0284C7]/18',
        photoFrame: 'bg-white/85 border-[#0284C7]/22',
        primaryBtn: 'bg-[#0369A1] text-white hover:bg-[#0284C7]',
        secondaryBtn: 'bg-white/85 border border-[#0284C7]/30 text-[#0F2734] hover:border-[#0369A1]',
      };
    case 'card':
    default:
      return {
        surface: 'atelier-card border-[#163029]/12 text-[#11241E]',
        kicker: 'text-[#1E5643]',
        heading: 'text-[#11241E]',
        body: 'text-[#244237]',
        muted: 'text-[#3D5E52]',
        borderSubtle: 'border-[#163029]/12',
        photoFrame: 'bg-[#EEF5F0] border-[#163029]/15',
        primaryBtn: 'bg-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]',
        secondaryBtn: 'bg-white border border-[#163029]/18 text-[#11241E] hover:border-[#0369A1]',
      };
  }
};



export const createBlankPageBlock = (
  type: PageBlockType,
  grid?: PageBlockGrid
): PageBlock => {
  const id = `blk-${type}-${Date.now().toString(36)}`;
  const g = clampGrid(grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 });
  switch (type) {
    case 'header':
      return {
        id,
        type: 'header',
        enabled: true,
        tone: 'card',
        grid: g,
        kicker: 'Rubrique',
        title: 'Titre de la section',
        subtitle: 'Sous-titre explicatif modifiable directement dans l’éditeur.',
        actions: [],
      };
    case 'hero-explain':
      return {
        id,
        type: 'hero-explain',
        enabled: true,
        tone: 'sage',
        grid: g,
        kicker: 'Présentation',
        title: 'Nouveau bloc Image + Texte',
        description: 'Décrivez ici votre sujet ou votre démarche en quelques phrases directes.',
        subItems: [],
        actions: [],
      };
    case 'cards-grid':
      return {
        id,
        type: 'cards-grid',
        enabled: true,
        tone: 'card',
        grid: g,
        sectionKicker: 'Sélection',
        sectionTitle: 'Cartes & repères',
        columns: 3,
        linkedCardIds: [],
        linkedWorkbookIds: [],
        cards: [],
      };
    case 'photos-selection':
      return {
        id,
        type: 'photos-selection',
        enabled: true,
        tone: 'card',
        grid: g,
        sectionKicker: 'Images',
        sectionTitle: 'Sélection de photos',
        columns: 3,
        selectedPhotoIds: [],
        showCaptions: true,
        allowLightbox: true,
      };
    case 'media-selection':
      return {
        id,
        type: 'media-selection',
        enabled: true,
        tone: 'sky',
        grid: g,
        sectionKicker: 'Médias',
        sectionTitle: 'Playlists & Objets 3D',
        mediaMode: 'both',
        selectedPlaylistIds: [],
        selectedModel3dIds: [],
      };
    case 'text-columns':
      return {
        id,
        type: 'text-columns',
        enabled: true,
        tone: 'card',
        grid: g,
        sectionKicker: 'Repères',
        sectionTitle: 'Colonnes de texte',
        columns: 2,
        items: [
          {
            id: `col-${Date.now().toString(36)}-1`,
            kicker: '01',
            title: 'Premier point',
            body: 'Contenu clair et synthétique.',
          },
          {
            id: `col-${Date.now().toString(36)}-2`,
            kicker: '02',
            title: 'Deuxième point',
            body: 'Deuxième axe ou astuce concrète.',
          },
        ],
      };
    case 'cta-banner':
      return {
        id,
        type: 'cta-banner',
        enabled: true,
        tone: 'sky',
        grid: g,
        kicker: 'Passerelle',
        title: 'Poursuivre l’exploration',
        description: 'Accès direct vers une autre rubrique du site.',
        actions: [
          {
            id: `act-${Date.now().toString(36)}`,
            label: 'Découvrir →',
            variant: 'primary',
            targetPage: 'creations',
          },
        ],
      };
    case 'module':
      return {
        id,
        type: 'module',
        enabled: true,
        tone: 'card',
        grid: g,
        moduleId: 'custom-cards',
        kicker: 'Module',
        title: 'Module intégré',
      };
  }
};

export interface PageTemplateOption {
  id: string;
  label: string;
  description: string;
  recommendedSizeLabel: string;
  buildBlocks: (pageLabel: string) => PageBlock[];
}

export const PAGE_TEMPLATES: PageTemplateOption[] = [
  {
    id: 'tpl-story',
    label: 'Récit + Cartes + Photos',
    description: 'En-tête épuré, grand bloc explicatif illustré, grille de cartes et sélection photo.',
    recommendedSizeLabel: '4 blocs',
    buildBlocks: (pageLabel) =>
      normalizeBlocksGrid([
        {
          id: `tpl-hdr-${Date.now().toString(36)}`,
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pageLabel,
          title: `À propos de ${pageLabel}`,
          subtitle: 'Présentation claire et concrète.',
        },
        {
          id: `tpl-hero-${Date.now().toString(36)}`,
          type: 'hero-explain',
          enabled: true,
          tone: 'sage',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'L’essentiel',
          title: pageLabel,
          description: 'Texte d’explication principal à personnaliser directement.',
          subItems: [],
        },
        {
          id: `tpl-cards-${Date.now().toString(36)}`,
          type: 'cards-grid',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          sectionKicker: 'Repères',
          sectionTitle: 'À retenir',
          columns: 3,
          cards: [],
        },
      ]),
  },
  {
    id: 'tpl-columns',
    label: 'Deux colonnes comparées',
    description: 'Idéal pour opposer deux idées, deux approches ou présenter une double rubrique.',
    recommendedSizeLabel: '3 blocs',
    buildBlocks: (pageLabel) =>
      normalizeBlocksGrid([
        {
          id: `tpl-hdr2-${Date.now().toString(36)}`,
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pageLabel,
          title: pageLabel,
        },
        {
          id: `tpl-cols-${Date.now().toString(36)}`,
          type: 'text-columns',
          enabled: true,
          tone: 'wood',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          sectionTitle: 'Deux façons d’aborder le sujet',
          columns: 2,
          items: [
            { id: 'c1', kicker: 'Volet 1', title: 'Pratique', body: 'Ce qu’on observe sur le terrain.' },
            { id: 'c2', kicker: 'Volet 2', title: 'Réflexion', body: 'Ce qu’on en tire avec du recul.' },
          ],
        },
      ]),
  },
  {
    id: 'tpl-media',
    label: 'Vitrine Médias & Passerelle',
    description: 'Met en avant playlists, lecteur 3D et lien vers une page voisine.',
    recommendedSizeLabel: '3 blocs',
    buildBlocks: (pageLabel) =>
      normalizeBlocksGrid([
        {
          id: `tpl-hdr3-${Date.now().toString(36)}`,
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Multimédia',
          title: pageLabel,
        },
        {
          id: `tpl-med-${Date.now().toString(36)}`,
          type: 'media-selection',
          enabled: true,
          tone: 'sky',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          sectionTitle: 'Playlists & Objets 3D',
          mediaMode: 'both',
          selectedPlaylistIds: [],
          selectedModel3dIds: [],
        },
      ]),
  },
];

export interface BuildBlocksContext {
  dossier: PersonalDossier;
  primaryPhotoSrc?: string;
  homePrimaryCtaLabel?: string;
  homePlaylistsCtaLabel?: string;
  showHomePlaylistsCta?: boolean;
  bench?: SiteContentConfig['bench'];
}

export const buildDefaultPageBlocks = (
  pageId: PublicPageId,
  ctx: BuildBlocksContext
): PageBlock[] => {
  const { dossier, primaryPhotoSrc, bench } = ctx;
  const poles = dossier.poles || [];

  switch (pageId) {
    case 'accueil':
      return normalizeBlocksGrid([
        {
          id: 'acc-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: `${dossier.fullName} · ${dossier.location}`,
          title: dossier.headline,
          subtitle: dossier.subheadline,
          actions: [
            {
              id: 'acc-cta-parcours',
              label: ctx.homePrimaryCtaLabel || 'Voir mon parcours',
              variant: 'primary',
              targetPage: 'parcours',
            },
            ...(ctx.showHomePlaylistsCta !== false
              ? [
                  {
                    id: 'acc-cta-playlists',
                    label: ctx.homePlaylistsCtaLabel || 'Écouter mes playlists',
                    variant: 'secondary' as const,
                    specialAction: 'open-playlists' as const,
                  },
                ]
              : []),
          ],
        },
        {
          id: 'acc-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'sage',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Qui suis-je & pourquoi cet atelier ?',
          title: dossier.publicRole,
          description: dossier.whatMotivatesMe,
          imageSrc: primaryPhotoSrc,
          imageAlt: `${dossier.fullName} — Portrait de l’atelier`,
          imageCaption: bench?.craftingNow || undefined,
          subItems: [
            {
              id: 'acc-sub-atelier',
              title: 'À l’établi en ce moment',
              detail:
                bench?.craftingNow ||
                'Finitions du module HO 120×60 cm et modélisation 3D sous FreeCAD.',
            },
            {
              id: 'acc-sub-cuisine',
              title: 'En cuisine & lectures',
              detail: `${bench?.cookingNow || 'Cocotte et pains maison.'} · ${bench?.readingNow || ''}`.trim(),
            },
          ],
        },
        {
          id: 'acc-mod-themes',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'accueil-themes',
          kicker: 'Sept portes d’entrée',
          title: 'Explorer par grand thème',
          subtitle:
            'Une page dédiée par univers, avec ses textes, créations et photos au même endroit.',
        },
        {
          id: 'acc-mod-cross',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 2 },
          moduleId: 'accueil-cross-views',
          kicker: 'Vues transversales',
          title: 'Toutes les photos & créations',
        },
        {
          id: 'acc-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 8, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'intellectuel': {
      const pole = poles[0];
      return normalizeBlocksGrid([
        {
          id: 'int-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Intellectuel & Philosophie',
          title: pole?.title || 'Philosophie buissonnière, esprit critique & sciences humaines',
          subtitle: pole?.summary,
        },
        {
          id: 'int-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'sage',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Autodidaxie curieuse',
          title: 'Penser calmement entre l’établi et les livres',
          description:
            'Pas de philosophie en cours à l’école, et ça reste un vrai regret — alors autant s’y plonger librement, sans jargon inutile, pour relier Montaigne, Épicure ou le bateau de Thésée à nos objets du quotidien.',
          imageSrc: pole?.imageSrc || cabinetPhiloEtabliUrl,
          imageAlt: pole?.imageAlt || 'Carnet de philosophie sur établi',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `int-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'int-mod-kiosk',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'intellectuel-kiosk',
        },
        {
          id: 'int-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'atelier': {
      const pole = poles[1];
      return normalizeBlocksGrid([
        {
          id: 'atl-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Atelier & Savoir-faire',
          title: pole?.title || 'Bois, trains HO, couture mécanique, 3D & jardin',
          subtitle: pole?.summary,
        },
        {
          id: 'atl-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'wood',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Mains & méthode',
          title: 'Façonner, réparer et ajuster',
          description:
            'Du plateau en bois d’un module HO aux patrons paramétriques sous Seamly2D, en passant par les pièces imprimées en 3D et les herbes du jardin.',
          imageSrc: pole?.imageSrc || atelierTrainsHoUrl,
          imageAlt: pole?.imageAlt || 'Réseau ferroviaire miniature HO sur plateau bois',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `atl-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'atl-mod-crea',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'atelier-creations',
        },
        {
          id: 'atl-mod-photos',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 2 },
          moduleId: 'atelier-photos',
        },
        {
          id: 'atl-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 8, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'tech-ia': {
      const pole = poles[2];
      return normalizeBlocksGrid([
        {
          id: 'tech-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Informatique, Tech & IA',
          title: pole?.title || 'PC « zombis », Linux, réseaux & IA locale',
          subtitle: pole?.summary,
        },
        {
          id: 'tech-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'forest',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Système D & logiciels libres',
          title: 'Prolonger la vie des machines sous Debian & tester l’IA hors ligne',
          description:
            'Réanimer un vieil ordinateur jugé bon pour la casse avec un SSD, de la RAM de récupération et Debian Linux, c’est à la fois écologique, économique et drôlement satisfaisant.',
          imageSrc: pole?.imageSrc || atelierPcZombisUrl,
          imageAlt: pole?.imageAlt || 'Tour PC ouverte sous Linux sur établi',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `tech-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'tech-mod-crea',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'tech-creations',
        },
        {
          id: 'tech-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'parcours':
      return normalizeBlocksGrid([
        {
          id: 'par-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Cheminement sans format CV',
          title: 'Parcours entre terrain, écrans et transmission',
          subtitle:
            'Pas de liste figée façon recruteur : juste les étapes qui expliquent comment se croisent mes envies techniques, manuelles et humaines.',
        },
        {
          id: 'par-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'sage',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'En fil rouge',
          title: 'Apprendre sur le tas, dépanner et relier',
          description: dossier.whoIAm,
          imageSrc: theseePcPhiloUrl,
          imageAlt: 'Bateau de Thésée et carte mère sur établi',
          subItems: [],
        },
        {
          id: 'par-mod-kiosk',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'parcours-kiosk',
        },
        {
          id: 'par-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'visites-nature': {
      const pole = poles[3];
      return normalizeBlocksGrid([
        {
          id: 'vis-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Visites, Monuments & Nature',
          title: pole?.title || 'Bretagne vue du ciel, patrimoine, rails & grand air',
          subtitle: pole?.summary,
        },
        {
          id: 'vis-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'sky',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Côte d’Émeraude & grand air',
          title: 'Prendre de la hauteur et observer les saisons',
          description:
            'Entre remparts de Saint-Malo, Fort la Latte, manoirs bretons et grands panoramas ferroviaires ou aéronautiques.',
          imageSrc: pole?.imageSrc || atelierMultimediaDroneUrl,
          imageAlt: pole?.imageAlt || 'Drone et objectif photo face à la mer bretonne',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `vis-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'vis-mod-season',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'visites-season-comparator',
        },
        {
          id: 'vis-mod-crea',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 2 },
          moduleId: 'visites-creations',
        },
        {
          id: 'vis-mod-photos',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 8, colSpan: 2, rowSpan: 2 },
          moduleId: 'visites-photos',
        },
        {
          id: 'vis-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 10, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'cuisine': {
      const pole = poles[4];
      return normalizeBlocksGrid([
        {
          id: 'cui-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Cuisine & Gastronomie',
          title: pole?.title || 'Cuisine à feu doux, braise & goût du simple',
          subtitle: pole?.summary,
        },
        {
          id: 'cui-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'wood',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Épicurisme du quotidien',
          title: 'Prendre le temps de goûter et de partager',
          description:
            'Herbes fraîchement coupées au carré aromatique, poissons sur braise retombée, pains croustillants et bocaux de saison anti-gaspi.',
          imageSrc: pole?.imageSrc || cuisinePhiloUrl,
          imageAlt: pole?.imageAlt || 'Cocotte en fonte et herbes aromatiques',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `cui-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'cui-mod-crea',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 2 },
          moduleId: 'cuisine-creations',
        },
        {
          id: 'cui-mod-photos',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 2 },
          moduleId: 'cuisine-photos',
        },
        {
          id: 'cui-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 8, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'creation-media': {
      const pole = poles[5];
      return normalizeBlocksGrid([
        {
          id: 'med-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: pole?.index || 'Création média',
          title: pole?.title || 'Musique, retouche photo, montage vidéo, jeux vidéo & 3D',
          subtitle: pole?.summary,
          actions: [
            {
              id: 'med-act-pl',
              label: 'Ouvrir les playlists',
              variant: 'primary',
              specialAction: 'open-playlists',
            },
            {
              id: 'med-act-3d',
              label: 'Visionneuse 3D',
              variant: 'secondary',
              specialAction: 'open-3d-viewer',
            },
          ],
        },
        {
          id: 'med-hero',
          type: 'hero-explain',
          enabled: true,
          tone: 'sky',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 2 },
          kicker: 'Son · Image · Objets 3D',
          title: 'Expérimenter la musique, l’image et la 3D',
          description:
            'Retrouvez mes albums Suno, mes vidéos YouTube, le gestionnaire complet de playlists et le lecteur interactif de fichiers 3D (.3mf, .stl, .obj, .glb).',
          imageSrc: pole?.imageSrc || creationMediaStudioUrl,
          imageAlt: pole?.imageAlt || 'Espace création média',
          subItems: (pole?.items || []).map((it, idx) => ({
            id: `med-sub-${idx}`,
            title: it.label,
            detail: it.details,
          })),
        },
        {
          id: 'med-mod-disc',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 4, colSpan: 2, rowSpan: 1 },
          moduleId: 'media-disciplines',
        },
        {
          id: 'med-mod-plat',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'media-platforms',
        },
        {
          id: 'med-mod-lib',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 6, colSpan: 2, rowSpan: 2 },
          moduleId: 'media-music-library',
        },
        {
          id: 'med-mod-3d',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 8, colSpan: 2, rowSpan: 2 },
          moduleId: 'media-3d-viewer',
        },
        {
          id: 'med-mod-vis',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 10, colSpan: 2, rowSpan: 1 },
          moduleId: 'media-visual-gallery',
        },
        {
          id: 'med-mod-crea',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 11, colSpan: 2, rowSpan: 1 },
          moduleId: 'media-creations',
        },
        {
          id: 'med-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 12, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
    }

    case 'creations':
      return normalizeBlocksGrid([
        {
          id: 'crea-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Catalogue transversal',
          title: 'Toutes les créations & fiches pratiques',
          subtitle:
            'Réalisations classées par univers : philosophie pratique, atelier bois/HO/couture, PC zombis, visites, cuisine et création média.',
        },
        {
          id: 'crea-mod-cat',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'creations-catalog',
        },
        {
          id: 'crea-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'photos':
      return normalizeBlocksGrid([
        {
          id: 'pho-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Photothèque complète',
          title: 'Clichés, panoramas, réseau HO & potager',
          subtitle:
            'Toutes les images triées par grande thématique avec zoom grand format et diaporama.',
        },
        {
          id: 'pho-mod-gal',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'photos-gallery',
        },
        {
          id: 'pho-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'idees':
      return normalizeBlocksGrid([
        {
          id: 'ide-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Carnet ouvert',
          title: 'Boîte à idées & sujets en cours',
          subtitle:
            'Votez sur les pistes proposées ou ajoutez une suggestion pour les prochaines réalisations.',
        },
        {
          id: 'ide-mod-board',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'idees-board',
        },
        {
          id: 'ide-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'outils':
      return normalizeBlocksGrid([
        {
          id: 'out-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Inventaire concret',
          title: 'Outils utilisés : logiciels libres & matériel',
          subtitle:
            'Ce qui sert vraiment à l’atelier et devant l’écran : Linux, FreeCAD, Seamly2D, machine à coudre mécanique et outillage.',
        },
        {
          id: 'out-mod-inv',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'outils-inventory',
        },
        {
          id: 'out-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'references':
      return normalizeBlocksGrid([
        {
          id: 'ref-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Bibliothèque & sources',
          title: 'Références, chaînes et repères',
          subtitle:
            'Chaînes, outils et lectures qui nourrissent le bricolage, l’informatique libre et l’esprit critique.',
        },
        {
          id: 'ref-mod-dir',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'references-directory',
        },
        {
          id: 'ref-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);

    case 'contact':
      return normalizeBlocksGrid([
        {
          id: 'con-header',
          type: 'header',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 1, colSpan: 2, rowSpan: 1 },
          kicker: 'Échanges & messages',
          title: 'Discuter d’un projet ou laisser un mot',
          subtitle:
            'Messagerie directe sans inscription : posez une question technique, partagez une astuce ou laissez une note sur le mur public.',
        },
        {
          id: 'con-mod-msg',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 2, colSpan: 2, rowSpan: 3 },
          moduleId: 'contact-messenger',
        },
        {
          id: 'con-mod-custom',
          type: 'module',
          enabled: true,
          tone: 'card',
          grid: { col: 1, row: 5, colSpan: 2, rowSpan: 1 },
          moduleId: 'custom-cards',
        },
      ]);
  }
};

export const resolvePageBlocks = (
  pageId: PublicPageId,
  adminSettings: AdminSiteSettings,
  ctx: BuildBlocksContext
): PageBlock[] => {
  const custom = adminSettings.pageLayouts?.[pageId];
  if (Array.isArray(custom) && custom.length > 0) {
    return sortBlocksByGrid(custom);
  }
  return buildDefaultPageBlocks(pageId, ctx);
};
