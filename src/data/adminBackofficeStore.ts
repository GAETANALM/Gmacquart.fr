import type { PageBlock } from './pageBlocksStore';
import atelierPcZombisUrl from '../assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import atelierMultimediaDroneUrl from '../assets/images/atelier_multimedia_drone_1796466111694.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import cabinetPhiloEtabliUrl from '../assets/images/cabinet_philo_etabli_1796489939235.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import theseePcPhiloUrl from '../assets/images/thesee_bateau_pc_philo_1796466111501.webp';

export type PublicPageId =
  | 'accueil'
  | 'intellectuel'
  | 'atelier'
  | 'tech-ia'
  | 'parcours'
  | 'visites-nature'
  | 'cuisine'
  | 'creation-media'
  | 'creations'
  | 'photos'
  | 'idees'
  | 'outils'
  | 'references'
  | 'contact';

export type ManagedCardKind =
  | 'theme-card'
  | 'media-discipline'
  | 'external-link'
  | 'youtube-channel'
  | 'suno-profile'
  | 'custom';

export type ManagedCardTone = 'card' | 'sage' | 'forest' | 'wood' | 'sky';

export interface ManagedCardItem {
  id: string;
  pageId: PublicPageId;
  kind: ManagedCardKind;
  kicker: string;
  title: string;
  description: string;
  imageSrc?: string;
  imageAlt?: string;
  localMediaKey?: string;
  ctaLabel?: string;
  externalUrl?: string;
  targetPage?: PublicPageId;
  tone: ManagedCardTone;
  tags?: string[];
  hidden?: boolean;
  isDefault?: boolean;
}

export type Model3DFormat = '3MF' | 'STL' | 'OBJ' | 'GLB' | 'GLTF' | 'PLY';

export interface Managed3DModelItem {
  id: string;
  label: string;
  subtitle: string;
  format: Model3DFormat;
  sourceType: 'bundled' | 'url' | 'idb';
  url?: string;
  fileName: string;
  visible: boolean;
  isDefault?: boolean;
  createdAt?: string;
}

export interface PageConfigOverride {
  visible?: boolean;
  label?: string;
  navLabel?: string;
  subtitle?: string;
  heroKicker?: string;
  heroTitle?: string;
  heroIntro?: string;
}

export interface AdminUiSettings {
  homePrimaryCtaLabel: string;
  homePlaylistsCtaLabel: string;
  showHomePlaylistsCta: boolean;
  showHomeCrossViews: boolean;
  showHomeDiaporama: boolean;
  showFloatingPlayer: boolean;
  showMusicLibrary: boolean;
  show3dViewer: boolean;
  footerSignature: string;
}

export interface AdminSiteSettings {
  pages: Partial<Record<PublicPageId, PageConfigOverride>>;
  ui: AdminUiSettings;
  customCards: ManagedCardItem[];
  cardOverrides: Record<string, Partial<ManagedCardItem>>;
  deletedDefaultCardIds: string[];
  models3d: Managed3DModelItem[];
  pageLayouts?: Partial<Record<PublicPageId, PageBlock[]>>;
}

export const ADMIN_SETTINGS_STORAGE_KEY = 'gm-atelier-admin-settings-v1';

export const PUBLIC_PAGE_OPTIONS: { id: PublicPageId; label: string; group: string }[] = [
  { id: 'accueil', label: 'Accueil', group: 'Principal' },
  { id: 'intellectuel', label: 'Intellectuel & Philosophie', group: 'Thèmes' },
  { id: 'atelier', label: 'Atelier & Savoir-faire', group: 'Thèmes' },
  { id: 'tech-ia', label: 'Tech & IA', group: 'Thèmes' },
  { id: 'parcours', label: 'Parcours', group: 'Thèmes' },
  { id: 'visites-nature', label: 'Visites & Nature', group: 'Thèmes' },
  { id: 'cuisine', label: 'Cuisine & Gastronomie', group: 'Thèmes' },
  { id: 'creation-media', label: 'Création média', group: 'Thèmes' },
  { id: 'creations', label: 'Créations', group: 'Explorer' },
  { id: 'photos', label: 'Photos', group: 'Explorer' },
  { id: 'idees', label: 'Idées', group: 'Explorer' },
  { id: 'outils', label: 'Outils utilisés', group: 'Explorer' },
  { id: 'references', label: 'Références', group: 'Explorer' },
  { id: 'contact', label: 'Contact', group: 'Échanges' },
];

import {
  sanitizeExternalUrl,
  sanitizeImageSrc,
  sanitizeEmbedUrl,
  sanitizeMailtoHref,
} from './urlSanitizers';

