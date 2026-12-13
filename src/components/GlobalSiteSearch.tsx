import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GalleryPhotoItem, WorkbookItem } from '../types';
import type { PageId } from '../data/navigationConfig';
import {
  UnifiedPlaylist,
  flattenAllTracks,
  normalizeSearchText,
} from '../data/playlistLibrary';
import {
  AdminSiteSettings,
  DEFAULT_CREATION_MEDIA_HOME_BANNER,
  DEFAULT_HOME_THEME_CARDS,
  DEFAULT_MEDIA_DISCIPLINE_CARDS,
  resolveManagedCard,
} from '../data/adminBackofficeStore';
import type { PageBlock } from '../data/pageBlocksStore';

export interface SiteSearchPageItem {
  id: PageId;
  label: string;
  subtitle: string;
}

interface GlobalSiteSearchProps {
  pages: SiteSearchPageItem[];
  playlists: UnifiedPlaylist[];
  galleryItems: GalleryPhotoItem[];
  workbookItems: WorkbookItem[];
  adminSettings?: AdminSiteSettings;
  onNavigatePage: (page: PageId) => void;
  onPlayPlaylistTrack: (playlistId: string, trackId: string) => void;
}

type SearchCategory = 'tous' | 'pages' | 'musique' | 'photos' | 'creations' | 'outils';

interface SearchToolEntry {
  name: string;
  category: string;
  keywords: string;
  page: PageId;
}

interface StoredToolSnapshot {
  name?: string;
  kind?: string;
  usage?: string;
  why?: string;
}

interface StoredReferenceSnapshot {
  title?: string;
  type?: string;
  authorOrSource?: string;
  note?: string;
}

const SITE_TOOL_ENTRIES: SearchToolEntry[] = [
  {
    name: 'FreeCAD & Impression 3D',
    category: 'CAO & Atelier',
    keywords: 'freecad cao 3d impression petg pla pieces modelisme',
    page: 'outils',
  },
  {
    name: 'Seamly2D / SeamlyMe',
    category: 'Patronage & Couture',
    keywords: 'seamly2d couture patron parametrique machine mecanique tablier',
    page: 'outils',
  },
  {
    name: 'Debian Linux & PC « zombis »',
    category: 'Système libre & Réemploi',
    keywords: 'linux debian docker serveur pc zombie informatique reseau depannage',
    page: 'tech-ia',
  },
  {
    name: 'Ollama & IA locale',
    category: 'IA hors ligne',
    keywords: 'ollama ia locale intelligence artificielle cerveau secondaire markdown',
    page: 'tech-ia',
  },
  {
    name: 'Suno & Création musicale',
    category: 'Musique & Albums',
    keywords: 'suno musique album playlist chanson audio composition',
    page: 'creation-media',
  },
  {
    name: 'Lecteur d’objets 3D (3MF, STL, OBJ, GLB, PLY)',
    category: 'Conception 3D & Impression',
    keywords: '3d 3mf lecteur objet fichier stl obj glb gltf ply visionneuse cao freecad blender impression bambu prusa orca feu tricolore train module 120x60',
    page: 'creation-media',
  },
  {
    name: 'GIMP, Darktable, Kdenlive & Blender',
    category: 'Photo, Vidéo & 3D',
    keywords: 'gimp darktable kdenlive blender retouche photo montage video 3d jeu',
    page: 'outils',
  },
  {
    name: 'Train modélisme HO (1:87)',
    category: 'Atelier & Réseau',
    keywords: 'train modelisme ho 1:87 tgv corail depot verriere servo aiguillage',
    page: 'atelier',
  },
  {
    name: 'Cuisine, braise & potager',
    category: 'Gastronomie',
    keywords: 'cuisine gastronomie truites pain cocotte potager aromatique barbecue bocaux',
    page: 'cuisine',
  },
  {
    name: 'Drone, Bretagne & Visites',
    category: 'Terrain & Nature',
    keywords: 'drone saint-malo fort la latte bretagne concorde visites nature',
    page: 'visites-nature',
  },
];

