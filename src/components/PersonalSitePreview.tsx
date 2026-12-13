import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminAuthSource,
  GalleryCategory,
  GalleryPhotoItem,
  MediaTrack,
  PersonalDossier,
  SiteContentConfig,
  WorkbookItem,
} from '../types';
import type { PageId } from '../data/navigationConfig';
import type { DedicatedThemePageId } from './ThemePagesViews';
import { UnifiedPlaylist, UnifiedPlaylistTrack } from '../data/playlistLibrary';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const WorkbookSectionView = lazyWithRetry(
  () => import('./BlogWorkbookAdminViews').then((m) => ({ default: m.WorkbookSectionView })),
  'WorkbookSectionView'
);
const AdminBackofficeView = lazyWithRetry(
  () => import('./AdminBackofficeView').then((m) => ({ default: m.AdminBackofficeView })),
  'AdminBackofficeView'
);
const ThemePagesViews = lazyWithRetry(
  () => import('./ThemePagesViews').then((m) => ({ default: m.ThemePagesViews })),
  'ThemePagesViews'
);
const OutilsUtilisesView = lazyWithRetry(
  () => import('./OutilsUtilisesView').then((m) => ({ default: m.OutilsUtilisesView })),
  'OutilsUtilisesView'
);
const ContactSectionView = lazyWithRetry(
  () => import('./ContactSectionView').then((m) => ({ default: m.ContactSectionView })),
  'ContactSectionView'
);
const LegalPagesView = lazyWithRetry(
  () => import('./LegalPagesView').then((m) => ({ default: m.LegalPagesView })),
  'LegalPagesView'
);
import {
  AdminSiteSettings,
  DEFAULT_CREATION_MEDIA_HOME_BANNER,
  DEFAULT_HOME_THEME_CARDS,
  INITIAL_ADMIN_SITE_SETTINGS,
  PublicPageId,
  getCardSurfaceClasses,
  resolveManagedCard,
  sanitizeExternalUrl,
} from '../data/adminBackofficeStore';
import { PageBlockRenderer } from './PageBlockRenderer';
import {
  PageBlockAction,
  PageModuleBlock,
  resolvePageBlocks,
} from '../data/pageBlocksStore';
import theseePcPhiloUrl from '../assets/images/thesee_bateau_pc_philo_1796466111501.webp';
import tourZombieUrl from '../assets/images/tour_zombie_composants_linux_1796238337850.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import caricaturePolyvalentUrl from '../assets/images/caricature_polyvalent_android_1796238940645.webp';
import caricatureTerrainUrl from '../assets/images/caricature_terrain_vivante_1796238944491.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import parcoursAccueilUrl from '../assets/images/parcours_accueil_transmission_1796492808984.webp';
import parcoursJardinUrl from '../assets/images/parcours_jardin_entretien_1796492809205.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';

export interface PageNavMeta {
  id: PageId;
  hash: string;
  label: string;
  navLabel: string;
  subtitle: string;
}

interface PersonalSitePreviewProps {
  dossier: PersonalDossier;
  siteConfig: SiteContentConfig;
  onUpdateSiteConfig: (next: SiteContentConfig) => void;
  adminSettings?: AdminSiteSettings;
  onUpdateAdminSettings?: (updater: (prev: AdminSiteSettings) => AdminSiteSettings) => void;
  logoSrc: string;
  primaryPhotoSrc: string;
  secondaryPhotoSrc: string;
  galleryItems: GalleryPhotoItem[];
  onChangeGalleryItems?: (next: GalleryPhotoItem[]) => void;
  workbookItems: WorkbookItem[];
  onChangeWorkbookItems: (next: WorkbookItem[]) => void;
  mediaTracks: MediaTrack[];
  onChangeMediaTracks?: (next: MediaTrack[]) => void;
  onPlayMedia: (trackId: string, autoPlay?: boolean) => void;
  playlists: UnifiedPlaylist[];
  onChangePlaylists?: (updater: (prev: UnifiedPlaylist[]) => UnifiedPlaylist[]) => void;
  activePlaylistId: string;
  activeTrackId: string;
  isMediaPlaying: boolean;
  onPlayPlaylistTrack: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onToggleMediaPlay: () => void;
  onStepTrack: (delta: 1 | -1) => void;
  onOpenBottomPlayer: () => void;
  onOpenLocalPlaylists?: () => void;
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
  adminAuthSource: AdminAuthSource;
  adminToken: string | null;
  isAdminUnlocked: boolean;
  onUnlockAdmin: (passcodeAttempt: string) => Promise<{ ok: boolean; error?: string }>;
  onClaimAdmin: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onLockAdmin: () => void;
  onChangeAdminPin: (newPasscode: string) => Promise<{ ok: boolean; error?: string }>;
  onExportBackupJson: () => { omittedLocalMedia: number } | void;
  onImportBackupJson: (jsonText: string) => boolean;
  onResetAllStudioData: () => void;
  serverSyncStatus?: 'idle' | 'saving' | 'saved' | 'error';
  serverSyncAt?: string | null;
  onSyncServerNow?: () => Promise<boolean>;
  autoPublishToServer?: boolean;
  hasPendingServerChanges?: boolean;
  onToggleAutoPublish?: () => void;
  activePage: PageId;
  pages: PageNavMeta[];
  onNavigatePage: (page: PageId) => void;
  onAddGalleryPhoto: (
    files: FileList,
    category: GalleryCategory,
    targetSlotId?: string
  ) => void;
}

interface LightboxMedia {
  src: string;
  categoryLabel: string;
  title: string;
  caption?: string;
}

const GALLERY_THEMES: { id: 'all' | GalleryCategory; label: string }[] = [
  { id: 'all', label: 'Toutes les photos' },
  { id: 'visites-monuments-nature', label: 'Visites, Monuments & Nature' },
  { id: 'bricolage-jardin', label: 'Bricolage, Couture, Modélisme & Jardinage' },
  { id: 'cuisine-gastronomie', label: 'Cuisine & Gastronomie' },
  { id: 'tech-ia-visuel', label: 'Tech, IA & Clins d’œil visuels' },
];

type NotebookCategory =
  | 'intellectuel'
  | 'bricolage-couture-modelisme-jardin'
  | 'informatique-tech-ia'
  | 'parcours'
  | 'visites-monuments-nature'
  | 'cuisine-gastronomie'
  | 'audio-visuel'
  | 'vie-du-site';

interface NotebookEntry {
  id: string;
  category: NotebookCategory;
  categoryLabel: string;
  title: string;
  prompt: string;
  targetPage: PageId;
  tone: 'sage' | 'wood' | 'sky';
  isCustom?: boolean;
}

const NOTEBOOK_FILTERS: { id: 'all' | NotebookCategory; label: string }[] = [
  { id: 'all', label: 'Toutes les pistes' },
  { id: 'intellectuel', label: 'Intellectuel & Philosophie' },
  {
    id: 'bricolage-couture-modelisme-jardin',
    label: 'Bricolage, Couture, Modélisme & Jardinage',
  },
  { id: 'informatique-tech-ia', label: 'Informatique, Tech & IA' },
  { id: 'parcours', label: 'Parcours' },
  { id: 'visites-monuments-nature', label: 'Visites, Monuments & Nature' },
  { id: 'cuisine-gastronomie', label: 'Cuisine & Gastronomie' },
  { id: 'audio-visuel', label: 'Son, Image & Création' },
  { id: 'vie-du-site', label: 'Vie du site & Échanges' },
];

const INITIAL_NOTEBOOK_NOTES: NotebookEntry[] = [
  {
    id: 'note-pensees',
    category: 'intellectuel',
    categoryLabel: 'Intellectuel & Philosophie',
    title: 'Pensées de l’établi et des fourneaux',
    prompt:
      'Quelles courtes réflexions de 4 à 6 lignes lient un geste concret (la patience du feu doux, le droit à la casse, négocier avec l’obsolescence) à une idée philosophique ?',
    targetPage: 'intellectuel',
    tone: 'sage',
  },
  {
    id: 'note-lectures',
    category: 'intellectuel',
    categoryLabel: 'Intellectuel & Philosophie',
    title: 'Mini pile de lectures & découvertes',
    prompt:
      'Quels livres, conférences philo ou vidéos de vulgarisation scientifique m’ont fait cogiter récemment, résumés en deux phrases franches ?',
    targetPage: 'intellectuel',
    tone: 'sky',
  },
  {
    id: 'note-sauvetages-pc',
    category: 'informatique-tech-ia',
    categoryLabel: 'Informatique, Tech & IA',
    title: 'Galerie de sauvetages « Avant / Après »',
    prompt:
      'Quels vieux PC condamnés à la déchetterie tournent encore aujourd’hui sous Linux ? Âge de la machine, pièce changée et nouvelle mission au quotidien.',
    targetPage: 'tech-ia',
    tone: 'sage',
  },
  {
    id: 'note-outils-scripts',
    category: 'informatique-tech-ia',
    categoryLabel: 'Informatique, Tech & IA',
    title: 'Outils libres & scripts du quotidien',
    prompt:
      'Sans jargon technique : quels 3 ou 4 logiciels libres ou petits bricolages logiciels me font gagner un temps fou chaque semaine ?',
    targetPage: 'tech-ia',
    tone: 'sky',
  },
  {
    id: 'note-ia-locale',
    category: 'informatique-tech-ia',
    categoryLabel: 'Informatique, Tech & IA',
    title: 'Carnet de tests d’IA locale sur petite config',
    prompt:
      'Jusqu’où accepte de coopérer un processeur modeste avec un modèle local — ses ratés amusants et ses vrais usages utiles hors ligne ?',
    targetPage: 'tech-ia',
    tone: 'sage',
  },
  {
    id: 'note-objets-3d',
    category: 'bricolage-couture-modelisme-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Histoires d’objets réparés grâce à l’impression 3D',
    prompt:
      'Quelle patte cassée ou pièce plastique introuvable a été modélisée en CAO et imprimée sur mesure pour éviter de jeter tout un appareil ?',
    targetPage: 'atelier',
    tone: 'wood',
  },
  {
    id: 'note-coulisses-ho',
    category: 'bricolage-couture-modelisme-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Coulisses du réseau miniature HO (1:87)',
    prompt:
      'Ce qu’on ne voit pas au premier regard : câblage sous le plateau en chêne, aiguillages pilotés par servomoteurs et menuiserie du décor.',
    targetPage: 'atelier',
    tone: 'wood',
  },
  {
    id: 'note-ecran-tissu',
    category: 'bricolage-couture-modelisme-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'De l’écran paramétrique au tissu',
    prompt:
      'Suivre une création de A à Z : du tracé mathématique sous Seamly2D au patron papier, jusqu’à l’assemblage sur la machine à coudre mécanique.',
    targetPage: 'atelier',
    tone: 'sage',
  },
  {
    id: 'note-carnet-jardin',
    category: 'bricolage-couture-modelisme-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Coin Jardin & Saisons',
    prompt:
      'Ce qui pousse dans le carré d’herbes aromatiques et finit dans l’assiette : boutures, taille, réussites et petits ratés de pleine terre.',
    targetPage: 'atelier',
    tone: 'sage',
  },
  {
    id: 'note-comparateur-avant-apres',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Comparateur photo « Glisser avant / après »',
    prompt:
      'Ajouter une barre verticale interactive sur deux clichés (manoir breton printemps vs automne, ou charpente avant et après chantier).',
    targetPage: 'visites-nature',
    tone: 'sky',
  },
  {
    id: 'note-histoires-cliches',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'La petite histoire derrière chaque cliché',
    prompt:
      'Quelle lumière matinale à Saint-Malo, quel vent au Fort la Latte ou quelle anecdote de visite se cache derrière chaque photo ?',
    targetPage: 'visites-nature',
    tone: 'sky',
  },
  {
    id: 'note-recettes-libres',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: '2 ou 3 recettes libres sans balance ni chichis',
    prompt:
      'Comment raconter les truites aux herbes sur braise ou une cuisine anti-gaspi « fond de frigo » par le goût et l’instinct plutôt qu’une fiche technique rigide ?',
    targetPage: 'cuisine',
    tone: 'wood',
  },
  {
    id: 'note-lecteur-audio',
    category: 'audio-visuel',
    categoryLabel: 'Création média',
    title: 'Écoutes & créations sonores d’atelier',
    prompt:
      'Intégrer un petit lecteur audio discret pour partager des expérimentations musicales maison ou ce qui tourne pendant que je bricole.',
    targetPage: 'creation-media',
    tone: 'sky',
  },
  {
    id: 'note-parcours-anecdotes',
    category: 'parcours',
    categoryLabel: 'Parcours',
    title: 'Petites anecdotes de terrain & de dépannage',
    prompt:
      'Quels souvenirs marquants côté logistique, dépannage informatique ou vie associative racontent le mieux cet esprit débrouillard sans format CV ?',
    targetPage: 'parcours',
    tone: 'sage',
  },
  {
    id: 'note-sur-letabli',
    category: 'vie-du-site',
    categoryLabel: 'Vie du site & Échanges',
    title: 'Encart « Sur l’établi en ce moment » sur l’Accueil',
    prompt:
      'Trois petites lignes vivantes faciles à mettre à jour : le bricolage en cours, le plat du week-end et l’idée qui trotte dans la tête.',
    targetPage: 'accueil',
    tone: 'wood',
  },
  {
    id: 'note-sujets-rapides',
    category: 'vie-du-site',
    categoryLabel: 'Vie du site & Échanges',
    title: 'Raccourcis de sujets dans la page Contact',
    prompt:
      'Proposer des thèmes cliquables (« Sauver un vieux PC », « Trains HO », « Cuisine & philo », « Juste dire bonjour ») pour briser la glace.',
    targetPage: 'contact',
    tone: 'sage',
  },
];

type ReferenceFormat = 'youtube' | 'mail' | 'web' | 'lecture' | 'autre';

interface ReferenceItem {
  id: string;
  format: ReferenceFormat;
  formatLabel: string;
  title: string;
  sourceHandle: string;
  linkHref?: string;
  whyIBaseOnIt: string;
  featured: boolean;
  tone: 'sage' | 'wood' | 'sky';
  isCustom?: boolean;
}

const REFERENCE_FILTERS: { id: 'all' | ReferenceFormat; label: string }[] = [
  { id: 'all', label: 'Toutes les références' },
  { id: 'youtube', label: 'YouTube & Vidéo' },
  { id: 'mail', label: 'Mails & Infolettres' },
  { id: 'web', label: 'Sites & Docs libres' },
  { id: 'lecture', label: 'Livres & Podcasts' },
  { id: 'autre', label: 'Outils & Divers' },
];

