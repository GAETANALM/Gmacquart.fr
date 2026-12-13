import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import {
  AdminAuthSource,
  GalleryCategory,
  GalleryPhotoItem,
  MediaTrack,
  PersonalDossier,
  SiteContentConfig,
  WorkbookItem,
} from './types';
import { PersonalSitePreview } from './components/PersonalSitePreview';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { GlobalSiteSearch } from './components/GlobalSiteSearch';
import {
  INITIAL_MEDIA_TRACKS,
  INITIAL_SITE_CONFIG,
  INITIAL_WORKBOOK_ITEMS,
} from './data/siteStudioDefaults';
import {
  UnifiedPlaylist,
  UnifiedPlaylistTrack,
  buildInitialUnifiedPlaylists,
  mergeStoredPlaylistsWithDefaults,
} from './data/playlistLibrary';
import {
  ADMIN_SETTINGS_STORAGE_KEY,
  AdminSiteSettings,
  INITIAL_ADMIN_SITE_SETTINGS,
  PublicPageId,
  loadAdminSiteSettings,
  sanitizeEmbedUrl,
  sanitizeExternalUrl,
  sanitizeImageSrc,
} from './data/adminBackofficeStore';
import {
  BRAND_LOGO_SRC,
  INITIAL_GALLERY_ITEMS,
  LEGACY_SYNTH_IDS,
  PERSONAL_DOSSIER,
  PRIMARY_PHOTO_SRC,
  SECONDARY_PHOTO_SRC,
  normalizeAssetUrl,
  readStoredJson,
} from './data/atelierInitialContent';
import {
  EXPLORE_NAV_ITEMS,
  PAGE_NAV_ITEMS,
  THEME_NAV_ITEMS,
  getCleanPathForPage,
  isPublicPageId,
  resolvePageFromLocation,
  type NavItemConfig,
  type PageId,
} from './data/navigationConfig';
import { clearLocal3DFiles } from './utils/model3dStorage';
import {
  IDB_MEDIA_PREFIX,
  clearLocalMediaBlobs,
  deleteLocalMediaBlob,
  listLocalMediaKeys,
  loadLocalMediaBlobUrl,
  optimizeLocalImageFile,
  revokeBlobUrlSafe,
  saveLocalMediaBlob,
} from './utils/localMediaStorage';
import { uploadAdminMediaFile } from './utils/serverMediaUpload';

export { EXPLORE_NAV_ITEMS, PAGE_NAV_ITEMS, THEME_NAV_ITEMS };
export type { NavItemConfig, PageId };

const MultimediaDock = lazyWithRetry(
  () => import('./components/MultimediaDock').then((mod) => ({ default: mod.MultimediaDock })),
  'MultimediaDock'
);

