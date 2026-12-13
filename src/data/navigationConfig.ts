import type { PublicPageId } from './adminBackofficeStore';

export type PageId =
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
  | 'contact'
  | 'mentions-legales'
  | 'confidentialite'
  | 'admin';

export interface NavItemConfig {
  id: PageId;
  hash: string;
  label: string;
  navLabel: string;
  subtitle: string;
}

export const THEME_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'intellectuel',
    hash: '#intellectuel',
    label: 'Intellectuel & Philosophie',
    navLabel: 'Intellectuel',
    subtitle: 'Philosophie buissonnière, polyvalence & sciences humaines',
  },
  {
    id: 'atelier',
    hash: '#atelier',
    label: 'Atelier & Savoir-faire',
    navLabel: 'Atelier',
    subtitle: 'Bricolage, bois, couture Seamly2D, modélisme HO, 3D & jardinage',
  },
  {
    id: 'tech-ia',
    hash: '#tech-ia',
    label: 'Tech & IA',
    navLabel: 'Tech & IA',
    subtitle: 'Informatique, PC « zombis », Linux, réseaux & IA locale',
  },
  {
    id: 'parcours',
    hash: '#parcours',
    label: 'Parcours',
    navLabel: 'Parcours',
    subtitle: 'Cheminement vécu sans format CV : terrain, écrans & curiosités',
  },
  {
    id: 'visites-nature',
    hash: '#visites-nature',
    label: 'Visites & Nature',
    navLabel: 'Visites & Nature',
    subtitle: 'Monuments, Bretagne vue du ciel, trains, aviation & grand air',
  },
  {
    id: 'cuisine',
    hash: '#cuisine',
    label: 'Cuisine & Gastronomie',
    navLabel: 'Cuisine',
    subtitle: 'Cuisine à feu doux, braise, herbes du jardin & recettes libres',
  },
  {
    id: 'creation-media',
    hash: '#creation-media',
    label: 'Création média',
    navLabel: 'Création média',
    subtitle: 'Musique, retouche photo, montage vidéo, jeux vidéo & conception 3D',
  },
];

export const EXPLORE_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'creations',
    hash: '#creations',
    label: 'Créations',
    navLabel: 'Créations',
    subtitle: 'Toutes les réalisations classées par grand thème',
  },
  {
    id: 'photos',
    hash: '#photos',
    label: 'Photos',
    navLabel: 'Photos',
    subtitle: 'Photothèque complète des clichés, panoramas & clins d’œil',
  },
  {
    id: 'idees',
    hash: '#idees',
    label: 'Idées',
    navLabel: 'Idées',
    subtitle: 'Pistes ouvertes, votes & suggestions pour le site',
  },
  {
    id: 'outils',
    hash: '#outils',
    label: 'Outils utilisés',
    navLabel: 'Outils utilisés',
    subtitle: 'Logiciels libres, machines & matériel du quotidien',
  },
  {
    id: 'references',
    hash: '#references',
    label: 'Références',
    navLabel: 'Références',
    subtitle: 'YouTube, mails, docs libres & lectures utiles',
  },
];

export const PAGE_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'accueil',
    hash: '#accueil',
    label: 'Accueil',
    navLabel: 'Accueil',
    subtitle: 'Vue d’ensemble par grand thème & accès directs',
  },
  ...THEME_NAV_ITEMS,
  ...EXPLORE_NAV_ITEMS,
  {
    id: 'contact',
    hash: '#contact',
    label: 'Contact',
    navLabel: 'Contact',
    subtitle: 'Messagerie interne & discussions sur le site',
  },
];

export const LEGACY_HASH_REDIRECTS: Record<string, PageId> = {
  '#admin': 'admin',
  '#esprit': 'intellectuel',
  '#apropos': 'intellectuel',
  '#ateliers': 'atelier',
  '#poles': 'atelier',
  '#sans-cv': 'parcours',
  '#album': 'photos',
  '#galerie': 'photos',
  '#workbook': 'creations',
  '#blog': 'creations',
  '#boite-a-idees': 'idees',
  '#bloc-notes': 'idees',
  '#outils-utilises': 'outils',
  '#cuisine-son': 'cuisine',
  '#son': 'creation-media',
  '#media': 'creation-media',
  '#echanger': 'contact',
};

export const getCleanPathForPage = (pageId: PageId): string =>
  pageId === 'accueil' ? '/' : `/${pageId}`;

export const resolvePageFromLocation = (pathname: string, hash: string): PageId => {
  const cleanHash = hash.trim().toLowerCase();
  if (cleanHash) {
    if (cleanHash === '#mentions-legales') return 'mentions-legales';
    if (cleanHash === '#confidentialite') return 'confidentialite';
    if (LEGACY_HASH_REDIRECTS[cleanHash]) return LEGACY_HASH_REDIRECTS[cleanHash];
    const matchedHash = PAGE_NAV_ITEMS.find((p) => p.hash === cleanHash);
    if (matchedHash) return matchedHash.id;
  }
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (!cleanPath || cleanPath === '') return 'accueil';
  if (cleanPath === '/mentions-legales') return 'mentions-legales';
  if (cleanPath === '/confidentialite') return 'confidentialite';
  const asHash = `#${cleanPath.replace(/^\//, '')}`;
  if (LEGACY_HASH_REDIRECTS[asHash]) return LEGACY_HASH_REDIRECTS[asHash];
  const matchedPath = PAGE_NAV_ITEMS.find((p) => p.hash === asHash);
  return matchedPath ? matchedPath.id : 'accueil';
};

export const isPublicPageId = (pageId: PageId): pageId is PublicPageId =>
  pageId !== 'admin' &&
  pageId !== 'mentions-legales' &&
  pageId !== 'confidentialite';