const INITIAL_REFERENCE_ITEMS: ReferenceItem[] = [
  {
    id: 'ref-youtube-philo',
    format: 'youtube',
    formatLabel: 'YouTube & Vidéo',
    title: 'Chaînes YouTube de philosophie & vulgarisation',
    sourceHandle: 'À compléter avec mes chaînes phares',
    whyIBaseOnIt:
      'Celles qui remplacent avec bonheur les cours de philo que je n’ai pas eus à l’école : esprit critique, histoire des idées et questionnements concrets.',
    featured: true,
    tone: 'sky',
  },
  {
    id: 'ref-debian-zombis',
    format: 'web',
    formatLabel: 'Sites & Docs libres',
    title: 'Debian & documentations Linux légères',
    sourceHandle: 'debian.org · base pour PC zombis',
    linkHref: 'https://www.debian.org',
    whyIBaseOnIt:
      'Le socle sobre et fiable sur lequel je m’appuie pour réanimer de vieux ordinateurs condamnés et leur offrir des années de service propres.',
    featured: true,
    tone: 'sage',
  },
  {
    id: 'ref-seamly2d',
    format: 'web',
    formatLabel: 'Sites & Docs libres',
    title: 'Seamly2D / SeamlyMe — Patronage paramétrique',
    sourceHandle: 'seamly.io · communauté open source',
    linkHref: 'https://seamly.io',
    whyIBaseOnIt:
      'La référence libre qui me permet de tracer des patrons à mesures variables avant de passer sur ma vieille machine à coudre mécanique.',
    featured: true,
    tone: 'wood',
  },
  {
    id: 'ref-mails-veille',
    format: 'mail',
    formatLabel: 'Mails & Infolettres',
    title: 'Infolettres & mails de veille technique / système D',
    sourceHandle: 'Boîte mail · abonnements choisis',
    whyIBaseOnIt:
      'Les quelques lettres par mail que je garde vraiment pour suivre l’open source, le réemploi intelligent et les trouvailles de terrain sans bruit inutile.',
    featured: false,
    tone: 'sage',
  },
  {
    id: 'ref-youtube-atelier-ho',
    format: 'youtube',
    formatLabel: 'YouTube & Vidéo',
    title: 'Chaînes YouTube bois, électronique & modélisme HO',
    sourceHandle: 'Astuces servomoteurs, câblage & 1:87',
    whyIBaseOnIt:
      'De quoi vérifier un montage d’aiguillage sous plateau en chêne ou un tour de main de menuiserie avant de sortir la défonceuse et le fer à souder.',
    featured: false,
    tone: 'wood',
  },
  {
    id: 'ref-freecad-3d',
    format: 'autre',
    formatLabel: 'Outils & Divers',
    title: 'FreeCAD & entraide impression 3D utile',
    sourceHandle: 'freecad.org · CAO libre',
    linkHref: 'https://www.freecad.org',
    whyIBaseOnIt:
      'Ma base quotidienne pour dessiner au millimètre une patte cassée ou un adaptateur introuvable plutôt que de jeter tout un appareil.',
    featured: false,
    tone: 'sage',
  },
  {
    id: 'ref-cuisine-epicurisme',
    format: 'lecture',
    formatLabel: 'Livres & Podcasts',
    title: 'Carnets de cuisine paysanne, braise & Épicure',
    sourceHandle: 'Ouvrages de table, jardin & goût du simple',
    whyIBaseOnIt:
      'Des lectures et repères culinaires qui ramènent toujours aux herbes fraîches, au feu patient et au plaisir de réfléchir autour d’une bonne assiette.',
    featured: false,
    tone: 'wood',
  },
  {
    id: 'ref-youtube-bretagne-drone',
    format: 'youtube',
    formatLabel: 'YouTube & Vidéo',
    title: 'Repères drone, photo côtière & météo bretonne',
    sourceHandle: 'Réglementation, vent marin & lumière',
    whyIBaseOnIt:
      'Les ressources pratiques pour préparer un vol proprement, lire les fenêtres météo entre Rennes et Saint-Malo et soigner les cadrages.',
    featured: false,
    tone: 'sky',
  },
];

const sanitizeReferenceHref = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return undefined;
};

const ReferenceFormatIcon: React.FC<{ format: ReferenceFormat; className?: string }> = ({
  format,
  className = 'w-4 h-4',
}) => {
  switch (format) {
    case 'youtube':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="5" width="20" height="14" rx="4" />
          <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'mail':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    case 'lecture':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
    case 'autre':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case 'web':
    default:
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
        </svg>
      );
  }
};

/** Live pointer-tracking horizontal swipe hook for mouse & touch (ignores controls & inner snap rails) */
const useLiveTouchDrag = (onNext: () => void, onPrev: () => void) => {
  const callbacksRef = useRef({ onNext, onPrev });
  callbacksRef.current = { onNext, onPrev };

  const pointerRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    axis: 'none' | 'x' | 'y';
    dx: number;
    didDrag: boolean;
  } | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, textarea, select, label, canvas, video, audio, [role="slider"], [contenteditable="true"], .touch-snap-rail, [data-no-page-swipe]'
      )
    ) {
      return;
    }
    pointerRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      axis: 'none',
      dx: 0,
      didDrag: false,
    };
    setIsDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const rawDx = e.clientX - state.startX;
    const rawDy = e.clientY - state.startY;

    if (state.axis === 'none') {
      if (Math.abs(rawDx) > 10 || Math.abs(rawDy) > 10) {
        state.axis = Math.abs(rawDx) > Math.abs(rawDy) * 1.15 ? 'x' : 'y';
        if (state.axis === 'x') {
          state.didDrag = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on synthetic pointers
          }
        }
      }
    }

    if (state.axis === 'x') {
      state.dx = rawDx;
      const damped = Math.max(-180, Math.min(180, rawDx * 0.72));
      setDragX(damped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    pointerRef.current = null;
    setIsDragging(false);

    if (state.didDrag) {
      const suppressClick = (ev: MouseEvent) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener('click', suppressClick, { capture: true, once: true });
      window.setTimeout(() => {
        window.removeEventListener('click', suppressClick, { capture: true });
      }, 60);
    }

    if (state.axis === 'x') {
      if (state.dx <= -56) {
        setDragX(0);
        callbacksRef.current.onNext();
        return;
      }
      if (state.dx >= 56) {
        setDragX(0);
        callbacksRef.current.onPrev();
        return;
      }
    }
    setDragX(0);
  };

  return {
    dragX,
    isDragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onDragStart: (e: React.DragEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement | null)?.tagName === 'IMG') {
          e.preventDefault();
        }
      },
    },
  };
};

/** Smooth mouse click-and-drag scrolling for horizontal snap rails on desktop without breaking clicks */
const useMouseDragRail = (
  railRef: React.RefObject<HTMLDivElement | null>,
  onStep?: (delta: 1 | -1) => void
) => {
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;

  const dragStateRef = useRef<{
    startX: number;
    startScrollLeft: number;
    lastDx: number;
    didDrag: boolean;
  } | null>(null);

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      const state = dragStateRef.current;
      const rail = railRef.current;
      if (!state || !rail) return;
      const dx = e.clientX - state.startX;
      state.lastDx = dx;
      if (!state.didDrag && Math.abs(dx) > 6) {
        state.didDrag = true;
        rail.classList.add('is-dragging');
      }
      if (state.didDrag) {
        rail.scrollLeft = state.startScrollLeft - dx;
      }
    };

    const handleWindowMouseUp = () => {
      const state = dragStateRef.current;
      const rail = railRef.current;
      if (!state) return;
      const wasDrag = state.didDrag;
      const lastDx = state.lastDx;
      dragStateRef.current = null;
      if (rail) {
        rail.classList.remove('is-dragging');
      }
      if (wasDrag) {
        const suppressClick = (ev: MouseEvent) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener('click', suppressClick, { capture: true, once: true });
        window.setTimeout(() => {
          window.removeEventListener('click', suppressClick, { capture: true });
        }, 60);

        if (onStepRef.current && Math.abs(lastDx) >= 56) {
          onStepRef.current(lastDx < 0 ? 1 : -1);
        }
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [railRef]);

  return {
    onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !railRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, label')) return;
      dragStateRef.current = {
        startX: e.clientX,
        startScrollLeft: railRef.current.scrollLeft,
        lastDx: 0,
        didDrag: false,
      };
    },
    onDragStart: (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
    },
  };
};

const ScrollReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  immediate?: boolean;
}> = ({ children, className = '', immediate = false }) => {
  return (
    <div className={`scroll-reveal ${immediate ? 'animate-kiosk-fade' : ''} ${className}`}>
      {children}
    </div>
  );
};

const BinarySwitch: React.FC<{
  ariaLabel: string;
  value: 'left' | 'right';
  leftLabel: string;
  rightLabel: string;
  onChange: (next: 'left' | 'right') => void;
}> = ({ ariaLabel, value, leftLabel, rightLabel, onChange }) => {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-grid grid-cols-2 p-1 rounded-xl bg-[#DCECE1] border border-[#163029]/12 w-full sm:w-auto min-w-0 shrink-0"
    >
      <button
        type="button"
        aria-pressed={value === 'left'}
        onClick={() => onChange('left')}
        className={`min-h-[40px] px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-sm rounded-lg transition-all text-center whitespace-nowrap truncate ${
          value === 'left'
            ? 'bg-[#163029] text-[#F4FAF6] font-semibold shadow-sm'
            : 'text-[#2E4D41] font-medium hover:text-[#11241E]'
        }`}
      >
        {leftLabel}
      </button>
      <button
        type="button"
        aria-pressed={value === 'right'}
        onClick={() => onChange('right')}
        className={`min-h-[40px] px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-sm rounded-lg transition-all text-center whitespace-nowrap truncate ${
          value === 'right'
            ? 'bg-[#163029] text-[#F4FAF6] font-semibold shadow-sm'
            : 'text-[#2E4D41] font-medium hover:text-[#11241E]'
        }`}
      >
        {rightLabel}
      </button>
    </div>
  );
};