export {
  sanitizeExternalUrl,
  sanitizeImageSrc,
  sanitizeEmbedUrl,
  sanitizeMailtoHref,
};

export const getCardSurfaceClasses = (
  tone: ManagedCardTone = 'card'
): { surface: string; kicker: string } => {
  switch (tone) {
    case 'sage':
      return {
        surface: 'atelier-sage-panel border-[#1E5643]/24',
        kicker: 'text-[#1E5643]',
      };
    case 'forest':
      return {
        surface: 'bg-[#163029] border-[#86EFAC]/25 text-[#F4FAF6]',
        kicker: 'text-[#7DD3FC]',
      };
    case 'wood':
      return {
        surface: 'atelier-wood border-[#B47846]/30',
        kicker: 'text-[#8A562C]',
      };
    case 'sky':
      return {
        surface: 'atelier-sky border-[#0284C7]/24',
        kicker: 'text-[#0369A1]',
      };
    case 'card':
    default:
      return {
        surface: 'atelier-card border-[#163029]/12',
        kicker: 'text-[#1E5643]',
      };
  }
};

export const DEFAULT_HOME_THEME_CARDS: ManagedCardItem[] = [
  {
    id: 'home-theme-intellectuel',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Réflexion & lectures',
    title: 'Intellectuel & Philosophie',
    description:
      'Philosophie buissonnière en autodidacte, esprit critique et ponts entre les idées et le réel.',
    imageSrc: cabinetPhiloEtabliUrl,
    imageAlt: 'Carnet de philosophie, plume et boussole sur un établi en chêne',
    ctaLabel: 'Ouvrir Intellectuel →',
    targetPage: 'intellectuel',
    tone: 'sage',
    tags: ['philosophie', 'lectures'],
    isDefault: true,
  },
  {
    id: 'home-theme-atelier',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Mains & matière',
    title: 'Atelier & Savoir-faire',
    description:
      'Menuiserie, trains miniatures HO, patronage Seamly2D, couture mécanique, impression 3D et jardin.',
    imageSrc: atelierTrainsHoUrl,
    imageAlt: 'Réseau ferroviaire miniature HO sur plateau de menuiserie en chêne',
    ctaLabel: 'Ouvrir Atelier →',
    targetPage: 'atelier',
    tone: 'wood',
    tags: ['atelier', 'modelisme', 'couture'],
    isDefault: true,
  },
  {
    id: 'home-theme-tech',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Système libre & réemploi',
    title: 'Tech & IA',
    description:
      'PC « zombis » sauvés sous Debian Linux, réseaux sobrement tenus et tests d’IA locale hors ligne.',
    imageSrc: atelierPcZombisUrl,
    imageAlt: 'Tour PC ouverte avec terminal Linux sur établi en bois',
    ctaLabel: 'Ouvrir Tech & IA →',
    targetPage: 'tech-ia',
    tone: 'card',
    tags: ['linux', 'ia', 'pc-zombis'],
    isDefault: true,
  },
  {
    id: 'home-theme-parcours',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Fil rouge vécu',
    title: 'Parcours',
    description:
      'Logistique, affichage dynamique, dépannage informatique, vie associative et apprentissages sans diplôme.',
    imageSrc: theseePcPhiloUrl,
    imageAlt: 'Bateau miniature et carte mère sur établi philosophique',
    ctaLabel: 'Découvrir le Parcours →',
    targetPage: 'parcours',
    tone: 'card',
    tags: ['parcours', 'terrain'],
    isDefault: true,
  },
  {
    id: 'home-theme-visites',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Bretagne & grand air',
    title: 'Visites & Nature',
    description:
      'Survols en drone entre Saint-Malo et Fort la Latte, pierre ancienne, saisons et rails grandeur nature.',
    imageSrc: atelierMultimediaDroneUrl,
    imageAlt: 'Drone et objectif photo face à la côte bretonne',
    ctaLabel: 'Voir Visites & Nature →',
    targetPage: 'visites-nature',
    tone: 'sky',
    tags: ['bretagne', 'drone', 'patrimoine'],
    isDefault: true,
  },
  {
    id: 'home-theme-cuisine',
    pageId: 'accueil',
    kind: 'theme-card',
    kicker: 'Feu doux & partage',
    title: 'Cuisine & Gastronomie',
    description:
      'Truites à la braise, cocottes lentes, pains maison et herbes cueillies directement au potager.',
    imageSrc: cuisinePhiloUrl,
    imageAlt: 'Cocotte en fonte, herbes fraîches et carnet sur table en bois',
    ctaLabel: 'Ouvrir Cuisine →',
    targetPage: 'cuisine',
    tone: 'wood',
    tags: ['cuisine', 'potager'],
    isDefault: true,
  },
];

