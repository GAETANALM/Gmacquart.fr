import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALPHABET_LETTERS,
  UnifiedPlaylist,
  UnifiedPlaylistTrack,
  collectPlaylistTagCounts,
  collectTrackTagCounts,
  extractSunoIdFromInput,
  extractYouTubeIdFromInput,
  flattenAllTracks,
  formatDurationMinSec,
  formatTotalDuration,
  getAlphabetBucket,
  normalizeSearchText,
  parseTagsInput,
} from '../data/playlistLibrary';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import { sanitizeExternalUrl } from '../data/adminBackofficeStore';

interface MusicLibraryViewProps {
  playlists: UnifiedPlaylist[];
  activePlaylistId: string;
  activeTrackId: string;
  isPlaying: boolean;
  onPlayPlaylistTrack: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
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
}

const PLAYLISTS_PER_PAGE = 8;
const TRACKS_PER_PAGE = 24;

type SortMode = 'default' | 'az' | 'za' | 'duration-asc' | 'duration-desc';

export const MusicLibraryView: React.FC<MusicLibraryViewProps> = ({
  playlists,
  activePlaylistId,
  activeTrackId,
  isPlaying,
  onPlayPlaylistTrack,
  onTogglePlay,
  onStepTrack,
  onOpenBottomPlayer,
  onCreatePlaylist,
  onDeletePlaylist,
  onUpdatePlaylistTags,
  onAddTrackToPlaylist,
  onAddLocalFilesToPlaylist,
  onRemoveTrackFromPlaylist,
}) => {
  const [viewMode, setViewMode] = useState<'playlists' | 'songs'>('playlists');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [showAllTags, setShowAllTags] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('default');

  const [playlistPage, setPlaylistPage] = useState(1);
  const [songsPage, setSongsPage] = useState(1);

  // Selected playlist for detailed track view
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(activePlaylistId);
  const [detailSearch, setDetailSearch] = useState('');
  const [detailLetter, setDetailLetter] = useState<string>('ALL');
  const [detailTag, setDetailTag] = useState<string>('ALL');
  const [detailSort, setDetailSort] = useState<SortMode>('default');
  const [detailPage, setDetailPage] = useState(1);

  // Create playlist inline form
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlTitle, setNewPlTitle] = useState('');
  const [newPlDesc, setNewPlDesc] = useState('');
  const [newPlTags, setNewPlTags] = useState('');
  const [newPlUrl, setNewPlUrl] = useState('');

  // Add track to selected playlist inline form
  const [isAddingTrack, setIsAddingTrack] = useState(false);
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [newTrackDesc, setNewTrackDesc] = useState('');
  const [newTrackTags, setNewTrackTags] = useState('');
  const [newTrackKind, setNewTrackKind] = useState<
    'suno-embed' | 'youtube-embed' | 'audio-url' | 'video-url'
  >('suno-embed');
  const [newTagInput, setNewTagInput] = useState('');

  // Quick "+ Playlist" copy menu & safe inline delete confirmation
  const [copyMenuTrackKey, setCopyMenuTrackKey] = useState<string | null>(null);
  const [confirmDeletePlId, setConfirmDeletePlId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const localFileInputRef = useRef<HTMLInputElement | null>(null);

  // Keep detail panel synced when the active playlist changes from the bottom-right dock or header search
  useEffect(() => {
    if (playlists.some((p) => p.id === activePlaylistId)) {
      setSelectedPlaylistId(activePlaylistId);
    }
  }, [activePlaylistId, playlists]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setPlaylistPage(1);
    setSongsPage(1);
  }, [searchQuery, selectedLetter, selectedTag, sortMode, viewMode]);

  useEffect(() => {
    setDetailPage(1);
  }, [selectedPlaylistId, detailSearch, detailLetter, detailTag, detailSort]);

  const flash = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const allFlatTracks = useMemo(() => flattenAllTracks(playlists), [playlists]);
  const totalTrackCount = allFlatTracks.length;

  const normalizedQuery = normalizeSearchText(searchQuery);

  // Tags available for current view mode
  const availableTags = useMemo(
    () =>
      viewMode === 'playlists'
        ? collectPlaylistTagCounts(playlists)
        : collectTrackTagCounts(allFlatTracks),
    [viewMode, playlists, allFlatTracks]
  );

  // Compute which A-Z letters actually have matching entries (respecting search + tag)
  const availableLetters = useMemo(() => {
    const letters = new Set<string>();
    if (viewMode === 'playlists') {
      playlists.forEach((pl) => {
        const matchesTag =
          selectedTag === 'ALL' ||
          pl.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(selectedTag));
        const matchesQuery =
          !normalizedQuery ||
          normalizeSearchText(
            `${pl.title} ${pl.description} ${pl.tags.join(' ')} ${pl.tracks
              .map((t) => t.title)
              .join(' ')}`
          ).includes(normalizedQuery);
        if (matchesTag && matchesQuery) {
          letters.add(getAlphabetBucket(pl.title));
        }
      });
    } else {
      allFlatTracks.forEach(({ playlistTitle, track }) => {
        const matchesTag =
          selectedTag === 'ALL' ||
          track.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(selectedTag));
        const matchesQuery =
          !normalizedQuery ||
          normalizeSearchText(
            `${track.title} ${track.description} ${track.eraLabel || ''} ${track.tags.join(' ')} ${playlistTitle}`
          ).includes(normalizedQuery);
        if (matchesTag && matchesQuery) {
          letters.add(getAlphabetBucket(track.title));
        }
      });
    }
    return letters;
  }, [viewMode, playlists, allFlatTracks, selectedTag, normalizedQuery]);

  // Filtered + sorted playlists
  const filteredPlaylists = useMemo(() => {
    const list = playlists.filter((pl) => {
      if (
        selectedTag !== 'ALL' &&
        !pl.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(selectedTag))
      ) {
        return false;
      }
      if (selectedLetter !== 'ALL' && getAlphabetBucket(pl.title) !== selectedLetter) {
        return false;
      }
      if (normalizedQuery) {
        const hay = normalizeSearchText(
          `${pl.title} ${pl.description} ${pl.tags.join(' ')} ${pl.tracks
            .map((t) => `${t.title} ${t.tags.join(' ')}`)
            .join(' ')}`
        );
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (sortMode === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
    }
    if (sortMode === 'za') {
      return [...list].sort((a, b) => b.title.localeCompare(a.title, 'fr'));
    }
    if (sortMode === 'duration-desc') {
      return [...list].sort((a, b) => b.tracks.length - a.tracks.length);
    }
    if (sortMode === 'duration-asc') {
      return [...list].sort((a, b) => a.tracks.length - b.tracks.length);
    }
    return list;
  }, [playlists, selectedTag, selectedLetter, normalizedQuery, sortMode]);

  const totalPlaylistPages = Math.max(1, Math.ceil(filteredPlaylists.length / PLAYLISTS_PER_PAGE));
  const pagedPlaylists = useMemo(() => {
    const start = (playlistPage - 1) * PLAYLISTS_PER_PAGE;
    return filteredPlaylists.slice(start, start + PLAYLISTS_PER_PAGE);
  }, [filteredPlaylists, playlistPage]);

  // Filtered + sorted global songs catalog
  const filteredSongs = useMemo(() => {
    const list = allFlatTracks.filter(({ playlistTitle, track }) => {
      if (
        selectedTag !== 'ALL' &&
        !track.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(selectedTag))
      ) {
        return false;
      }
      if (selectedLetter !== 'ALL' && getAlphabetBucket(track.title) !== selectedLetter) {
        return false;
      }
      if (normalizedQuery) {
        const hay = normalizeSearchText(
          `${track.title} ${track.description} ${track.eraLabel || ''} ${track.tags.join(' ')} ${playlistTitle}`
        );
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (sortMode === 'az') {
      return [...list].sort((a, b) => a.track.title.localeCompare(b.track.title, 'fr'));
    }
    if (sortMode === 'za') {
      return [...list].sort((a, b) => b.track.title.localeCompare(a.track.title, 'fr'));
    }
    if (sortMode === 'duration-asc') {
      return [...list].sort((a, b) => a.track.durationSec - b.track.durationSec);
    }
    if (sortMode === 'duration-desc') {
      return [...list].sort((a, b) => b.track.durationSec - a.track.durationSec);
    }
    return list;
  }, [allFlatTracks, selectedTag, selectedLetter, normalizedQuery, sortMode]);

  const totalSongPages = Math.max(1, Math.ceil(filteredSongs.length / TRACKS_PER_PAGE));
  const pagedSongs = useMemo(() => {
    const start = (songsPage - 1) * TRACKS_PER_PAGE;
    return filteredSongs.slice(start, start + TRACKS_PER_PAGE);
  }, [filteredSongs, songsPage]);

  // Selected playlist detail
  const selectedPlaylist =
    playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null;

  const detailTagCounts = useMemo(() => {
    if (!selectedPlaylist) return [];
    return collectTrackTagCounts(
      selectedPlaylist.tracks.map((track) => ({
        playlistId: selectedPlaylist.id,
        playlistTitle: selectedPlaylist.title,
        track,
      }))
    );
  }, [selectedPlaylist]);

  const detailAvailableLetters = useMemo(() => {
    const letters = new Set<string>();
    if (!selectedPlaylist) return letters;
    const normDetail = normalizeSearchText(detailSearch);
    selectedPlaylist.tracks.forEach((tr) => {
      const okTag =
        detailTag === 'ALL' ||
        tr.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(detailTag));
      const okSearch =
        !normDetail ||
        normalizeSearchText(`${tr.title} ${tr.description} ${tr.eraLabel || ''} ${tr.tags.join(' ')}`).includes(
          normDetail
        );
      if (okTag && okSearch) {
        letters.add(getAlphabetBucket(tr.title));
      }
    });
    return letters;
  }, [selectedPlaylist, detailSearch, detailTag]);

  const filteredDetailTracks = useMemo(() => {
    if (!selectedPlaylist) return [];
    const normDetail = normalizeSearchText(detailSearch);
    const list = selectedPlaylist.tracks.filter((tr) => {
      if (
        detailTag !== 'ALL' &&
        !tr.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(detailTag))
      ) {
        return false;
      }
      if (detailLetter !== 'ALL' && getAlphabetBucket(tr.title) !== detailLetter) {
        return false;
      }
      if (normDetail) {
        const hay = normalizeSearchText(
          `${tr.title} ${tr.description} ${tr.eraLabel || ''} ${tr.tags.join(' ')}`
        );
        if (!hay.includes(normDetail)) return false;
      }
      return true;
    });

    if (detailSort === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
    }
    if (detailSort === 'za') {
      return [...list].sort((a, b) => b.title.localeCompare(a.title, 'fr'));
    }
    if (detailSort === 'duration-asc') {
      return [...list].sort((a, b) => a.durationSec - b.durationSec);
    }
    if (detailSort === 'duration-desc') {
      return [...list].sort((a, b) => b.durationSec - a.durationSec);
    }
    return list;
  }, [selectedPlaylist, detailSearch, detailLetter, detailTag, detailSort]);

  const totalDetailPages = Math.max(1, Math.ceil(filteredDetailTracks.length / TRACKS_PER_PAGE));
  const pagedDetailTracks = useMemo(() => {
    const start = (detailPage - 1) * TRACKS_PER_PAGE;
    return filteredDetailTracks.slice(start, start + TRACKS_PER_PAGE);
  }, [filteredDetailTracks, detailPage]);

  const activePlaylist = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
  const activeTrack =
    activePlaylist?.tracks.find((t) => t.id === activeTrackId) || activePlaylist?.tracks[0] || null;

  const visibleTags = showAllTags ? availableTags : availableTags.slice(0, 10);

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newPlTitle.trim();
    if (!cleanTitle) return;
    const tags = parseTagsInput(newPlTags);
    const createdId = onCreatePlaylist({
      title: cleanTitle,
      description:
        newPlDesc.trim() || 'Playlist locale créée dans votre bibliothèque personnelle.',
      tags: tags.length > 0 ? tags : ['Playlist locale'],
      externalUrl: /^https?:\/\//i.test(newPlUrl.trim()) ? newPlUrl.trim() : undefined,
    });
    setSelectedPlaylistId(createdId);
    setViewMode('playlists');
    setNewPlTitle('');
    setNewPlDesc('');
    setNewPlTags('');
    setNewPlUrl('');
    setIsCreatingPlaylist(false);
    flash(`Playlist « ${cleanTitle} » créée en local`);
  };

  const handleAddTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaylist) return;
    const cleanTitle = newTrackTitle.trim();
    const rawUrl = newTrackUrl.trim();
    if (!cleanTitle || !rawUrl) {
      flash('Renseignez un titre et un lien valide');
      return;
    }

    const parsedTags = parseTagsInput(newTrackTags);
    const detectedSunoId = extractSunoIdFromInput(rawUrl);
    const detectedYouTubeId = extractYouTubeIdFromInput(rawUrl);

    if (newTrackKind === 'youtube-embed' || (/youtu\.?be/i.test(rawUrl) && detectedYouTubeId)) {
      if (!detectedYouTubeId) {
        flash('Collez un lien YouTube valide (ex. https://www.youtube.com/watch?v=...)');
        return;
      }
      const created: UnifiedPlaylistTrack = {
        id: `yt-${detectedYouTubeId}-${Date.now()}`,
        kind: 'youtube-embed',
        title: cleanTitle,
        artistOrAlbum: selectedPlaylist.title,
        durationSec: 0,
        description: newTrackDesc.trim() || 'Vidéo YouTube ajoutée à la playlist.',
        tags:
          parsedTags.length > 0
            ? Array.from(new Set([...parsedTags, 'YouTube', 'Vidéo']))
            : ['YouTube', 'Vidéo'],
        youtubeId: detectedYouTubeId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${detectedYouTubeId}?rel=0&playsinline=1`,
        externalUrl: `https://www.youtube.com/watch?v=${detectedYouTubeId}`,
        coverUrl: `https://i.ytimg.com/vi/${detectedYouTubeId}/hqdefault.jpg`,
        eraLabel: parsedTags[0] || 'YouTube',
        trackNumber: selectedPlaylist.tracks.length + 1,
      };
      onAddTrackToPlaylist(selectedPlaylist.id, created);
      flash(`Vidéo « ${cleanTitle} » ajoutée à ${selectedPlaylist.title}`);
    } else if (newTrackKind === 'suno-embed' || detectedSunoId) {
      if (!detectedSunoId) {
        flash('Collez un lien Suno (ex. https://suno.com/song/...) ou un identifiant valide');
        return;
      }
      const created: UnifiedPlaylistTrack = {
        id: `suno-${detectedSunoId}-${Date.now()}`,
        kind: 'suno-embed',
        title: cleanTitle,
        artistOrAlbum: selectedPlaylist.title,
        durationSec: 180,
        description: newTrackDesc.trim() || 'Titre Suno ajouté à la playlist.',
        tags: parsedTags.length > 0 ? Array.from(new Set([...parsedTags, 'Suno'])) : ['Suno'],
        sunoId: detectedSunoId,
        embedUrl: `https://suno.com/embed/${detectedSunoId}`,
        externalUrl: `https://suno.com/song/${detectedSunoId}`,
        coverUrl: `https://cdn2.suno.ai/image_${detectedSunoId}.jpeg`,
        eraLabel: parsedTags[0] || 'Suno',
        trackNumber: selectedPlaylist.tracks.length + 1,
      };
      onAddTrackToPlaylist(selectedPlaylist.id, created);
      flash(`Titre « ${cleanTitle} » ajouté à ${selectedPlaylist.title}`);
    } else {
      if (!/^(https?:\/\/|\/[^/])/i.test(rawUrl)) {
        flash('Utilisez une URL commençant par https://');
        return;
      }
      const created: UnifiedPlaylistTrack = {
        id: `track-${Date.now()}`,
        kind: newTrackKind,
        title: cleanTitle,
        artistOrAlbum: selectedPlaylist.title,
        durationSec: 180,
        description: newTrackDesc.trim() || 'Piste ajoutée manuellement dans la playlist.',
        tags:
          parsedTags.length > 0
            ? parsedTags
            : [newTrackKind === 'video-url' ? 'Vidéo' : 'Audio local'],
        srcUrl: rawUrl,
        coverUrl: selectedPlaylist.coverUrl || creationMediaStudioUrl,
        eraLabel: newTrackKind === 'video-url' ? 'Vidéo' : 'Audio',
        trackNumber: selectedPlaylist.tracks.length + 1,
      };
      onAddTrackToPlaylist(selectedPlaylist.id, created);
      flash(`Titre « ${cleanTitle} » ajouté à ${selectedPlaylist.title}`);
    }

    setNewTrackTitle('');
    setNewTrackUrl('');
    setNewTrackDesc('');
    setNewTrackTags('');
    setIsAddingTrack(false);
  };

  const handleCopyTrackToPlaylist = (
    sourceTrack: UnifiedPlaylistTrack,
    targetPlaylistId: string
  ) => {
    const targetPl = playlists.find((p) => p.id === targetPlaylistId);
    if (!targetPl) return;
    const alreadyExists = targetPl.tracks.some(
      (t) =>
        t.id === sourceTrack.id ||
        (sourceTrack.sunoId && t.sunoId === sourceTrack.sunoId)
    );
    if (alreadyExists) {
      flash(`Déjà présent dans « ${targetPl.title} »`);
      setCopyMenuTrackKey(null);
      return;
    }
    onAddTrackToPlaylist(targetPlaylistId, {
      ...sourceTrack,
      id: `${sourceTrack.id}-in-${targetPlaylistId.slice(-6)}`,
      artistOrAlbum: targetPl.title,
      trackNumber: targetPl.tracks.length + 1,
    });
    flash(`Ajouté à « ${targetPl.title} »`);
    setCopyMenuTrackKey(null);
  };

  return (
    <div id="album-histoire-musique" className="space-y-6 min-w-0">
      {/* Bandeau d'état synchronisé avec le lecteur en bas à droite */}
      {activeTrack && activePlaylist && (
        <div className="atelier-sky border border-[#0284C7]/28 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#0284C7]/25 bg-[#0F231C]/12 shrink-0">
              <img
                src={activeTrack.coverUrl || activePlaylist.coverUrl || creationMediaStudioUrl}
                alt={activeTrack.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.src = creationMediaStudioUrl;
                }}
                className="w-full h-full object-cover block"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                En cours dans le lecteur en bas à droite · {activePlaylist.title}
              </p>
              <p className="font-display text-base sm:text-lg font-semibold text-[#0F2734] truncate">
                {activeTrack.title}
              </p>
              <p className="text-xs text-[#355A6B] truncate">
                {activeTrack.kind === 'youtube-embed'
                  ? 'Source YouTube · Lecture vidéo dans le lecteur en bas à droite'
                  : activeTrack.kind === 'suno-embed'
                    ? 'Source Suno · Contrôles dans le lecteur persistant en bas à droite'
                    : isPlaying
                      ? 'Lecture audio locale en cours'
                      : 'Prêt à lire dans le lecteur en bas à droite'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStepTrack(-1)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/90 border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] hover:border-[#0284C7]"
            >
              ⏮ Précédent
            </button>
            {activeTrack.kind !== 'suno-embed' && activeTrack.kind !== 'youtube-embed' && (
              <button
                type="button"
                onClick={onTogglePlay}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7]"
              >
                {isPlaying ? '❚❚ Pause' : '▶ Écouter'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onStepTrack(1)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/90 border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] hover:border-[#0284C7]"
            >
              Suivant ⏭
            </button>
            <button
              type="button"
              onClick={onOpenBottomPlayer}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
            >
              Ouvrir le lecteur ↘
            </button>
          </div>
        </div>
      )}

      {/* En-tête Gestionnaire de playlists + Recherche + Tri + Création */}
      <div className="rounded-3xl bg-white/88 border border-[#0284C7]/22 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs font-semibold text-[#0369A1]">
              Bibliothèque locale unifiée · {playlists.length} playlists · {totalTrackCount} chansons
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              Gestionnaire de playlists &amp; catalogue musical
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Mode d’affichage de la bibliothèque"
              className="inline-flex rounded-xl bg-[#EEF6FA] p-1 border border-[#0284C7]/20"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'playlists'}
                onClick={() => {
                  setViewMode('playlists');
                  setSelectedTag('ALL');
                  setSelectedLetter('ALL');
                }}
                className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'playlists'
                    ? 'bg-[#163029] text-[#F4FAF6]'
                    : 'text-[#1B4254] hover:text-[#0369A1]'
                }`}
              >
                Par playlists ({playlists.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'songs'}
                onClick={() => {
                  setViewMode('songs');
                  setSelectedTag('ALL');
                  setSelectedLetter('ALL');
                }}
                className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'songs'
                    ? 'bg-[#163029] text-[#F4FAF6]'
                    : 'text-[#1B4254] hover:text-[#0369A1]'
                }`}
              >
                Toutes les chansons ({totalTrackCount})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsCreatingPlaylist((prev) => !prev)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
            >
              {isCreatingPlaylist ? 'Fermer' : '+ Nouvelle playlist'}
            </button>
          </div>
        </div>

        {/* Formulaire de création d'une nouvelle playlist locale */}
        {isCreatingPlaylist && (
          <form
            onSubmit={handleCreatePlaylistSubmit}
            className="rounded-2xl atelier-sage-panel border border-[#1E5643]/22 p-4 space-y-3"
          >
            <p className="font-mono text-xs font-semibold text-[#1E5643]">
              Créer une nouvelle playlist enregistrée en local
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newPlTitle}
                onChange={(e) => setNewPlTitle(e.target.value)}
                placeholder="Nom de la playlist (ex. Mes coups de cœur, Ambiance atelier…)"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#163029]/18 text-xs sm:text-sm text-[#11241E]"
              />
              <input
                type="text"
                value={newPlTags}
                onChange={(e) => setNewPlTags(e.target.value)}
                placeholder="Tags séparés par virgules (ex. Calme, Baroque, Humour)"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#163029]/18 text-xs sm:text-sm text-[#11241E]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newPlDesc}
                onChange={(e) => setNewPlDesc(e.target.value)}
                placeholder="Courte description (optionnel)"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#163029]/18 text-xs sm:text-sm text-[#11241E]"
              />
              <input
                type="url"
                value={newPlUrl}
                onChange={(e) => setNewPlUrl(e.target.value)}
                placeholder="Lien externe optionnel (ex. https://suno.com/playlist/...)"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#163029]/18 text-xs sm:text-sm text-[#11241E]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
              >
                Créer la playlist
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingPlaylist(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#163029]/15 text-xs font-semibold text-[#244237]"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        {statusMessage && (
          <p
            role="status"
            className="px-3.5 py-2 rounded-xl bg-[#E0F2FE] border border-[#0284C7]/30 text-xs font-semibold text-[#0369A1]"
          >
            {statusMessage}
          </p>
        )}

        {/* Barre de recherche par mots-clés + Tri */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-8 relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                viewMode === 'playlists'
                  ? 'Rechercher une playlist, un morceau, un style ou un tag…'
                  : 'Rechercher une chanson parmi toutes les playlists (titre, tag, style)…'
              }
              aria-label="Rechercher dans la bibliothèque musicale"
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs sm:text-sm text-[#11241E] focus:outline-none focus:border-[#0369A1]"
            />
            <svg
              className="w-4 h-4 text-[#0369A1] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Trier les résultats"
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs font-semibold text-[#11241E]"
            >
              <option value="default">Tri : Ordre d’origine</option>
              <option value="az">Tri : Alphabétique A → Z</option>
              <option value="za">Tri : Alphabétique Z → A</option>
              <option value="duration-desc">
                {viewMode === 'playlists' ? 'Tri : Plus de titres' : 'Tri : Plus longues'}
              </option>
              <option value="duration-asc">
                {viewMode === 'playlists' ? 'Tri : Moins de titres' : 'Tri : Plus courtes'}
              </option>
            </select>

            {(searchQuery || selectedLetter !== 'ALL' || selectedTag !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLetter('ALL');
                  setSelectedTag('ALL');
                }}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#EEF6FA] border border-[#0284C7]/25 text-xs font-semibold text-[#0369A1] hover:bg-white whitespace-nowrap"
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        {/* Index alphabétique A–Z */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold text-[#355A6B]">
              Recherche alphabétique (A–Z)
            </p>
            {selectedLetter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedLetter('ALL')}
                className="text-[11px] font-semibold text-[#0369A1] hover:underline"
              >
                Afficher toutes les lettres
              </button>
            )}
          </div>
          <div
            role="group"
            aria-label="Filtrer par initiale alphabétique"
            className="flex flex-wrap items-center gap-1"
          >
            <button
              type="button"
              onClick={() => setSelectedLetter('ALL')}
              className={`min-h-[30px] px-2.5 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                selectedLetter === 'ALL'
                  ? 'bg-[#163029] text-[#F4FAF6]'
                  : 'bg-[#F4FAF6] text-[#244237] border border-[#163029]/12 hover:border-[#0284C7]/50'
              }`}
            >
              Tous
            </button>
            {ALPHABET_LETTERS.map((letter) => {
              const hasItems = availableLetters.has(letter);
              const isSelected = selectedLetter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!hasItems && !isSelected}
                  onClick={() => setSelectedLetter(isSelected ? 'ALL' : letter)}
                  className={`min-h-[30px] min-w-[28px] px-1.5 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#0369A1] text-white'
                      : hasItems
                        ? 'bg-white border border-[#0284C7]/22 text-[#0F2734] hover:border-[#0369A1]'
                        : 'bg-[#F4F7F6] text-[#9BB0A8] cursor-not-allowed'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtres par Tags */}
        {availableTags.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-[#163029]/8">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-semibold text-[#355A6B]">
                Filtrer par tags ({availableTags.length})
              </p>
              {availableTags.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllTags((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#0369A1] hover:underline"
                >
                  {showAllTags ? 'Réduire les tags' : `Voir tous les tags (${availableTags.length})`}
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTag('ALL')}
                className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${
                  selectedTag === 'ALL'
                    ? 'bg-[#0369A1] text-white'
                    : 'bg-[#EEF6FA] text-[#1B4254] border border-[#0284C7]/18 hover:border-[#0284C7]/55'
                }`}
              >
                Tous les tags
              </button>
              {visibleTags.map(({ tag, count }) => {
                const active = normalizeSearchText(selectedTag) === normalizeSearchText(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(active ? 'ALL' : tag)}
                    className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#163029] text-[#F4FAF6]'
                        : 'bg-white text-[#1B4254] border border-[#0284C7]/20 hover:border-[#0284C7]/60'
                    }`}
                  >
                    #{tag}{' '}
                    <span className={active ? 'text-[#86EFAC]' : 'text-[#5A7B8C]'}>({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* VUE 1 : PAR PLAYLISTS (Grille paginée + Panneau complet de la playlist sélectionnée) */}
      {viewMode === 'playlists' ? (
        <div className="space-y-6">
          {filteredPlaylists.length === 0 ? (
            <div className="rounded-2xl bg-white/85 border border-[#0284C7]/20 p-6 text-center space-y-2">
              <p className="font-display text-base font-semibold text-[#11241E]">
                Aucune playlist ne correspond à ces filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLetter('ALL');
                  setSelectedTag('ALL');
                }}
                className="text-xs font-semibold text-[#0369A1] hover:underline"
              >
                Afficher toutes les playlists
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {pagedPlaylists.map((pl) => {
                  const isOpen = selectedPlaylist?.id === pl.id;
                  const isPlayingThisPl = activePlaylistId === pl.id;
                  const plTotalSec = pl.tracks.reduce((sum, t) => sum + t.durationSec, 0);
                  return (
                    <article
                      key={pl.id}
                      className={`hover-card-lift rounded-2xl p-3.5 border flex flex-col justify-between gap-3 transition-all min-w-0 ${
                        isOpen
                          ? 'bg-[#163029] border-[#163029] text-[#F4FAF6] shadow-md'
                          : 'bg-white/92 border-[#0284C7]/22 text-[#0F2734] hover:border-[#0284C7]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlaylistId(pl.id);
                          if (pl.tracks[0]) {
                            onPlayPlaylistTrack(pl.id, pl.tracks[0].id, true);
                          }
                        }}
                        className="text-left flex items-start gap-3 min-w-0"
                      >
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#0F231C]/15 shrink-0 border border-white/15">
                          <img
                            src={pl.coverUrl || creationMediaStudioUrl}
                            alt={pl.title}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.src = creationMediaStudioUrl;
                            }}
                            className="w-full h-full object-cover block"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p
                            className={`font-mono text-[10px] font-semibold truncate ${
                              isOpen ? 'text-[#86EFAC]' : 'text-[#0369A1]'
                            }`}
                          >
                            {isPlayingThisPl ? '▶ Active · ' : ''}
                            {pl.tracks.length} {pl.tracks.length > 1 ? 'titres' : 'titre'} ·{' '}
                            {formatTotalDuration(
                              plTotalSec,
                              pl.tracks.some((t) => t.kind === 'youtube-embed')
                                ? 'Vidéos YouTube'
                                : '0 min'
                            )}
                          </p>
                          <h4 className="font-display text-sm sm:text-base font-semibold leading-snug line-clamp-2">
                            {pl.title}
                          </h4>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-1">
                        {pl.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-md ${
                              isOpen
                                ? 'bg-white/12 text-[#CBE4D5]'
                                : 'bg-[#EEF6FA] text-[#285266]'
                            }`}
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/10">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlaylistId(pl.id);
                            if (pl.tracks[0]) {
                              onPlayPlaylistTrack(pl.id, pl.tracks[0].id, true);
                            }
                          }}
                          disabled={pl.tracks.length === 0}
                          className={`text-xs font-semibold transition-colors ${
                            pl.tracks.length === 0
                              ? 'opacity-40 cursor-not-allowed'
                              : isOpen
                                ? 'text-[#7DD3FC] hover:text-white'
                                : 'text-[#0369A1] hover:text-[#075985]'
                          }`}
                        >
                          ▶ Lancer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlaylistId(pl.id);
                            if (pl.tracks[0]) {
                              onPlayPlaylistTrack(pl.id, pl.tracks[0].id, true);
                            }
                          }}
                          className={`text-xs font-semibold ${
                            isOpen ? 'text-[#F4FAF6]' : 'text-[#2E4D41] hover:text-[#11241E]'
                          }`}
                        >
                          {isOpen ? 'Ouverte ↓' : 'Ouvrir →'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination des playlists (utile dès > 8 playlists) */}
              {totalPlaylistPages > 1 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="font-mono text-xs text-[#355A6B]">
                    Page {playlistPage} / {totalPlaylistPages} ({filteredPlaylists.length} playlists)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={playlistPage <= 1}
                      onClick={() => setPlaylistPage((p) => Math.max(1, p - 1))}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                    >
                      ← Précédent
                    </button>
                    <button
                      type="button"
                      disabled={playlistPage >= totalPlaylistPages}
                      onClick={() => setPlaylistPage((p) => Math.min(totalPlaylistPages, p + 1))}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                    >
                      Suivant →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Panneau détaillé de la playlist ouverte */}
          {selectedPlaylist && (
            <article className="atelier-sky border border-[#0284C7]/28 rounded-3xl p-5 sm:p-7 space-y-5 min-w-0">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 pb-5 border-b border-[#0284C7]/18">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#0284C7]/25 bg-[#0F231C]/12 shrink-0">
                    <img
                      src={selectedPlaylist.coverUrl || creationMediaStudioUrl}
                      alt={selectedPlaylist.title}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = creationMediaStudioUrl;
                      }}
                      className="w-full h-full object-cover block"
                    />
                  </div>
                  <div className="space-y-2 min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#0369A1]">
                      Playlist locale · {selectedPlaylist.tracks.length}{' '}
                      {selectedPlaylist.tracks.length > 1 ? 'titres' : 'titre'} ·{' '}
                      {formatTotalDuration(
                        selectedPlaylist.tracks.reduce((acc, t) => acc + t.durationSec, 0),
                        selectedPlaylist.tracks.some((t) => t.kind === 'youtube-embed')
                          ? 'Vidéos YouTube'
                          : '0 min'
                      )}
                    </p>
                    <h4 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2734] leading-tight">
                      {selectedPlaylist.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#264654] leading-relaxed max-w-2xl">
                      {selectedPlaylist.description}
                    </p>

                    {/* Tags de la playlist + ajout rapide de tag */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {selectedPlaylist.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-lg bg-white/85 border border-[#0284C7]/20 text-[#0F2734]"
                        >
                          #{tag}
                          <button
                            type="button"
                            aria-label={`Retirer le tag ${tag}`}
                            onClick={() =>
                              onUpdatePlaylistTags(
                                selectedPlaylist.id,
                                selectedPlaylist.tags.filter((t) => t !== tag)
                              )
                            }
                            className="text-[#5A7B8C] hover:text-[#9F1239] ml-0.5"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const next = parseTagsInput(newTagInput);
                          if (next.length === 0) return;
                          const merged = Array.from(new Set([...selectedPlaylist.tags, ...next]));
                          onUpdatePlaylistTags(selectedPlaylist.id, merged);
                          setNewTagInput('');
                          flash('Tag ajouté à la playlist');
                        }}
                        className="inline-flex items-center gap-1"
                      >
                        <input
                          type="text"
                          value={newTagInput}
                          onChange={(e) => setNewTagInput(e.target.value)}
                          placeholder="+ Tag"
                          aria-label="Ajouter un tag à cette playlist"
                          className="w-24 min-h-[26px] px-2 py-0.5 rounded-lg bg-white/85 border border-[#0284C7]/25 text-[11px] text-[#0F2734]"
                        />
                      </form>
                    </div>
                  </div>
                </div>

                {/* Actions sur la playlist */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={localFileInputRef}
                    type="file"
                    accept="audio/*,video/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        onAddLocalFilesToPlaylist(selectedPlaylist.id, e.target.files);
                        flash(`${e.target.files.length} fichier(s) ajouté(s) à ${selectedPlaylist.title}`);
                        e.target.value = '';
                      }
                    }}
                  />
                  {selectedPlaylist.tracks[0] && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlayPlaylistTrack(selectedPlaylist.id, selectedPlaylist.tracks[0].id, true)
                      }
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
                    >
                      ▶ Lire la playlist ↘
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => localFileInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/90 border border-[#0284C7]/30 text-xs font-semibold text-[#0369A1] hover:bg-white"
                  >
                    + Fichier local
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingTrack((prev) => !prev)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/90 border border-[#0284C7]/30 text-xs font-semibold text-[#0F2734] hover:bg-white"
                  >
                    {isAddingTrack ? 'Fermer' : '+ Lien / Titre Suno'}
                  </button>
                  {(() => {
                    const safePlUrl = sanitizeExternalUrl(selectedPlaylist.externalUrl);
                    return safePlUrl ? (
                      <a
                        href={safePlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center px-3.5 py-2 rounded-xl bg-white/75 border border-[#0284C7]/25 text-xs font-semibold text-[#0369A1] hover:bg-white"
                      >
                        Suno ↗
                      </a>
                    ) : null;
                  })()}
                  {selectedPlaylist.isLocalCustom && (
                    confirmDeletePlId === selectedPlaylist.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePlaylist(selectedPlaylist.id);
                            setConfirmDeletePlId(null);
                            flash('Playlist supprimée');
                          }}
                          className="min-h-[38px] px-3 py-1 rounded-xl bg-[#9F1239] text-white text-xs font-semibold"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlId(null)}
                          className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white text-xs font-semibold text-[#244237]"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePlId(selectedPlaylist.id)}
                        className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[#9F1239] hover:bg-white/70"
                      >
                        Supprimer
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Formulaire d'ajout de lien / titre Suno à la playlist ouverte */}
              {isAddingTrack && (
                <form
                  onSubmit={handleAddTrackSubmit}
                  className="rounded-2xl bg-white/92 border border-[#0284C7]/25 p-4 space-y-3"
                >
                  <p className="font-mono text-xs font-semibold text-[#0369A1]">
                    Ajouter un titre à « {selectedPlaylist.title} »
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={newTrackKind}
                      onChange={(e) =>
                        setNewTrackKind(
                          e.target.value as
                            | 'suno-embed'
                            | 'youtube-embed'
                            | 'audio-url'
                            | 'video-url'
                        )
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734]"
                    >
                      <option value="suno-embed">Lien Suno (suno.com/song/…)</option>
                      <option value="youtube-embed">Lien YouTube (youtube.com/watch?v=…)</option>
                      <option value="audio-url">Fichier Audio URL (MP3/WAV)</option>
                      <option value="video-url">Fichier Vidéo URL (MP4/WebM)</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={newTrackTitle}
                      onChange={(e) => setNewTrackTitle(e.target.value)}
                      placeholder="Titre du morceau ou de la vidéo"
                      className="sm:col-span-2 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs text-[#0F2734]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newTrackUrl}
                      onChange={(e) => setNewTrackUrl(e.target.value)}
                      placeholder={
                        newTrackKind === 'youtube-embed'
                          ? 'https://www.youtube.com/watch?v=...'
                          : newTrackKind === 'suno-embed'
                            ? 'https://suno.com/song/...'
                            : 'https://.../morceau.mp3'
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs text-[#0F2734]"
                    />
                    <input
                      type="text"
                      value={newTrackTags}
                      onChange={(e) => setNewTrackTags(e.target.value)}
                      placeholder="Tags (ex. Rock, Humour, Instrumental)"
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs text-[#0F2734]"
                    />
                  </div>
                  <input
                    type="text"
                    value={newTrackDesc}
                    onChange={(e) => setNewTrackDesc(e.target.value)}
                    placeholder="Petite note de style ou description (optionnel)"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F7FBFA] border border-[#0284C7]/25 text-xs text-[#0F2734]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7]"
                    >
                      Ajouter à la playlist
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingTrack(false)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EEF6FA] text-xs font-semibold text-[#0F2734]"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}

              {/* Filtres internes de la playlist (recherche + A-Z + tags + tri) */}
              {selectedPlaylist.tracks.length > 0 && (
                <div className="space-y-3 bg-white/75 rounded-2xl border border-[#0284C7]/18 p-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="search"
                      value={detailSearch}
                      onChange={(e) => setDetailSearch(e.target.value)}
                      placeholder={`Filtrer dans « ${selectedPlaylist.title} »…`}
                      className="sm:col-span-6 min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#0284C7]/22 text-xs text-[#0F2734]"
                    />
                    <select
                      value={detailTag}
                      onChange={(e) => setDetailTag(e.target.value)}
                      aria-label="Filtrer par tag dans cette playlist"
                      className="sm:col-span-3 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-[#0284C7]/22 text-xs font-medium text-[#0F2734]"
                    >
                      <option value="ALL">Tous les tags ({detailTagCounts.length})</option>
                      {detailTagCounts.map((tc) => (
                        <option key={tc.tag} value={tc.tag}>
                          #{tc.tag} ({tc.count})
                        </option>
                      ))}
                    </select>
                    <select
                      value={detailSort}
                      onChange={(e) => setDetailSort(e.target.value as SortMode)}
                      aria-label="Trier les morceaux"
                      className="sm:col-span-3 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-[#0284C7]/22 text-xs font-medium text-[#0F2734]"
                    >
                      <option value="default">Ordre playlist</option>
                      <option value="az">A → Z</option>
                      <option value="za">Z → A</option>
                      <option value="duration-asc">Durée croissante</option>
                      <option value="duration-desc">Durée décroissante</option>
                    </select>
                  </div>

                  {/* Mini barre A-Z dans la playlist */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDetailLetter('ALL')}
                      className={`min-h-[26px] px-2 rounded-md font-mono text-[10px] font-semibold ${
                        detailLetter === 'ALL'
                          ? 'bg-[#163029] text-white'
                          : 'bg-white border border-[#0284C7]/18 text-[#244237]'
                      }`}
                    >
                      Tous
                    </button>
                    {ALPHABET_LETTERS.map((letter) => {
                      const has = detailAvailableLetters.has(letter);
                      const isSel = detailLetter === letter;
                      if (!has && !isSel) return null;
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => setDetailLetter(isSel ? 'ALL' : letter)}
                          className={`min-h-[26px] min-w-[26px] px-1.5 rounded-md font-mono text-[10px] font-semibold ${
                            isSel
                              ? 'bg-[#0369A1] text-white'
                              : 'bg-white border border-[#0284C7]/20 text-[#0F2734] hover:border-[#0369A1]'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Liste des morceaux de la playlist */}
              {selectedPlaylist.tracks.length === 0 ? (
                <div className="rounded-2xl bg-white/80 border border-dashed border-[#0284C7]/35 p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#0F2734]">
                    Cette playlist est encore vide.
                  </p>
                  <p className="text-xs text-[#355A6B]">
                    Ajoutez un fichier local, un lien Suno, ou utilisez « + Playlist » sur
                    n’importe quelle chanson de votre bibliothèque.
                  </p>
                </div>
              ) : filteredDetailTracks.length === 0 ? (
                <p className="text-xs text-[#355A6B] py-4 text-center">
                  Aucun titre ne correspond à ce filtre dans cette playlist.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {pagedDetailTracks.map((track, idx) => {
                    const isCurrent =
                      activePlaylistId === selectedPlaylist.id && activeTrackId === track.id;
                    const rowKey = `${selectedPlaylist.id}::${track.id}`;
                    const otherPlaylists = playlists.filter((p) => p.id !== selectedPlaylist.id);
                    return (
                      <div
                        key={track.id}
                        className={`rounded-xl border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                          isCurrent
                            ? 'bg-[#163029] border-[#163029] text-[#F4FAF6] shadow-xs'
                            : 'bg-white/90 border-[#0284C7]/18 text-[#0F2734] hover:border-[#0284C7]/55'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onPlayPlaylistTrack(selectedPlaylist.id, track.id, true)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <span
                            className={`font-mono text-xs font-semibold w-6 text-center shrink-0 tabular-nums ${
                              isCurrent ? 'text-[#86EFAC]' : 'text-[#0369A1]'
                            }`}
                          >
                            {isCurrent ? '▶' : String(track.trackNumber || idx + 1).padStart(2, '0')}
                          </span>
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#0F231C]/12 shrink-0">
                            <img
                              src={track.coverUrl || selectedPlaylist.coverUrl || creationMediaStudioUrl}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                e.currentTarget.src = creationMediaStudioUrl;
                              }}
                              className="w-full h-full object-cover block"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-semibold truncate">{track.title}</p>
                            <p
                              className={`text-[11px] truncate ${
                                isCurrent ? 'text-[#CBE4D5]' : 'text-[#3C5F70]'
                              }`}
                            >
                              {track.eraLabel ? `${track.eraLabel} · ` : ''}
                              {track.description}
                            </p>
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 relative">
                          {track.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className={`hidden md:inline-block font-mono text-[10px] px-2 py-0.5 rounded-md ${
                                isCurrent
                                  ? 'bg-white/12 text-[#CBE4D5]'
                                  : 'bg-[#EEF6FA] text-[#285266]'
                              }`}
                            >
                              #{tag}
                            </span>
                          ))}

                          <span
                            className={`font-mono text-[11px] tabular-nums px-1 ${
                              isCurrent ? 'text-[#7DD3FC]' : 'text-[#355A6B]'
                            }`}
                          >
                            {track.kind === 'youtube-embed' && track.durationSec <= 0
                              ? 'YouTube'
                              : formatDurationMinSec(track.durationSec)}
                          </span>

                          {otherPlaylists.length > 0 && (
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setCopyMenuTrackKey((curr) => (curr === rowKey ? null : rowKey))
                                }
                                title="Copier ce titre dans une autre playlist"
                                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                  isCurrent
                                    ? 'bg-white/15 text-[#F4FAF6] hover:bg-white/25'
                                    : 'bg-[#EEF6FA] text-[#0369A1] hover:bg-[#E0F2FE]'
                                }`}
                              >
                                + Playlist
                              </button>
                              {copyMenuTrackKey === rowKey && (
                                <div className="absolute right-0 mt-1 w-56 rounded-xl bg-white border border-[#0284C7]/28 shadow-xl p-1.5 z-30 space-y-1 text-[#0F2734]">
                                  <p className="px-2 py-1 font-mono text-[10px] text-[#355A6B]">
                                    Ajouter dans :
                                  </p>
                                  <div className="max-h-44 overflow-y-auto space-y-0.5">
                                    {otherPlaylists.map((target) => (
                                      <button
                                        key={target.id}
                                        type="button"
                                        onClick={() => handleCopyTrackToPlaylist(track, target.id)}
                                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-[#EEF6FA] truncate"
                                      >
                                        {target.title}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {(selectedPlaylist.isLocalCustom ||
                            selectedPlaylist.id === 'pl-atelier-local') && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id);
                                  flash('Titre retiré de la playlist');
                                }}
                                title="Retirer de cette playlist"
                                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold ${
                                  isCurrent
                                    ? 'text-[#FDA4AF] hover:bg-white/10'
                                    : 'text-[#9F1239] hover:bg-[#FFF1F2]'
                                }`}
                              >
                                ×
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination des titres dans la playlist */}
              {totalDetailPages > 1 && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#0284C7]/15">
                  <p className="font-mono text-xs text-[#355A6B]">
                    Page {detailPage} / {totalDetailPages} ({filteredDetailTracks.length} titres)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={detailPage <= 1}
                      onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                    >
                      ← Précédent
                    </button>
                    <button
                      type="button"
                      disabled={detailPage >= totalDetailPages}
                      onClick={() => setDetailPage((p) => Math.min(totalDetailPages, p + 1))}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                    >
                      Suivant →
                    </button>
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      ) : (
        /* VUE 2 : TOUTES LES CHANSONS (Catalogue transversal paginé A-Z & Tags) */
        <div className="atelier-sky border border-[#0284C7]/26 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-semibold text-[#0369A1]">
              {filteredSongs.length} chanson{filteredSongs.length > 1 ? 's' : ''} trouvée
              {filteredSongs.length > 1 ? 's' : ''} sur {totalTrackCount}
            </p>
            <p className="text-xs text-[#355A6B]">
              Cliquez sur un titre pour le lire dans le lecteur en bas à droite ↘
            </p>
          </div>

          {filteredSongs.length === 0 ? (
            <p className="text-sm text-[#355A6B] py-6 text-center">
              Aucune chanson ne correspond à votre recherche.
            </p>
          ) : (
            <div className="space-y-1.5">
              {pagedSongs.map(({ playlistId, playlistTitle, track }) => {
                const isCurrent = activePlaylistId === playlistId && activeTrackId === track.id;
                const rowKey = `all::${playlistId}::${track.id}`;
                const otherPlaylists = playlists.filter((p) => p.id !== playlistId);
                return (
                  <div
                    key={`${playlistId}-${track.id}`}
                    className={`rounded-xl border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
                      isCurrent
                        ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                        : 'bg-white/90 border-[#0284C7]/18 text-[#0F2734] hover:border-[#0284C7]/55'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayPlaylistTrack(playlistId, track.id, true)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`font-mono text-xs font-semibold w-5 text-center shrink-0 ${
                          isCurrent ? 'text-[#86EFAC]' : 'text-[#0369A1]'
                        }`}
                      >
                        {isCurrent ? '▶' : '♪'}
                      </span>
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#0F231C]/12 shrink-0">
                        <img
                          src={track.coverUrl || creationMediaStudioUrl}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.src = creationMediaStudioUrl;
                          }}
                          className="w-full h-full object-cover block"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold truncate">{track.title}</p>
                        <p
                          className={`text-[11px] truncate ${
                            isCurrent ? 'text-[#CBE4D5]' : 'text-[#3C5F70]'
                          }`}
                        >
                          {playlistTitle} · {track.eraLabel || track.description}
                        </p>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 relative">
                      {track.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className={`hidden md:inline-block font-mono text-[10px] px-2 py-0.5 rounded-md ${
                            isCurrent
                              ? 'bg-white/12 text-[#CBE4D5]'
                              : 'bg-[#EEF6FA] text-[#285266]'
                          }`}
                        >
                          #{tag}
                        </span>
                      ))}
                      <span
                        className={`font-mono text-[11px] tabular-nums px-1 ${
                          isCurrent ? 'text-[#7DD3FC]' : 'text-[#355A6B]'
                        }`}
                      >
                        {track.kind === 'youtube-embed' && track.durationSec <= 0
                          ? 'YouTube'
                          : formatDurationMinSec(track.durationSec)}
                      </span>
                      {otherPlaylists.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setCopyMenuTrackKey((curr) => (curr === rowKey ? null : rowKey))
                            }
                            className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold ${
                              isCurrent
                                ? 'bg-white/15 text-[#F4FAF6]'
                                : 'bg-[#EEF6FA] text-[#0369A1] hover:bg-[#E0F2FE]'
                            }`}
                          >
                            + Playlist
                          </button>
                          {copyMenuTrackKey === rowKey && (
                            <div className="absolute right-0 mt-1 w-56 rounded-xl bg-white border border-[#0284C7]/28 shadow-xl p-1.5 z-30 space-y-1 text-[#0F2734]">
                              <p className="px-2 py-1 font-mono text-[10px] text-[#355A6B]">
                                Ajouter dans :
                              </p>
                              <div className="max-h-44 overflow-y-auto space-y-0.5">
                                {otherPlaylists.map((target) => (
                                  <button
                                    key={target.id}
                                    type="button"
                                    onClick={() => handleCopyTrackToPlaylist(track, target.id)}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-[#EEF6FA] truncate"
                                  >
                                    {target.title}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalSongPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#0284C7]/15">
              <p className="font-mono text-xs text-[#355A6B]">
                Page {songsPage} / {totalSongPages} ({filteredSongs.length} chansons)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={songsPage <= 1}
                  onClick={() => setSongsPage((p) => Math.max(1, p - 1))}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                >
                  ← Précédent
                </button>
                <button
                  type="button"
                  disabled={songsPage >= totalSongPages}
                  onClick={() => setSongsPage((p) => Math.min(totalSongPages, p + 1))}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#0284C7]/25 text-xs font-semibold text-[#0F2734] disabled:opacity-40"
                >
                  Suivant →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