const readDynamicSearchAdditions = (): {
  tools: SearchToolEntry[];
  references: SearchToolEntry[];
} => {
  if (typeof window === 'undefined') return { tools: [], references: [] };
  const tools: SearchToolEntry[] = [];
  const references: SearchToolEntry[] = [];

  try {
    const rawTools = window.localStorage.getItem('gm-atelier-outils-utilises-v1');
    if (rawTools) {
      const parsed = JSON.parse(rawTools);
      if (Array.isArray(parsed)) {
        for (const item of parsed as StoredToolSnapshot[]) {
          if (item && typeof item.name === 'string' && item.name.trim()) {
            tools.push({
              name: item.name.trim(),
              category: `Outil · ${item.kind || 'Atelier'}`,
              keywords: `${item.name} ${item.kind || ''} ${item.usage || ''} ${item.why || ''}`,
              page: 'outils',
            });
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const rawRefs = window.localStorage.getItem('gm-atelier-refs-custom-v1');
    if (rawRefs) {
      const parsed = JSON.parse(rawRefs);
      if (Array.isArray(parsed)) {
        for (const item of parsed as StoredReferenceSnapshot[]) {
          if (item && typeof item.title === 'string' && item.title.trim()) {
            references.push({
              name: item.title.trim(),
              category: `Référence · ${item.type || 'Sélection'}`,
              keywords: `${item.title} ${item.authorOrSource || ''} ${item.note || ''}`,
              page: 'references',
            });
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  return { tools, references };
};

const extractPageBlockEntries = (
  pageLayouts: AdminSiteSettings['pageLayouts'],
  visiblePageIds: Set<string>,
  pageLabelMap: Map<string, string>
): SearchToolEntry[] => {
  if (!pageLayouts) return [];
  const entries: SearchToolEntry[] = [];

  for (const [pageId, blocks] of Object.entries(pageLayouts)) {
    if (!visiblePageIds.has(pageId) || !Array.isArray(blocks)) continue;
    const pageLabel = pageLabelMap.get(pageId) || pageId;

    for (const block of blocks as PageBlock[]) {
      if (!block || block.enabled === false) continue;

      if (block.type === 'header' && block.title.trim()) {
        entries.push({
          name: block.title.trim(),
          category: `${pageLabel} · En-tête`,
          keywords: `${block.kicker || ''} ${block.title} ${block.subtitle || ''}`,
          page: pageId as PageId,
        });
      } else if (block.type === 'hero-explain' && block.title.trim()) {
        const subText = (block.subItems || [])
          .map((s) => `${s.title} ${s.detail}`)
          .join(' ');
        entries.push({
          name: block.title.trim(),
          category: `${pageLabel} · Présentation`,
          keywords: `${block.kicker || ''} ${block.title} ${block.description} ${block.quote || ''} ${subText}`,
          page: pageId as PageId,
        });
      } else if (block.type === 'cards-grid') {
        if (block.sectionTitle?.trim()) {
          entries.push({
            name: block.sectionTitle.trim(),
            category: `${pageLabel} · Section`,
            keywords: `${block.sectionKicker || ''} ${block.sectionTitle} ${block.sectionIntro || ''}`,
            page: pageId as PageId,
          });
        }
        for (const card of block.cards || []) {
          if (card.title?.trim()) {
            entries.push({
              name: card.title.trim(),
              category: `${pageLabel} · ${card.kicker || card.tag || 'Carte'}`,
              keywords: `${card.kicker || ''} ${card.title} ${card.subtitle || ''} ${card.description || ''} ${card.tag || ''}`,
              page: pageId as PageId,
            });
          }
        }
      } else if (block.type === 'text-columns') {
        for (const item of block.items || []) {
          if (item.title?.trim()) {
            entries.push({
              name: item.title.trim(),
              category: `${pageLabel} · ${item.kicker || 'Note'}`,
              keywords: `${item.kicker || ''} ${item.title} ${item.body || ''} ${item.highlight || ''}`,
              page: pageId as PageId,
            });
          }
        }
      } else if (block.type === 'cta-banner' && block.title.trim()) {
        entries.push({
          name: block.title.trim(),
          category: `${pageLabel} · Passerelle`,
          keywords: `${block.kicker || ''} ${block.title} ${block.description || ''}`,
          page: pageId as PageId,
        });
      }
    }
  }

  return entries;
};

export const GlobalSiteSearch: React.FC<GlobalSiteSearchProps> = ({
  pages,
  playlists,
  galleryItems,
  workbookItems,
  adminSettings,
  onNavigatePage,
  onPlayPlaylistTrack,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('tous');
  const [dynamicAdditions, setDynamicAdditions] = useState<{
    tools: SearchToolEntry[];
    references: SearchToolEntry[];
  }>(() => readDynamicSearchAdditions());
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Global keyboard shortcut Ctrl+K / Cmd+K and Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const refreshAdditions = () => setDynamicAdditions(readDynamicSearchAdditions());
    if (isOpen) {
      refreshAdditions();
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
    window.addEventListener('gm-atelier-local-change', refreshAdditions);
    window.addEventListener('gm-atelier-storage-sync', refreshAdditions);
    return () => {
      window.removeEventListener('gm-atelier-local-change', refreshAdditions);
      window.removeEventListener('gm-atelier-storage-sync', refreshAdditions);
    };
  }, [isOpen]);

  const allTracks = useMemo(() => flattenAllTracks(playlists), [playlists]);
  const norm = normalizeSearchText(query);

  const results = useMemo(() => {
    const visiblePages = pages.filter((p) => {
      const override = adminSettings?.pages?.[p.id as keyof typeof adminSettings.pages];
      return override?.visible !== false;
    });
    const visiblePageIds = new Set<string>(visiblePages.map((p) => p.id));
    const pageLabelMap = new Map<string, string>(visiblePages.map((p) => [p.id, p.label]));

    const matchedPages = visiblePages.filter((p) => {
      if (!norm) return true;
      return normalizeSearchText(`${p.label} ${p.subtitle}`).includes(norm);
    });

    const matchedPlaylists = playlists.filter((pl) => {
      if (!norm) return true;
      return normalizeSearchText(`${pl.title} ${pl.description} ${pl.tags.join(' ')}`).includes(
        norm
      );
    });

    const matchedTracks = norm
      ? allTracks.filter(({ playlistTitle, track }) =>
          normalizeSearchText(
            `${track.title} ${track.description} ${track.eraLabel || ''} ${track.tags.join(' ')} ${playlistTitle}`
          ).includes(norm)
        )
      : allTracks.slice(0, 6);

    const visibleGallery = galleryItems.filter((g) => !g.hidden);
    const matchedPhotos = norm
      ? visibleGallery.filter((g) =>
          normalizeSearchText(`${g.title} ${g.caption} ${g.categoryLabel}`).includes(norm)
        )
      : [];

    const visibleCreations = workbookItems.filter((w) => !w.hidden);
    const matchedCreations = norm
      ? visibleCreations.filter((w) =>
          normalizeSearchText(
            `${w.title} ${w.summary} ${w.familyLabel} ${w.materials.join(' ')}`
          ).includes(norm)
        )
      : [];

    const resolvedDefaultCards = adminSettings
      ? [
          ...DEFAULT_HOME_THEME_CARDS,
          DEFAULT_CREATION_MEDIA_HOME_BANNER,
          ...DEFAULT_MEDIA_DISCIPLINE_CARDS,
        ]
          .map((c) => resolveManagedCard(c, adminSettings))
          .filter((c): c is NonNullable<typeof c> => c !== null && visiblePageIds.has(c.pageId))
          .map((c) => ({
            name: c.title,
            category: c.kicker || 'Rubrique',
            keywords: `${c.kicker} ${c.title} ${c.description} ${(c.tags || []).join(' ')}`,
            page: c.pageId as PageId,
          }))
      : [];

    const blockEntries = extractPageBlockEntries(
      adminSettings?.pageLayouts,
      visiblePageIds,
      pageLabelMap
    );

    const rawEntries: SearchToolEntry[] = [
      ...(dynamicAdditions.tools.length > 0 ? dynamicAdditions.tools : []),
      ...SITE_TOOL_ENTRIES,
      ...dynamicAdditions.references,
      ...resolvedDefaultCards,
      ...blockEntries,
      ...(adminSettings?.models3d || [])
        .filter((m) => m.visible)
        .map((m) => ({
          name: `${m.label} (${m.format})`,
          category: 'Modèle 3D · Lecteur 3D',
          keywords: `3d ${m.format} ${m.label} ${m.subtitle} ${m.fileName}`,
          page: 'creation-media' as PageId,
        })),
      ...(adminSettings?.customCards || [])
        .filter((c) => !c.hidden && visiblePageIds.has(c.pageId))
        .map((c) => ({
          name: c.title,
          category: c.kicker || 'Carte personnalisée',
          keywords: `${c.kicker} ${c.title} ${c.description} ${(c.tags || []).join(' ')}`,
          page: c.pageId as PageId,
        })),
    ];

    const seenEntries = new Set<string>();
    const dynamicToolEntries: SearchToolEntry[] = [];
    for (const entry of rawEntries) {
      if (!visiblePageIds.has(entry.page)) continue;
      const dedupeKey = `${entry.page}:${normalizeSearchText(entry.name)}`;
      if (seenEntries.has(dedupeKey)) continue;
      seenEntries.add(dedupeKey);
      dynamicToolEntries.push(entry);
    }

    const matchedTools = dynamicToolEntries.filter((t) => {
      if (!norm) return true;
      return normalizeSearchText(`${t.name} ${t.category} ${t.keywords}`).includes(norm);
    });

    return {
      pages: matchedPages.slice(0, norm ? 8 : 6),
      playlists: matchedPlaylists.slice(0, 6),
      tracks: matchedTracks.slice(0, 10),
      photos: matchedPhotos.slice(0, 8),
      creations: matchedCreations.slice(0, 6),
      tools: matchedTools.slice(0, 10),
    };
  }, [
    pages,
    playlists,
    allTracks,
    galleryItems,
    workbookItems,
    adminSettings,
    dynamicAdditions,
    norm,
  ]);

  const totalMatches =
    results.pages.length +
    results.playlists.length +
    results.tracks.length +
    results.photos.length +
    results.creations.length +
    results.tools.length;

  const closeAndGo = (page: PageId) => {
    setIsOpen(false);
    onNavigatePage(page);
  };

  const mapPhotoCategoryToPage = (cat: GalleryPhotoItem['category']): PageId => {
    if (cat === 'visites-monuments-nature') return 'visites-nature';
    if (cat === 'bricolage-jardin') return 'atelier';
    if (cat === 'cuisine-gastronomie') return 'cuisine';
    return 'photos';
  };

  return (
    <>
      {/* Bouton de recherche dans le menu du haut (Desktop + Mobile) */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Rechercher par mots-clés sur le site"
        className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#163029]/16 bg-white/85 text-xs font-medium text-[#244237] hover:border-[#0284C7]/60 hover:text-[#0369A1] transition-colors shrink-0"
      >
        <svg
          className="w-4 h-4 text-[#0369A1] shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span className="hidden xl:inline text-[#3D5E52]">Rechercher…</span>
        <span className="hidden 2xl:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EAF4EE] text-[#355A6B]">
          Ctrl K
        </span>
      </button>

      {/* Modale de recherche globale par mots-clés */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Recherche par mots-clés sur le site"
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 px-3 sm:px-6"
        >
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-[#0C1D18]/45 backdrop-blur-xs"
          />

          <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-[#F7FCF9] border border-[#163029]/18 shadow-2xl overflow-hidden flex flex-col max-h-[78vh] animate-kiosk-fade">
            {/* Champ de saisie */}
            <div className="p-3.5 sm:p-4 border-b border-[#163029]/12 flex items-center gap-2.5 bg-white">
              <svg
                className="w-5 h-5 text-[#0369A1] shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher par mots-clés (ex. Cyrano, TGV, FreeCAD, pain, cabaret, Linux)…"
                className="flex-1 min-h-[38px] bg-transparent text-sm text-[#11241E] placeholder:text-[#5C7A6E] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs font-semibold text-[#3D5E52] hover:text-[#11241E] px-2 py-1"
                >
                  Effacer
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[34px] px-2.5 rounded-xl bg-[#EAF4EE] text-xs font-semibold text-[#11241E] hover:bg-[#D5E7DB]"
              >
                Fermer
              </button>
            </div>

            {/* Filtres rapides par rubrique */}
            <div className="px-4 py-2.5 border-b border-[#163029]/10 flex flex-wrap items-center gap-1.5 bg-[#F4FAF6]">
              {(
                [
                  { id: 'tous', label: 'Tout' },
                  { id: 'pages', label: 'Pages' },
                  { id: 'musique', label: 'Playlists & Musique' },
                  { id: 'photos', label: 'Photos' },
                  { id: 'creations', label: 'Créations' },
                  { id: 'outils', label: 'Outils & Thèmes' },
                ] as const
              ).map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#163029] text-[#F4FAF6]'
                        : 'bg-white border border-[#163029]/12 text-[#244237] hover:border-[#0369A1]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Résultats */}
            <div className="p-4 overflow-y-auto space-y-5 flex-1">
              {norm && totalMatches === 0 ? (
                <p className="text-sm text-[#3D5E52] text-center py-8">
                  Aucun résultat pour « {query} ». Essayez un autre mot-clé (ex. <em>Cyrano</em>,{' '}
                  <em>HO</em>, <em>FreeCAD</em>, <em>cuisine</em>, <em>Suno</em>).
                </p>
              ) : (
                <>
                  {/* Playlists & Chansons */}
                  {(category === 'tous' || category === 'musique') &&
                    (results.playlists.length > 0 || results.tracks.length > 0) && (
                      <div className="space-y-2">
                        <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                          Playlists &amp; Chansons
                        </p>
                        <div className="space-y-1">
                          {results.playlists.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => {
                                if (pl.tracks[0]) {
                                  onPlayPlaylistTrack(pl.id, pl.tracks[0].id);
                                }
                                closeAndGo('creation-media');
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#0284C7]/18 hover:border-[#0369A1] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-semibold text-[#0F2734] truncate">
                                  Playlist · {pl.title}
                                </p>
                                <p className="text-[11px] text-[#3C5F70] truncate">
                                  {pl.tracks.length} titres · {pl.tags.slice(0, 3).join(', ')}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-[#0369A1] shrink-0">
                                ▶ Ouvrir
                              </span>
                            </button>
                          ))}
                          {results.tracks.map(({ playlistId, playlistTitle, track }) => (
                            <button
                              key={`${playlistId}-${track.id}`}
                              type="button"
                              onClick={() => {
                                onPlayPlaylistTrack(playlistId, track.id);
                                closeAndGo('creation-media');
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white/85 border border-[#163029]/10 hover:border-[#0369A1] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-semibold text-[#11241E] truncate">
                                  ♪ {track.title}
                                </p>
                                <p className="text-[11px] text-[#3D5E52] truncate">
                                  {playlistTitle} · {track.eraLabel || track.tags.slice(0, 2).join(', ')}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-[#0369A1] shrink-0">
                                ▶ Lire
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Pages du site */}
                  {(category === 'tous' || category === 'pages') && results.pages.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] font-semibold text-[#1E5643]">
                        Pages du site
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {results.pages.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => closeAndGo(p.id)}
                            className="text-left px-3 py-2 rounded-xl bg-white border border-[#163029]/12 hover:border-[#0369A1] transition-colors"
                          >
                            <p className="text-xs sm:text-sm font-semibold text-[#11241E] truncate">
                              {p.label}
                            </p>
                            <p className="text-[11px] text-[#3D5E52] truncate">{p.subtitle}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Photos */}
                  {(category === 'tous' || category === 'photos') && results.photos.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] font-semibold text-[#8A562C]">
                        Photos ({results.photos.length})
                      </p>
                      <div className="space-y-1">
                        {results.photos.map((photo) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => closeAndGo(mapPhotoCategoryToPage(photo.category))}
                            className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#B47846]/20 hover:border-[#8A562C] flex items-center gap-3"
                          >
                            {photo.src && (
                              <img
                                src={photo.src}
                                alt={photo.title}
                                referrerPolicy="no-referrer"
                                className="w-10 h-8 rounded-md object-cover shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-semibold text-[#11241E] truncate">
                                {photo.title}
                              </p>
                              <p className="text-[11px] text-[#4A3525] truncate">
                                {photo.categoryLabel}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Créations */}
                  {(category === 'tous' || category === 'creations') &&
                    results.creations.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-mono text-[11px] font-semibold text-[#1E5643]">
                          Fiches &amp; Créations
                        </p>
                        <div className="space-y-1">
                          {results.creations.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => closeAndGo('creations')}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white border border-[#163029]/12 hover:border-[#0369A1]"
                            >
                              <p className="text-xs sm:text-sm font-semibold text-[#11241E] truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#3D5E52] truncate">
                                {item.familyLabel} · {item.summary}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Outils & thèmes */}
                  {(category === 'tous' || category === 'outils') && results.tools.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                        Outils &amp; Repères
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {results.tools.map((tool, idx) => (
                          <button
                            key={`${tool.page}-${tool.name}-${idx}`}
                            type="button"
                            onClick={() => closeAndGo(tool.page)}
                            className="text-left px-3 py-2 rounded-xl bg-white border border-[#0284C7]/15 hover:border-[#0369A1]"
                          >
                            <p className="text-xs sm:text-sm font-semibold text-[#0F2734] truncate">
                              {tool.name}
                            </p>
                            <p className="text-[11px] text-[#3C5F70] truncate">{tool.category}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
