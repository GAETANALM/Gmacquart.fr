import { MediaTrack } from '../types';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import atelierMultimediaDroneUrl from '../assets/images/atelier_multimedia_drone_1796466111694.webp';

export interface UnifiedPlaylistTrack {
  id: string;
  kind: 'suno-embed' | 'youtube-embed' | 'audio-url' | 'video-url';
  title: string;
  artistOrAlbum?: string;
  eraLabel?: string;
  description: string;
  durationSec: number;
  tags: string[];
  sunoId?: string;
  youtubeId?: string;
  embedUrl?: string;
  externalUrl?: string;
  srcUrl?: string;
  localMediaKey?: string;
  coverUrl?: string;
  trackNumber?: number;
}

export interface UnifiedPlaylist {
  id: string;
  title: string;
  description: string;
  source?: 'local' | 'suno' | 'youtube' | 'custom';
  tags: string[];
  externalUrl?: string;
  coverUrl?: string;
  isLocalCustom?: boolean;
  createdAt?: string;
  tracks: UnifiedPlaylistTrack[];
}

export const ALPHABET_LETTERS: string[] = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  '#',
];

export const normalizeSearchText = (value?: string): string => {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export const getAlphabetBucket = (title?: string): string => {
  const norm = normalizeSearchText(title);
  if (!norm) return '#';
  const ch = norm.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(ch) ? ch : '#';
};

export const parseTagsInput = (raw: string): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;]+/)) {
    const clean = part.trim();
    if (!clean) continue;
    const key = normalizeSearchText(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
};

export const extractSunoIdFromInput = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-z0-9-]{8,64}$/i.test(trimmed) && !trimmed.includes('http')) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (!host.includes('suno.com')) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    const songIdx = parts.findIndex((p) => p === 'song' || p === 'embed');
    if (songIdx >= 0 && parts[songIdx + 1]) {
      return parts[songIdx + 1];
    }
    const last = parts[parts.length - 1];
    if (last && /^[a-z0-9-]{8,64}$/i.test(last)) {
      return last;
    }
  } catch {
    return null;
  }
  return null;
};

export const extractYouTubeIdFromInput = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
};

export const formatDurationMinSec = (sec?: number): string => {
  const safe = Math.max(0, Math.round(sec || 0));
  if (safe <= 0) return '—:—';
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export const formatTotalDuration = (
  input: number | UnifiedPlaylistTrack[],
  emptyLabel = '0 min'
): string => {
  const totalSec = Array.isArray(input)
    ? input.reduce((sum, t) => sum + Math.max(0, t.durationSec || 0), 0)
    : Math.max(0, Math.round(input || 0));
  if (totalSec <= 0) return emptyLabel;
  const mins = Math.floor(totalSec / 60);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return hours > 0 ? `${hours} h ${remMins} min` : `${mins} min`;
};

export interface FlattenedPlaylistTrack {
  playlistId: string;
  playlistTitle: string;
  track: UnifiedPlaylistTrack;
}

export const flattenAllTracks = (playlists: UnifiedPlaylist[]): FlattenedPlaylistTrack[] => {
  const result: FlattenedPlaylistTrack[] = [];
  for (const pl of playlists) {
    for (const track of pl.tracks) {
      result.push({
        playlistId: pl.id,
        playlistTitle: pl.title,
        track,
      });
    }
  }
  return result;
};

export interface TagCountEntry {
  tag: string;
  count: number;
}

export const collectPlaylistTagCounts = (playlists: UnifiedPlaylist[]): TagCountEntry[] => {
  const map = new Map<string, { tag: string; count: number }>();
  for (const pl of playlists) {
    for (const rawTag of pl.tags) {
      const norm = normalizeSearchText(rawTag);
      if (!norm) continue;
      const curr = map.get(norm);
      if (curr) {
        curr.count += 1;
      } else {
        map.set(norm, { tag: rawTag.trim(), count: 1 });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'fr'));
};

export const collectTrackTagCounts = (items: FlattenedPlaylistTrack[]): TagCountEntry[] => {
  const map = new Map<string, { tag: string; count: number }>();
  for (const { track } of items) {
    for (const rawTag of track.tags) {
      const norm = normalizeSearchText(rawTag);
      if (!norm) continue;
      const curr = map.get(norm);
      if (curr) {
        curr.count += 1;
      } else {
        map.set(norm, { tag: rawTag.trim(), count: 1 });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'fr'));
};

const convertMediaTrackToUnified = (mt: MediaTrack): UnifiedPlaylistTrack => ({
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
});

export const buildInitialUnifiedPlaylists = (mediaTracks: MediaTrack[] = []): UnifiedPlaylist[] => {
  const localTracks = mediaTracks
    .filter((mt) => mt.kind !== 'audio-synth')
    .map(convertMediaTrackToUnified);

  return [
    {
      id: 'pl-atelier-local',
      title: 'Sélection locale de l’atelier',
      description:
        'Fichiers audio et vidéos ajoutés directement depuis l’appareil ou hébergés localement.',
      source: 'local',
      tags: ['Local', 'Atelier'],
      coverUrl: creationMediaStudioUrl,
      tracks: localTracks,
    },
    {
      id: 'pl-suno-atelier',
      title: 'Créations musicales Suno',
      description:
        'Compositions, ballades bretonnes et mises en musique publiées sur mon profil Suno.',
      source: 'suno',
      tags: ['Suno', 'Musique', 'Atelier'],
      externalUrl: 'https://suno.com/@gaetanmacquart',
      coverUrl: creationMediaStudioUrl,
      tracks: [
        {
          id: 'suno-sample-atelier',
          kind: 'suno-embed',
          title: 'Les Lumières de l’Établi',
          artistOrAlbum: 'G. M. · Suno',
          eraLabel: 'Création originale',
          description:
            'Morceau d’ouverture inspiré des soirées d’atelier entre copeaux de chêne, fer à souder et café chaud.',
          durationSec: 195,
          tags: ['Suno', 'Atelier', 'Acoustique'],
          sunoId: '00000000-0000-0000-0000-000000000000',
          externalUrl: 'https://suno.com/@gaetanmacquart',
          coverUrl: creationMediaStudioUrl,
        },
      ],
    },
    {
      id: 'pl-yt-bretagne',
      title: 'Bretagne, patrimoine & survols (YouTube)',
      description:
        'Sélection de vidéos autour du Manoir, des côtes bretonnes, du modélisme HO et de la musique.',
      source: 'youtube',
      tags: ['YouTube', 'Bretagne', 'Drone'],
      externalUrl: 'https://www.youtube.com/@chambresdhotesbbmanoirducl238/playlists',
      coverUrl: atelierMultimediaDroneUrl,
      tracks: [],
    },
  ];
};

export const mergeStoredPlaylistsWithDefaults = (
  stored: UnifiedPlaylist[] | null | undefined,
  defaults: UnifiedPlaylist[]
): UnifiedPlaylist[] => {
  if (!Array.isArray(stored) || stored.length === 0) {
    return defaults;
  }
  const byId = new Map<string, UnifiedPlaylist>();
  for (const pl of stored) {
    if (!pl || typeof pl.id !== 'string') continue;
    byId.set(pl.id, {
      ...pl,
      tags: Array.isArray(pl.tags) ? pl.tags : [],
      tracks: Array.isArray(pl.tracks) ? pl.tracks : [],
    });
  }
  for (const defPl of defaults) {
    if (!byId.has(defPl.id)) {
      byId.set(defPl.id, defPl);
    }
  }
  return Array.from(byId.values());
};