export const DEFAULT_CREATION_MEDIA_HOME_BANNER: ManagedCardItem = {
  id: 'home-banner-creation-media',
  pageId: 'accueil',
  kind: 'theme-card',
  kicker: 'Son · Image · 3D interactive',
  title: 'Création média : playlists, photos, vidéo & lecteur 3D',
  description:
    'Retrouvez au même endroit mes morceaux et playlists Suno, mes vidéos YouTube, le lecteur audio local et la visionneuse 3D (.3mf, .stl, .glb).',
  imageSrc: creationMediaStudioUrl,
  imageAlt: 'Bureau de création média avec clavier MIDI, casque, appareil photo et écran 3D',
  ctaLabel: 'Ouvrir Création média →',
  targetPage: 'creation-media',
  tone: 'sky',
  tags: ['musique', '3d', 'video'],
  isDefault: true,
};

export const DEFAULT_MEDIA_DISCIPLINE_CARDS: ManagedCardItem[] = [
  {
    id: 'media-disc-musique',
    pageId: 'creation-media',
    kind: 'media-discipline',
    kicker: 'Musique & Son',
    title: 'Compositions & playlists Suno / locales',
    description:
      'Albums thématiques, morceaux instrumentaux ou chantés et fichiers audio locaux classés dans le lecteur intégré.',
    tone: 'sky',
    tags: ['musique'],
    isDefault: true,
  },
  {
    id: 'media-disc-photo-video',
    pageId: 'creation-media',
    kind: 'media-discipline',
    kicker: 'Photo & Vidéo',
    title: 'Développement RAW, panoramas & montage vidéo',
    description:
      'Retouches sobres sous Darktable et GIMP, panoramas côtiers et petits montages sous Kdenlive.',
    tone: 'card',
    tags: ['photo-video'],
    isDefault: true,
  },
  {
    id: 'media-disc-jeux',
    pageId: 'creation-media',
    kind: 'media-discipline',
    kicker: 'Jeux vidéo',
    title: 'Coulisses ludiques & prototypes',
    description:
      'Curiosité pour le level design, les systèmes de jeu, le modding léger et les petits essais interactifs.',
    tone: 'sage',
    tags: ['jeux-video'],
    isDefault: true,
  },
  {
    id: 'media-disc-3d',
    pageId: 'creation-media',
    kind: 'media-discipline',
    kicker: 'Conception 3D',
    title: 'Pièces FreeCAD, .3MF & visionneuse WebGL',
    description:
      'Pièces utilitaires, signalisation HO et modules complets manipulables directement à la souris en 3D.',
    tone: 'wood',
    tags: ['conception-3d'],
    isDefault: true,
  },
  {
    id: 'media-disc-visuel',
    pageId: 'creation-media',
    kind: 'media-discipline',
    kicker: 'Visuel & Web',
    title: 'Mise en page, illustrations & carnets web',
    description:
      'Assembler texte, photo et technique dans un espace numérique sobre, sans bruit publicitaire ni traceurs.',
    tone: 'card',
    tags: ['visuel-web'],
    isDefault: true,
  },
];

export const DEFAULT_CREATION_MEDIA_SHOWCASE_CARDS: ManagedCardItem[] = [
  {
    id: 'media-showcase-suno',
    pageId: 'creation-media',
    kind: 'suno-profile',
    kicker: 'Profil Suno',
    title: 'Créations musicales & playlists Suno',
    description:
      'Albums de chansons d’histoire, ballades bretonnes et ambiances d’atelier disponibles à l’écoute.',
    imageSrc: creationMediaStudioUrl,
    ctaLabel: 'Ouvrir mon profil Suno ↗',
    externalUrl: 'https://suno.com/@gaetanmacquart',
    tone: 'sky',
    tags: ['suno', 'musique'],
    isDefault: true,
  },
  {
    id: 'media-showcase-youtube',
    pageId: 'creation-media',
    kind: 'youtube-channel',
    kicker: 'Chaîne YouTube',
    title: 'Vidéos, patrimoine & essais musicaux',
    description:
      'Survols en drone, archives locales, séquences ferroviaires HO et diffusions classées par playlists.',
    imageSrc: atelierMultimediaDroneUrl,
    ctaLabel: 'Ouvrir la chaîne YouTube ↗',
    externalUrl: 'https://www.youtube.com/@chambresdhotesbbmanoirducl238',
    tone: 'wood',
    tags: ['youtube', 'video'],
    isDefault: true,
  },
];

