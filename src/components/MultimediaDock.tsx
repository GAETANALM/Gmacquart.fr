import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALPHABET_LETTERS,
  UnifiedPlaylist,
  collectPlaylistTagCounts,
  flattenAllTracks,
  formatDurationMinSec,
  getAlphabetBucket,
  normalizeSearchText,
} from '../data/playlistLibrary';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import { sanitizeEmbedUrl, sanitizeExternalUrl } from '../data/adminBackofficeStore';

export const sanitizeMediaUrl = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(https?:\/\/|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
};

interface MultimediaDockProps {
  playlists: UnifiedPlaylist[];
  activePlaylistId: string;
  activeTrackId: string;
  isPlaying: boolean;
  playRequestNonce: number;
  isDrawerOpen: boolean;
  isMinimized: boolean;
  onSelectTrack: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleDrawer: () => void;
  onToggleMinimize: () => void;
  onAddLocalMedia: (files: FileList, targetPlaylistId?: string) => void;
  onOpenAlbumPage?: () => void;
}

const DRAWER_PAGE_LIMIT = 30;

export const MultimediaDock: React.FC<MultimediaDockProps> = ({
  playlists,
  activePlaylistId,
  activeTrackId,
  isPlaying,
  playRequestNonce,
  isDrawerOpen,
  isMinimized,
  onSelectTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleDrawer,
  onToggleMinimize,
  onAddLocalMedia,
  onOpenAlbumPage,
}) => {
  const activePlaylist =
    playlists.find((p) => p.id === activePlaylistId) || playlists[0] || null;
  const activeTrackIndex = activePlaylist
    ? Math.max(
        0,
        activePlaylist.tracks.findIndex((t) => t.id === activeTrackId)
      )
    : 0;
  const activeTrack = activePlaylist?.tracks[activeTrackIndex] || null;

  // Drawer navigation state (unified across all playlists)
  const [drawerView, setDrawerView] = useState<'playlists' | 'tracks'>('tracks');
  const [browsingPlaylistId, setBrowsingPlaylistId] = useState<string>(
    activePlaylist?.id || ''
  );
  const [drawerQuery, setDrawerQuery] = useState('');
  const [drawerTag, setDrawerTag] = useState('ALL');
  const [drawerLetter, setDrawerLetter] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(DRAWER_PAGE_LIMIT);

  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(activeTrack?.durationSec || 120);
  const [volume, setVolume] = useState(0.6);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isEmbedLoaded, setIsEmbedLoaded] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isSunoTrack = activeTrack?.kind === 'suno-embed';
  const isYouTubeTrack = activeTrack?.kind === 'youtube-embed';
  const isEmbedTrack = isSunoTrack || isYouTubeTrack;
  const safeSrcUrl = sanitizeMediaUrl(activeTrack?.srcUrl);
  const safeEmbedUrl = sanitizeEmbedUrl(activeTrack?.embedUrl);
  const safeExternalTrackUrl = sanitizeExternalUrl(activeTrack?.externalUrl);

  // Authorize external embed iframe only after an explicit user click (play action or facade button)
  useEffect(() => {
    if (playRequestNonce > 0 && isPlaying && isEmbedTrack) {
      setIsEmbedLoaded(true);
    }
  }, [playRequestNonce, isPlaying, isEmbedTrack]);

  // Sync browsing playlist when active playlist updates
  useEffect(() => {
    if (activePlaylist?.id) {
      setBrowsingPlaylistId(activePlaylist.id);
    }
  }, [activePlaylist?.id]);

  // Reset progress on track change
  useEffect(() => {
    setCurrentTime(0);
    setMediaDuration(activeTrack?.durationSec || 120);
    setMediaError(null);
  }, [activeTrack?.id, activeTrack?.durationSec]);

  // Reset list paging when drawer filters change
  useEffect(() => {
    setVisibleLimit(DRAWER_PAGE_LIMIT);
  }, [drawerQuery, drawerTag, drawerLetter, drawerView, browsingPlaylistId]);

  // Volume sync
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);

  // Sync HTMLAudioElement (only when activeTrack is audio-url)
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!activeTrack || activeTrack.kind !== 'audio-url' || !safeSrcUrl) {
      el.pause();
      return;
    }
    if (isPlaying) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setMediaError('Lecture bloquée par le navigateur : cliquez sur Écouter.');
        });
      }
    } else {
      el.pause();
    }
  }, [activeTrack?.id, activeTrack?.kind, safeSrcUrl, isPlaying, playRequestNonce]);

  // Sync HTMLVideoElement
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (!activeTrack || activeTrack.kind !== 'video-url' || !safeSrcUrl) {
      vid.pause();
      return;
    }
    if (isPlaying) {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setMediaError('Impossible de lancer la vidéo automatiquement.');
        });
      }
    } else {
      vid.pause();
    }
  }, [activeTrack?.id, activeTrack?.kind, safeSrcUrl, isPlaying, isDrawerOpen, playRequestNonce]);

  const handleSeek = (nextSec: number) => {
    setCurrentTime(nextSec);
    if (activeTrack?.kind === 'audio-url' && audioRef.current) {
      audioRef.current.currentTime = nextSec;
    }
    if (activeTrack?.kind === 'video-url' && videoRef.current) {
      videoRef.current.currentTime = nextSec;
    }
  };

  const allPlaylistTags = useMemo(() => collectPlaylistTagCounts(playlists), [playlists]);
  const browsingPlaylist =
    playlists.find((p) => p.id === browsingPlaylistId) || activePlaylist;

  const normQuery = normalizeSearchText(drawerQuery);

  const filteredDrawerPlaylists = useMemo(() => {
    return playlists.filter((pl) => {
      if (
        drawerTag !== 'ALL' &&
        !pl.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(drawerTag))
      ) {
        return false;
      }
      if (drawerLetter !== 'ALL' && getAlphabetBucket(pl.title) !== drawerLetter) {
        return false;
      }
      if (normQuery) {
        const hay = normalizeSearchText(
          `${pl.title} ${pl.description} ${pl.tags.join(' ')} ${pl.tracks
            .map((t) => t.title)
            .join(' ')}`
        );
        if (!hay.includes(normQuery)) return false;
      }
      return true;
    });
  }, [playlists, drawerTag, drawerLetter, normQuery]);

  // When searching in tracks view, search across ALL playlists; otherwise show browsingPlaylist tracks
  const filteredDrawerTracks = useMemo(() => {
    const source = normQuery
      ? flattenAllTracks(playlists)
      : (browsingPlaylist?.tracks || []).map((track) => ({
          playlistId: browsingPlaylist!.id,
          playlistTitle: browsingPlaylist!.title,
          track,
        }));

    return source.filter(({ playlistTitle, track }) => {
      if (
        drawerTag !== 'ALL' &&
        !track.tags.some((t) => normalizeSearchText(t) === normalizeSearchText(drawerTag))
      ) {
        return false;
      }
      if (drawerLetter !== 'ALL' && getAlphabetBucket(track.title) !== drawerLetter) {
        return false;
      }
      if (normQuery) {
        const hay = normalizeSearchText(
          `${track.title} ${track.description} ${track.eraLabel || ''} ${track.tags.join(' ')} ${playlistTitle}`
        );
        if (!hay.includes(normQuery)) return false;
      }
      return true;
    });
  }, [playlists, browsingPlaylist, normQuery, drawerTag, drawerLetter]);

  if (!activePlaylist || !activeTrack) return null;

  const pct =
    mediaDuration > 0 ? Math.min(100, Math.max(0, (currentTime / mediaDuration) * 100)) : 0;

  return (
    <aside
      aria-label="Lecteur audio et playlists du site"
      className={`fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 ${
        isMinimized ? 'w-auto' : 'w-[min(calc(100vw-1.5rem),23.5rem)]'
      }`}
    >
      {/* Hidden Audio Engine for Local/URL MP3 */}
      <audio
        ref={audioRef}
        src={activeTrack.kind === 'audio-url' ? safeSrcUrl : undefined}
        autoPlay={isPlaying && activeTrack.kind === 'audio-url'}
        onCanPlay={(e) => {
          if (isPlaying && activeTrack.kind === 'audio-url' && e.currentTarget.paused) {
            e.currentTarget.play().catch(() => {});
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setMediaDuration(e.currentTarget.duration);
          }
        }}
        onEnded={onNext}
        onError={() => setMediaError('Impossible de charger ce fichier audio.')}
      />

      {/* Expandable Unified Playlist & Search Drawer */}
      {!isMinimized && isDrawerOpen && (
        <div className="mb-2.5 w-full rounded-2xl bg-[#F7FCF9]/98 backdrop-blur-xl border border-[#163029]/18 shadow-2xl p-3.5 space-y-3 max-h-[64vh] flex flex-col animate-kiosk-fade">
          {/* Header du tiroir */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#163029]/10 shrink-0">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold text-[#0369A1]">
                Bibliothèque locale · {playlists.length} playlists
              </p>
              <p className="font-display text-sm font-semibold text-[#11241E] truncate">
                {drawerView === 'playlists'
                  ? 'Toutes vos playlists'
                  : normQuery
                    ? `Résultats pour « ${drawerQuery} »`
                    : browsingPlaylist?.title}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAddLocalMedia(e.target.files, browsingPlaylist?.id);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#E0F2FE] border border-[#0284C7]/30 text-[11px] font-semibold text-[#0369A1] hover:bg-[#BAE6FD]/60 whitespace-nowrap"
              >
                + Fichier
              </button>
              <button
                type="button"
                onClick={onToggleDrawer}
                aria-label="Fermer les playlists"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-[#E2EFE6] text-xs font-semibold text-[#11241E] hover:bg-[#D5E7DB]"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Onglets Playlists / Morceaux */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerView('playlists')}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors ${
                drawerView === 'playlists'
                  ? 'bg-[#163029] text-[#F4FAF6]'
                  : 'bg-[#EAF4EE] text-[#244237] hover:bg-[#DCECE2]'
              }`}
            >
              Playlists ({playlists.length})
            </button>
            <button
              type="button"
              onClick={() => setDrawerView('tracks')}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors ${
                drawerView === 'tracks'
                  ? 'bg-[#0369A1] text-white'
                  : 'bg-[#EEF6FA] text-[#0F2734] hover:bg-[#E0F2FE]'
              }`}
            >
              Titres ({browsingPlaylist?.tracks.length || 0})
            </button>
          </div>

          {/* Recherche + Filtre Tag + Filtre A-Z (compact, prévu pour des centaines de playlists) */}
          <div className="space-y-1.5 shrink-0">
            <input
              type="search"
              value={drawerQuery}
              onChange={(e) => setDrawerQuery(e.target.value)}
              placeholder="Rechercher par mots-clés…"
              aria-label="Rechercher une playlist ou un titre"
              className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#163029]/15 text-xs text-[#11241E] focus:outline-none focus:border-[#0369A1]"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={drawerTag}
                onChange={(e) => setDrawerTag(e.target.value)}
                aria-label="Filtrer par tag"
                className="min-h-[32px] px-2 py-1 rounded-lg bg-white border border-[#163029]/14 text-[11px] font-medium text-[#11241E]"
              >
                <option value="ALL">Tous les tags</option>
                {allPlaylistTags.map((t) => (
                  <option key={t.tag} value={t.tag}>
                    #{t.tag} ({t.count})
                  </option>
                ))}
              </select>
              <select
                value={drawerLetter}
                onChange={(e) => setDrawerLetter(e.target.value)}
                aria-label="Filtrer par lettre A-Z"
                className="min-h-[32px] px-2 py-1 rounded-lg bg-white border border-[#163029]/14 text-[11px] font-medium text-[#11241E]"
              >
                <option value="ALL">A–Z : Toutes</option>
                {ALPHABET_LETTERS.map((l) => (
                  <option key={l} value={l}>
                    Lettre {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Vidéo locale intégrée si la piste active est une vidéo */}
          {activeTrack.kind === 'video-url' && safeSrcUrl && (
            <div className="rounded-xl overflow-hidden bg-black border border-[#163029]/20 shrink-0">
              <video
                ref={videoRef}
                src={safeSrcUrl}
                poster={activeTrack.coverUrl}
                controls
                playsInline
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                    setMediaDuration(e.currentTarget.duration);
                  }
                }}
                onEnded={onNext}
                onError={() => setMediaError('Impossible de lire cette vidéo.')}
                className="w-full max-h-[26vh] object-contain"
              />
            </div>
          )}

          {/* Liste scrollable des playlists ou des titres */}
          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 min-h-[120px]">
            {drawerView === 'playlists' ? (
              filteredDrawerPlaylists.length === 0 ? (
                <p className="text-xs text-[#3D5E52] text-center py-6">
                  Aucune playlist trouvée.
                </p>
              ) : (
                <>
                  {filteredDrawerPlaylists.slice(0, visibleLimit).map((pl) => {
                    const isActivePl = pl.id === activePlaylist.id;
                    return (
                      <div
                        key={pl.id}
                        className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                          isActivePl
                            ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                            : 'bg-white border-[#163029]/12 text-[#11241E] hover:border-[#0284C7]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setBrowsingPlaylistId(pl.id);
                            setDrawerView('tracks');
                            if (pl.tracks[0]) {
                              onSelectTrack(pl.id, pl.tracks[0].id, true);
                            }
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <img
                            src={pl.coverUrl || creationMediaStudioUrl}
                            alt={pl.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = creationMediaStudioUrl;
                            }}
                            className="w-9 h-9 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{pl.title}</p>
                            <p
                              className={`text-[10px] truncate ${
                                isActivePl ? 'text-[#CBE4D5]' : 'text-[#3D5E52]'
                              }`}
                            >
                              {pl.tracks.length} {pl.tracks.length > 1 ? 'titres' : 'titre'} ·{' '}
                              {pl.tags.slice(0, 2).join(', ')}
                            </p>
                          </div>
                        </button>
                        {pl.tracks[0] && (
                          <button
                            type="button"
                            onClick={() => onSelectTrack(pl.id, pl.tracks[0].id, true)}
                            aria-label={`Lire ${pl.title}`}
                            className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold shrink-0 ${
                              isActivePl
                                ? 'bg-[#0369A1] text-white'
                                : 'bg-[#EEF6FA] text-[#0369A1] hover:bg-[#E0F2FE]'
                            }`}
                          >
                            ▶
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {filteredDrawerPlaylists.length > visibleLimit && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((n) => n + DRAWER_PAGE_LIMIT)}
                      className="w-full py-2 text-xs font-semibold text-[#0369A1] hover:underline"
                    >
                      Afficher plus ({filteredDrawerPlaylists.length - visibleLimit} restantes)
                    </button>
                  )}
                </>
              )
            ) : filteredDrawerTracks.length === 0 ? (
              <p className="text-xs text-[#3D5E52] text-center py-6">
                Aucun titre ne correspond à cette recherche.
              </p>
            ) : (
              <>
                {filteredDrawerTracks.slice(0, visibleLimit).map(({ playlistId, playlistTitle, track }) => {
                  const isCurrent =
                    playlistId === activePlaylist.id && track.id === activeTrack.id;
                  return (
                    <button
                      key={`${playlistId}-${track.id}`}
                      type="button"
                      onClick={() => onSelectTrack(playlistId, track.id, true)}
                      className={`w-full px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                          : 'bg-white border-[#163029]/10 text-[#11241E] hover:border-[#0284C7]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono text-[11px] w-5 text-center shrink-0 ${
                            isCurrent ? 'text-[#86EFAC]' : 'text-[#0369A1]'
                          }`}
                        >
                          {isCurrent ? '▶' : String(track.trackNumber || '♪').padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{track.title}</p>
                          <p
                            className={`text-[10px] truncate ${
                              isCurrent ? 'text-[#CBE4D5]' : 'text-[#3D5E52]'
                            }`}
                          >
                            {normQuery ? `${playlistTitle} · ` : ''}
                            {track.eraLabel ||
                              (track.kind === 'youtube-embed'
                                ? 'YouTube'
                                : track.kind === 'suno-embed'
                                  ? 'Suno'
                                  : 'Local')}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[10px] tabular-nums shrink-0 ${
                          isCurrent ? 'text-[#7DD3FC]' : 'text-[#5A4230]'
                        }`}
                      >
                        {track.kind === 'youtube-embed' && track.durationSec <= 0
                          ? 'YouTube'
                          : formatDurationMinSec(track.durationSec)}
                      </span>
                    </button>
                  );
                })}
                {filteredDrawerTracks.length > visibleLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + DRAWER_PAGE_LIMIT)}
                    className="w-full py-2 text-xs font-semibold text-[#0369A1] hover:underline"
                  >
                    Afficher plus ({filteredDrawerTracks.length - visibleLimit} restants)
                  </button>
                )}
              </>
            )}
          </div>

          {/* Pied du tiroir : lien direct vers le gestionnaire complet */}
          {onOpenAlbumPage && (
            <div className="pt-2 border-t border-[#163029]/10 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAlbumPage}
                className="text-xs font-semibold text-[#0369A1] hover:underline"
              >
                Gérer les playlists en grand →
              </button>
              <span className="font-mono text-[10px] text-[#3D5E52]">
                {activeTrackIndex + 1}/{activePlaylist.tracks.length}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Carte principale du lecteur en bas à droite (reste montée si Suno même réduit pour ne pas couper le son) */}
      <div
        className={
          isMinimized
            ? 'h-0 w-0 overflow-hidden opacity-0 pointer-events-none'
            : 'rounded-2xl bg-[#F7FCF9]/96 backdrop-blur-xl border border-[#163029]/18 text-[#11241E] shadow-xl overflow-hidden'
        }
      >
        {/* Bandeau titre + bouton Playlists lisible + bouton Réduire */}
        <div className="px-3 py-2.5 flex items-center justify-between gap-2.5 bg-[#EAF4EE]/75 border-b border-[#163029]/10">
          <button
            type="button"
            onClick={onToggleDrawer}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
            title="Ouvrir vos playlists"
          >
            <img
              src={activeTrack.coverUrl || activePlaylist.coverUrl || creationMediaStudioUrl}
              alt={activeTrack.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = creationMediaStudioUrl;
              }}
              className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#163029]/15"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-semibold text-[#11241E] truncate group-hover:text-[#0369A1] transition-colors">
                {activeTrack.title}
              </p>
              <p className="font-mono text-[10px] text-[#355A6B] truncate">
                {activePlaylist.title} · {activeTrackIndex + 1}/{activePlaylist.tracks.length}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDrawer}
              aria-expanded={isDrawerOpen}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isDrawerOpen
                  ? 'bg-[#0369A1] text-white'
                  : 'bg-white border border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
              }`}
            >
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
              <span>Playlists</span>
            </button>
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Réduire le lecteur en coin"
              title="Réduire en coin (la musique continue)"
              className="w-8 h-8 rounded-xl bg-white/80 border border-[#163029]/12 text-sm font-semibold text-[#3D5E52] hover:bg-white hover:text-[#11241E] flex items-center justify-center"
            >
              –
            </button>
          </div>
        </div>

        {/* Contrôles selon le type de piste (Audio/Vidéo local OU Suno / YouTube intégré au clic) */}
        {isEmbedTrack && safeEmbedUrl ? (
          <div>
            <div className="px-3 py-1.5 flex items-center justify-between gap-2 bg-white/80 border-b border-[#163029]/8">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPrev}
                  className="min-h-[30px] px-2.5 rounded-lg bg-[#EEF6FA] text-[11px] font-semibold text-[#0F2734] hover:bg-[#E0F2FE]"
                >
                  ⏮ Préc.
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="min-h-[30px] px-2.5 rounded-lg bg-[#EEF6FA] text-[11px] font-semibold text-[#0F2734] hover:bg-[#E0F2FE]"
                >
                  Suiv. ⏭
                </button>
                {isEmbedLoaded && (
                  <button
                    type="button"
                    onClick={() => setIsEmbedLoaded(false)}
                    className="min-h-[30px] px-2 rounded-lg bg-[#F1F5F9] text-[10px] font-medium text-[#475569] hover:text-[#0F2734]"
                    title="Décharger le lecteur externe"
                  >
                    Fermer lecteur
                  </button>
                )}
              </div>
              {safeExternalTrackUrl && (
                <a
                  href={safeExternalTrackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[#0369A1] hover:underline"
                >
                  {isYouTubeTrack ? 'YouTube ↗' : 'Suno ↗'}
                </a>
              )}
            </div>
            {isEmbedLoaded ? (
              <div className={isYouTubeTrack ? 'bg-black' : 'bg-[#0F231C]'}>
                <iframe
                  key={`${activeTrack.id}-${playRequestNonce}`}
                  src={
                    isPlaying
                      ? `${safeEmbedUrl}${safeEmbedUrl.includes('?') ? '&' : '?'}autoplay=1`
                      : safeEmbedUrl
                  }
                  title={`${activeTrack.title} — ${isYouTubeTrack ? 'Lecteur YouTube sans cookies' : 'Lecteur Suno'}`}
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="autoplay; encrypted-media; clipboard-write; picture-in-picture; fullscreen"
                  allowFullScreen
                  className={
                    isYouTubeTrack
                      ? 'w-full aspect-video border-0 block'
                      : 'w-full h-[152px] border-0 block'
                  }
                />
              </div>
            ) : (
              <div className="px-3.5 py-3 bg-[#10241D] text-[#F4FAF6] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-mono text-[10px] font-semibold text-[#7DD3FC]">
                    {isYouTubeTrack
                      ? 'YouTube sans cookies (youtube-nocookie.com)'
                      : 'Lecteur externe Suno (suno.com)'}
                  </p>
                </div>
                <p className="text-[11px] text-[#CBE4D5] leading-relaxed">
                  Pour protéger votre vie privée, aucun contenu externe n’est chargé avant votre
                  clic.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsEmbedLoaded(true);
                    if (!isPlaying) onTogglePlay();
                  }}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors"
                >
                  ▶ Charger et lire le lecteur {isYouTubeTrack ? 'YouTube' : 'Suno'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="px-3 py-2.5 space-y-2">
            {/* Barre de progression claire */}
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={Math.max(1, mediaDuration)}
                step={1}
                value={Math.min(mediaDuration, currentTime)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Position de lecture"
                className="w-full h-1.5 accent-[#0369A1] cursor-pointer"
              />
              <div className="flex items-center justify-between font-mono text-[10px] text-[#3D5E52] tabular-nums">
                <span>{formatDurationMinSec(currentTime)}</span>
                <span>{formatDurationMinSec(mediaDuration)}</span>
              </div>
            </div>

            {/* Contrôles explicites : Précédent / Écouter-Pause / Suivant / Volume */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Morceau précédent"
                  title="Morceau précédent"
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#EEF6FA] text-xs font-semibold text-[#0F2734] hover:bg-[#E0F2FE]"
                >
                  ⏮
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Mettre en pause' : 'Lire la piste'}
                  className={`min-h-[34px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                    isPlaying
                      ? 'bg-[#0369A1] text-white hover:bg-[#0284C7]'
                      : 'bg-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]'
                  }`}
                >
                  {isPlaying ? '❚❚ Pause' : '▶ Écouter'}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Morceau suivant"
                  title="Morceau suivant"
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#EEF6FA] text-xs font-semibold text-[#0F2734] hover:bg-[#E0F2FE]"
                >
                  ⏭
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-[10px] text-[#3D5E52]">Vol.</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-16 accent-[#0284C7]"
                />
              </div>
            </div>

            {mediaError && (
              <p role="status" className="text-[11px] font-medium text-[#9F1239]">
                {mediaError}
              </p>
            )}

            <div className="h-[2px] w-full bg-[#163029]/8 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0284C7] transition-[width] duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Pastille réduite propre et compréhensible */}
      {isMinimized && (
        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label="Rouvrir le lecteur audio"
          className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#163029] text-[#F4FAF6] shadow-lg flex items-center gap-2 text-xs font-semibold hover:bg-[#1E4339] active:scale-95 transition-all"
        >
          <span className="text-[#86EFAC]">{isPlaying || isEmbedTrack ? '▶' : '♪'}</span>
          <span className="max-w-[160px] truncate">{activeTrack.title}</span>
          <span className="font-mono text-[10px] text-[#7DD3FC]">Ouvrir</span>
        </button>
      )}
    </aside>
  );
};