export default function App() {
  const [galleryItems, setGalleryItems] = useState<GalleryPhotoItem[]>(() => {
    const stored = readStoredJson<GalleryPhotoItem[] | null>('gm-atelier-gallery-v1', null);
    if (!Array.isArray(stored) || stored.length === 0) return INITIAL_GALLERY_ITEMS;
    return stored.map((g) => ({
      ...g,
      src: normalizeAssetUrl(g.src),
    }));
  });
  const [activePage, setActivePage] = useState<PageId>(() =>
    typeof window !== 'undefined'
      ? resolvePageFromLocation(window.location.pathname, window.location.hash)
      : 'accueil'
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isExploreMenuOpen, setIsExploreMenuOpen] = useState(false);
  const exploreMenuRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Persistent Admin-managed Content & Backoffice Settings
  const [siteConfig, setSiteConfig] = useState<SiteContentConfig>(() => {
    const loaded = readStoredJson('gm-atelier-site-config-v1', INITIAL_SITE_CONFIG);
    const bench = loaded.bench || INITIAL_SITE_CONFIG.bench;
    return {
      ...INITIAL_SITE_CONFIG,
      ...loaded,
      headline:
        loaded.headline ===
        'Entre établi en bois, machines rescapées sous Linux et carnets de philosophie pratique.'
          ? INITIAL_SITE_CONFIG.headline
          : loaded.headline || INITIAL_SITE_CONFIG.headline,
      subheadline:
        loaded.subheadline ===
        'Un atelier personnel sans posture ni jargon inutile : réparer ce qui peut encore vivre, comprendre ce qu’on utilise, cuisiner lentement et partager ce qu’on découvre.'
          ? INITIAL_SITE_CONFIG.subheadline
          : loaded.subheadline || INITIAL_SITE_CONFIG.subheadline,
      whoIAm:
        loaded.whoIAm ===
        'Installé en Bretagne, j’explore les ponts concrets entre la main qui fabrique, le code qui prolonge la vie des vieux ordinateurs et les lectures qui aident à garder les pieds sur terre.'
          ? INITIAL_SITE_CONFIG.whoIAm
          : loaded.whoIAm || INITIAL_SITE_CONFIG.whoIAm,
      whatMotivatesMe:
        loaded.whatMotivatesMe ===
        'Éviter le gaspillage technique et intellectuel : redonner du souffle aux objets jugés obsolètes, relier les idées à des gestes réels et cultiver la curiosité sur le long terme.'
          ? INITIAL_SITE_CONFIG.whatMotivatesMe
          : loaded.whatMotivatesMe || INITIAL_SITE_CONFIG.whatMotivatesMe,
      bench: {
        craftingNow:
          bench.craftingNow ===
          'Câblage d’un module HO 120×60 cm et sauvetage d’un ThinkPad sous Linux Mint.'
            ? INITIAL_SITE_CONFIG.bench.craftingNow
            : bench.craftingNow || INITIAL_SITE_CONFIG.bench.craftingNow,
        cookingNow:
          bench.cookingNow ===
          'Bouillon lent aux légumes racines, herbes du jardin et pain au levain maison.'
            ? INITIAL_SITE_CONFIG.bench.cookingNow
            : bench.cookingNow || INITIAL_SITE_CONFIG.bench.cookingNow,
        readingNow:
          bench.readingNow ===
          'Essais sur l’attention, la sobriété technique et l’histoire des techniques.'
            ? INITIAL_SITE_CONFIG.bench.readingNow
            : bench.readingNow || INITIAL_SITE_CONFIG.bench.readingNow,
      },
    };
  });
  const [adminSettings, setAdminSettings] = useState<AdminSiteSettings>(() =>
    loadAdminSiteSettings()
  );
  const [workbookItems, setWorkbookItems] = useState<WorkbookItem[]>(() => {
    const stored = readStoredJson<WorkbookItem[]>(
      'gm-atelier-workbook-v1',
      INITIAL_WORKBOOK_ITEMS
    );
    const migrateFamily = (
      item: WorkbookItem
    ): { family: WorkbookItem['family']; familyLabel: string } => {
      const fam = String(item.family);
      if (fam === 'bois-ho-3d' || fam === 'couture-seamly') {
        return {
          family: 'bricolage-couture-modelisme-jardin',
          familyLabel: 'Bricolage, Couture, Modélisme & Jardinage',
        };
      }
      if (fam === 'pc-zombis-linux') {
        return {
          family: 'informatique-tech-ia',
          familyLabel: 'Informatique, Tech & IA',
        };
      }
      if (fam === 'audio-video-drone-cuisine') {
        if (item.id.includes('truites') || item.title.toLowerCase().includes('truite')) {
          return {
            family: 'cuisine-gastronomie',
            familyLabel: 'Cuisine & Gastronomie',
          };
        }
        return {
          family: 'visites-monuments-nature',
          familyLabel: 'Visites, Monuments & Nature',
        };
      }
      return { family: item.family, familyLabel: item.familyLabel };
    };
    let migrated: WorkbookItem[] = stored
      .filter((item) => !item.id.startsWith('wb-the-steady'))
      .map((item) => {
        const nextItem: WorkbookItem = {
          ...item,
          ...migrateFamily(item),
          imageSrc: normalizeAssetUrl(item.imageSrc),
        };
        if (nextItem.linkedMediaId?.startsWith('media-steady')) {
          delete nextItem.linkedMediaId;
        }
        return nextItem;
      });
    if (!migrated.some((item) => item.family === 'intellectuel')) {
      const defaultIntellectuel = INITIAL_WORKBOOK_ITEMS.filter(
        (item) => item.family === 'intellectuel'
      );
      migrated = [...defaultIntellectuel, ...migrated];
    }
    try {
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-jardin-v1') !== '1'
      ) {
        const jardinItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-carre-aromatiques-jardin'
        );
        if (jardinItem && !migrated.some((item) => item.id === jardinItem.id)) {
          migrated = [...migrated, jardinItem];
        }
        window.localStorage.setItem('gm-atelier-seed-jardin-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-cerveau-v1') !== '1'
      ) {
        const cerveauItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-cerveau-secondaire-poche'
        );
        if (cerveauItem && !migrated.some((item) => item.id === cerveauItem.id)) {
          migrated = [...migrated, cerveauItem];
        }
        window.localStorage.setItem('gm-atelier-seed-cerveau-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-visites-v1') !== '1'
      ) {
        const visitesItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-patrimoine-saisons-bretagne'
        );
        if (visitesItem && !migrated.some((item) => item.id === visitesItem.id)) {
          migrated = [...migrated, visitesItem];
        }
        window.localStorage.setItem('gm-atelier-seed-visites-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-cuisine-v1') !== '1'
      ) {
        const cuisineItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-potee-feu-doux-cocotte'
        );
        if (cuisineItem && !migrated.some((item) => item.id === cuisineItem.id)) {
          migrated = [...migrated, cuisineItem];
        }
        window.localStorage.setItem('gm-atelier-seed-cuisine-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-media-v1') !== '1'
      ) {
        const mediaItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-caricatures-illustrations-atelier'
        );
        if (mediaItem && !migrated.some((item) => item.id === mediaItem.id)) {
          migrated = [...migrated, mediaItem];
        }
        window.localStorage.setItem('gm-atelier-seed-media-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-media-3d-v1') !== '1'
      ) {
        const media3dItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-3d-jeux-photo-video'
        );
        if (media3dItem && !migrated.some((item) => item.id === media3dItem.id)) {
          migrated = [...migrated, media3dItem];
        }
        window.localStorage.setItem('gm-atelier-seed-media-3d-v1', '1');
      }
    } catch {
      // Ignore storage quota errors
    }
    return migrated;
  });
  const [mediaTracks, setMediaTracks] = useState<MediaTrack[]>(() => {
    const stored = readStoredJson<MediaTrack[]>(
      'gm-atelier-media-tracks-v1',
      INITIAL_MEDIA_TRACKS
    );
    return stored.filter(
      (t) =>
        !LEGACY_SYNTH_IDS.has(t.id) &&
        !t.id.startsWith('media-steady') &&
        t.kind !== 'audio-synth'
    );
  });
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthSource, setAdminAuthSource] = useState<AdminAuthSource>('claimed');
  const isAdminUnlocked = Boolean(adminToken);

  const createdBlobUrlsRef = useRef<Set<string>>(new Set());
  const [serverSyncStatus, setServerSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [serverSyncAt, setServerSyncAt] = useState<string | null>(null);
  const [autoPublishToServer, setAutoPublishToServer] = useState<boolean>(() =>
    readStoredJson('gm-atelier-auto-publish-v1', true)
  );
  const [hasPendingServerChanges, setHasPendingServerChanges] = useState(false);
  const [localChangeTick, setLocalChangeTick] = useState(0);
  const isHydratingServerRef = useRef(true);
  const lastSyncedHashRef = useRef<string>('');
  const serverVersionRef = useRef<number | null>(null);
  const adminPagesRef = useRef(adminSettings.pages);
  adminPagesRef.current = adminSettings.pages;

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-auto-publish-v1', JSON.stringify(autoPublishToServer));
    } catch {
      // Ignore storage error
    }
  }, [autoPublishToServer]);

  const trackBlobUrl = (url: string): string => {
    if (url.startsWith('blob:')) {
      createdBlobUrlsRef.current.add(url);
    }
    return url;
  };

  const revokeTrackedBlobUrl = (url?: string) => {
    if (!url || !url.startsWith('blob:')) return;
    createdBlobUrlsRef.current.delete(url);
    revokeBlobUrlSafe(url);
  };

  useEffect(() => {
    const urls = createdBlobUrlsRef.current;
    return () => {
      urls.forEach((u) => revokeBlobUrlSafe(u));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const onLocalChange = () => {
      setLocalChangeTick((n) => n + 1);
    };
    window.addEventListener('gm-atelier-local-change', onLocalChange);
    return () => window.removeEventListener('gm-atelier-local-change', onLocalChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.removeItem('gm-atelier-admin-pin-v1');
      window.sessionStorage.removeItem('gm-atelier-admin-open');
    } catch {
      // Ignore storage error
    }
    let cancelled = false;
    fetch('/api/admin/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean; source?: AdminAuthSource } | null) => {
        if (!cancelled && data) {
          if (data.configured === false) {
            setAdminAuthSource('unclaimed');
          } else if (data.source) {
            setAdminAuthSource(data.source);
          } else {
            setAdminAuthSource('claimed');
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Unified local playlist library (Pistes locales + Suno + YouTube + playlists personnalisées)
  const [playlists, setPlaylists] = useState<UnifiedPlaylist[]>(() => {
    const defaults = buildInitialUnifiedPlaylists(mediaTracks);
    const stored = readStoredJson<UnifiedPlaylist[] | null>(
      'gm-atelier-unified-playlists-v1',
      null
    );
    return mergeStoredPlaylistsWithDefaults(stored, defaults);
  });

  // Persistent Multimedia Player State (unifié sur toutes les playlists)
  const [activePlaylistId, setActivePlaylistId] = useState<string>(
    () => playlists[0]?.id || 'pl-atelier-local'
  );
  const [activeTrackId, setActiveTrackId] = useState<string>(
    () => playlists[0]?.tracks[0]?.id || ''
  );
  const [isMediaPlaying, setIsMediaPlaying] = useState(false);
  const [playRequestNonce, setPlayRequestNonce] = useState(0);
  const [isMediaDrawerOpen, setIsMediaDrawerOpen] = useState(false);
  const [isMediaMinimized, setIsMediaMinimized] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-site-config-v1', JSON.stringify(siteConfig));
    } catch {
      // Ignore storage restriction
    }
  }, [siteConfig]);

  useEffect(() => {
    try {
      const serializableCards = adminSettings.customCards.map((c) => {
        if (c.localMediaKey) {
          return { ...c, imageSrc: c.localMediaKey };
        }
        if (c.imageSrc?.startsWith('blob:')) {
          const copy = { ...c };
          delete copy.imageSrc;
          return copy;
        }
        return c;
      });
      const serializableOverrides: typeof adminSettings.cardOverrides = {};
      Object.entries(adminSettings.cardOverrides).forEach(([id, ov]) => {
        if (!ov) return;
        if (ov.localMediaKey) {
          serializableOverrides[id] = { ...ov, imageSrc: ov.localMediaKey };
        } else if (ov.imageSrc?.startsWith('blob:')) {
          const copy = { ...ov };
          delete copy.imageSrc;
          serializableOverrides[id] = copy;
        } else {
          serializableOverrides[id] = ov;
        }
      });
      const serializablePageLayouts: NonNullable<AdminSiteSettings['pageLayouts']> = {};
      if (adminSettings.pageLayouts) {
        Object.entries(adminSettings.pageLayouts).forEach(([pageKey, blocks]) => {
          if (!Array.isArray(blocks)) return;
          serializablePageLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
            if (blk.type === 'hero-explain') {
              if (blk.localMediaKey) {
                return { ...blk, imageSrc: blk.localMediaKey };
              }
              if (blk.imageSrc?.startsWith('blob:')) {
                const copy = { ...blk };
                delete copy.imageSrc;
                return copy;
              }
              return blk;
            }
            if (blk.type === 'cards-grid') {
              return {
                ...blk,
                cards: blk.cards.map((card) => {
                  if (card.localMediaKey) {
                    return { ...card, imageSrc: card.localMediaKey };
                  }
                  if (card.imageSrc?.startsWith('blob:')) {
                    const copy = { ...card };
                    delete copy.imageSrc;
                    return copy;
                  }
                  return card;
                }),
              };
            }
            return blk;
          });
        });
      }
      const serializableSettings: AdminSiteSettings = {
        ...adminSettings,
        customCards: serializableCards,
        cardOverrides: serializableOverrides,
        pageLayouts: serializablePageLayouts,
      };
      window.localStorage.setItem(ADMIN_SETTINGS_STORAGE_KEY, JSON.stringify(serializableSettings));
    } catch {
      // Ignore storage restriction
    }
  }, [adminSettings]);

  useEffect(() => {
    try {
      const serializable = galleryItems
        .map((g) => {
          if (g.localMediaKey) {
            return { ...g, src: g.localMediaKey };
          }
          if (g.src?.startsWith('blob:')) return null;
          return g;
        })
        .filter((g): g is GalleryPhotoItem => Boolean(g));
      window.localStorage.setItem('gm-atelier-gallery-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [galleryItems]);

  useEffect(() => {
    try {
      const serializable = workbookItems.map((w) => {
        if (w.localMediaKey) {
          return { ...w, imageSrc: w.localMediaKey };
        }
        if (w.imageSrc?.startsWith('blob:')) {
          const copy = { ...w };
          delete copy.imageSrc;
          return copy;
        }
        return w;
      });
      window.localStorage.setItem('gm-atelier-workbook-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [workbookItems]);

  useEffect(() => {
    try {
      const serializable = mediaTracks
        .map((t) => {
          if (t.localMediaKey) {
            return { ...t, srcUrl: t.localMediaKey };
          }
          if (t.srcUrl?.startsWith('blob:')) return null;
          return t;
        })
        .filter((t): t is MediaTrack => Boolean(t));
      window.localStorage.setItem('gm-atelier-media-tracks-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [mediaTracks]);

  useEffect(() => {
    try {
      // Persist all local playlists (built-in + Suno + user-created), preserving idb:// references for local files
      const serializable: UnifiedPlaylist[] = playlists.map((pl) => ({
        ...pl,
        tracks: pl.tracks
          .map((t) => {
            if (t.localMediaKey) {
              return { ...t, srcUrl: t.localMediaKey };
            }
            if (t.srcUrl?.startsWith('blob:')) return null;
            return t;
          })
          .filter((t): t is UnifiedPlaylistTrack => Boolean(t)),
      }));
      window.localStorage.setItem('gm-atelier-unified-playlists-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [playlists]);

  // Hydrate locally persisted photos, audio, and video blobs from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    const hydrateLocalMedia = async () => {
      const imageKeys = new Set<string>();
      galleryItems.forEach((g) => {
        const key = g.localMediaKey || (g.src?.startsWith(IDB_MEDIA_PREFIX) ? g.src : undefined);
        if (key && (!g.src || g.src.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      workbookItems.forEach((w) => {
        const key =
          w.localMediaKey || (w.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? w.imageSrc : undefined);
        if (key && (!w.imageSrc || w.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      adminSettings.customCards.forEach((c) => {
        const key =
          c.localMediaKey || (c.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? c.imageSrc : undefined);
        if (key && (!c.imageSrc || c.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      Object.values(adminSettings.cardOverrides).forEach((ov) => {
        if (!ov) return;
        const key =
          ov.localMediaKey || (ov.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? ov.imageSrc : undefined);
        if (key && (!ov.imageSrc || ov.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      if (adminSettings.pageLayouts) {
        Object.values(adminSettings.pageLayouts).forEach((blocks) => {
          if (!Array.isArray(blocks)) return;
          blocks.forEach((blk) => {
            if (blk.type === 'hero-explain') {
              const key =
                blk.localMediaKey ||
                (blk.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? blk.imageSrc : undefined);
              if (key && (!blk.imageSrc || blk.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
                imageKeys.add(key);
              }
            } else if (blk.type === 'cards-grid') {
              blk.cards.forEach((card) => {
                const key =
                  card.localMediaKey ||
                  (card.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? card.imageSrc : undefined);
                if (key && (!card.imageSrc || card.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
                  imageKeys.add(key);
                }
              });
            }
          });
        });
      }

      if (imageKeys.size > 0) {
        const resolvedMap = new Map<string, string>();
        await Promise.all(
          Array.from(imageKeys).map(async (key) => {
            const blobUrl = await loadLocalMediaBlobUrl(key);
            if (blobUrl) resolvedMap.set(key, blobUrl);
          })
        );
        if (!cancelled && resolvedMap.size > 0) {
          setGalleryItems((prev) =>
            prev.map((g) => {
              const key =
                g.localMediaKey || (g.src?.startsWith(IDB_MEDIA_PREFIX) ? g.src : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              return blobUrl ? { ...g, src: blobUrl, localMediaKey: key } : g;
            })
          );
          setWorkbookItems((prev) =>
            prev.map((w) => {
              const key =
                w.localMediaKey ||
                (w.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? w.imageSrc : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              return blobUrl ? { ...w, imageSrc: blobUrl, localMediaKey: key } : w;
            })
          );
          setAdminSettings((prev) => {
            const nextOverrides: typeof prev.cardOverrides = {};
            Object.entries(prev.cardOverrides).forEach(([id, ov]) => {
              if (!ov) return;
              const key =
                ov.localMediaKey ||
                (ov.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? ov.imageSrc : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              nextOverrides[id] = blobUrl ? { ...ov, imageSrc: blobUrl, localMediaKey: key } : ov;
            });
            const nextPageLayouts: NonNullable<AdminSiteSettings['pageLayouts']> = {};
            if (prev.pageLayouts) {
              Object.entries(prev.pageLayouts).forEach(([pageKey, blocks]) => {
                if (!Array.isArray(blocks)) return;
                nextPageLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
                  if (blk.type === 'hero-explain') {
                    const key =
                      blk.localMediaKey ||
                      (blk.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? blk.imageSrc : undefined);
                    const blobUrl = key ? resolvedMap.get(key) : undefined;
                    return blobUrl ? { ...blk, imageSrc: blobUrl, localMediaKey: key } : blk;
                  }
                  if (blk.type === 'cards-grid') {
                    return {
                      ...blk,
                      cards: blk.cards.map((card) => {
                        const key =
                          card.localMediaKey ||
                          (card.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? card.imageSrc : undefined);
                        const blobUrl = key ? resolvedMap.get(key) : undefined;
                        return blobUrl ? { ...card, imageSrc: blobUrl, localMediaKey: key } : card;
                      }),
                    };
                  }
                  return blk;
                });
              });
            }
            return {
              ...prev,
              customCards: prev.customCards.map((c) => {
                const key =
                  c.localMediaKey ||
                  (c.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? c.imageSrc : undefined);
                const blobUrl = key ? resolvedMap.get(key) : undefined;
                return blobUrl ? { ...c, imageSrc: blobUrl, localMediaKey: key } : c;
              }),
              cardOverrides: nextOverrides,
              pageLayouts: nextPageLayouts,
            };
          });
        }
      }

      const mediaKeys = new Set<string>();
      mediaTracks.forEach((t) => {
        const key =
          t.localMediaKey || (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
        if (key && (!t.srcUrl || t.srcUrl.startsWith(IDB_MEDIA_PREFIX))) {
          mediaKeys.add(key);
        }
      });
      playlists.forEach((pl) => {
        pl.tracks.forEach((t) => {
          const key =
            t.localMediaKey || (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
          if (key && (!t.srcUrl || t.srcUrl.startsWith(IDB_MEDIA_PREFIX))) {
            mediaKeys.add(key);
          }
        });
      });

      if (mediaKeys.size > 0) {
        const resolvedMedia = new Map<string, string>();
        await Promise.all(
          Array.from(mediaKeys).map(async (key) => {
            const blobUrl = await loadLocalMediaBlobUrl(key);
            if (blobUrl) resolvedMedia.set(key, blobUrl);
          })
        );
        if (!cancelled && resolvedMedia.size > 0) {
          setMediaTracks((prev) =>
            prev.map((t) => {
              const key =
                t.localMediaKey ||
                (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
              const blobUrl = key ? resolvedMedia.get(key) : undefined;
              return blobUrl ? { ...t, srcUrl: blobUrl, localMediaKey: key } : t;
            })
          );
          setPlaylists((prev) =>
            prev.map((pl) => ({
              ...pl,
              tracks: pl.tracks.map((t) => {
                const key =
                  t.localMediaKey ||
                  (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
                const blobUrl = key ? resolvedMedia.get(key) : undefined;
                return blobUrl ? { ...t, srcUrl: blobUrl, localMediaKey: key } : t;
              }),
            }))
          );
        }
      }
    };

    hydrateLocalMedia().catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run once on initial mount to restore IndexedDB blob URLs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveDossier = useMemo<PersonalDossier>(
    () => ({
      ...PERSONAL_DOSSIER,
      fullName: siteConfig.fullName,
      publicRole: siteConfig.publicRole,
      location: siteConfig.location,
      headline: siteConfig.headline,
      subheadline: siteConfig.subheadline,
      whoIAm: siteConfig.whoIAm,
      whatMotivatesMe: siteConfig.whatMotivatesMe,
    }),
    [siteConfig]
  );

  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      setScrollY(window.scrollY);
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [activePage]);

  useEffect(() => {
    const onLocationChange = () => {
      const resolved = resolvePageFromLocation(window.location.pathname, window.location.hash);
      const isHiddenPublicPage =
        isPublicPageId(resolved) && adminPagesRef.current[resolved]?.visible === false;
      const target: PageId = isHiddenPublicPage ? 'accueil' : resolved;
      if (isHiddenPublicPage && typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/');
      }
      setActivePage(target);
      setIsMobileMenuOpen(false);
      setIsExploreMenuOpen(false);
    };
    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('popstate', onLocationChange);
    return () => {
      window.removeEventListener('hashchange', onLocationChange);
      window.removeEventListener('popstate', onLocationChange);
    };
  }, []);

  // Redirect visitors away from hidden public pages (direct URL or after live toggle)
  useEffect(() => {
    if (!isPublicPageId(activePage)) {
      return;
    }
    if (adminSettings.pages[activePage]?.visible === false) {
      setActivePage('accueil');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/');
      }
    }
  }, [activePage, adminSettings.pages]);

  // Synchronize document title & meta description dynamically with active page
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseName = siteConfig.fullName?.trim() || 'G. M.';
    const pageMeta = PAGE_NAV_ITEMS.find((p) => p.id === activePage);
    const pageOverride = isPublicPageId(activePage)
      ? adminSettings.pages[activePage]
      : undefined;
    const activeLabel =
      activePage === 'admin'
        ? 'Atelier Admin'
        : activePage === 'mentions-legales'
          ? 'Mentions légales'
          : activePage === 'confidentialite'
            ? 'Politique de confidentialité'
            : pageOverride?.label?.trim() ||
              pageOverride?.navLabel?.trim() ||
              pageMeta?.label ||
              'Accueil';
    const activeSubtitle =
      activePage === 'admin'
        ? 'Configuration locale complète du site, médias et lecteur 3D.'
        : activePage === 'mentions-legales'
          ? 'Informations légales éditeur, hébergement et propriété intellectuelle du site.'
          : activePage === 'confidentialite'
            ? 'Gestion des données personnelles, chiffrement des messages et lecteurs sans cookies.'
            : pageOverride?.subtitle?.trim() || pageMeta?.subtitle || siteConfig.subheadline;

    document.title =
      activePage === 'accueil'
        ? `${baseName} — Atelier numérique, système D & carnets bretons`
        : `${activeLabel} — ${baseName}`;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && activeSubtitle) {
      descMeta.setAttribute('content', activeSubtitle);
    }
    const ogTitleMeta = document.querySelector('meta[property="og:title"]');
    if (ogTitleMeta) {
      ogTitleMeta.setAttribute('content', document.title);
    }
    const ogDescMeta = document.querySelector('meta[property="og:description"]');
    if (ogDescMeta && activeSubtitle) {
      ogDescMeta.setAttribute('content', activeSubtitle);
    }
    const twitterTitleMeta = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitleMeta) {
      twitterTitleMeta.setAttribute('content', document.title);
    }
    const twitterDescMeta = document.querySelector('meta[name="twitter:description"]');
    if (twitterDescMeta && activeSubtitle) {
      twitterDescMeta.setAttribute('content', activeSubtitle);
    }
    const domainClean = (PERSONAL_DOSSIER.domain || 'gmacquart.fr')
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    const pageUrl = `https://${domainClean}${getCleanPathForPage(activePage)}`;
    const ogUrlMeta = document.querySelector('meta[property="og:url"]');
    if (ogUrlMeta) {
      ogUrlMeta.setAttribute('content', pageUrl);
    }
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.setAttribute('href', pageUrl);
    }
  }, [
    activePage,
    adminSettings.pages,
    siteConfig.fullName,
    siteConfig.subheadline,
  ]);

  useEffect(() => {
    if (!isMobileMenuOpen && !isExploreMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsExploreMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        isExploreMenuOpen &&
        exploreMenuRef.current &&
        !exploreMenuRef.current.contains(e.target as Node)
      ) {
        setIsExploreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [isMobileMenuOpen, isExploreMenuOpen]);

  const applyNavOverride = (item: NavItemConfig): NavItemConfig | null => {
    if (!isPublicPageId(item.id)) {
      return item;
    }
    const ov = adminSettings.pages[item.id];
    if (ov?.visible === false) return null;
    return {
      ...item,
      label: ov?.label?.trim() || ov?.navLabel?.trim() || item.label,
      navLabel: ov?.navLabel?.trim() || item.navLabel,
      subtitle: ov?.subtitle?.trim() || item.subtitle,
    };
  };

  const visibleThemeNavItems = THEME_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );
  const visibleExploreNavItems = EXPLORE_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );
  const visiblePageNavItems = PAGE_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );

  const isExploreSectionActive = visibleExploreNavItems.some((item) => item.id === activePage);

  const navigateToPage = (nextPage: PageId) => {
    const resolvedPage: PageId =
      isPublicPageId(nextPage) && adminSettings.pages[nextPage]?.visible === false
        ? 'accueil'
        : nextPage;
    const nextPath = getCleanPathForPage(resolvedPage);
    setActivePage(resolvedPage);
    setIsMobileMenuOpen(false);
    setIsExploreMenuOpen(false);
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== nextPath || window.location.hash)
    ) {
      window.history.pushState(null, '', nextPath);
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleOpenLocalPlaylists = () => {
    if (activePage !== 'creation-media') {
      navigateToPage('creation-media');
      window.setTimeout(() => {
        document
          .getElementById('mediatheque-locale')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 220);
    } else {
      document
        .getElementById('mediatheque-locale')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePlayPlaylistTrack = (
    playlistId: string,
    trackId: string,
    autoPlay = true
  ) => {
    const targetPl = playlists.find((p) => p.id === playlistId) || playlists[0];
    if (!targetPl) return;
    const targetTrack =
      targetPl.tracks.find((t) => t.id === trackId) || targetPl.tracks[0];
    if (!targetTrack) return;

    setActivePlaylistId(targetPl.id);
    setActiveTrackId(targetTrack.id);
    setIsMediaMinimized(false);
    if (targetTrack.kind === 'video-url') {
      setIsMediaDrawerOpen(true);
    }
    setIsMediaPlaying(autoPlay);
    if (autoPlay) {
      setPlayRequestNonce((n) => n + 1);
    }
  };

  const handlePlayMediaTrack = (trackId: string, autoPlay = true) => {
    const ownerPlaylist =
      playlists.find((pl) => pl.tracks.some((t) => t.id === trackId)) ||
      playlists.find((pl) => pl.id === 'pl-atelier-local') ||
      playlists[0];
    if (ownerPlaylist) {
      handlePlayPlaylistTrack(ownerPlaylist.id, trackId, autoPlay);
    }
  };

  const handleToggleMediaPlay = () => {
    const currentPl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
    const currentTrack =
      currentPl?.tracks.find((t) => t.id === activeTrackId) || currentPl?.tracks[0];
    setIsMediaMinimized(false);
    if (
      currentTrack?.kind === 'suno-embed' ||
      currentTrack?.kind === 'youtube-embed'
    ) {
      setIsMediaPlaying((prev) => {
        const next = !prev;
        setPlayRequestNonce((n) => n + 1);
        return next;
      });
      return;
    }
    setIsMediaPlaying((prev) => !prev);
  };

  const handleStepTrack = (delta: 1 | -1) => {
    const currentPl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
    if (!currentPl || currentPl.tracks.length === 0) return;
    const currentIdx = Math.max(
      0,
      currentPl.tracks.findIndex((t) => t.id === activeTrackId)
    );
    const nextIdx =
      (currentIdx + delta + currentPl.tracks.length) % currentPl.tracks.length;
    const nextTrack = currentPl.tracks[nextIdx];
    handlePlayPlaylistTrack(currentPl.id, nextTrack.id, true);
  };

  const handleOpenBottomPlayer = () => {
    setIsMediaMinimized(false);
    setIsMediaDrawerOpen(true);
  };

  const handleCreatePlaylist = (input: {
    title: string;
    description: string;
    tags: string[];
    externalUrl?: string;
  }): string => {
    const newId = `pl-custom-${Date.now()}`;
    const newPlaylist: UnifiedPlaylist = {
      id: newId,
      title: input.title.trim(),
      description:
        input.description.trim() || 'Playlist créée localement dans votre bibliothèque.',
      tags: input.tags.length > 0 ? input.tags : ['personnel', 'local'],
      externalUrl: input.externalUrl?.trim() || undefined,
      isLocalCustom: true,
      createdAt: new Date().toISOString(),
      tracks: [],
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    return newId;
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId || !p.isLocalCustom);
      if (activePlaylistId === playlistId && next[0]) {
        setActivePlaylistId(next[0].id);
        if (next[0].tracks[0]) {
          setActiveTrackId(next[0].tracks[0].id);
        }
      }
      return next;
    });
  };

  const handleUpdatePlaylistTags = (playlistId: string, nextTags: string[]) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === playlistId ? { ...pl, tags: nextTags } : pl))
    );
  };

  const handleAddTrackToPlaylist = (
    playlistId: string,
    track: UnifiedPlaylistTrack
  ) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        return {
          ...pl,
          coverUrl: pl.coverUrl || track.coverUrl,
          tracks: [...pl.tracks, track],
        };
      })
    );
  };

  const collectReferencedLocalMediaKeys = (overrides?: {
    gallery?: GalleryPhotoItem[];
    playlists?: UnifiedPlaylist[];
  }): Set<string> => {
    const refs = new Set<string>();
    const addIfKey = (candidate?: string) => {
      if (candidate && candidate.startsWith(IDB_MEDIA_PREFIX)) refs.add(candidate);
    };
    (overrides?.gallery || galleryItems).forEach((g) => {
      addIfKey(g.localMediaKey);
      addIfKey(g.src);
    });
    workbookItems.forEach((w) => {
      addIfKey(w.localMediaKey);
      addIfKey(w.imageSrc);
    });
    adminSettings.customCards.forEach((c) => {
      addIfKey(c.localMediaKey);
      addIfKey(c.imageSrc);
    });
    Object.values(adminSettings.cardOverrides).forEach((ov) => {
      if (!ov) return;
      addIfKey(ov.localMediaKey);
      addIfKey(ov.imageSrc);
    });
    if (adminSettings.pageLayouts) {
      Object.values(adminSettings.pageLayouts).forEach((blocks) => {
        if (!Array.isArray(blocks)) return;
        blocks.forEach((blk) => {
          if (blk.type === 'hero-explain') {
            addIfKey(blk.localMediaKey);
            addIfKey(blk.imageSrc);
          } else if (blk.type === 'cards-grid') {
            blk.cards.forEach((card) => {
              addIfKey(card.localMediaKey);
              addIfKey(card.imageSrc);
            });
          }
        });
      });
    }
    mediaTracks.forEach((t) => {
      addIfKey(t.localMediaKey);
      addIfKey(t.srcUrl);
    });
    (overrides?.playlists || playlists).forEach((pl) => {
      pl.tracks.forEach((t) => {
        addIfKey(t.localMediaKey);
        addIfKey(t.srcUrl);
      });
    });
    return refs;
  };

  // Safe background cleanup of unreferenced local IndexedDB blobs once public session is settled
  useEffect(() => {
    if (isAdminUnlocked) return;
    const timer = window.setTimeout(() => {
      const referenced = collectReferencedLocalMediaKeys();
      listLocalMediaKeys()
        .then((storedKeys) => {
          for (const key of storedKeys) {
            if (key.startsWith(IDB_MEDIA_PREFIX) && !referenced.has(key)) {
              deleteLocalMediaBlob(key).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminUnlocked]);

  const handleRemoveTrackFromPlaylist = (playlistId: string, trackId: string) => {
    const ownerPl = playlists.find((pl) => pl.id === playlistId);
    const removed = ownerPl?.tracks.find((t) => t.id === trackId);
    const nextPlaylists = playlists.map((pl) =>
      pl.id === playlistId
        ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) }
        : pl
    );
    if (removed?.localMediaKey) {
      const stillReferenced = collectReferencedLocalMediaKeys({ playlists: nextPlaylists });
      if (!stillReferenced.has(removed.localMediaKey)) {
        deleteLocalMediaBlob(removed.localMediaKey).catch(() => {});
      }
    }
    setPlaylists(nextPlaylists);
  };

  const handleAddLocalFilesToPlaylist = async (
    playlistId: string,
    fileList: FileList
  ) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || f.type.startsWith('video/')
    );
    if (files.length === 0) return;

    const targetPlId =
      playlists.some((p) => p.id === playlistId)
        ? playlistId
        : playlists[0]?.id || 'pl-atelier-local';

    const stamp = Date.now();
    const addedMediaTracks: MediaTrack[] = await Promise.all(
      files.map(async (file, idx) => {
        const id = `local-media-${stamp}-${idx}`;
        const isVideo = file.type.startsWith('video/');

        if (adminToken) {
          const uploaded = await uploadAdminMediaFile(
            file,
            isVideo ? 'video' : 'audio',
            adminToken,
            file.name
          );
          if (uploaded.ok && uploaded.url) {
            return {
              id,
              kind: isVideo ? 'video-url' : 'audio-url',
              title: file.name.replace(/\.[^.]+$/, ''),
              categoryLabel: isVideo ? 'Vidéo hébergée' : 'Audio hébergé',
              durationSec: 180,
              description: `Fichier hébergé sur le serveur (${file.name}).`,
              srcUrl: uploaded.url,
              featured: false,
            };
          }
        }

        const localMediaKey = `${IDB_MEDIA_PREFIX}media-${id}`;
        await saveLocalMediaBlob(localMediaKey, file).catch(() => {});
        return {
          id,
          kind: isVideo ? 'video-url' : 'audio-url',
          title: file.name.replace(/\.[^.]+$/, ''),
          categoryLabel: isVideo ? 'Vidéo locale' : 'Audio local',
          durationSec: 180,
          description: `Fichier local chargé depuis votre appareil (${file.name}).`,
          srcUrl: trackBlobUrl(URL.createObjectURL(file)),
          localMediaKey,
          featured: false,
        };
      })
    );

    const addedUnifiedTracks: UnifiedPlaylistTrack[] = addedMediaTracks.map((mt) => ({
      id: mt.id,
      kind: mt.kind === 'video-url' ? 'video-url' : 'audio-url',
      title: mt.title,
      artistOrAlbum: mt.categoryLabel,
      description: mt.description,
      durationSec: mt.durationSec,
      tags: mt.kind === 'video-url' ? ['vidéo', 'local'] : ['audio', 'local'],
      srcUrl: mt.srcUrl,
      localMediaKey: mt.localMediaKey,
      coverUrl: mt.posterSrc,
    }));

    setMediaTracks((prev) => [...addedMediaTracks, ...prev]);
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === targetPlId
          ? { ...pl, tracks: [...addedUnifiedTracks, ...pl.tracks] }
          : pl
      )
    );
    setActivePlaylistId(targetPlId);
    setActiveTrackId(addedUnifiedTracks[0].id);
    setIsMediaMinimized(false);
    if (addedUnifiedTracks[0].kind === 'video-url') {
      setIsMediaDrawerOpen(true);
    }
    setIsMediaPlaying(true);
  };

  const handleAddLocalMediaFromDock = (
    fileList: FileList,
    targetPlaylistId?: string
  ) => {
    handleAddLocalFilesToPlaylist(
      targetPlaylistId || 'pl-atelier-local',
      fileList
    );
  };

  const handleChangeMediaTracks = (nextTracks: MediaTrack[]) => {
    setMediaTracks(nextTracks);
    const localDefaults = buildInitialUnifiedPlaylists(nextTracks)[0];
    if (!localDefaults) return;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === 'pl-atelier-local'
          ? {
              ...pl,
              tracks: localDefaults.tracks,
            }
          : pl
      )
    );
  };

  const handleUnlockAdmin = async (
    passcodeAttempt: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeAttempt }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Code d’accès incorrect.' };
      }
      setAdminToken(data.token);
      if (data.source) setAdminAuthSource(data.source);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur d’authentification.' };
    }
  };

  const handleClaimAdmin = async (
    passcode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Impossible de définir le code d’accès.' };
      }
      setAdminToken(data.token);
      setAdminAuthSource(data.source || 'claimed');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur.' };
    }
  };

  const handleLockAdmin = () => {
    setAdminToken(null);
  };

  const handleChangeAdminPasscode = async (
    nextPasscode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return { ok: false, error: 'Session administrateur expirée.' };
    }
    try {
      const res = await fetch('/api/admin/auth/change-passcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ nextPasscode }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Mise à jour impossible.' };
      }
      if (data.token) setAdminToken(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur.' };
    }
  };

  const readExtendedLocalData = () => {
    const tools = readStoredJson<unknown[] | null>('gm-atelier-outils-utilises-v1', null);
    const checkedNoteIds = readStoredJson<string[]>('gm-atelier-notebook-checks-v1', []);
    const votes = readStoredJson<Record<string, 'like' | 'dislike'>>(
      'gm-atelier-ideabox-votes-v1',
      {}
    );
    const customNotes = readStoredJson<unknown[]>('gm-atelier-notebook-custom-v1', []);
    const customRefs = readStoredJson<unknown[]>('gm-atelier-refs-custom-v1', []);
    const refOverrides = readStoredJson<Record<string, unknown>>('gm-atelier-refs-overrides-v1', {});
    return {
      ...(Array.isArray(tools) ? { tools } : {}),
      ideas: {
        checkedNoteIds: Array.isArray(checkedNoteIds) ? checkedNoteIds : [],
        votes: votes && typeof votes === 'object' ? votes : {},
        customNotes: Array.isArray(customNotes) ? customNotes : [],
      },
      references: {
        custom: Array.isArray(customRefs) ? customRefs : [],
        overrides: refOverrides && typeof refOverrides === 'object' ? refOverrides : {},
      },
    };
  };

  const buildSerializableSitePayload = () => {
    const isEphemeralOrIdb = (u?: string) =>
      Boolean(u && (u.startsWith('blob:') || u.startsWith(IDB_MEDIA_PREFIX)));
    let omittedLocalMedia = 0;

    const cleanCards = adminSettings.customCards.map((c) => {
      if (c.localMediaKey || isEphemeralOrIdb(c.imageSrc)) {
        omittedLocalMedia += 1;
        return { ...c, imageSrc: undefined, localMediaKey: undefined };
      }
      return c;
    });

    const cleanOverrides: AdminSiteSettings['cardOverrides'] = {};
    Object.entries(adminSettings.cardOverrides).forEach(([id, ov]) => {
      if (!ov) return;
      if (ov.localMediaKey || isEphemeralOrIdb(ov.imageSrc)) {
        omittedLocalMedia += 1;
        cleanOverrides[id] = { ...ov, imageSrc: undefined, localMediaKey: undefined };
      } else {
        cleanOverrides[id] = ov;
      }
    });

    const cleanModels3d = adminSettings.models3d.map((m) => {
      if (m.sourceType === 'idb') {
        omittedLocalMedia += 1;
      }
      return m;
    });

    const cleanPageLayouts = adminSettings.pageLayouts
      ? Object.fromEntries(
          Object.entries(adminSettings.pageLayouts).map(([pageKey, blocks]) => [
            pageKey,
            Array.isArray(blocks)
              ? blocks.map((blk) => {
                  if (blk.type === 'hero-explain') {
                    if (blk.localMediaKey || isEphemeralOrIdb(blk.imageSrc)) {
                      omittedLocalMedia += 1;
                      return { ...blk, imageSrc: undefined, localMediaKey: undefined };
                    }
                    return blk;
                  }
                  if (blk.type === 'cards-grid') {
                    return {
                      ...blk,
                      cards: blk.cards.map((card) => {
                        if (card.localMediaKey || isEphemeralOrIdb(card.imageSrc)) {
                          omittedLocalMedia += 1;
                          return { ...card, imageSrc: undefined, localMediaKey: undefined };
                        }
                        return card;
                      }),
                    };
                  }
                  return blk;
                })
              : blocks,
          ])
        )
      : undefined;

    const cleanGallery = galleryItems.filter((g) => {
      if (g.localMediaKey || isEphemeralOrIdb(g.src)) {
        omittedLocalMedia += 1;
        return false;
      }
      return true;
    });

    const cleanWorkbook = workbookItems.map((w) => {
      if (w.localMediaKey || isEphemeralOrIdb(w.imageSrc)) {
        omittedLocalMedia += 1;
        return { ...w, imageSrc: undefined, localMediaKey: undefined };
      }
      return w;
    });

    const cleanTracks = mediaTracks.filter((t) => {
      if (t.localMediaKey || isEphemeralOrIdb(t.srcUrl)) {
        omittedLocalMedia += 1;
        return false;
      }
      return true;
    });

    const cleanPlaylists = playlists.map((pl) => ({
      ...pl,
      tracks: pl.tracks.filter((t) => {
        if (t.localMediaKey || isEphemeralOrIdb(t.srcUrl)) {
          omittedLocalMedia += 1;
          return false;
        }
        return true;
      }),
    }));

    const extended = readExtendedLocalData();
    const payload = {
      siteConfig,
      adminSettings: {
        ...adminSettings,
        customCards: cleanCards,
        cardOverrides: cleanOverrides,
        models3d: cleanModels3d,
        pageLayouts: cleanPageLayouts,
      },
      galleryItems: cleanGallery,
      workbookItems: cleanWorkbook,
      mediaTracks: cleanTracks,
      playlists: cleanPlaylists,
      ...extended,
    };

    return { payload, omittedLocalMedia };
  };

  const applySerializedSitePayload = (parsedRaw: unknown): boolean => {
    try {
      const parsed = parsedRaw as {
        siteConfig?: SiteContentConfig;
        adminSettings?: AdminSiteSettings;
        galleryItems?: GalleryPhotoItem[];
        workbookItems?: WorkbookItem[];
        mediaTracks?: MediaTrack[];
        playlists?: UnifiedPlaylist[];
        tools?: Array<Record<string, unknown>>;
        ideas?: {
          checkedNoteIds?: string[];
          votes?: Record<string, 'like' | 'dislike'>;
          customNotes?: unknown[];
        };
        references?: {
          custom?: Array<Record<string, unknown>>;
          overrides?: Record<string, Record<string, unknown>>;
        };
      };
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;

      if (parsed.siteConfig && typeof parsed.siteConfig.headline === 'string') {
        setSiteConfig({
          ...INITIAL_SITE_CONFIG,
          ...parsed.siteConfig,
          bench: {
            ...INITIAL_SITE_CONFIG.bench,
            ...(parsed.siteConfig.bench || {}),
          },
        });
      }

      if (parsed.adminSettings && typeof parsed.adminSettings === 'object') {
        const imp = parsed.adminSettings;
        const sanitizeCard = <T extends { imageSrc?: string; externalUrl?: string }>(c: T): T => ({
          ...c,
          ...(c.imageSrc !== undefined ? { imageSrc: sanitizeImageSrc(c.imageSrc) } : {}),
          ...(c.externalUrl !== undefined ? { externalUrl: sanitizeExternalUrl(c.externalUrl) } : {}),
        });

        const safeOverrides: AdminSiteSettings['cardOverrides'] = {};
        if (imp.cardOverrides && typeof imp.cardOverrides === 'object') {
          Object.entries(imp.cardOverrides).forEach(([id, ov]) => {
            if (!ov || typeof ov !== 'object') return;
            safeOverrides[id] = sanitizeCard(ov);
          });
        }

        const safeLayouts: AdminSiteSettings['pageLayouts'] = {};
        if (imp.pageLayouts && typeof imp.pageLayouts === 'object') {
          Object.entries(imp.pageLayouts).forEach(([pageKey, blocks]) => {
            if (!Array.isArray(blocks)) return;
            safeLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
              if (blk.type === 'hero-explain') {
                return {
                  ...blk,
                  imageSrc: blk.imageSrc ? sanitizeImageSrc(blk.imageSrc) : undefined,
                };
              }
              if (blk.type === 'cards-grid') {
                return {
                  ...blk,
                  cards: Array.isArray(blk.cards) ? blk.cards.map(sanitizeCard) : [],
                };
              }
              if (blk.type === 'cta-banner') {
                return {
                  ...blk,
                  actions: Array.isArray(blk.actions)
                    ? blk.actions.map((act) => ({
                        ...act,
                        externalUrl: act.externalUrl
                          ? sanitizeExternalUrl(act.externalUrl)
                          : undefined,
                      }))
                    : [],
                };
              }
              return blk;
            });
          });
        }

        const safeModels3d = Array.isArray(imp.models3d)
          ? imp.models3d.map((m) => ({
              ...m,
              url: m.url ? sanitizeExternalUrl(m.url) : undefined,
            }))
          : [];

        setAdminSettings({
          ...INITIAL_ADMIN_SITE_SETTINGS,
          ...imp,
          pages: imp.pages || {},
          ui: {
            ...INITIAL_ADMIN_SITE_SETTINGS.ui,
            ...(imp.ui || {}),
          },
          customCards: Array.isArray(imp.customCards) ? imp.customCards.map(sanitizeCard) : [],
          cardOverrides: safeOverrides,
          deletedDefaultCardIds: Array.isArray(imp.deletedDefaultCardIds)
            ? imp.deletedDefaultCardIds
            : [],
          models3d:
            safeModels3d.length > 0 ? safeModels3d : INITIAL_ADMIN_SITE_SETTINGS.models3d,
          pageLayouts: safeLayouts,
        });
      }

      if (Array.isArray(parsed.galleryItems) && parsed.galleryItems.length > 0) {
        setGalleryItems(
          parsed.galleryItems.map((g) => ({
            ...g,
            src: sanitizeImageSrc(normalizeAssetUrl(g.src)),
          }))
        );
      }

      if (Array.isArray(parsed.workbookItems) && parsed.workbookItems.length > 0) {
        setWorkbookItems(
          parsed.workbookItems
            .filter((item) => !item.id.startsWith('wb-the-steady'))
            .map((item) => ({
              ...item,
              imageSrc: sanitizeImageSrc(normalizeAssetUrl(item.imageSrc)),
            }))
        );
      }

      let nextTracksForPlaylists = mediaTracks;
      if (Array.isArray(parsed.mediaTracks)) {
        const cleanedTracks = parsed.mediaTracks
          .filter(
            (t) =>
              !LEGACY_SYNTH_IDS.has(t.id) &&
              !t.id.startsWith('media-steady') &&
              t.kind !== 'audio-synth'
          )
          .map((t) => ({
            ...t,
            srcUrl: t.srcUrl ? sanitizeExternalUrl(t.srcUrl) : undefined,
            posterSrc: t.posterSrc ? sanitizeImageSrc(t.posterSrc) : undefined,
          }));
        nextTracksForPlaylists = cleanedTracks;
        setMediaTracks(cleanedTracks);
      }

      if (Array.isArray(parsed.playlists) && parsed.playlists.length > 0) {
        const sanitizedPls = parsed.playlists.map((pl) => ({
          ...pl,
          coverUrl: pl.coverUrl ? sanitizeImageSrc(pl.coverUrl) : undefined,
          externalUrl: pl.externalUrl ? sanitizeExternalUrl(pl.externalUrl) : undefined,
          tracks: Array.isArray(pl.tracks)
            ? pl.tracks.map((tr) => ({
                ...tr,
                srcUrl: tr.srcUrl ? sanitizeExternalUrl(tr.srcUrl) : undefined,
                embedUrl: tr.embedUrl ? sanitizeEmbedUrl(tr.embedUrl) : undefined,
                externalUrl: tr.externalUrl ? sanitizeExternalUrl(tr.externalUrl) : undefined,
                coverUrl: tr.coverUrl ? sanitizeImageSrc(tr.coverUrl) : undefined,
              }))
            : [],
        }));
        setPlaylists(
          mergeStoredPlaylistsWithDefaults(
            sanitizedPls,
            buildInitialUnifiedPlaylists(nextTracksForPlaylists)
          )
        );
      }

      // Unified extended sections (Tools, Ideas, References, Audit Markdown)
      try {
        if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
          const cleanTools = parsed.tools.map((t) => ({
            ...t,
            ...(typeof t.url === 'string' ? { url: sanitizeExternalUrl(t.url) } : {}),
          }));
          window.localStorage.setItem('gm-atelier-outils-utilises-v1', JSON.stringify(cleanTools));
        }
        if (parsed.ideas && typeof parsed.ideas === 'object') {
          if (Array.isArray(parsed.ideas.checkedNoteIds)) {
            window.localStorage.setItem(
              'gm-atelier-notebook-checks-v1',
              JSON.stringify(parsed.ideas.checkedNoteIds)
            );
          }
          if (parsed.ideas.votes && typeof parsed.ideas.votes === 'object') {
            window.localStorage.setItem(
              'gm-atelier-ideabox-votes-v1',
              JSON.stringify(parsed.ideas.votes)
            );
          }
          if (Array.isArray(parsed.ideas.customNotes)) {
            window.localStorage.setItem(
              'gm-atelier-notebook-custom-v1',
              JSON.stringify(parsed.ideas.customNotes)
            );
          }
        }
        if (parsed.references && typeof parsed.references === 'object') {
          if (Array.isArray(parsed.references.custom)) {
            const cleanCustomRefs = parsed.references.custom.map((r) => ({
              ...r,
              ...(typeof r.linkHref === 'string'
                ? { linkHref: sanitizeExternalUrl(r.linkHref) }
                : {}),
            }));
            window.localStorage.setItem(
              'gm-atelier-refs-custom-v1',
              JSON.stringify(cleanCustomRefs)
            );
          }
          if (parsed.references.overrides && typeof parsed.references.overrides === 'object') {
            const cleanRefOv: Record<string, Record<string, unknown>> = {};
            Object.entries(parsed.references.overrides).forEach(([k, v]) => {
              if (!v || typeof v !== 'object') return;
              cleanRefOv[k] = {
                ...v,
                ...(typeof v.linkHref === 'string'
                  ? { linkHref: sanitizeExternalUrl(v.linkHref) }
                  : {}),
              };
            });
            window.localStorage.setItem(
              'gm-atelier-refs-overrides-v1',
              JSON.stringify(cleanRefOv)
            );
          }
        }
        window.dispatchEvent(new CustomEvent('gm-atelier-storage-sync'));
      } catch {
        // Ignore extended localStorage restore failure
      }

      return true;
    } catch {
      return false;
    }
  };

  // Load published site configuration from server on initial startup
  useEffect(() => {
    let cancelled = false;
    const loadServerState = async () => {
      try {
        const res = await fetch('/api/site-state');
        if (!res.ok) return;
        const data = (await res.json()) as {
          state?: (Record<string, unknown> & { version?: number; updatedAt?: string }) | null;
          version?: number;
        };
        if (typeof data?.version === 'number') {
          serverVersionRef.current = data.version;
        } else if (typeof data?.state?.version === 'number') {
          serverVersionRef.current = data.state.version;
        }
        if (!cancelled && data?.state && typeof data.state === 'object') {
          applySerializedSitePayload(data.state);
          if (typeof data.state.updatedAt === 'string') {
            setServerSyncAt(data.state.updatedAt);
          }
          setServerSyncStatus('saved');
        }
      } catch {
        // Offline or unreachable server — keep localStorage defaults
      } finally {
        if (!cancelled) {
          window.setTimeout(() => {
            isHydratingServerRef.current = false;
          }, 50);
        }
      }
    };
    loadServerState().catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncSiteStateToServer = async (force = false): Promise<boolean> => {
    if (!adminToken) return false;
    const { payload } = buildSerializableSitePayload();
    const serialized = JSON.stringify(payload);
    if (!force && serialized === lastSyncedHashRef.current) {
      setHasPendingServerChanges(false);
      return true;
    }
    setServerSyncStatus('saving');
    try {
      const requestBody = JSON.stringify({
        ...payload,
        ...(serverVersionRef.current !== null
          ? { expectedVersion: serverVersionRef.current }
          : {}),
      });
      const res = await fetch('/api/admin/site-state', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: requestBody,
      });
      if (res.status === 409) {
        const conflictData = (await res.json().catch(() => ({}))) as {
          version?: number;
        };
        if (typeof conflictData.version === 'number') {
          serverVersionRef.current = conflictData.version;
        }
        setServerSyncStatus('error');
        return false;
      }
      if (!res.ok) {
        setServerSyncStatus('error');
        return false;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        version?: number;
        updatedAt?: string;
      };
      if (typeof data.version === 'number') {
        serverVersionRef.current = data.version;
      }
      lastSyncedHashRef.current = serialized;
      if (data.updatedAt) setServerSyncAt(data.updatedAt);
      setHasPendingServerChanges(false);
      setServerSyncStatus('saved');
      return true;
    } catch {
      setServerSyncStatus('error');
      return false;
    }
  };

  // Track pending edits and debounce automatic publication when autoPublishToServer is enabled
  useEffect(() => {
    if (!isAdminUnlocked || !adminToken || isHydratingServerRef.current) return;
    const { payload } = buildSerializableSitePayload();
    const currentHash = JSON.stringify(payload);
    if (!lastSyncedHashRef.current && serverSyncStatus === 'saved') {
      lastSyncedHashRef.current = currentHash;
      setHasPendingServerChanges(false);
      return;
    }
    const dirty = currentHash !== lastSyncedHashRef.current;
    setHasPendingServerChanges(dirty);

    if (!autoPublishToServer || !dirty) return;
    const timer = window.setTimeout(() => {
      syncSiteStateToServer(false).catch(() => {});
    }, 850);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    autoPublishToServer,
    isAdminUnlocked,
    adminToken,
    serverSyncStatus,
    siteConfig,
    adminSettings,
    galleryItems,
    workbookItems,
    mediaTracks,
    playlists,
    localChangeTick,
  ]);

  const handleExportBackupJson = (): { omittedLocalMedia: number } => {
    const { payload, omittedLocalMedia } = buildSerializableSitePayload();
    const exportObj = {
      exportedAt: new Date().toISOString(),
      ...payload,
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atelier-gm-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { omittedLocalMedia };
  };

  const handleImportBackupJson = (rawText: string): boolean => {
    try {
      const parsed = JSON.parse(rawText);
      const ok = applySerializedSitePayload(parsed);
      if (ok && adminToken) {
        window.setTimeout(() => {
          syncSiteStateToServer(true).catch(() => {});
        }, 120);
      }
      return ok;
    } catch {
      return false;
    }
  };

  const handleResetAllStudioData = () => {
    createdBlobUrlsRef.current.forEach((u) => revokeBlobUrlSafe(u));
    createdBlobUrlsRef.current.clear();

    setSiteConfig(INITIAL_SITE_CONFIG);
    setAdminSettings(INITIAL_ADMIN_SITE_SETTINGS);
    setGalleryItems(INITIAL_GALLERY_ITEMS);
    setWorkbookItems(INITIAL_WORKBOOK_ITEMS);
    setMediaTracks(INITIAL_MEDIA_TRACKS);
    const resetPlaylists = buildInitialUnifiedPlaylists(INITIAL_MEDIA_TRACKS);
    setPlaylists(resetPlaylists);
    setActivePlaylistId(resetPlaylists[0]?.id || 'pl-suno-histoire');
    setActiveTrackId(resetPlaylists[0]?.tracks[0]?.id || '');

    try {
      [
        'gm-atelier-outils-utilises-v1',
        'gm-atelier-notebook-checks-v1',
        'gm-atelier-ideabox-votes-v1',
        'gm-atelier-notebook-custom-v1',
        'gm-atelier-refs-custom-v1',
        'gm-atelier-refs-overrides-v1',
      ].forEach((k) => window.localStorage.removeItem(k));
      window.dispatchEvent(new CustomEvent('gm-atelier-storage-sync'));
    } catch {
      // Ignore storage error
    }

    if (adminToken) {
      fetch('/api/admin/site-state', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
        .then(() => {
          serverVersionRef.current = 0;
          lastSyncedHashRef.current = '';
          setServerSyncAt(null);
          setServerSyncStatus('idle');
        })
        .catch(() => {});
      fetch('/api/admin/ideabox', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }

    clearLocal3DFiles().catch(() => {});
    clearLocalMediaBlobs().catch(() => {});
  };

  const handleAddGalleryPhoto = async (
    fileList: FileList,
    category: GalleryCategory,
    targetSlotId?: string
  ) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const categoryMeta: Record<
      GalleryCategory,
      { label: string; color: GalleryPhotoItem['accentColor'] }
    > = {
      'visites-monuments-nature': { label: 'Visites, Monuments & Nature', color: 'blue' },
      'bricolage-jardin': {
        label: 'Bricolage, Couture, Modélisme & Jardinage',
        color: 'emerald',
      },
      'cuisine-gastronomie': { label: 'Cuisine & Gastronomie', color: 'rose' },
      'tech-ia-visuel': { label: 'Tech, IA & Clins d’œil visuels', color: 'amber' },
    };

    if (targetSlotId && files[0]) {
      const optimized = await optimizeLocalImageFile(files[0]);
      let nextSrc: string | undefined;
      let nextKey: string | undefined;

      if (adminToken) {
        const uploaded = await uploadAdminMediaFile(optimized, 'image', adminToken, files[0].name);
        if (uploaded.ok && uploaded.url) {
          nextSrc = uploaded.url;
        }
      }

      if (!nextSrc) {
        nextKey = `${IDB_MEDIA_PREFIX}photo-${targetSlotId}-${Date.now()}`;
        await saveLocalMediaBlob(nextKey, optimized).catch(() => {});
        nextSrc = trackBlobUrl(URL.createObjectURL(optimized));
      }

      const oldKey = galleryItems.find((item) => item.id === targetSlotId)?.localMediaKey;
      const nextGallery = galleryItems.map((item) => {
        if (item.id !== targetSlotId) return item;
        revokeTrackedBlobUrl(item.src);
        return {
          ...item,
          src: nextSrc!,
          localMediaKey: nextKey,
          caption: nextKey
            ? `Aperçu local optimisé enregistré (${files[0].name})`
            : `Photo hébergée sur le serveur (${files[0].name})`,
        };
      });
      if (oldKey && oldKey !== nextKey) {
        const refs = collectReferencedLocalMediaKeys({ gallery: nextGallery });
        if (!refs.has(oldKey)) {
          deleteLocalMediaBlob(oldKey).catch(() => {});
        }
      }
      setGalleryItems(nextGallery);
      return;
    }

    const stamp = Date.now();
    const optimizedList = await Promise.all(
      files.map((file) => optimizeLocalImageFile(file))
    );
    const newEntries: GalleryPhotoItem[] = await Promise.all(
      files.map(async (file, idx) => {
        const id = `local-${stamp}-${idx}`;
        const blob = optimizedList[idx] || file;

        if (adminToken) {
          const uploaded = await uploadAdminMediaFile(blob, 'image', adminToken, file.name);
          if (uploaded.ok && uploaded.url) {
            return {
              id,
              category,
              categoryLabel: categoryMeta[category].label,
              title: file.name.replace(/\.[^.]+$/, ''),
              caption: 'Photo hébergée sur le serveur de l’atelier',
              src: uploaded.url,
              accentColor: categoryMeta[category].color,
            };
          }
        }

        const localMediaKey = `${IDB_MEDIA_PREFIX}photo-${id}`;
        await saveLocalMediaBlob(localMediaKey, blob).catch(() => {});
        return {
          id,
          category,
          categoryLabel: categoryMeta[category].label,
          title: file.name.replace(/\.[^.]+$/, ''),
          caption: 'Photo locale optimisée enregistrée dans le navigateur',
          src: trackBlobUrl(URL.createObjectURL(blob)),
          localMediaKey,
          accentColor: categoryMeta[category].color,
        };
      })
    );

    setGalleryItems((prev) => [...newEntries, ...prev]);
  };

  return (
    <div id="top" className="relative min-h-screen bg-atelier-sage text-[#142822] flex flex-col">
      {/* Reading progress rail */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none bg-[#163029]/10"
      >
        <div
          className="h-full w-full origin-left bg-gradient-to-r from-[#34D399] via-[#D4A373] to-[#0284C7] transition-transform duration-100"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Subtle pastel mint & sky ambient depth */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="animate-atelier-glow absolute -top-28 right-[8%] w-[30rem] h-[30rem] rounded-full bg-[#7DD3FC]/25 blur-3xl" />
        <div className="animate-atelier-glow absolute bottom-[-8rem] left-[6%] w-[28rem] h-[28rem] rounded-full bg-[#86EFAC]/25 blur-3xl" />
      </div>

      {/* Clean Sticky Top Bar (3 zones on desktop, burger menu on mobile/tablet) */}
      <header className="sticky top-0 z-40 border-b border-[#163029]/12 bg-[#F4FAF6]/94 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-3">
          <a
            href="/"
            aria-label={`Accueil — ${effectiveDossier.fullName}`}
            onClick={(e) => {
              e.preventDefault();
              navigateToPage('accueil');
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0 min-h-[44px] py-1 group"
          >
            <img
              src={BRAND_LOGO_SRC}
              alt={`Logo ${effectiveDossier.fullName}`}
              width={64}
              height={64}
              referrerPolicy="no-referrer"
              decoding="async"
              className="h-12 sm:h-14 md:h-16 w-auto block transition-transform duration-200 group-hover:scale-105"
            />
          </a>

          <nav
            aria-label="Navigation principale par thèmes"
            className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-[12px] xl:text-[13px] font-medium text-[#345448] min-w-0"
          >
            {visibleThemeNavItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={getCleanPathForPage(item.id)}
                  title={`${item.label} — ${item.subtitle}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPage(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center px-0.5 transition-all duration-150 hover:scale-[1.03] ${
                    isActive
                      ? 'text-[#0369A1] font-semibold underline underline-offset-8 decoration-2 decoration-[#0284C7]'
                      : 'hover:text-[#122922] hover:underline underline-offset-8 decoration-[#163029]/30'
                  }`}
                >
                  {item.navLabel}
                </a>
              );
            })}

            {/* Explorer Dropdown (Vues transversales en français clair : Créations, Photos, Idées, Références) */}
            {visibleExploreNavItems.length > 0 && (
              <div ref={exploreMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsExploreMenuOpen((prev) => !prev)}
                  aria-expanded={isExploreMenuOpen}
                  aria-haspopup="menu"
                  className={`whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border transition-all duration-150 ${
                    isExploreSectionActive || isExploreMenuOpen
                      ? 'bg-[#E0F2FE] border-[#0284C7]/45 text-[#0369A1] font-semibold'
                      : 'border-[#163029]/12 bg-[#EAF4EE]/80 text-[#26463B] hover:border-[#0284C7]/40 hover:text-[#122922]'
                  }`}
                >
                  <span>
                    {isExploreSectionActive
                      ? visibleExploreNavItems.find((i) => i.id === activePage)?.navLabel ||
                        'Explorer'
                      : 'Explorer'}
                  </span>
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isExploreMenuOpen ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {isExploreMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Vues transversales"
                    className="absolute right-0 mt-2 w-72 rounded-2xl atelier-card border border-[#163029]/15 bg-[#F7FCF9]/98 backdrop-blur-xl shadow-xl p-2 space-y-1 z-50 animate-kiosk-fade"
                  >
                    <p className="px-2.5 pt-1 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#3D5E52]">
                      Vues transversales
                    </p>
                    {visibleExploreNavItems.map((item) => {
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => navigateToPage(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-[#E0F2FE] text-[#0369A1]'
                              : 'text-[#122922] hover:bg-[#E2EFE6]/80'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-semibold leading-tight">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#3D5E52] truncate mt-0.5">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="font-mono text-xs text-[#0369A1] shrink-0" aria-hidden="true">
                            →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <GlobalSiteSearch
              pages={visiblePageNavItems}
              playlists={playlists}
              galleryItems={galleryItems.filter((g) => !g.hidden)}
              workbookItems={workbookItems.filter((w) => !w.hidden)}
              adminSettings={adminSettings}
              onNavigatePage={navigateToPage}
              onPlayPlaylistTrack={(playlistId, trackId) =>
                handlePlayPlaylistTrack(playlistId, trackId, true)
              }
            />
            {adminSettings.pages.contact?.visible !== false && (
              <button
                type="button"
                onClick={() => navigateToPage('contact')}
                aria-current={activePage === 'contact' ? 'page' : undefined}
                className={`hidden lg:inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-xs xl:text-sm font-semibold rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
                  activePage === 'contact'
                    ? 'bg-[#0369A1] text-white shadow-xs'
                    : 'bg-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]'
                }`}
              >
                {adminSettings.pages.contact?.navLabel || 'Contact'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-burger-menu"
              aria-label={isMobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu des pages'}
              className="lg:hidden inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#163029]/15 bg-[#E6F1EA] text-xs font-semibold text-[#122922] hover:border-[#0284C7]/50 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              {isMobileMenuOpen ? (
                <svg
                  className="w-4 h-4 text-[#0369A1]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4 text-[#122922]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
              <span>{isMobileMenuOpen ? 'Fermer' : 'Menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Burger Menu Drawer (2 clear groups: Par grand thème + Vues complètes & atelier) */}
      {isMobileMenuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsMobileMenuOpen(false)}
            className="lg:hidden fixed inset-0 z-30 bg-[#0C1D18]/35 backdrop-blur-xs"
          />
          <nav
            id="mobile-burger-menu"
            aria-label="Menu mobile des pages"
            className="lg:hidden fixed top-16 md:top-20 left-0 right-0 z-40 border-b border-[#163029]/15 bg-[#F4FAF6]/98 backdrop-blur-xl shadow-2xl px-4 py-4 max-h-[calc(100dvh-5rem)] overflow-y-auto animate-kiosk-fade"
          >
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-semibold text-[#1E5643] px-1">
                  Par grand thème
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ...(visiblePageNavItems.some((p) => p.id === 'accueil')
                      ? [visiblePageNavItems.find((p) => p.id === 'accueil')!]
                      : []),
                    ...visibleThemeNavItems,
                  ].map((item) => {
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateToPage(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-h-[52px] w-full text-left px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[#E0F2FE] border-[#0284C7]/50 text-[#0369A1] shadow-xs'
                            : 'atelier-card border-[#163029]/12 text-[#122922] hover:border-[#0284C7]/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#3D5E52] truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        <span className="font-mono text-xs shrink-0 text-[#0369A1]" aria-hidden="true">
                          →
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#163029]/10">
                <p className="font-mono text-[11px] font-semibold text-[#8A562C] px-1">
                  Vues complètes &amp; atelier
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ...visibleExploreNavItems,
                    ...(visiblePageNavItems.some((p) => p.id === 'contact')
                      ? [visiblePageNavItems.find((p) => p.id === 'contact')!]
                      : []),
                  ].map((item) => {
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateToPage(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-h-[52px] w-full text-left px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[#E0F2FE] border-[#0284C7]/50 text-[#0369A1] shadow-xs'
                            : 'atelier-card border-[#163029]/12 text-[#122922] hover:border-[#0284C7]/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#3D5E52] truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        <span className="font-mono text-xs shrink-0 text-[#0369A1]" aria-hidden="true">
                          →
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => navigateToPage('admin')}
                    aria-current={activePage === 'admin' ? 'page' : undefined}
                    className="sm:col-span-2 min-h-[48px] w-full text-left px-4 py-2.5 rounded-2xl atelier-wood border border-[#B47846]/30 text-[#23170E] flex items-center justify-between gap-3"
                  >
                    <span className="font-display text-sm font-semibold">
                      Atelier Admin (textes, créations &amp; pages)
                    </span>
                    <span className="font-mono text-xs text-[#8A562C]" aria-hidden="true">
                      →
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </nav>
        </>
      )}

      {/* Subtle top-docked 'Remonter' cue when scrolled down on longer views */}
      {scrollY >= 260 && (
        <div className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Remonter en haut de la page"
            className="pointer-events-auto inline-flex items-center gap-1.5 h-7 px-3 rounded-b-xl border border-t-0 border-[#163029]/15 bg-[#F4FAF6]/92 backdrop-blur-md text-[11px] sm:text-xs font-medium text-[#2E4D41] hover:text-[#0369A1] hover:bg-white shadow-sm transition-colors whitespace-nowrap"
          >
            <svg
              className="w-3.5 h-3.5 text-[#0369A1]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m18 15-6-6-6 6" />
            </svg>
            <span>Haut de page</span>
          </button>
        </div>
      )}

      {/* Active Page Content */}
      <main className="relative z-10 flex-1 w-full">
        <AppErrorBoundary resetKey={activePage} onResetHome={() => navigateToPage('accueil')}>
          <PersonalSitePreview
            dossier={effectiveDossier}
            siteConfig={siteConfig}
            onUpdateSiteConfig={setSiteConfig}
            adminSettings={adminSettings}
            onUpdateAdminSettings={setAdminSettings}
            logoSrc={BRAND_LOGO_SRC}
            primaryPhotoSrc={PRIMARY_PHOTO_SRC}
            secondaryPhotoSrc={SECONDARY_PHOTO_SRC}
            galleryItems={galleryItems}
            onChangeGalleryItems={setGalleryItems}
            workbookItems={workbookItems}
            onChangeWorkbookItems={setWorkbookItems}
            mediaTracks={mediaTracks}
            onChangeMediaTracks={handleChangeMediaTracks}
            onPlayMedia={handlePlayMediaTrack}
            playlists={playlists}
            onChangePlaylists={setPlaylists}
            activePlaylistId={activePlaylistId}
            activeTrackId={activeTrackId}
            isMediaPlaying={isMediaPlaying}
            onPlayPlaylistTrack={handlePlayPlaylistTrack}
            onToggleMediaPlay={handleToggleMediaPlay}
            onStepTrack={handleStepTrack}
            onOpenBottomPlayer={handleOpenBottomPlayer}
            onOpenLocalPlaylists={handleOpenLocalPlaylists}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onUpdatePlaylistTags={handleUpdatePlaylistTags}
            onAddTrackToPlaylist={handleAddTrackToPlaylist}
            onAddLocalFilesToPlaylist={handleAddLocalFilesToPlaylist}
            onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
            adminAuthSource={adminAuthSource}
            adminToken={adminToken}
            isAdminUnlocked={isAdminUnlocked}
            onUnlockAdmin={handleUnlockAdmin}
            onClaimAdmin={handleClaimAdmin}
            onLockAdmin={handleLockAdmin}
            onChangeAdminPin={handleChangeAdminPasscode}
            onExportBackupJson={handleExportBackupJson}
            onImportBackupJson={handleImportBackupJson}
            onResetAllStudioData={handleResetAllStudioData}
            serverSyncStatus={serverSyncStatus}
            serverSyncAt={serverSyncAt}
            onSyncServerNow={() => syncSiteStateToServer(true)}
            autoPublishToServer={autoPublishToServer}
            hasPendingServerChanges={hasPendingServerChanges}
            onToggleAutoPublish={() => setAutoPublishToServer((v) => !v)}
            activePage={activePage}
            pages={visiblePageNavItems.length > 0 ? visiblePageNavItems : PAGE_NAV_ITEMS}
            onNavigatePage={navigateToPage}
            onAddGalleryPhoto={handleAddGalleryPhoto}
          />
        </AppErrorBoundary>
      </main>

      <footer className="relative z-10 border-t border-[#163029]/12 bg-[#E3EFE7]/90 pt-8 pb-20 sm:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#345448] text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <img
              src={BRAND_LOGO_SRC}
              alt={`Logo ${effectiveDossier.fullName}`}
              width={36}
              height={36}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="h-9 w-auto block shrink-0"
            />
            <span>
              © {new Date().getFullYear()} {effectiveDossier.fullName} ·{' '}
              {adminSettings.ui.footerSignature?.trim() ||
                `${effectiveDossier.publicRole} · ${effectiveDossier.domain}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/mentions-legales"
              onClick={(e) => {
                e.preventDefault();
                navigateToPage('mentions-legales');
              }}
              className="min-h-[44px] sm:min-h-[40px] px-2 font-medium text-[#2E4D41] hover:text-[#122922] hover:underline transition-colors inline-flex items-center"
            >
              Mentions légales
            </a>
            <span aria-hidden="true" className="text-[#163029]/25">
              ·
            </span>
            <a
              href="/confidentialite"
              onClick={(e) => {
                e.preventDefault();
                navigateToPage('confidentialite');
              }}
              className="min-h-[44px] sm:min-h-[40px] px-2 font-medium text-[#2E4D41] hover:text-[#122922] hover:underline transition-colors inline-flex items-center"
            >
              Confidentialité
            </a>
            <span aria-hidden="true" className="text-[#163029]/25">
              ·
            </span>
            <button
              type="button"
              onClick={() => navigateToPage('admin')}
              className="min-h-[44px] sm:min-h-[40px] px-2.5 font-mono text-xs text-[#8A562C] hover:text-[#23170E] hover:underline transition-colors inline-flex items-center"
            >
              Atelier Admin
            </button>
            {adminSettings.pages.contact?.visible !== false && (
              <>
                <span aria-hidden="true" className="text-[#163029]/25">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => navigateToPage('contact')}
                  className="min-h-[44px] sm:min-h-[40px] px-2 font-medium text-[#0369A1] hover:text-[#122922] transition-colors inline-flex items-center"
                >
                  {adminSettings.pages.contact?.navLabel || 'Contact'}
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {/* Persistent Bottom Multimedia Dock (Toutes les playlists locales + Suno) */}
      {adminSettings.ui.showFloatingPlayer && (
        <Suspense fallback={null}>
          <MultimediaDock
            playlists={playlists}
            activePlaylistId={activePlaylistId}
            activeTrackId={activeTrackId}
            isPlaying={isMediaPlaying}
            playRequestNonce={playRequestNonce}
            isDrawerOpen={isMediaDrawerOpen}
            isMinimized={isMediaMinimized}
            onSelectTrack={(playlistId, trackId, autoPlay = true) =>
              handlePlayPlaylistTrack(playlistId, trackId, autoPlay)
            }
            onTogglePlay={handleToggleMediaPlay}
            onNext={() => handleStepTrack(1)}
            onPrev={() => handleStepTrack(-1)}
            onToggleDrawer={() => setIsMediaDrawerOpen((prev) => !prev)}
            onToggleMinimize={() => {
              setIsMediaDrawerOpen(false);
              setIsMediaMinimized((prev) => !prev);
            }}
            onAddLocalMedia={handleAddLocalMediaFromDock}
            onOpenAlbumPage={() => {
              setIsMediaDrawerOpen(false);
              handleOpenLocalPlaylists();
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