export const ALL_DEFAULT_MANAGED_CARDS: ManagedCardItem[] = [
  ...DEFAULT_HOME_THEME_CARDS,
  DEFAULT_CREATION_MEDIA_HOME_BANNER,
  ...DEFAULT_MEDIA_DISCIPLINE_CARDS,
  ...DEFAULT_CREATION_MEDIA_SHOWCASE_CARDS,
];

export const DEFAULT_3D_MODELS: Managed3DModelItem[] = [
  {
    id: 'feu-tricolore-train',
    label: 'Feu tricolore ferroviaire HO',
    subtitle: 'Signalisation miniature à 3 feux modélisée pour le réseau HO (format .3MF)',
    format: '3MF',
    sourceType: 'bundled',
    url: '/models/feu-tricolore-train.3mf',
    fileName: 'feu-tricolore-train.3mf',
    visible: true,
    isDefault: true,
  },
  {
    id: 'module-120x60',
    label: 'Module réseau HO 120×60 cm',
    subtitle: 'Structure modulaire démontable de réseau ferroviaire en bois (format .3MF)',
    format: '3MF',
    sourceType: 'bundled',
    url: '/models/module-120x60.3mf',
    fileName: 'module-120x60.3mf',
    visible: true,
    isDefault: true,
  },
];

export const INITIAL_ADMIN_SITE_SETTINGS: AdminSiteSettings = {
  pages: {
    accueil: { visible: true },
    intellectuel: { visible: true },
    atelier: { visible: true },
    'tech-ia': { visible: true },
    parcours: { visible: true },
    'visites-nature': { visible: true },
    cuisine: { visible: true },
    'creation-media': { visible: true },
    creations: { visible: true },
    photos: { visible: true },
    idees: { visible: true },
    outils: { visible: true },
    references: { visible: true },
    contact: { visible: true },
  },
  ui: {
    homePrimaryCtaLabel: 'Voir mon parcours',
    homePlaylistsCtaLabel: 'Écouter mes playlists',
    showHomePlaylistsCta: true,
    showHomeCrossViews: true,
    showHomeDiaporama: true,
    showFloatingPlayer: true,
    showMusicLibrary: true,
    show3dViewer: true,
    footerSignature: '',
  },
  customCards: [],
  cardOverrides: {},
  deletedDefaultCardIds: [],
  models3d: DEFAULT_3D_MODELS,
  pageLayouts: {},
};

export const loadAdminSiteSettings = (): AdminSiteSettings => {
  if (typeof window === 'undefined') {
    return INITIAL_ADMIN_SITE_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(ADMIN_SETTINGS_STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_SITE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AdminSiteSettings> | null;
    if (!parsed || typeof parsed !== 'object') return INITIAL_ADMIN_SITE_SETTINGS;

    const mergedModels =
      Array.isArray(parsed.models3d) && parsed.models3d.length > 0
        ? parsed.models3d
        : INITIAL_ADMIN_SITE_SETTINGS.models3d;

    return {
      pages: {
        ...INITIAL_ADMIN_SITE_SETTINGS.pages,
        ...(parsed.pages || {}),
      },
      ui: {
        ...INITIAL_ADMIN_SITE_SETTINGS.ui,
        ...(parsed.ui || {}),
      },
      customCards: Array.isArray(parsed.customCards) ? parsed.customCards : [],
      cardOverrides:
        parsed.cardOverrides && typeof parsed.cardOverrides === 'object'
          ? parsed.cardOverrides
          : {},
      deletedDefaultCardIds: Array.isArray(parsed.deletedDefaultCardIds)
        ? parsed.deletedDefaultCardIds
        : [],
      models3d: mergedModels,
      pageLayouts:
        parsed.pageLayouts && typeof parsed.pageLayouts === 'object' ? parsed.pageLayouts : {},
    };
  } catch {
    return INITIAL_ADMIN_SITE_SETTINGS;
  }
};

export const resolveManagedCard = (
  card: ManagedCardItem,
  settings: AdminSiteSettings
): ManagedCardItem | null => {
  if (settings.deletedDefaultCardIds.includes(card.id)) {
    return null;
  }
  const override = settings.cardOverrides[card.id];
  const merged = override ? { ...card, ...override } : card;
  if (merged.hidden) return null;
  return {
    ...merged,
    imageSrc: sanitizeImageSrc(merged.imageSrc),
    externalUrl: sanitizeExternalUrl(merged.externalUrl),
  };
};

export const getCustomCardsForPage = (
  settings: AdminSiteSettings,
  pageId: PublicPageId
): ManagedCardItem[] => {
  return settings.customCards
    .filter((card) => !card.hidden && card.pageId === pageId)
    .map((card) => ({
      ...card,
      imageSrc: sanitizeImageSrc(card.imageSrc),
      externalUrl: sanitizeExternalUrl(card.externalUrl),
    }));
};