const LeftRightStepper: React.FC<{
  current: number;
  total: number;
  label: string;
  counterText?: string;
  onPrev: () => void;
  onNext: () => void;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
  onSelectIndex?: (idx: number) => void;
}> = ({
  current,
  total,
  label,
  counterText,
  onPrev,
  onNext,
  prevAriaLabel = 'Élément précédent',
  nextAriaLabel = 'Élément suivant',
  onSelectIndex,
}) => {
  const safeTotal = Math.max(1, total);
  const safeCurrent = Math.min(safeTotal - 1, Math.max(0, current));

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 w-full sm:w-auto min-w-0">
      <button
        type="button"
        onClick={onPrev}
        aria-label={prevAriaLabel}
        className="min-h-[44px] min-w-[44px] px-3 bg-[#E2EFE6] border border-[#163029]/15 text-sm font-semibold text-[#11241E] rounded-xl hover:border-[#0284C7]/60 hover:bg-[#D5E7DB] active:scale-95 transition-all shrink-0"
      >
        ←
      </button>

      <div className="flex flex-col items-center justify-center min-w-0 flex-1 sm:flex-initial px-1 text-center">
        <div className="flex items-center justify-center gap-1.5 min-w-0 max-w-full">
          {counterText && (
            <span className="font-mono text-[11px] font-semibold text-[#0369A1] tabular-nums shrink-0">
              {counterText}
            </span>
          )}
          {counterText && (
            <span aria-hidden="true" className="text-[#B47846] text-xs shrink-0">
              ·
            </span>
          )}
          <span className="text-xs sm:text-sm font-medium text-[#11241E] truncate max-w-[175px] sm:max-w-[260px]">
            {label}
          </span>
        </div>

        <div className="flex items-center justify-center gap-1 mt-1.5" aria-hidden={!onSelectIndex}>
          {Array.from({ length: safeTotal }).map((_, idx) => {
            const active = idx === safeCurrent;
            return onSelectIndex ? (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectIndex(idx)}
                aria-label={`Aller à ${idx + 1} sur ${safeTotal}`}
                className="py-1 px-0.5 flex items-center justify-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    active ? 'w-5 bg-[#0284C7]' : 'w-2 bg-[#163029]/20 hover:bg-[#163029]/45'
                  }`}
                />
              </button>
            ) : (
              <span
                key={idx}
                className={`block h-1.5 rounded-full transition-all duration-200 ${
                  active ? 'w-5 bg-[#0284C7]' : 'w-2 bg-[#163029]/20'
                }`}
              />
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onNext}
        aria-label={nextAriaLabel}
        className="min-h-[44px] min-w-[44px] px-3 bg-[#E2EFE6] border border-[#163029]/15 text-sm font-semibold text-[#11241E] rounded-xl hover:border-[#0284C7]/60 hover:bg-[#D5E7DB] active:scale-95 transition-all shrink-0"
      >
        →
      </button>
    </div>
  );
};



/** Gentle auto-cycling multi-photo kiosk with pause on hover/focus, manual arrows, and Lightbox zoom */
const MultiPhotoKiosk: React.FC<{
  items: LightboxMedia[];
  kicker: string;
  heading: string;
  badgeText?: string;
  onOpenLightbox: (items: LightboxMedia[], index: number) => void;
  imgErrors: Record<string, boolean>;
  markImgError: (key: string) => void;
  clearImgError: (key: string) => void;
  errKeyPrefix: string;
  tone?: 'sage' | 'sky';
}> = ({
  items,
  kicker,
  heading,
  badgeText = 'Kiosque auto',
  onOpenLightbox,
  imgErrors,
  markImgError,
  clearImgError,
  errKeyPrefix,
  tone = 'sage',
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [isPaused, setIsPaused] = useState(false);

  const safeLength = items.length;
  const currentIdx = safeLength > 0 ? activeIndex % safeLength : 0;
  const activeItem = items[currentIdx];

  useEffect(() => {
    setActiveIndex(0);
  }, [safeLength, errKeyPrefix]);

  useEffect(() => {
    if (safeLength <= 1 || isPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideDir('next');
      setActiveIndex((prev) => (prev + 1) % safeLength);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [safeLength, isPaused]);

  const step = (delta: 1 | -1) => {
    if (safeLength <= 1) return;
    setSlideDir(delta > 0 ? 'next' : 'prev');
    setActiveIndex((prev) => (prev + delta + safeLength) % safeLength);
  };

  if (!activeItem) return null;

  const errKey = `${errKeyPrefix}-${currentIdx}`;
  const surfaceClass =
    tone === 'sky'
      ? 'atelier-sky border border-[#0284C7]/22'
      : 'atelier-card border border-[#163029]/12';

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      className={`rounded-3xl p-4 sm:p-6 space-y-4 w-full min-w-0 ${surfaceClass} hover-card-lift`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#0369A1]">{kicker}</span>
            {safeLength > 1 && (
              <span className="font-mono text-[11px] text-[#3D5E52]">
                · {badgeText} ({currentIdx + 1}/{safeLength})
              </span>
            )}
          </div>
          <h3 className="font-display text-lg sm:text-xl font-semibold text-[#11241E] hover-text-lift inline-block">
            {heading}
          </h3>
        </div>

        {safeLength > 1 && (
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Image précédente du kiosque"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#E2EFE6] border border-[#163029]/15 text-sm font-semibold text-[#11241E] hover:border-[#0284C7]/60 hover:bg-[#D5E7DB] active:scale-95 transition-all"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Reprendre le défilement' : 'Mettre en pause le défilement'}
              className="min-h-[40px] px-3 rounded-xl bg-[#F4FAF6] border border-[#163029]/12 text-xs font-mono text-[#2E4D41] hover:border-[#0284C7]/50 transition-colors"
            >
              {isPaused ? '▶ Lire' : '❚❚ Pause'}
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Image suivante du kiosque"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#E2EFE6] border border-[#163029]/15 text-sm font-semibold text-[#11241E] hover:border-[#0284C7]/60 hover:bg-[#D5E7DB] active:scale-95 transition-all"
            >
              →
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 min-w-0 w-full">
          {!imgErrors[errKey] ? (
            <button
              type="button"
              onClick={() => onOpenLightbox(items, currentIdx)}
              aria-label={`Agrandir ${activeItem.title}`}
              className="hover-photo-frame group w-full min-w-0 p-2 rounded-2xl bg-[#122922]/6 border border-[#163029]/12 hover:border-[#0284C7]/55 flex flex-col items-center cursor-zoom-in overflow-hidden"
            >
              <div
                key={`${errKeyPrefix}-${currentIdx}`}
                className={`${
                  slideDir === 'next' ? 'animate-kiosk-next' : 'animate-kiosk-prev'
                } w-full min-w-0 overflow-hidden rounded-xl flex items-center justify-center bg-[#0F231C]/5`}
              >
                <img
                  src={activeItem.src}
                  alt={activeItem.title}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => markImgError(errKey)}
                  className="w-auto h-auto max-w-full max-h-[38vh] sm:max-h-[44vh] object-contain mx-auto rounded-xl block"
                />
              </div>
            </button>
          ) : (
            <div className="w-full min-h-[180px] p-5 rounded-2xl bg-[#E2EFE6] border border-[#163029]/12 flex flex-col items-center justify-center text-center gap-2">
              <span className="text-xs text-[#2E4D41]">{activeItem.title}</span>
              <button
                type="button"
                onClick={() => clearImgError(errKey)}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-white text-xs font-semibold text-[#0369A1]"
              >
                Réessayer l’aperçu
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 space-y-3">
          <div
            key={`meta-${errKeyPrefix}-${currentIdx}`}
            className="animate-kiosk-fade space-y-2 min-w-0"
          >
            <p className="font-mono text-xs font-medium text-[#8A562C]">
              {activeItem.categoryLabel}
            </p>
            <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#11241E] hover-text-lift">
              {activeItem.title}
            </h4>
            {activeItem.caption && (
              <p className="text-sm sm:text-[15px] text-[#244237] leading-[1.7] prose-readable hover-text-lift">
                {activeItem.caption}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#163029]/10">
            {safeLength > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                {items.map((item, idx) => {
                  const isActive = idx === currentIdx;
                  return (
                    <button
                      key={`${item.src}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSlideDir(idx >= currentIdx ? 'next' : 'prev');
                        setActiveIndex(idx);
                      }}
                      aria-label={`Afficher ${item.title}`}
                      className="py-1.5 px-0.5 flex items-center justify-center"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all duration-200 ${
                          isActive
                            ? 'w-5 bg-[#0284C7]'
                            : 'w-2 bg-[#163029]/22 hover:bg-[#163029]/45'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenLightbox(items, currentIdx)}
              className="min-h-[38px] px-3 py-1 rounded-xl bg-[#F4FAF6] border border-[#163029]/12 text-xs font-semibold text-[#0369A1] hover:border-[#0284C7]/60 transition-colors"
            >
              Agrandir en plein écran →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SectionLoadingFallback: React.FC<{ label?: string }> = ({
  label = 'Chargement de la section…',
}) => (
  <div className="rounded-3xl atelier-card border border-[#163029]/15 p-8 sm:p-10 text-center space-y-2 animate-kiosk-fade">
    <p className="font-mono text-xs font-semibold text-[#0369A1]">{label}</p>
    <p className="text-sm text-[#2C473C]">Préparation de la vue et de ses ressources locales…</p>
  </div>
);

export const PersonalSitePreview: React.FC<PersonalSitePreviewProps> = ({
  dossier,
  siteConfig,
  onUpdateSiteConfig,
  adminSettings,
  onUpdateAdminSettings,
  logoSrc,
  primaryPhotoSrc,
  secondaryPhotoSrc,
  galleryItems,
  onChangeGalleryItems,
  workbookItems,
  onChangeWorkbookItems,
  mediaTracks,
  onPlayMedia,
  playlists,
  onChangePlaylists,
  activePlaylistId,
  activeTrackId,
  isMediaPlaying,
  onPlayPlaylistTrack,
  onToggleMediaPlay,
  onStepTrack,
  onOpenBottomPlayer,
  onOpenLocalPlaylists,
  onCreatePlaylist,
  onDeletePlaylist,
  onUpdatePlaylistTags,
  onAddTrackToPlaylist,
  onAddLocalFilesToPlaylist,
  onRemoveTrackFromPlaylist,
  adminAuthSource,
  adminToken,
  isAdminUnlocked,
  onUnlockAdmin,
  onClaimAdmin,
  onLockAdmin,
  onChangeAdminPin,
  onExportBackupJson,
  onImportBackupJson,
  onResetAllStudioData,
  serverSyncStatus,
  serverSyncAt,
  onSyncServerNow,
  autoPublishToServer,
  hasPendingServerChanges,
  onToggleAutoPublish,
  activePage,
  pages,
  onNavigatePage,
  onAddGalleryPhoto,
}) => {
  const effectiveAdminSettings = adminSettings || INITIAL_ADMIN_SITE_SETTINGS;
  const publicGalleryItems = useMemo(
    () => galleryItems.filter((g) => !g.hidden),
    [galleryItems]
  );
  const publicWorkbookItems = useMemo(
    () => workbookItems.filter((w) => !w.hidden),
    [workbookItems]
  );
  const noopUpdateAdminSettings =
    onUpdateAdminSettings || (() => undefined);
  const noopChangeGallery = onChangeGalleryItems || (() => undefined);
  const noopChangePlaylists = onChangePlaylists || (() => undefined);
  const openPlaylistsTarget =
    onOpenLocalPlaylists ||
    (() => {
      onNavigatePage('creation-media');
      window.setTimeout(() => {
        document
          .getElementById('mediatheque-locale')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 160);
    });
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const markImgError = (key: string) =>
    setImgErrors((prev) => ({
      ...prev,
      [key]: true,
    }));
  const clearImgError = (key: string) =>
    setImgErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  // Track previous page cleanly for directional slide (left-to-right vs right-to-left)
  const committedPageRef = useRef<PageId>(activePage);
  const [manualPageDir, setManualPageDir] = useState<'next' | 'prev'>('next');

  const resolvedPageDir: 'next' | 'prev' = (() => {
    const prevPageId = committedPageRef.current;
    if (prevPageId !== activePage) {
      const prevIdx = pages.findIndex((p) => p.id === prevPageId);
      const nextIdx = pages.findIndex((p) => p.id === activePage);
      if (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
        return nextIdx > prevIdx ? 'next' : 'prev';
      }
    }
    return manualPageDir;
  })();

  useEffect(() => {
    committedPageRef.current = activePage;
  }, [activePage]);

  // Section Esprit & Philosophie (mode kiosque horizontal)


  // Section 03: Parcours & Terrain (mode kiosque horizontal)
  const journeyFocusRailRef = useRef<HTMLDivElement | null>(null);
  const [journeyIndex, setJourneyIndex] = useState(0);

  // Section 04: Galerie photo
  const [galleryThemeIndex, setGalleryThemeIndex] = useState(0);
  const [galleryDir, setGalleryDir] = useState<'next' | 'prev'>('next');
  const [galleryViewMode, setGalleryViewMode] = useState<'rail' | 'grid'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'rail' : 'grid'
  );
  const galleryRailRef = useRef<HTMLDivElement | null>(null);
  const [galleryRailIdx, setGalleryRailIdx] = useState(0);
  const galleryRailDrag = useMouseDragRail(galleryRailRef);

  // Section 05: Boîte à idées (votes, coches et idées partagés sur le serveur)
  const [notebookFilter, setNotebookFilter] = useState<'all' | NotebookCategory>('all');
  const [checkedNoteIds, setCheckedNoteIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-notebook-checks-v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [noteVotes, setNoteVotes] = useState<Record<string, 'like' | 'dislike'>>(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-ideabox-votes-v1');
      return raw ? (JSON.parse(raw) as Record<string, 'like' | 'dislike'>) : {};
    } catch {
      return {};
    }
  });
  const [serverVoteCounts, setServerVoteCounts] = useState<
    Record<string, { like: number; dislike: number }>
  >({});
  const [ownedNoteTokens, setOwnedNoteTokens] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-ideabox-owned-tokens-v1');
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [customNotes, setCustomNotes] = useState<NotebookEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-notebook-custom-v1');
      return raw ? (JSON.parse(raw) as NotebookEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<NotebookCategory>('intellectuel');
  const [newNotePrompt, setNewNotePrompt] = useState('');
  const [ideaboxNotice, setIdeaboxNotice] = useState<string | null>(null);

  const applyServerIdeaboxState = useCallback(
    (data: {
      votes?: Record<string, { like: number; dislike: number }>;
      checkedNoteIds?: string[];
      customNotes?: NotebookEntry[];
    }) => {
      if (data.votes && typeof data.votes === 'object') {
        setServerVoteCounts(data.votes);
      }
      if (Array.isArray(data.checkedNoteIds)) {
        setCheckedNoteIds(data.checkedNoteIds);
      }
      if (Array.isArray(data.customNotes)) {
        setCustomNotes(data.customNotes);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ideabox')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data === 'object') {
          applyServerIdeaboxState(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [applyServerIdeaboxState]);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-notebook-checks-v1', JSON.stringify(checkedNoteIds));
    } catch {
      // Ignore storage restrictions
    }
  }, [checkedNoteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-ideabox-votes-v1', JSON.stringify(noteVotes));
    } catch {
      // Ignore storage restrictions
    }
  }, [noteVotes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'gm-atelier-ideabox-owned-tokens-v1',
        JSON.stringify(ownedNoteTokens)
      );
    } catch {
      // Ignore storage restrictions
    }
  }, [ownedNoteTokens]);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-notebook-custom-v1', JSON.stringify(customNotes));
    } catch {
      // Ignore storage restrictions
    }
  }, [customNotes]);

  const toggleNoteChecked = (id: string) => {
    const nextChecked = !checkedNoteIds.includes(id);
    setCheckedNoteIds((prev) =>
      nextChecked ? Array.from(new Set([...prev, id])) : prev.filter((item) => item !== id)
    );
    fetch('/api/ideabox/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId: id, checked: nextChecked }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) applyServerIdeaboxState(data);
      })
      .catch(() => {});
  };

  const toggleNoteVote = (id: string, vote: 'like' | 'dislike') => {
    const prevVote = noteVotes[id] || null;
    const nextVote = prevVote === vote ? null : vote;

    setNoteVotes((prev) => {
      const copy = { ...prev };
      if (!nextVote) {
        delete copy[id];
      } else {
        copy[id] = nextVote;
      }
      return copy;
    });

    setServerVoteCounts((prev) => {
      const cur = prev[id] || { like: 0, dislike: 0 };
      let like = cur.like;
      let dislike = cur.dislike;
      if (prevVote === 'like' && like > 0) like -= 1;
      if (prevVote === 'dislike' && dislike > 0) dislike -= 1;
      if (nextVote === 'like') like += 1;
      if (nextVote === 'dislike') dislike += 1;
      return { ...prev, [id]: { like, dislike } };
    });

    fetch('/api/ideabox/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId: id, prevVote, nextVote }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) applyServerIdeaboxState(data);
      })
      .catch(() => {});
  };

  const handleAddCustomNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = newNoteTitle.trim();
    const trimmedPrompt = newNotePrompt.trim();
    if (trimmedTitle.length < 3) {
      setIdeaboxNotice('Le titre doit contenir au moins 3 caractères.');
      return;
    }
    setIdeaboxNotice(null);

    try {
      const res = await fetch('/api/ideabox/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmedTitle,
          category: newNoteCategory,
          prompt: trimmedPrompt,
        }),
      });
      const data = (await res.json()) as {
        note?: NotebookEntry;
        ownerToken?: string;
        state?: {
          votes?: Record<string, { like: number; dislike: number }>;
          checkedNoteIds?: string[];
          customNotes?: NotebookEntry[];
        };
        error?: string;
      };
      if (!res.ok || !data.note) {
        setIdeaboxNotice(data.error || 'Impossible d’enregistrer cette idée pour le moment.');
        return;
      }
      if (data.ownerToken && data.note.id) {
        setOwnedNoteTokens((prev) => ({
          ...prev,
          [data.note!.id]: data.ownerToken!,
        }));
      }
      if (data.state) {
        applyServerIdeaboxState(data.state);
      } else {
        setCustomNotes((prev) => [data.note!, ...prev]);
      }
      setNewNoteTitle('');
      setNewNotePrompt('');
      setIdeaboxNotice('Idée enregistrée et partagée dans la boîte à idées.');
    } catch {
      setIdeaboxNotice('Serveur injoignable pour enregistrer l’idée.');
    }
  };

  const deleteCustomNote = async (id: string) => {
    const token = ownedNoteTokens[id];
    const headers: Record<string, string> = {};
    if (token) headers['X-Note-Token'] = token;
    if (adminToken) headers['Authorization'] = `Bearer ${adminToken}`;

    try {
      const res = await fetch(`/api/ideabox/notes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setIdeaboxNotice(err.error || 'Suppression refusée.');
        return;
      }
      const data = await res.json();
      applyServerIdeaboxState(data);
      setOwnedNoteTokens((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setNoteVotes((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch {
      setIdeaboxNotice('Impossible de joindre le serveur pour retirer cette idée.');
    }
  };

  // Section 06: Références (YouTube, mails, docs, livres, ressources mises en avant)
  const [referenceFilter, setReferenceFilter] = useState<'all' | ReferenceFormat>('all');
  const [customReferences, setCustomReferences] = useState<ReferenceItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-refs-custom-v1');
      return raw ? (JSON.parse(raw) as ReferenceItem[]) : [];
    } catch {
      return [];
    }
  });
  const [referenceOverrides, setReferenceOverrides] = useState<
    Record<string, Partial<ReferenceItem>>
  >(() => {
    try {
      const raw = window.localStorage.getItem('gm-atelier-refs-overrides-v1');
      return raw ? (JSON.parse(raw) as Record<string, Partial<ReferenceItem>>) : {};
    } catch {
      return {};
    }
  });
  const [editingRefId, setEditingRefId] = useState<string | null>(null);
  const [editRefDraft, setEditRefDraft] = useState<{
    title: string;
    sourceHandle: string;
    linkHref: string;
    whyIBaseOnIt: string;
  }>({ title: '', sourceHandle: '', linkHref: '', whyIBaseOnIt: '' });

  const [newRefFormat, setNewRefFormat] = useState<ReferenceFormat>('youtube');
  const [newRefTitle, setNewRefTitle] = useState('');
  const [newRefHandle, setNewRefHandle] = useState('');
  const [newRefLink, setNewRefLink] = useState('');
  const [newRefWhy, setNewRefWhy] = useState('');
  const [newRefFeatured, setNewRefFeatured] = useState(true);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-refs-custom-v1', JSON.stringify(customReferences));
      window.dispatchEvent(new CustomEvent('gm-atelier-local-change', { detail: { key: 'gm-atelier-refs-custom-v1' } }));
    } catch {
      // Ignore storage restrictions
    }
  }, [customReferences]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'gm-atelier-refs-overrides-v1',
        JSON.stringify(referenceOverrides)
      );
      window.dispatchEvent(new CustomEvent('gm-atelier-local-change', { detail: { key: 'gm-atelier-refs-overrides-v1' } }));
    } catch {
      // Ignore storage restrictions
    }
  }, [referenceOverrides]);

  useEffect(() => {
    const onSync = () => {
      try {
        const rawChecks = window.localStorage.getItem('gm-atelier-notebook-checks-v1');
        setCheckedNoteIds(rawChecks ? (JSON.parse(rawChecks) as string[]) : []);
      } catch {
        setCheckedNoteIds([]);
      }
      try {
        const rawVotes = window.localStorage.getItem('gm-atelier-ideabox-votes-v1');
        setNoteVotes(rawVotes ? (JSON.parse(rawVotes) as Record<string, 'like' | 'dislike'>) : {});
      } catch {
        setNoteVotes({});
      }
      try {
        const rawNotes = window.localStorage.getItem('gm-atelier-notebook-custom-v1');
        setCustomNotes(rawNotes ? (JSON.parse(rawNotes) as NotebookEntry[]) : []);
      } catch {
        setCustomNotes([]);
      }
      try {
        const rawRefs = window.localStorage.getItem('gm-atelier-refs-custom-v1');
        setCustomReferences(rawRefs ? (JSON.parse(rawRefs) as ReferenceItem[]) : []);
      } catch {
        setCustomReferences([]);
      }
      try {
        const rawRefOv = window.localStorage.getItem('gm-atelier-refs-overrides-v1');
        setReferenceOverrides(
          rawRefOv ? (JSON.parse(rawRefOv) as Record<string, Partial<ReferenceItem>>) : {}
        );
      } catch {
        setReferenceOverrides({});
      }
    };
    window.addEventListener('gm-atelier-storage-sync', onSync);
    return () => window.removeEventListener('gm-atelier-storage-sync', onSync);
  }, []);

  const allReferences = useMemo<ReferenceItem[]>(() => {
    const mergedStarter = INITIAL_REFERENCE_ITEMS.map((item) =>
      referenceOverrides[item.id] ? { ...item, ...referenceOverrides[item.id] } : item
    );
    const mergedCustom = customReferences.map((item) =>
      referenceOverrides[item.id] ? { ...item, ...referenceOverrides[item.id] } : item
    );
    return [...mergedCustom, ...mergedStarter];
  }, [customReferences, referenceOverrides]);

  const toggleReferenceFeatured = (id: string, currentFeatured: boolean) => {
    setReferenceOverrides((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), featured: !currentFeatured },
    }));
  };

  const startEditingReference = (item: ReferenceItem) => {
    setEditingRefId(item.id);
    setEditRefDraft({
      title: item.title,
      sourceHandle: item.sourceHandle,
      linkHref: item.linkHref || '',
      whyIBaseOnIt: item.whyIBaseOnIt,
    });
  };

  const saveEditingReference = (id: string) => {
    const cleanTitle = editRefDraft.title.trim();
    if (!cleanTitle) return;
    const cleanHref = sanitizeReferenceHref(editRefDraft.linkHref);
    setReferenceOverrides((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        title: cleanTitle,
        sourceHandle: editRefDraft.sourceHandle.trim() || 'Référence personnelle',
        linkHref: cleanHref,
        whyIBaseOnIt:
          editRefDraft.whyIBaseOnIt.trim() ||
          'Référence utile sur laquelle je m’appuie au fil de mes projets.',
      },
    }));
    setEditingRefId(null);
  };

  const handleAddCustomReference = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newRefTitle.trim();
    if (!cleanTitle) return;
    const formatMeta =
      REFERENCE_FILTERS.find((f) => f.id === newRefFormat)?.label || 'YouTube & Vidéo';
    const cleanHref = sanitizeReferenceHref(newRefLink);
    const created: ReferenceItem = {
      id: `ref-custom-${Date.now()}`,
      format: newRefFormat,
      formatLabel: formatMeta,
      title: cleanTitle,
      sourceHandle: newRefHandle.trim() || (cleanHref ? cleanHref : formatMeta),
      linkHref: cleanHref,
      whyIBaseOnIt:
        newRefWhy.trim() || 'Ressource sur laquelle je m’appuie et que je souhaite partager.',
      featured: newRefFeatured,
      tone: newRefFormat === 'youtube' ? 'sky' : newRefFormat === 'mail' ? 'sage' : 'wood',
      isCustom: true,
    };
    setCustomReferences((prev) => [created, ...prev]);
    setNewRefTitle('');
    setNewRefHandle('');
    setNewRefLink('');
    setNewRefWhy('');
    setNewRefFeatured(true);
  };

  const deleteCustomReference = (id: string) => {
    setCustomReferences((prev) => prev.filter((r) => r.id !== id));
    setReferenceOverrides((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (editingRefId === id) {
      setEditingRefId(null);
    }
  };

  // Interactive Lightbox Slideshow
  const [lightboxState, setLightboxState] = useState<{
    items: LightboxMedia[];
    index: number;
  } | null>(null);

  const [contactSubject, setContactSubject] = useState('');

  const discussTopicFromNote = (subjectTitle: string) => {
    setContactSubject(subjectTitle);
    goToPage('contact');
  };

  const whoIAmChapters = useMemo(() => {
    const paragraphs = dossier.whoIAm
      .split('\n\n')
      .map((p) => p.trim())
      .filter(Boolean);

    return [
      {
        label: 'Polyvalence',
        heading: 'La polyvalence assumée',
        src: secondaryPhotoSrc,
        photoLabel:
          'Couteau suisse de la polyvalence : bois, couture, drone, rail HO, jardinage, philo & bricolage',
        text: paragraphs[0] || '',
      },
      {
        label: 'Sous le capot',
        heading: 'L’art de « faire des zombis »',
        src: tourZombieUrl,
        photoLabel: 'L’ordinateur zombie réanimé au système libre Linux',
        text: paragraphs[1] || '',
      },
      {
        label: 'Philosophie',
        heading: 'Le bateau de Thésée & le tournevis',
        src: theseePcPhiloUrl,
        photoLabel: 'Le bateau de Thésée face au vieux PC ouvert à 17h55',
        text: paragraphs[2] || '',
      },
      {
        label: 'Cuisine & Philo',
        heading: 'La gastronomie, philosophie à feu doux',
        src: cuisinePhiloUrl,
        photoLabel: 'Cocotte en fonte, herbes du jardin et carnet de philosophie à feu doux',
        text: paragraphs[3] || '',
      },
      {
        label: 'Grand air',
        heading: 'Garder les pieds dans le réel',
        src: '/assets/aistudio/IMG-20210528-WA0008_5a847718.webp',
        photoLabel: 'Balade sous la grande charpente en bois',
        text: dossier.whatMotivatesMe,
      },
    ];
  }, [dossier.whoIAm, dossier.whatMotivatesMe, secondaryPhotoSrc]);

  const journeySlides = useMemo(() => {
    const visuals = [
      {
        src: caricaturePolyvalentUrl,
        alt: 'Caricature pleine d’autodérision d’un bricoleur à six bras jonglant entre colis, tournevis, petit train, aiguille à coudre, téléphone Android et livre',
        caption:
          'Version simplifiée de mes journées : quelques bras en rab pour passer d’un colis à un tournevis, d’une aiguille à un téléphone Android.',
      },
      {
        src: caricatureTerrainUrl,
        alt: 'Caricature dynamique arrosant des fleurs en courant avec un vieux PC sous le bras, un café en équilibre sur l’épaule et un philosophe à lunettes dans sa bulle',
        caption:
          'L’équilibre en mouvement : un vieux PC sous le bras, un café sur l’épaule… et un philosophe à lunettes dans la tête.',
      },
      {
        src: parcoursAccueilUrl,
        alt: 'Table en chêne dans une maison bretonne en pierre avec ordinateur, carnet et tasses de café pour l’accueil et l’accompagnement numérique',
        caption:
          'Accueil, accompagnement numérique et vie locale : prendre le temps d’expliquer simplement autour d’une table et d’un café.',
      },
      {
        src: parcoursJardinUrl,
        alt: 'Carrés potagers d’herbes aromatiques en bois, arrosoir en zinc, sécateur et gants de jardinage devant un mur breton en pierre',
        caption:
          'Côté jardin : entretenir les extérieurs, cultiver les aromatiques au fil des saisons et garder les mains dans le concret.',
      },
      {
        src: atelierTrainsHoUrl,
        alt: 'Établi en chêne avec réseau HO 1:87, outillage et fabrication maison',
        caption:
          'En fil rouge : apprendre en faisant, démonter pour comprendre et relier le travail des mains à celui des idées.',
      },
    ];
    return dossier.journey.map((step, idx) => ({
      step,
      visual: visuals[idx % visuals.length],
    }));
  }, [dossier.journey]);

  const masterShowreel = useMemo<LightboxMedia[]>(() => {
    const candidates: LightboxMedia[] = [
      {
        src: primaryPhotoSrc,
        categoryLabel: dossier.domain,
        title: `${dossier.fullName} — ${dossier.publicRole}`,
        caption: dossier.location,
      },
      ...dossier.poles
        .filter((p) => Boolean(p.imageSrc))
        .map((p) => ({
          src: p.imageSrc!,
          categoryLabel: p.index,
          title: p.title,
          caption: p.summary,
        })),
      ...whoIAmChapters.map((c) => ({
        src: c.src,
        categoryLabel: 'Caractère & Philo',
        title: c.heading,
        caption: c.photoLabel,
      })),
      ...journeySlides.map((j) => ({
        src: j.visual.src,
        categoryLabel: 'Cheminement',
        title: j.step.period,
        caption: j.visual.caption,
      })),
      ...publicGalleryItems
        .filter((g) => Boolean(g.src))
        .map((g) => ({
          src: g.src!,
          categoryLabel: g.categoryLabel,
          title: g.title,
          caption: g.caption,
        })),
    ];

    const seen = new Set<string>();
    return candidates.filter((item) => {
      if (seen.has(item.src)) return false;
      seen.add(item.src);
      return true;
    });
  }, [dossier, primaryPhotoSrc, whoIAmChapters, journeySlides, publicGalleryItems]);

  // Keyboard navigation inside Lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!lightboxState) return;
      if (e.key === 'Escape') {
        setLightboxState(null);
      } else if (e.key === 'ArrowRight' && lightboxState.items.length > 1) {
        setLightboxState((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
        );
      } else if (e.key === 'ArrowLeft' && lightboxState.items.length > 1) {
        setLightboxState((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
            : null
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxState]);

  const openSingleLightbox = (media: LightboxMedia) => {
    const foundIdx = masterShowreel.findIndex((m) => m.src === media.src);
    if (foundIdx >= 0) {
      setLightboxState({ items: masterShowreel, index: foundIdx });
    } else {
      setLightboxState({ items: [media], index: 0 });
    }
  };

  // Smooth horizontal rail scroll helper (glides left-to-right or right-to-left straight to target index)
  const scrollRailToIndex = (
    rail: HTMLDivElement | null,
    targetIndex: number,
    totalCount: number,
    setIdx: (i: number) => void
  ) => {
    if (totalCount <= 0) return;
    const bounded = (targetIndex + totalCount) % totalCount;
    setIdx(bounded);
    if (!rail) return;
    const child = rail.children.item(bounded) as HTMLElement | null;
    if (child) {
      rail.scrollTo({
        left: Math.max(0, child.offsetLeft - rail.offsetLeft),
        behavior: 'smooth',
      });
    }
  };

  const syncRailIndexFromScroll = (
    rail: HTMLDivElement | null,
    setIdx: (i: number) => void
  ) => {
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
    setIdx(closest);
  };

  // Page switcher (always slides in direction of destination)
  const goToPage = (targetPage: PageId) => {
    const curIdx = pages.findIndex((p) => p.id === activePage);
    const nextIdx = pages.findIndex((p) => p.id === targetPage);
    if (curIdx >= 0 && nextIdx >= 0) {
      setManualPageDir(nextIdx >= curIdx ? 'next' : 'prev');
    } else {
      setManualPageDir('next');
    }
    onNavigatePage(targetPage);
  };

  const stepPage = (delta: 1 | -1) => {
    if (pages.length === 0) return;
    const curIdx = pages.findIndex((p) => p.id === activePage);
    const baseIdx = curIdx >= 0 ? curIdx : 0;
    const nextIdx = (baseIdx + delta + pages.length) % pages.length;
    setManualPageDir(delta > 0 ? 'next' : 'prev');
    onNavigatePage(pages[nextIdx].id);
  };

  const stepGalleryTheme = (delta: 1 | -1) => {
    setGalleryDir(delta > 0 ? 'next' : 'prev');
    setGalleryThemeIndex((prev) => (prev + delta + GALLERY_THEMES.length) % GALLERY_THEMES.length);
    setGalleryRailIdx(0);
    if (galleryRailRef.current) {
      galleryRailRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  };

  // Live pointer-tracking drag across pages & Lightbox
  const pageDrag = useLiveTouchDrag(() => stepPage(1), () => stepPage(-1));
  const lightboxDrag = useLiveTouchDrag(
    () =>
      setLightboxState((prev) =>
        prev && prev.items.length > 1
          ? { ...prev, index: (prev.index + 1) % prev.items.length }
          : prev
      ),
    () =>
      setLightboxState((prev) =>
        prev && prev.items.length > 1
          ? { ...prev, index: (prev.index - 1 + prev.items.length) % prev.items.length }
          : prev
      )
  );

  // Focus rail desktop mouse click-and-drag stepper for Parcours
  const journeyFocusDrag = useMouseDragRail(journeyFocusRailRef, (delta) =>
    scrollRailToIndex(
      journeyFocusRailRef.current,
      journeyIndex + delta,
      journeySlides.length,
      setJourneyIndex
    )
  );

  const currentGalleryTheme = GALLERY_THEMES[galleryThemeIndex];
  const filteredGallery =
    currentGalleryTheme.id === 'all'
      ? publicGalleryItems
      : publicGalleryItems.filter((item) => item.category === currentGalleryTheme.id);
  const activeUploadCategory: GalleryCategory =
    currentGalleryTheme.id === 'all' ? 'visites-monuments-nature' : currentGalleryTheme.id;

  const galleryLightboxItems = useMemo<LightboxMedia[]>(
    () =>
      publicGalleryItems
        .filter((g) => Boolean(g.src))
        .map((g) => ({
          src: g.src!,
          categoryLabel: g.categoryLabel,
          title: g.title,
          caption: g.caption,
        })),
    [publicGalleryItems]
  );

  const accueilAlbumPreview = useMemo(
    () => galleryLightboxItems.slice(0, 4),
    [galleryLightboxItems]
  );

  const galleryKioskItems = useMemo<LightboxMedia[]>(
    () =>
      filteredGallery
        .filter((g) => Boolean(g.src))
        .map((g) => ({
          src: g.src!,
          categoryLabel: g.categoryLabel,
          title: g.title,
          caption: g.caption,
        })),
    [filteredGallery]
  );

  const currentJourney = journeySlides[journeyIndex] || journeySlides[0];
  const activeLightboxItem = lightboxState ? lightboxState.items[lightboxState.index] : null;
  const rawPageIndex = pages.findIndex((p) => p.id === activePage);
  const activePageIndex = rawPageIndex >= 0 ? rawPageIndex : 0;
  const activePageMeta: PageNavMeta =
    activePage === 'admin'
      ? {
          id: 'admin',
          hash: '#admin',
          label: 'Atelier Admin',
          navLabel: 'Admin',
          subtitle: 'Textes, mises en avant & médias',
        }
      : activePage === 'mentions-legales'
        ? {
            id: 'mentions-legales',
            hash: '#mentions-legales',
            label: 'Mentions légales',
            navLabel: 'Mentions légales',
            subtitle: 'Informations légales éditeur & hébergement',
          }
        : activePage === 'confidentialite'
          ? {
              id: 'confidentialite',
              hash: '#confidentialite',
              label: 'Confidentialité',
              navLabel: 'Confidentialité',
              subtitle: 'Données personnelles, chiffrement & lecteurs externes',
            }
          : pages[activePageIndex] || pages[0];
  const prevPage = pages[(activePageIndex - 1 + pages.length) % pages.length];
  const nextPage = pages[(activePageIndex + 1) % pages.length];

  const spotlightWorkbookItem = useMemo(() => {
    const featured = publicWorkbookItems.find((w) => w.featured);
    return featured || publicWorkbookItems[0] || null;
  }, [publicWorkbookItems]);
  const accueilNotesAll = useMemo(
    () => [...customNotes, ...INITIAL_NOTEBOOK_NOTES],
    [customNotes]
  );
  const accueilLikedNotesCount = useMemo(
    () => accueilNotesAll.filter((n) => noteVotes[n.id] === 'like').length,
    [accueilNotesAll, noteVotes]
  );
  const accueilFeaturedRefs = useMemo(
    () => allReferences.filter((r) => r.featured),
    [allReferences]
  );



  const renderGalleryCard = (item: GalleryPhotoItem, variant: 'grid' | 'rail') => {
    const errKey = `gal-${item.id}`;
    return (
      <article
        key={item.id}
        className={`${
          variant === 'rail'
            ? 'w-[86%] sm:w-[62%] lg:w-[42%] shrink-0 touch-snap-card'
            : 'w-full'
        } min-w-0 atelier-card border border-[#163029]/12 hover:border-[#0284C7]/50 rounded-2xl overflow-hidden hover-card-lift flex flex-col justify-between`}
      >
        {item.src && !imgErrors[errKey] ? (
          <button
            type="button"
            onClick={() =>
              openSingleLightbox({
                src: item.src!,
                categoryLabel: item.categoryLabel,
                title: item.title,
                caption: item.caption,
              })
            }
            className="hover-photo-frame w-full min-w-0 p-2.5 bg-[#DCECE1]/75 border-b border-[#163029]/10 flex items-center justify-center cursor-zoom-in group overflow-hidden"
            aria-label={`Agrandir ${item.title}`}
          >
            <div className="w-full min-w-0 relative overflow-hidden rounded-xl flex items-center justify-center">
              <img
                src={item.src}
                alt={item.title}
                referrerPolicy="no-referrer"
                decoding="async"
                onError={() => markImgError(errKey)}
                className="w-auto h-auto max-w-full max-h-64 sm:max-h-72 object-contain mx-auto rounded-xl block"
              />
            </div>
          </button>
        ) : (
          <div className="p-6 border-b border-[#163029]/10 bg-[#E2EFE6] flex flex-col items-center justify-center text-center min-h-[172px] gap-2">
            <span className="text-xs text-[#3D5E52] break-words">{item.title}</span>
            {item.src && (
              <button
                type="button"
                onClick={() => clearImgError(errKey)}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-[#163029]/15 text-xs font-semibold text-[#0369A1]"
              >
                Réessayer l’aperçu
              </button>
            )}
          </div>
        )}

        <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between min-w-0">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-mono font-medium text-[#0369A1] break-words">
              {item.categoryLabel}
            </p>
            <h3 className="font-display text-lg font-semibold text-[#11241E] break-words hover-text-lift">
              {item.title}
            </h3>
            <p className="text-sm text-[#2F4E42] leading-[1.65] prose-readable hover-text-lift">
              {item.caption}
            </p>
          </div>

          <div className="pt-2 border-t border-[#163029]/8 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center min-h-[44px] text-xs font-semibold text-[#8A562C] hover:underline cursor-pointer">
              <span>Remplacer l’aperçu</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files) {
                    clearImgError(errKey);
                    onAddGalleryPhoto(e.target.files, item.category, item.id);
                  }
                  e.target.value = '';
                }}
              />
            </label>

            {item.src && !imgErrors[errKey] && (
              <button
                type="button"
                onClick={() =>
                  openSingleLightbox({
                    src: item.src!,
                    categoryLabel: item.categoryLabel,
                    title: item.title,
                    caption: item.caption,
                  })
                }
                className="min-h-[44px] px-2.5 text-xs font-semibold text-[#0369A1] hover:text-[#11241E]"
              >
                Agrandir
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const visibleHomeThemeCards = DEFAULT_HOME_THEME_CARDS.map((card) =>
    resolveManagedCard(card, effectiveAdminSettings)
  ).filter((c): c is NonNullable<typeof c> => {
    if (!c) return false;
    if (c.pageId !== 'accueil') return false;
    if (c.targetPage && effectiveAdminSettings.pages[c.targetPage]?.visible === false) {
      return false;
    }
    return true;
  });

  const creationMediaBanner = resolveManagedCard(
    DEFAULT_CREATION_MEDIA_HOME_BANNER,
    effectiveAdminSettings
  );
  const showCreationMediaBanner =
    Boolean(creationMediaBanner) &&
    creationMediaBanner?.pageId === 'accueil' &&
    effectiveAdminSettings.pages['creation-media']?.visible !== false;

  const handlePublicSpecialAction = (
    action: NonNullable<PageBlockAction['specialAction']>
  ) => {
    if (action === 'open-playlists') {
      openPlaylistsTarget();
      return;
    }
    if (action === 'open-diaporama') {
      setLightboxState({ items: masterShowreel, index: 0 });
      return;
    }
    if (action === 'open-3d-viewer') {
      goToPage('creation-media');
      window.setTimeout(() => {
        document
          .getElementById('lecteur-3d')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return;
    }
    if (action === 'open-admin') {
      goToPage('admin');
    }
  };

  const renderRefCard = (item: ReferenceItem, context: 'featured' | 'directory') => {
    const isEditing = editingRefId === item.id;
    const cardSurface =
      item.tone === 'wood'
        ? 'atelier-wood border-[#B47846]/28'
        : item.tone === 'sky'
          ? 'atelier-sky border-[#0284C7]/24'
          : 'atelier-card border-[#163029]/12';

    return (
      <article
        key={`${context}-${item.id}`}
        className={`hover-card-lift rounded-2xl border p-5 flex flex-col justify-between gap-4 min-w-0 ${cardSurface} ${
          item.featured ? 'ring-1 ring-[#B47846]/55' : ''
        }`}
      >
        {isEditing ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#0369A1]">
                Modifier la référence
              </span>
              <button
                type="button"
                onClick={() => setEditingRefId(null)}
                className="text-xs font-medium text-[#5A4230] hover:underline"
              >
                Annuler
              </button>
            </div>
            <input
              type="text"
              value={editRefDraft.title}
              onChange={(e) =>
                setEditRefDraft((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Titre de la référence"
              className="w-full min-h-[40px] px-3 py-1.5 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
            />
            <input
              type="text"
              value={editRefDraft.sourceHandle}
              onChange={(e) =>
                setEditRefDraft((prev) => ({ ...prev, sourceHandle: e.target.value }))
              }
              placeholder="Chaîne @, adresse mail ou repère"
              className="w-full min-h-[40px] px-3 py-1.5 bg-[#FCFDFC] text-xs text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
            />
            <input
              type="text"
              value={editRefDraft.linkHref}
              onChange={(e) =>
                setEditRefDraft((prev) => ({ ...prev, linkHref: e.target.value }))
              }
              placeholder="Lien https://... ou adresse mail (optionnel)"
              className="w-full min-h-[40px] px-3 py-1.5 bg-[#FCFDFC] text-xs text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
            />
            <textarea
              rows={3}
              value={editRefDraft.whyIBaseOnIt}
              onChange={(e) =>
                setEditRefDraft((prev) => ({ ...prev, whyIBaseOnIt: e.target.value }))
              }
              placeholder="Pourquoi je m’appuie dessus..."
              className="w-full px-3 py-1.5 bg-[#FCFDFC] text-xs text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => saveEditingReference(item.id)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
              >
                Enregistrer
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0369A1]">
                  <ReferenceFormatIcon
                    format={item.format}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span>{item.formatLabel}</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditingReference(item)}
                    className="text-[11px] font-mono text-[#2E4D41] hover:text-[#11241E] hover:underline"
                  >
                    Modifier
                  </button>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteCustomReference(item.id)}
                      aria-label={`Supprimer ${item.title}`}
                      className="text-[11px] font-mono text-[#9F1239] hover:underline"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>

              <h3 className="font-display text-lg font-semibold text-[#11241E] leading-snug prose-readable hover-text-lift">
                {item.title}
              </h3>

              <p className="font-mono text-xs text-[#8A562C] break-all">
                {item.sourceHandle}
              </p>

              <p className="text-sm text-[#244237] leading-[1.68] prose-readable hover-text-lift">
                {item.whyIBaseOnIt}
              </p>
            </div>

            <div className="pt-3 border-t border-[#163029]/10 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleReferenceFeatured(item.id, item.featured)}
                aria-pressed={item.featured}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 border ${
                  item.featured
                    ? 'bg-[#8A562C] border-[#8A562C] text-[#FFFDF9] shadow-xs'
                    : 'bg-white/75 border-[#163029]/15 text-[#142822] hover:border-[#8A562C]/50 hover:bg-white'
                }`}
              >
                <span aria-hidden="true">{item.featured ? '★' : '☆'}</span>
                <span>{item.featured ? 'Mise en avant' : 'Mettre en avant'}</span>
              </button>

              <div className="flex items-center gap-2">
                {(() => {
                  const safeHref = sanitizeExternalUrl(item.linkHref);
                  return safeHref ? (
                    <a
                      href={safeHref}
                      target={safeHref.startsWith('mailto:') ? undefined : '_blank'}
                      rel={
                        safeHref.startsWith('mailto:')
                          ? undefined
                          : 'noopener noreferrer'
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] border border-[#0284C7]/35 text-xs font-semibold text-[#0369A1] hover:border-[#0284C7] inline-flex items-center whitespace-nowrap"
                    >
                      {safeHref.startsWith('mailto:') ? 'Écrire ✉' : 'Ouvrir ↗'}
                    </a>
                  ) : null;
                })()}
                <button
                  type="button"
                  onClick={() => discussTopicFromNote(item.title)}
                  className="min-h-[38px] px-2 text-xs font-semibold text-[#0369A1] hover:text-[#11241E] hover:underline whitespace-nowrap"
                >
                  En parler →
                </button>
              </div>
            </div>
          </>
        )}
      </article>
    );
  };

  const renderNonThemeModule = (
    block: PageModuleBlock,
    allowThemeDelegation = false
  ): React.ReactNode => {
    switch (block.moduleId) {
      case 'accueil-themes': {
        if (visibleHomeThemeCards.length === 0 && !showCreationMediaBanner) {
          return null;
        }
        return (
          <section aria-label="Explorer le site par grand thème" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
              <div className="space-y-0.5">
                {block.kicker && (
                  <p className="font-mono text-xs font-semibold text-[#1E5643]">
                    {block.kicker}
                  </p>
                )}
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#11241E]">
                  {block.title || 'Explorer par grand thème'}
                </h3>
                <p className="text-xs sm:text-sm text-[#3D5E52]">
                  {block.subtitle ||
                    'Une page dédiée par univers, avec ses textes, créations et photos au même endroit'}
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#3D5E52]">
                Cliquer pour ouvrir
              </span>
            </div>

            {visibleHomeThemeCards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleHomeThemeCards.map((card) => {
                  const tone = getCardSurfaceClasses(card.tone);
                  const target = (card.targetPage || 'atelier') as PageId;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => goToPage(target)}
                      className={`hover-card-lift group text-left rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0 transition-all ${tone.surface}`}
                    >
                      <div className="space-y-2.5 w-full min-w-0">
                        {card.imageSrc && (
                          <div className="w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5">
                            {!imgErrors[card.id] ? (
                              <img
                                src={card.imageSrc}
                                alt={card.imageAlt || card.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                decoding="async"
                                onError={() => markImgError(card.id)}
                                className="w-auto h-auto max-w-full max-h-48 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                              />
                            ) : (
                              <div className="w-full min-h-[120px] flex items-center justify-center px-3 text-center text-xs font-mono text-[#3D5E52]">
                                {card.title}
                              </div>
                            )}
                          </div>
                        )}

                        <p className={`font-mono text-[11px] font-medium ${tone.kicker}`}>
                          {card.kicker}
                        </p>
                        <h4 className="font-display text-base sm:text-lg font-semibold text-[#11241E] leading-snug">
                          {card.title}
                        </h4>
                        <p className="text-xs sm:text-[13px] text-[#2F4E42] leading-relaxed">
                          {card.description}
                        </p>
                      </div>

                      <span className="text-xs font-semibold text-[#0369A1] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                        {card.ctaLabel || 'Ouvrir →'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {showCreationMediaBanner && creationMediaBanner && (
              <div className="atelier-sky border border-[#0284C7]/24 hover:border-[#0284C7]/55 rounded-2xl p-3.5 sm:p-4 transition-all">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <button
                    type="button"
                    onClick={() => goToPage('creation-media')}
                    className="md:col-span-4 group w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5 text-left"
                  >
                    <img
                      src={creationMediaBanner.imageSrc || creationMediaStudioUrl}
                      alt={creationMediaBanner.imageAlt || creationMediaBanner.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-auto h-auto max-w-full max-h-48 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                    />
                  </button>

                  <div className="md:col-span-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                    <div className="space-y-1.5 min-w-0">
                      <p className="font-mono text-[11px] font-medium text-[#0369A1]">
                        {creationMediaBanner.kicker}
                      </p>
                      <h4 className="font-display text-base sm:text-lg font-semibold text-[#11241E] leading-snug">
                        {creationMediaBanner.title}
                      </h4>
                      <p className="text-xs sm:text-[13px] text-[#2F4E42] leading-relaxed">
                        {creationMediaBanner.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => goToPage('creation-media')}
                        className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
                      >
                        {creationMediaBanner.ctaLabel || 'Ouvrir Création média →'}
                      </button>
                      {effectiveAdminSettings.ui.showHomePlaylistsCta && (
                        <button
                          type="button"
                          onClick={openPlaylistsTarget}
                          className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/85 border border-[#0284C7]/30 text-[#0369A1] text-xs font-semibold hover:border-[#0284C7] transition-colors whitespace-nowrap"
                        >
                          ▶{' '}
                          {effectiveAdminSettings.ui.homePlaylistsCtaLabel ||
                            'Écouter mes playlists'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        );
      }

      case 'accueil-cross-views': {
        if (!effectiveAdminSettings.ui.showHomeCrossViews) return null;
        return (
          <div className="space-y-6">
            <section
              aria-label="Aperçu des photos et des créations"
              className="space-y-3.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#11241E]">
                  {block.title || 'Toutes les photos & créations'}
                </h3>
                <span className="font-mono text-[11px] text-[#3D5E52]">
                  {block.kicker || 'Vues transversales'}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {effectiveAdminSettings.pages.photos?.visible !== false && (
                  <article className="hover-card-lift atelier-sky border border-[#0284C7]/22 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-2.5 min-w-0">
                      <div className="grid grid-cols-2 gap-1.5">
                        {accueilAlbumPreview.map((photo, idx) => (
                          <button
                            key={`${photo.title}-${idx}`}
                            type="button"
                            onClick={() =>
                              setLightboxState({ items: galleryLightboxItems, index: idx })
                            }
                            aria-label={`Agrandir ${photo.title}`}
                            className="group h-32 rounded-lg overflow-hidden bg-[#0F231C]/6 flex items-center justify-center p-1 cursor-zoom-in"
                          >
                            <img
                              src={photo.src}
                              alt={photo.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="w-auto h-auto max-w-full max-h-full object-contain rounded group-hover:scale-105 transition-transform duration-300 block"
                            />
                          </button>
                        ))}
                      </div>

                      <p className="font-mono text-[11px] font-medium text-[#0369A1] tabular-nums">
                        Photos · {publicGalleryItems.length} clichés
                      </p>
                      <h4 className="font-display text-base sm:text-lg font-semibold text-[#0C2535] leading-snug">
                        Bretagne, monuments, jardin, cuisine &amp; tech
                      </h4>
                      <p className="text-xs sm:text-[13px] text-[#2C4E63] leading-relaxed">
                        Cliquez sur une vignette pour zoomer, ou ouvrez la photothèque
                        complète classée par thème.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => goToPage('photos')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap"
                      >
                        Ouvrir les Photos →
                      </button>
                      {effectiveAdminSettings.ui.showHomeDiaporama && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxState({ items: masterShowreel, index: 0 })
                          }
                          className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-[#0369A1] hover:underline whitespace-nowrap tabular-nums"
                        >
                          Diaporama ({masterShowreel.length})
                        </button>
                      )}
                    </div>
                  </article>
                )}

                {effectiveAdminSettings.pages.creations?.visible !== false && (
                  <article className="hover-card-lift atelier-card border border-[#163029]/12 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => goToPage('creations')}
                        className="w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5 cursor-pointer group"
                      >
                        <img
                          src={
                            spotlightWorkbookItem?.imageSrc ||
                            dossier.poles[1]?.imageSrc ||
                            tourZombieUrl
                          }
                          alt={
                            spotlightWorkbookItem?.imageAlt ||
                            spotlightWorkbookItem?.title ||
                            'Créations'
                          }
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-auto h-auto max-w-full max-h-52 object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300 mx-auto block"
                        />
                      </button>

                      <p className="font-mono text-[11px] font-medium text-[#1E5643] tabular-nums">
                        Créations · {publicWorkbookItems.length} réalisations
                      </p>
                      <h4 className="font-display text-base sm:text-lg font-semibold text-[#11241E] leading-snug line-clamp-2">
                        {spotlightWorkbookItem?.title ||
                          'Toutes mes créations d’atelier'}
                      </h4>
                      <p className="text-xs sm:text-[13px] text-[#244237] leading-relaxed line-clamp-2">
                        {spotlightWorkbookItem?.summary ||
                          'Bois, trains HO, impression 3D, Seamly2D, PC zombis Linux, cuisine et créations multimédias.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => goToPage('creations')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap"
                      >
                        Voir les Créations →
                      </button>
                      {spotlightWorkbookItem?.linkedMediaId &&
                        mediaTracks.some(
                          (t) => t.id === spotlightWorkbookItem.linkedMediaId
                        ) && (
                          <button
                            type="button"
                            onClick={() =>
                              onPlayMedia(spotlightWorkbookItem.linkedMediaId!, true)
                            }
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#0284C7]/35 text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE]/60 whitespace-nowrap"
                          >
                            ▶ Écouter
                          </button>
                        )}
                    </div>
                  </article>
                )}
              </div>
            </section>

            <section
              aria-label="Outils utilisés, idées, références et contact"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              {effectiveAdminSettings.pages.outils?.visible !== false && (
                <button
                  type="button"
                  onClick={() => goToPage('outils')}
                  className="hover-card-lift group text-left rounded-2xl atelier-sage-panel border border-[#1E5643]/24 hover:border-[#1E5643]/60 p-4 flex flex-col justify-between gap-2.5 min-w-0"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#1E5643]">
                      Outils utilisés · Boîte à outils
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#11241E]">
                      Logiciels libres &amp; matériel d’atelier
                    </h4>
                    <p className="text-xs text-[#2F4E42] leading-relaxed line-clamp-2">
                      Debian, FreeCAD, Seamly2D, machine mécanique, impression 3D et vos
                      ajouts personnels.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#1E5643] group-hover:translate-x-0.5 transition-transform">
                    Voir les Outils utilisés →
                  </span>
                </button>
              )}

              {effectiveAdminSettings.pages.idees?.visible !== false && (
                <button
                  type="button"
                  onClick={() => goToPage('idees')}
                  className="hover-card-lift group text-left rounded-2xl atelier-card border border-[#163029]/12 hover:border-[#1E5643]/50 p-4 flex flex-col justify-between gap-2.5 min-w-0"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#8A562C] tabular-nums">
                      Idées · {accueilNotesAll.length} pistes · {accueilLikedNotesCount}{' '}
                      j’aime
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#11241E]">
                      Voter et proposer des sujets
                    </h4>
                    <p className="text-xs text-[#3D5E52] leading-relaxed line-clamp-2">
                      Ex. : « {accueilNotesAll[0]?.title || 'Idées pour la suite du site'} »
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#1E5643] group-hover:translate-x-0.5 transition-transform">
                    Ouvrir les Idées →
                  </span>
                </button>
              )}

              {effectiveAdminSettings.pages.references?.visible !== false && (
                <button
                  type="button"
                  onClick={() => goToPage('references')}
                  className="hover-card-lift group text-left rounded-2xl atelier-sky border border-[#0284C7]/22 hover:border-[#0284C7]/60 p-4 flex flex-col justify-between gap-2.5 min-w-0"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#0369A1] tabular-nums">
                      Références · {accueilFeaturedRefs.length} en avant
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#0C2535]">
                      Chaînes, docs &amp; sources utiles
                    </h4>
                    <p className="text-xs text-[#2C4E63] leading-relaxed line-clamp-2">
                      Repère à la une :{' '}
                      {accueilFeaturedRefs[0]?.title ||
                        allReferences[0]?.title ||
                        'Ressources d’atelier'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#0369A1] group-hover:translate-x-0.5 transition-transform">
                    Voir les Références →
                  </span>
                </button>
              )}

              {effectiveAdminSettings.pages.contact?.visible !== false && (
                <button
                  type="button"
                  onClick={() => goToPage('contact')}
                  className="hover-card-lift group text-left rounded-2xl atelier-wood border border-[#B47846]/28 hover:border-[#8A562C]/60 p-4 flex flex-col justify-between gap-2.5 min-w-0"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#8A562C]">
                      Contact · Messagerie interne
                    </p>
                    <h4 className="font-display text-base font-semibold text-[#23170E]">
                      Laisser un message sur le site
                    </h4>
                    <p className="text-xs text-[#4A3525] leading-relaxed line-clamp-2">
                      Rien à vendre : juste un espace libre pour partager une idée ou
                      poser une question.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#8A562C] group-hover:translate-x-0.5 transition-transform">
                    Ouvrir Contact →
                  </span>
                </button>
              )}
            </section>
          </div>
        );
      }

      case 'parcours-kiosk':
        return (
          <div className="space-y-4 w-full min-w-0">
            <div className="atelier-card border border-[#163029]/12 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-mono text-[#8A562C]">
                {currentJourney.step.period} · Glissez gauche ↔ droite
              </span>
              <LeftRightStepper
                current={journeyIndex}
                total={journeySlides.length}
                counterText={`${journeyIndex + 1} / ${journeySlides.length}`}
                label={currentJourney.step.period}
                onPrev={() =>
                  scrollRailToIndex(
                    journeyFocusRailRef.current,
                    journeyIndex - 1,
                    journeySlides.length,
                    setJourneyIndex
                  )
                }
                onNext={() =>
                  scrollRailToIndex(
                    journeyFocusRailRef.current,
                    journeyIndex + 1,
                    journeySlides.length,
                    setJourneyIndex
                  )
                }
                prevAriaLabel="Étape précédente"
                nextAriaLabel="Étape suivante"
                onSelectIndex={(idx) =>
                  scrollRailToIndex(
                    journeyFocusRailRef.current,
                    idx,
                    journeySlides.length,
                    setJourneyIndex
                  )
                }
              />
            </div>

            <div
              ref={journeyFocusRailRef}
              {...journeyFocusDrag}
              onScroll={() =>
                syncRailIndexFromScroll(journeyFocusRailRef.current, setJourneyIndex)
              }
              className="flex items-start gap-4 overflow-x-auto touch-snap-rail no-scrollbar pb-2 cursor-grab active:cursor-grabbing"
            >
              {journeySlides.map(({ step, visual }, idx) => (
                <article
                  key={idx}
                  className="w-[90%] sm:w-full shrink-0 touch-snap-card min-w-0 atelier-card border border-[#163029]/12 rounded-3xl p-5 sm:p-8"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-6 items-center">
                    <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:row-span-2 min-w-0 w-full flex justify-center">
                      {!imgErrors[`journey-${idx}`] ? (
                        <button
                          type="button"
                          onClick={() =>
                            openSingleLightbox({
                              src: visual.src,
                              categoryLabel: 'Cheminement',
                              title: step.period,
                              caption: visual.caption,
                            })
                          }
                          className="hover-photo-frame group w-full max-w-lg lg:max-w-full min-w-0 mx-auto p-2.5 rounded-2xl atelier-sage-panel border border-[#1E5643]/20 hover:border-[#0284C7]/55 transition-all cursor-zoom-in overflow-hidden"
                          aria-label={`Agrandir le visuel pour ${step.period}`}
                        >
                          <div className="w-full min-w-0 overflow-hidden rounded-xl flex items-center justify-center">
                            <img
                              src={visual.src}
                              alt={visual.alt}
                              referrerPolicy="no-referrer"
                              decoding="async"
                              onError={() => markImgError(`journey-${idx}`)}
                              className="w-auto h-auto max-w-full max-h-[48vh] sm:max-h-[54vh] object-contain mx-auto rounded-xl block"
                            />
                          </div>
                          <div className="px-1.5 pt-2 pb-0.5 flex items-center justify-between gap-2 text-xs text-[#2E4D41]">
                            <span className="truncate min-w-0">{step.period}</span>
                            <span className="font-mono font-medium text-[#0369A1] group-hover:underline shrink-0">
                              Agrandir
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="w-full p-6 rounded-2xl atelier-sage-panel border border-[#1E5643]/20 flex flex-col items-center justify-center text-center gap-2 min-h-[180px]">
                          <span className="text-xs font-medium text-[#244237]">
                            {step.period}
                          </span>
                          <button
                            type="button"
                            onClick={() => clearImgError(`journey-${idx}`)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/85 text-xs font-semibold text-[#1E5643]"
                          >
                            Réessayer l’aperçu
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1 min-w-0 w-full space-y-2">
                      <p className="font-mono text-xs font-medium text-[#0369A1]">
                        {step.period} ·{' '}
                        <span className="text-[#8A562C]">{step.organization}</span>
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#11241E] prose-readable hover-text-lift">
                        {step.title}
                      </h3>
                    </div>

                    <div className="lg:col-span-6 lg:col-start-7 lg:row-start-2 min-w-0 w-full space-y-5">
                      <p className="text-[16px] sm:text-[17px] text-[#1D362D] leading-[1.78] max-w-[58ch] prose-readable hover-text-lift">
                        {step.description}
                      </p>
                      <p className="text-xs sm:text-sm text-[#5A4230] leading-relaxed pt-3 border-t border-[#163029]/10 prose-readable">
                        {visual.caption}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        );

      case 'photos-gallery':
        return (
          <div className="space-y-6 min-w-0">
            <div className="atelier-card border border-[#163029]/12 rounded-2xl p-2.5 sm:p-3 flex flex-col gap-3 w-full min-w-0">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                  <span className="text-xs font-mono text-[#0369A1] px-1 shrink-0">
                    Thème :
                  </span>
                  <LeftRightStepper
                    current={galleryThemeIndex}
                    total={GALLERY_THEMES.length}
                    counterText={`${filteredGallery.length} photo${filteredGallery.length > 1 ? 's' : ''}`}
                    label={currentGalleryTheme.label}
                    onPrev={() => stepGalleryTheme(-1)}
                    onNext={() => stepGalleryTheme(1)}
                    prevAriaLabel="Thème photo précédent"
                    nextAriaLabel="Thème photo suivant"
                    onSelectIndex={(idx) => {
                      setGalleryDir(idx >= galleryThemeIndex ? 'next' : 'prev');
                      setGalleryThemeIndex(idx);
                      setGalleryRailIdx(0);
                      if (galleryRailRef.current) {
                        galleryRailRef.current.scrollTo({ left: 0, behavior: 'auto' });
                      }
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 justify-between md:justify-end">
                  <BinarySwitch
                    ariaLabel="Disposition de la galerie photo"
                    value={galleryViewMode === 'rail' ? 'left' : 'right'}
                    leftLabel="Ruban latéral"
                    rightLabel="Grille"
                    onChange={(side) =>
                      setGalleryViewMode(side === 'left' ? 'rail' : 'grid')
                    }
                  />

                  <label className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-1.5 bg-[#E6F1EA] border border-[#163029]/16 text-[#11241E] text-xs font-semibold rounded-xl hover:border-[#0284C7]/60 transition-colors cursor-pointer whitespace-nowrap">
                    <svg
                      className="w-4 h-4 text-[#0284C7] shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span>Ajouter une photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        if (e.target.files) {
                          onAddGalleryPhoto(e.target.files, activeUploadCategory);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {galleryKioskItems.length > 1 && (
              <MultiPhotoKiosk
                items={galleryKioskItems}
                kicker={`Kiosque · ${currentGalleryTheme.label}`}
                heading="Défilement automatique de la sélection"
                onOpenLightbox={(items, index) => setLightboxState({ items, index })}
                imgErrors={imgErrors}
                markImgError={markImgError}
                clearImgError={clearImgError}
                errKeyPrefix={`gal-kiosk-${currentGalleryTheme.id}`}
                tone="sky"
              />
            )}

            {galleryViewMode === 'rail' ? (
              <div
                key={`rail-${currentGalleryTheme.id}`}
                className={`${
                  galleryDir === 'next' ? 'animate-kiosk-next' : 'animate-kiosk-prev'
                } space-y-4`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <span className="text-xs font-mono text-[#3D5E52]">
                    Glissez les photos de gauche à droite
                  </span>
                  <LeftRightStepper
                    current={galleryRailIdx}
                    total={filteredGallery.length}
                    counterText={`${galleryRailIdx + 1} / ${filteredGallery.length}`}
                    label={filteredGallery[galleryRailIdx]?.title || ''}
                    onPrev={() =>
                      scrollRailToIndex(
                        galleryRailRef.current,
                        galleryRailIdx - 1,
                        filteredGallery.length,
                        setGalleryRailIdx
                      )
                    }
                    onNext={() =>
                      scrollRailToIndex(
                        galleryRailRef.current,
                        galleryRailIdx + 1,
                        filteredGallery.length,
                        setGalleryRailIdx
                      )
                    }
                    prevAriaLabel="Photo précédente dans le ruban"
                    nextAriaLabel="Photo suivante dans le ruban"
                  />
                </div>

                <div
                  ref={galleryRailRef}
                  {...galleryRailDrag}
                  onScroll={() =>
                    syncRailIndexFromScroll(galleryRailRef.current, setGalleryRailIdx)
                  }
                  className="flex items-stretch gap-5 overflow-x-auto touch-snap-rail no-scrollbar pb-2 cursor-grab active:cursor-grabbing"
                >
                  {filteredGallery.map((item) => renderGalleryCard(item, 'rail'))}
                </div>
              </div>
            ) : (
              <div
                key={`grid-${currentGalleryTheme.id}`}
                className={`${
                  galleryDir === 'next' ? 'animate-kiosk-next' : 'animate-kiosk-prev'
                } grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6`}
              >
                {filteredGallery.map((item) => renderGalleryCard(item, 'grid'))}
              </div>
            )}
          </div>
        );

      case 'creations-catalog':
        return (
          <Suspense fallback={<SectionLoadingFallback label="Chargement des créations…" />}>
            <WorkbookSectionView
              hideHeader
              items={publicWorkbookItems}
              tracks={mediaTracks}
              onPlayMedia={(trackId) => onPlayMedia(trackId, true)}
              onOpenAdmin={() => goToPage('admin')}
              onDiscussTopic={(topic) => {
                setContactSubject(topic);
                goToPage('contact');
              }}
            />
          </Suspense>
        );

      case 'idees-board': {
        const allNotes = [...customNotes, ...INITIAL_NOTEBOOK_NOTES];
        const visibleNotes =
          notebookFilter === 'all'
            ? allNotes
            : allNotes.filter((n) => n.category === notebookFilter);
        const checkedCount = allNotes.filter((n) =>
          checkedNoteIds.includes(n.id)
        ).length;
        const likedCount = allNotes.reduce((sum, n) => {
          const srv = serverVoteCounts[n.id]?.like || 0;
          return sum + (srv > 0 ? srv : noteVotes[n.id] === 'like' ? 1 : 0);
        }, 0);
        const dislikedCount = allNotes.reduce((sum, n) => {
          const srv = serverVoteCounts[n.id]?.dislike || 0;
          return sum + (srv > 0 ? srv : noteVotes[n.id] === 'dislike' ? 1 : 0);
        }, 0);

        return (
          <div className="space-y-6 min-w-0">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="atelier-wood border border-[#B47846]/28 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <p className="font-mono text-[11px] text-[#1E5643]">J’aime</p>
                    <p className="font-display text-base font-semibold text-[#11241E] tabular-nums">
                      {likedCount}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] text-[#9F1239]">J’aime pas</p>
                    <p className="font-display text-base font-semibold text-[#11241E] tabular-nums">
                      {dislikedCount}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] text-[#8A562C]">Retenues</p>
                    <p className="font-display text-base font-semibold text-[#23170E] tabular-nums">
                      {checkedCount} / {allNotes.length}
                    </p>
                  </div>
                </div>
              </div>

              <div
                role="group"
                aria-label="Filtrer les idées par sujet"
                className="atelier-card border border-[#163029]/12 rounded-2xl p-2 flex flex-wrap items-center gap-1.5 flex-1"
              >
                {NOTEBOOK_FILTERS.map((flt) => {
                  const isSelected = notebookFilter === flt.id;
                  const count =
                    flt.id === 'all'
                      ? allNotes.length
                      : allNotes.filter((n) => n.category === flt.id).length;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setNotebookFilter(flt.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#163029] text-[#F4FAF6] font-semibold shadow-xs'
                          : 'text-[#2E4D41] hover:bg-[#DCECE1]/70 hover:text-[#11241E]'
                      }`}
                    >
                      <span>{flt.label}</span>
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
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {visibleNotes.map((note) => {
                const isChecked = checkedNoteIds.includes(note.id);
                const vote = noteVotes[note.id];
                const isLiked = vote === 'like';
                const isDisliked = vote === 'dislike';
                const likeCount = serverVoteCounts[note.id]?.like ?? (isLiked ? 1 : 0);
                const dislikeCount = serverVoteCounts[note.id]?.dislike ?? (isDisliked ? 1 : 0);
                const canDeleteCustom =
                  Boolean(note.isCustom) &&
                  (Boolean(ownedNoteTokens[note.id]) || Boolean(isAdminUnlocked && adminToken));
                const cardSurface =
                  note.tone === 'wood'
                    ? 'atelier-wood border-[#B47846]/28'
                    : note.tone === 'sky'
                      ? 'atelier-sky border-[#0284C7]/24'
                      : 'atelier-card border-[#163029]/12';

                return (
                  <article
                    key={note.id}
                    className={`hover-card-lift rounded-2xl border p-5 flex flex-col justify-between gap-4 min-w-0 ${cardSurface} ${
                      isChecked
                        ? 'ring-2 ring-[#1E5643]/55'
                        : isLiked
                          ? 'ring-1 ring-[#1E5643]/40'
                          : isDisliked
                            ? 'opacity-85'
                            : ''
                    }`}
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#0369A1]">
                          {note.categoryLabel}
                        </span>
                        {canDeleteCustom && (
                          <button
                            type="button"
                            onClick={() => deleteCustomNote(note.id)}
                            aria-label={`Supprimer l'idée ${note.title}`}
                            className="text-[11px] font-mono text-[#9F1239] hover:underline shrink-0"
                          >
                            Retirer
                          </button>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-semibold text-[#11241E] leading-snug prose-readable hover-text-lift">
                        {note.title}
                      </h3>

                      <p className="text-sm text-[#244237] leading-[1.68] prose-readable hover-text-lift">
                        {note.prompt}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#163029]/10 space-y-2.5">
                      <div
                        role="group"
                        aria-label={`Voter pour l'idée ${note.title}`}
                        className="flex items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => toggleNoteVote(note.id, 'like')}
                          aria-pressed={isLiked}
                          className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 border ${
                            isLiked
                              ? 'bg-[#1E5643] border-[#1E5643] text-[#F4FAF6] shadow-xs'
                              : 'bg-white/75 border-[#163029]/15 text-[#142822] hover:border-[#1E5643]/50 hover:bg-white'
                          }`}
                        >
                          <svg
                            className="w-3.5 h-3.5 shrink-0"
                            viewBox="0 0 24 24"
                            fill={isLiked ? 'currentColor' : 'none'}
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M7 10v12" />
                            <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
                          </svg>
                          <span>J’aime</span>
                          {likeCount > 0 && (
                            <span className="font-mono text-[11px] tabular-nums opacity-85">
                              ({likeCount})
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleNoteVote(note.id, 'dislike')}
                          aria-pressed={isDisliked}
                          className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 border ${
                            isDisliked
                              ? 'bg-[#9F1239] border-[#9F1239] text-[#FFF5F6] shadow-xs'
                              : 'bg-white/75 border-[#163029]/15 text-[#142822] hover:border-[#9F1239]/45 hover:bg-white'
                          }`}
                        >
                          <svg
                            className="w-3.5 h-3.5 shrink-0"
                            viewBox="0 0 24 24"
                            fill={isDisliked ? 'currentColor' : 'none'}
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M17 14V2" />
                            <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
                          </svg>
                          <span>J’aime pas</span>
                          {dislikeCount > 0 && (
                            <span className="font-mono text-[11px] tabular-nums opacity-85">
                              ({dislikeCount})
                            </span>
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleNoteChecked(note.id)}
                          aria-pressed={isChecked}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                            isChecked
                              ? 'bg-[#163029] text-[#F4FAF6]'
                              : 'bg-white/75 border border-[#163029]/15 text-[#142822] hover:bg-white'
                          }`}
                        >
                          <span aria-hidden="true">{isChecked ? '✓' : '○'}</span>
                          <span>{isChecked ? 'Retenu' : 'À creuser'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => discussTopicFromNote(note.title)}
                          className="min-h-[38px] px-2.5 text-xs font-semibold text-[#0369A1] hover:text-[#11241E] hover:underline whitespace-nowrap"
                        >
                          En discuter →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <form
              onSubmit={handleAddCustomNote}
              className="atelier-sage-panel border border-[#1E5643]/20 rounded-3xl p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1">
                <p className="font-mono text-xs font-medium text-[#1E5643]">
                  Boîte à idées partagée (enregistrée sur le serveur)
                </p>
                <h3 className="font-display text-xl font-semibold text-[#11241E]">
                  Ajouter une nouvelle idée ou question à la boîte à idées
                </h3>
                {ideaboxNotice && (
                  <p className="text-xs font-medium text-[#0369A1]">{ideaboxNotice}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label
                    htmlFor="new-note-title"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Titre de l’idée ou de la rubrique
                  </label>
                  <input
                    id="new-note-title"
                    type="text"
                    required
                    value={newNoteTitle}
                    onChange={(e) => setNewNoteTitle(e.target.value)}
                    placeholder="Ex : Recette de cidre chaud aux épices & lecture du soir..."
                    className="w-full min-h-[46px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="new-note-cat"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Univers du site
                  </label>
                  <select
                    id="new-note-cat"
                    value={newNoteCategory}
                    onChange={(e) =>
                      setNewNoteCategory(e.target.value as NotebookCategory)
                    }
                    className="w-full min-h-[46px] px-3 py-2 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  >
                    {NOTEBOOK_FILTERS.filter((f) => f.id !== 'all').map((flt) => (
                      <option key={flt.id} value={flt.id}>
                        {flt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-note-prompt"
                  className="block text-xs font-semibold text-[#1F3A30] mb-1"
                >
                  Question ou détail à ne pas oublier
                </label>
                <textarea
                  id="new-note-prompt"
                  rows={2}
                  value={newNotePrompt}
                  onChange={(e) => setNewNotePrompt(e.target.value)}
                  placeholder="Une piste, une photo à prendre, un souvenir à écrire..."
                  className="w-full px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#1E4339] active:scale-[0.98] transition-all"
                >
                  Déposer dans la boîte à idées
                </button>
              </div>
            </form>
          </div>
        );
      }

      case 'outils-inventory':
        return (
          <Suspense fallback={<SectionLoadingFallback label="Chargement des outils…" />}>
            <OutilsUtilisesView
              hideHeader
              onNavigatePage={goToPage}
              onDiscussTopic={(topic) => {
                setContactSubject(topic);
                goToPage('contact');
              }}
            />
          </Suspense>
        );

      case 'references-directory': {
        const featuredRefs = allReferences.filter((r) => r.featured);
        const visibleRefs =
          referenceFilter === 'all'
            ? allReferences
            : allReferences.filter((r) => r.format === referenceFilter);

        return (
          <div className="space-y-7 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 atelier-sky border border-[#0284C7]/24 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-5 text-xs">
                <div>
                  <p className="font-mono text-[11px] text-[#8A562C]">Mises en avant</p>
                  <p className="font-display text-base font-semibold text-[#11241E] tabular-nums">
                    {featuredRefs.length}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] text-[#0369A1]">Références</p>
                  <p className="font-display text-base font-semibold text-[#11241E] tabular-nums">
                    {allReferences.length}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('ajouter-reference')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors inline-flex items-center whitespace-nowrap self-start sm:self-auto"
              >
                + Ajouter une référence
              </button>
            </div>

            {featuredRefs.length > 0 && (
              <div className="atelier-wood border border-[#B47846]/30 rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[11px] font-semibold text-[#8A562C]">
                      ★ Sélection mise en avant
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#23170E] tabular-nums">
                      À la une de mes inspirations ({featuredRefs.length})
                    </h3>
                  </div>
                  <span className="text-xs text-[#5A4230]">
                    Modifiable d’un clic sur n’importe quelle carte ci-dessous
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {featuredRefs.map((item) => renderRefCard(item, 'featured'))}
                </div>
              </div>
            )}

            <div
              role="group"
              aria-label="Filtrer les références par format"
              className="atelier-card border border-[#163029]/12 rounded-2xl p-2 flex flex-wrap items-center gap-1.5"
            >
              {REFERENCE_FILTERS.map((flt) => {
                const isSelected = referenceFilter === flt.id;
                const count =
                  flt.id === 'all'
                    ? allReferences.length
                    : allReferences.filter((r) => r.format === flt.id).length;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setReferenceFilter(flt.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#163029] text-[#F4FAF6] font-semibold shadow-xs'
                        : 'text-[#2E4D41] hover:bg-[#DCECE1]/70 hover:text-[#11241E]'
                    }`}
                  >
                    <span>{flt.label}</span>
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {visibleRefs.map((item) => renderRefCard(item, 'directory'))}
            </div>

            <form
              id="ajouter-reference"
              onSubmit={handleAddCustomReference}
              className="atelier-sage-panel border border-[#1E5643]/20 rounded-3xl p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1">
                <p className="font-mono text-xs font-medium text-[#1E5643]">
                  Répertoire personnel (enregistré sur cet appareil)
                </p>
                <h3 className="font-display text-xl font-semibold text-[#11241E]">
                  Ajouter une référence (YouTube, mail, site, livre…)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="new-ref-format"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Type de support
                  </label>
                  <select
                    id="new-ref-format"
                    value={newRefFormat}
                    onChange={(e) => setNewRefFormat(e.target.value as ReferenceFormat)}
                    className="w-full min-h-[46px] px-3 py-2 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  >
                    {REFERENCE_FILTERS.filter((f) => f.id !== 'all').map((flt) => (
                      <option key={flt.id} value={flt.id}>
                        {flt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-8">
                  <label
                    htmlFor="new-ref-title"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Nom de la chaîne, infolettre ou ressource
                  </label>
                  <input
                    id="new-ref-title"
                    type="text"
                    required
                    value={newRefTitle}
                    onChange={(e) => setNewRefTitle(e.target.value)}
                    placeholder="Ex : Chaîne YouTube Monsieur Bidouille, Infolettre Framasoft..."
                    className="w-full min-h-[46px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="new-ref-handle"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Repère affiché (@chaîne, mail, auteur…)
                  </label>
                  <input
                    id="new-ref-handle"
                    type="text"
                    value={newRefHandle}
                    onChange={(e) => setNewRefHandle(e.target.value)}
                    placeholder="Ex : @chaine ou contact@exemple.fr"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  />
                </div>

                <div className="sm:col-span-7">
                  <label
                    htmlFor="new-ref-link"
                    className="block text-xs font-semibold text-[#1F3A30] mb-1"
                  >
                    Lien direct ou adresse mail (optionnel)
                  </label>
                  <input
                    id="new-ref-link"
                    type="text"
                    value={newRefLink}
                    onChange={(e) => setNewRefLink(e.target.value)}
                    placeholder="https://youtube.com/... ou adresse@mail.fr"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-ref-why"
                  className="block text-xs font-semibold text-[#1F3A30] mb-1"
                >
                  Pourquoi je m’appuie dessus et ce qu’elle m’apporte
                </label>
                <textarea
                  id="new-ref-why"
                  rows={2}
                  value={newRefWhy}
                  onChange={(e) => setNewRefWhy(e.target.value)}
                  placeholder="Ce que j’en retire pour mes bricolages, ma réflexion ou mes chantiers..."
                  className="w-full px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1F3A30] cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={newRefFeatured}
                    onChange={(e) => setNewRefFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#8A562C] rounded"
                  />
                  <span>Mettre en avant tout de suite dans « À la une »</span>
                </label>

                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#1E4339] active:scale-[0.98] transition-all"
                >
                  Enregistrer la référence
                </button>
              </div>
            </form>
          </div>
        );
      }

      case 'contact-messenger':
        return (
          <Suspense
            fallback={<SectionLoadingFallback label="Chargement de la messagerie…" />}
          >
            <ContactSectionView
              hideHeader
              location={dossier.location}
              initialSubject={contactSubject}
              adminSettings={effectiveAdminSettings}
              onNavigatePage={goToPage}
            />
          </Suspense>
        );

      default:
        if (!allowThemeDelegation) return null;
        return (
          <Suspense fallback={<SectionLoadingFallback label="Chargement du module…" />}>
            <ThemePagesViews
              themePage="atelier"
              standaloneModule={block}
              dossier={dossier}
              primaryPhotoSrc={primaryPhotoSrc}
              secondaryPhotoSrc={secondaryPhotoSrc}
              bench={siteConfig.bench}
              galleryItems={publicGalleryItems}
              workbookItems={publicWorkbookItems}
              mediaTracks={mediaTracks}
              onPlayMedia={onPlayMedia}
              playlists={playlists}
              activePlaylistId={activePlaylistId}
              activeTrackId={activeTrackId}
              isMediaPlaying={isMediaPlaying}
              onPlayPlaylistTrack={onPlayPlaylistTrack}
              onToggleMediaPlay={onToggleMediaPlay}
              onStepTrack={onStepTrack}
              onOpenBottomPlayer={onOpenBottomPlayer}
              onCreatePlaylist={onCreatePlaylist}
              onDeletePlaylist={onDeletePlaylist}
              onUpdatePlaylistTags={onUpdatePlaylistTags}
              onAddTrackToPlaylist={onAddTrackToPlaylist}
              onAddLocalFilesToPlaylist={onAddLocalFilesToPlaylist}
              onRemoveTrackFromPlaylist={onRemoveTrackFromPlaylist}
              onNavigatePage={goToPage}
              onOpenLightbox={(items, index) => setLightboxState({ items, index })}
              onDiscussTopic={(topic) => {
                setContactSubject(topic);
                goToPage('contact');
              }}
              adminSettings={effectiveAdminSettings}
              onOpenLocalPlaylists={openPlaylistsTarget}
            />
          </Suspense>
        );
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-clip pb-12 sm:pb-16 pt-4 sm:pt-8">
      {/* Mobile Compact Page Stepper Header (prev / current index / next) */}
      <div className="md:hidden w-full max-w-6xl mx-auto px-4 mb-4">
        <div className="atelier-card border border-[#163029]/12 rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => goToPage(prevPage.id)}
            aria-label={`Page précédente : ${prevPage.label}`}
            className="min-h-[40px] px-2.5 rounded-xl bg-[#E2EFE6] border border-[#163029]/12 text-xs font-semibold text-[#122922] active:scale-95 transition-transform truncate max-w-[38%]"
          >
            ← {prevPage.label}
          </button>

          <span className="font-mono text-[11px] font-semibold text-[#0369A1] truncate shrink-0">
            {activePageMeta.navLabel}
          </span>

          <button
            type="button"
            onClick={() => goToPage(nextPage.id)}
            aria-label={`Page suivante : ${nextPage.label}`}
            className="min-h-[40px] px-2.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold active:scale-95 transition-transform truncate max-w-[38%]"
          >
            {nextPage.label} →
          </button>
        </div>
      </div>

      {/* Centered Swipeable Page Container */}
      <div
        id="universe-deck"
        {...pageDrag.handlers}
        style={{
          transform: `translate3d(${pageDrag.dragX}px, 0, 0)`,
          transition: pageDrag.isDragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="touch-pan-y w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 cursor-grab active:cursor-grabbing md:cursor-default"
      >
        <div className="w-full min-w-0">
          {/* Active Page Viewport */}
          <div
            key={activePage}
            className={`${
              resolvedPageDir === 'next' ? 'animate-kiosk-next' : 'animate-kiosk-prev'
            } w-full min-w-0 space-y-10 sm:space-y-12`}
          >
            {/* PAGES PUBLIQUES UNIFIÉES SUR LE MODÈLE ATELIER (Blocs modifiables & réorganisables depuis l'Admin) */}
            {(activePage === 'accueil' ||
              activePage === 'parcours' ||
              activePage === 'photos' ||
              activePage === 'creations' ||
              activePage === 'idees' ||
              activePage === 'outils' ||
              activePage === 'references' ||
              activePage === 'contact') && (() => {
              const publicPageId = activePage as PublicPageId;
              const pageBlocks = resolvePageBlocks(publicPageId, effectiveAdminSettings, {
                dossier,
                primaryPhotoSrc,
                homePrimaryCtaLabel: effectiveAdminSettings.ui.homePrimaryCtaLabel,
                homePlaylistsCtaLabel: effectiveAdminSettings.ui.homePlaylistsCtaLabel,
                showHomePlaylistsCta: effectiveAdminSettings.ui.showHomePlaylistsCta,
                bench: siteConfig.bench,
              });

              return (
                <ScrollReveal immediate>
                  <PageBlockRenderer
                    pageId={publicPageId}
                    blocks={pageBlocks}
                    adminSettings={effectiveAdminSettings}
                    onNavigatePage={goToPage}
                    onDiscussTopic={discussTopicFromNote}
                    onOpenLightbox={(items, index) => setLightboxState({ items, index })}
                    onSpecialAction={handlePublicSpecialAction}
                    renderModule={(block) => renderNonThemeModule(block, true)}
                    sectionId={`site-${publicPageId}`}
                    galleryItems={publicGalleryItems}
                    workbookItems={publicWorkbookItems}
                    playlists={playlists}
                    onPlayPlaylistTrack={onPlayPlaylistTrack}
                  />
                </ScrollReveal>
              );
            })()}

            {/* PAGES THÉMATIQUES DÉDIÉES (Intellectuel, Atelier, Tech & IA, Visites & Nature, Cuisine, Création média) */}
            {(activePage === 'intellectuel' ||
              activePage === 'atelier' ||
              activePage === 'tech-ia' ||
              activePage === 'visites-nature' ||
              activePage === 'cuisine' ||
              activePage === 'creation-media') && (
              <ScrollReveal immediate>
                <Suspense fallback={<SectionLoadingFallback label="Chargement de l’univers…" />}>
                  <ThemePagesViews
                    themePage={activePage as DedicatedThemePageId}
                    dossier={dossier}
                    primaryPhotoSrc={primaryPhotoSrc}
                    secondaryPhotoSrc={secondaryPhotoSrc}
                    bench={siteConfig.bench}
                    galleryItems={publicGalleryItems}
                    workbookItems={publicWorkbookItems}
                    mediaTracks={mediaTracks}
                    onPlayMedia={onPlayMedia}
                    playlists={playlists}
                    activePlaylistId={activePlaylistId}
                    activeTrackId={activeTrackId}
                    isMediaPlaying={isMediaPlaying}
                    onPlayPlaylistTrack={onPlayPlaylistTrack}
                    onToggleMediaPlay={onToggleMediaPlay}
                    onStepTrack={onStepTrack}
                    onOpenBottomPlayer={onOpenBottomPlayer}
                    onCreatePlaylist={onCreatePlaylist}
                    onDeletePlaylist={onDeletePlaylist}
                    onUpdatePlaylistTags={onUpdatePlaylistTags}
                    onAddTrackToPlaylist={onAddTrackToPlaylist}
                    onAddLocalFilesToPlaylist={onAddLocalFilesToPlaylist}
                    onRemoveTrackFromPlaylist={onRemoveTrackFromPlaylist}
                    onNavigatePage={goToPage}
                    onOpenLightbox={(items, index) => setLightboxState({ items, index })}
                    onDiscussTopic={(topic) => {
                      setContactSubject(topic);
                      goToPage('contact');
                    }}
                    adminSettings={effectiveAdminSettings}
                    onOpenLocalPlaylists={openPlaylistsTarget}
                    renderFallbackModule={(block) => renderNonThemeModule(block, false)}
                  />
                </Suspense>
              </ScrollReveal>
            )}



            {/* PAGES LÉGALES (Mentions légales & Politique de confidentialité) */}
            {(activePage === 'mentions-legales' || activePage === 'confidentialite') && (
              <ScrollReveal immediate>
                <Suspense fallback={<SectionLoadingFallback label="Chargement des informations légales…" />}>
                  <LegalPagesView
                    page={activePage}
                    ownerName={dossier.fullName}
                    domain={dossier.domain}
                    location={dossier.location}
                    onNavigatePage={goToPage}
                  />
                </Suspense>
              </ScrollReveal>
            )}

            {/* PAGE ADMIN · BACKOFFICE COMPLET DE CONFIGURATION */}
            {activePage === 'admin' && (
              <ScrollReveal immediate>
                <Suspense fallback={<SectionLoadingFallback label="Chargement de l’Atelier Admin…" />}>
                  <AdminBackofficeView
                    siteConfig={siteConfig}
                    onUpdateSiteConfig={onUpdateSiteConfig}
                    adminSettings={effectiveAdminSettings}
                    onUpdateAdminSettings={noopUpdateAdminSettings}
                    workbookItems={workbookItems}
                    onChangeWorkbookItems={onChangeWorkbookItems}
                    galleryItems={galleryItems}
                    onChangeGalleryItems={noopChangeGallery}
                    mediaTracks={mediaTracks}
                    playlists={playlists}
                    onChangePlaylists={noopChangePlaylists}
                    onPlayPlaylistTrack={onPlayPlaylistTrack}
                    onAddLocalFilesToPlaylist={onAddLocalFilesToPlaylist}
                    adminAuthSource={adminAuthSource}
                    adminToken={adminToken}
                    isUnlocked={isAdminUnlocked}
                    onUnlock={onUnlockAdmin}
                    onClaim={onClaimAdmin}
                    onLock={onLockAdmin}
                    onChangePin={onChangeAdminPin}
                    onExportJson={onExportBackupJson}
                    onImportJson={onImportBackupJson}
                    onResetAll={onResetAllStudioData}
                    serverSyncStatus={serverSyncStatus}
                    serverSyncAt={serverSyncAt}
                    onSyncServerNow={onSyncServerNow}
                    autoPublishToServer={autoPublishToServer}
                    hasPendingServerChanges={hasPendingServerChanges}
                    onToggleAutoPublish={onToggleAutoPublish}
                    onNavigatePublicPage={(pageId: PublicPageId) => goToPage(pageId)}
                    dossier={dossier}
                    primaryPhotoSrc={primaryPhotoSrc}
                  />
                </Suspense>
              </ScrollReveal>
            )}
          </div>
        </div>

        {/* Bottom Page Navigation Bar (visible on every page, mobile & desktop) */}
        <nav
          aria-label="Navigation entre les pages"
          className="mt-10 pt-6 border-t border-[#163029]/12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
        >
          <button
            type="button"
            onClick={() => goToPage(prevPage.id)}
            className="min-h-[48px] px-4 py-2.5 atelier-card border border-[#163029]/15 text-xs sm:text-sm font-semibold text-[#142822] rounded-xl hover:border-[#0284C7]/55 hover-card-lift text-center"
          >
            ← {prevPage.label}
          </button>

          <div className="flex flex-col items-center justify-center gap-1 py-1">
            <span className="font-mono text-[11px] text-[#3D5E52]">
              {activePage === 'admin'
                ? 'Atelier Admin · Configuration locale'
                : activePageMeta.label}
            </span>
            <div className="flex items-center justify-center gap-1">
              {pages.map((p) => {
                const isActive = p.id === activePage;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => goToPage(p.id)}
                    aria-label={`Aller à ${p.label}`}
                    aria-current={isActive ? 'page' : undefined}
                    className="p-1 flex items-center justify-center"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all duration-200 ${
                        isActive ? 'w-6 bg-[#0284C7]' : 'w-2 bg-[#163029]/22 hover:bg-[#163029]/45'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => goToPage(nextPage.id)}
            className="min-h-[48px] px-5 py-2.5 bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#1E4339] hover-card-lift text-center"
          >
            Suivant · {nextPage.label} →
          </button>
        </nav>
      </div>

      {/* Global Interactive Lightbox Kiosk Modal with Live Touch Drag + Keyboard */}
      {lightboxState && activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          onClick={() => setLightboxState(null)}
          className="fixed inset-0 z-50 bg-[#0C1D18]/85 backdrop-blur-md p-3 sm:p-6 flex items-center justify-center"
        >
          <div
            {...lightboxDrag.handlers}
            style={{
              transform: `translate3d(${lightboxDrag.dragX}px, 0, 0)`,
              transition: lightboxDrag.isDragging
                ? 'none'
                : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            onClick={(e) => e.stopPropagation()}
            className="touch-pan-y atelier-forest border border-[#86EFAC]/25 rounded-3xl w-full max-w-4xl max-h-[92dvh] overflow-y-auto p-4 sm:p-5 space-y-3 shadow-2xl text-[#F4FAF6]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono text-[#7DD3FC]">
                  {activeLightboxItem.categoryLabel}
                  {lightboxState.items.length > 1 && (
                    <span className="text-[#A7D7C5]">
                      {' '}
                      · {lightboxState.index + 1} / {lightboxState.items.length}
                    </span>
                  )}
                </p>
                <h3 className="font-display text-base sm:text-lg font-semibold text-white break-words">
                  {activeLightboxItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxState(null)}
                className="min-h-[44px] min-w-[44px] px-3.5 text-xs font-semibold border border-[#86EFAC]/30 text-white rounded-xl hover:bg-white/10 shrink-0"
              >
                Fermer
              </button>
            </div>

            <div
              key={lightboxState.index}
              className={`animate-kiosk-fade w-full min-w-0 flex justify-center rounded-2xl p-3 overflow-hidden ${
                activeLightboxItem.src === logoSrc ? 'bg-[#F8FCF9]' : 'bg-[#0E201A]'
              }`}
            >
              <img
                src={activeLightboxItem.src}
                alt={activeLightboxItem.title}
                referrerPolicy="no-referrer"
                className="w-auto h-auto max-w-full max-h-[62dvh] sm:max-h-[68vh] object-contain mx-auto rounded-xl block"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {activeLightboxItem.caption ? (
                <p className="text-xs sm:text-sm text-[#CBE4D5] leading-relaxed break-words">
                  {activeLightboxItem.caption}
                </p>
              ) : (
                <span />
              )}

              {lightboxState.items.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxState((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index - 1 + prev.items.length) % prev.items.length,
                            }
                          : null
                      )
                    }
                    className="min-h-[44px] px-3.5 text-xs font-medium bg-[#0E201A] border border-[#86EFAC]/25 text-white rounded-xl hover:border-[#7DD3FC]/60"
                  >
                    ← Précédent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxState((prev) =>
                        prev ? { ...prev, index: (prev.index + 1) % prev.items.length } : null
                      )
                    }
                    className="min-h-[44px] px-3.5 text-xs font-semibold bg-[#7DD3FC] text-[#0E201A] rounded-xl hover:bg-[#BAE6FD]"
                  >
                    Suivant →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
