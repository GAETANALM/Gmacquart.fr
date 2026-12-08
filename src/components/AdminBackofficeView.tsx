import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminAuthSource,
  GalleryCategory,
  GalleryPhotoItem,
  MediaTrack,
  MessageTag,
  PersonalDossier,
  SiteContentConfig,
  SiteMessage,
  WorkbookFamily,
  WorkbookItem,
} from '../types';
import {
  ALL_DEFAULT_MANAGED_CARDS,
  AdminSiteSettings,
  DEFAULT_3D_MODELS,
  Managed3DModelItem,
  ManagedCardItem,
  ManagedCardKind,
  ManagedCardTone,
  Model3DFormat,
  PUBLIC_PAGE_OPTIONS,
  PublicPageId,
  sanitizeExternalUrl,
  sanitizeImageSrc,
} from '../data/adminBackofficeStore';
import {
  UnifiedPlaylist,
  UnifiedPlaylistTrack,
  extractSunoIdFromInput,
  extractYouTubeIdFromInput,
  normalizeSearchText,
  parseTagsInput,
} from '../data/playlistLibrary';
import { deleteLocal3DFile, saveLocal3DFile } from '../utils/model3dStorage';
import { uploadAdminMediaFile } from '../utils/serverMediaUpload';
import {
  PageBlock,
  findFirstFreeGridSlot,
  normalizeBlocksGrid,
  resolvePageBlocks,
  sortBlocksByGrid,
} from '../data/pageBlocksStore';
import { AuditWorkspacePanel } from './AuditWorkspacePanel';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import { AuditGenerationContext } from '../data/siteAuditMarkdown';
import { AdminImagePickerModal, SelectedImageResult } from './AdminImagePickerModal';
import { AdminCardLivePreview } from './AdminCardLivePreview';
import { AdminPageBlocksEditor } from './AdminPageBlocksEditor';

type BackofficeSectionId =
  | 'overview'
  | 'messages'
  | 'pages'
  | 'textes'
  | 'cartes'
  | 'playlists'
  | 'liens'
  | 'models3d'
  | 'securite';

const WORKBOOK_FAMILIES: { id: WorkbookFamily; label: string }[] = [
  { id: 'bricolage-couture-modelisme-jardin', label: 'Bricolage, Couture, Modélisme & Jardinage' },
  { id: 'informatique-tech-ia', label: 'Informatique, Tech & IA' },
  { id: 'audio-visuel', label: 'Création média' },
  { id: 'cuisine-gastronomie', label: 'Cuisine & Gastronomie' },
  { id: 'visites-monuments-nature', label: 'Visites, Monuments & Nature' },
  { id: 'intellectuel', label: 'Intellectuel & Philosophie' },
];

const GALLERY_CATEGORIES: { id: GalleryCategory; label: string; color: GalleryPhotoItem['accentColor'] }[] = [
  { id: 'visites-monuments-nature', label: 'Visites, Monuments & Nature', color: 'blue' },
  { id: 'bricolage-jardin', label: 'Bricolage, Couture, Modélisme & Jardinage', color: 'emerald' },
  { id: 'cuisine-gastronomie', label: 'Cuisine & Gastronomie', color: 'rose' },
  { id: 'tech-ia-visuel', label: 'Tech, IA & Clins d’œil visuels', color: 'amber' },
];

const SECTION_NAV: { id: BackofficeSectionId; label: string; group: string }[] = [
  { id: 'overview', label: 'Vue d’ensemble', group: 'Pilotage' },
  { id: 'messages', label: 'Messagerie & Commentaires', group: 'Échanges' },
  { id: 'pages', label: 'Pages & Navigation', group: 'Pilotage' },
  { id: 'textes', label: 'Textes & Identité', group: 'Pilotage' },
  { id: 'cartes', label: 'Cartes, Créations & Photos', group: 'Contenus' },
  { id: 'playlists', label: 'Playlists, Musiques & Vidéos', group: 'Médias' },
  { id: 'liens', label: 'YouTube, Suno & Liens externes', group: 'Médias' },
  { id: 'models3d', label: 'Objets 3D (3MF / STL / GLB)', group: 'Atelier 3D' },
  { id: 'securite', label: 'Accès, Sauvegarde JSON & Audit', group: 'Système' },
];

export interface AdminBackofficeProps {
  siteConfig: SiteContentConfig;
  onUpdateSiteConfig: (next: SiteContentConfig) => void;
  adminSettings: AdminSiteSettings;
  onUpdateAdminSettings: (updater: (prev: AdminSiteSettings) => AdminSiteSettings) => void;
  workbookItems: WorkbookItem[];
  onChangeWorkbookItems: (next: WorkbookItem[]) => void;
  galleryItems: GalleryPhotoItem[];
  onChangeGalleryItems: (next: GalleryPhotoItem[]) => void;
  mediaTracks: MediaTrack[];
  playlists: UnifiedPlaylist[];
  onChangePlaylists: (updater: (prev: UnifiedPlaylist[]) => UnifiedPlaylist[]) => void;
  onPlayPlaylistTrack: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onAddLocalFilesToPlaylist: (playlistId: string, files: FileList) => void;
  adminAuthSource: AdminAuthSource;
  adminToken: string | null;
  isUnlocked: boolean;
  onUnlock: (passcodeAttempt: string) => Promise<{ ok: boolean; error?: string }>;
  onClaim: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onLock: () => void;
  onChangePin: (nextPasscode: string) => Promise<{ ok: boolean; error?: string }>;
  onExportJson: () => { omittedLocalMedia: number } | void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
  serverSyncStatus?: 'idle' | 'saving' | 'saved' | 'error';
  serverSyncAt?: string | null;
  onSyncServerNow?: () => Promise<boolean>;
  autoPublishToServer?: boolean;
  hasPendingServerChanges?: boolean;
  onToggleAutoPublish?: () => void;
  onNavigatePublicPage: (pageId: PublicPageId) => void;
  auditContext: AuditGenerationContext;
  dossier?: PersonalDossier;
  primaryPhotoSrc?: string;
}

type ContentStatusFilter = 'all' | 'active' | 'disabled';

type ImagePickerContext =
  | {
      target: 'form';
      kind: 'card' | 'workbook' | 'photo';
      title: string;
      currentImageSrc?: string;
      currentLocalMediaKey?: string;
    }
  | {
      target: 'row';
      kind: 'card' | 'workbook' | 'photo';
      id: string;
      title: string;
      currentImageSrc?: string;
      currentLocalMediaKey?: string;
    };

const AdminRowThumb: React.FC<{
  src?: string;
  alt: string;
  disabled?: boolean;
  onClick: () => void;
}> = ({ src, alt, disabled, onClick }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <button
      type="button"
      onClick={onClick}
      title="Cliquer pour choisir ou changer l’image"
      className={`group relative w-16 h-12 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border border-[#163029]/15 bg-[#E6F1EA] flex items-center justify-center transition-colors hover:border-[#0369A1] ${
        disabled ? 'grayscale opacity-75' : ''
      }`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="px-1 text-[10px] font-medium text-[#3D5E52] text-center leading-tight">
          {failed ? 'Aperçu indisponible' : 'Sans image'}
        </span>
      )}
    </button>
  );
};

export const AdminBackofficeView: React.FC<AdminBackofficeProps> = ({
  siteConfig,
  onUpdateSiteConfig,
  adminSettings,
  onUpdateAdminSettings,
  workbookItems,
  onChangeWorkbookItems,
  galleryItems,
  onChangeGalleryItems,
  playlists,
  onChangePlaylists,
  onPlayPlaylistTrack,
  onAddLocalFilesToPlaylist,
  adminAuthSource,
  adminToken,
  isUnlocked,
  onUnlock,
  onClaim,
  onLock,
  onChangePin,
  onExportJson,
  onImportJson,
  onResetAll,
  serverSyncStatus = 'idle',
  serverSyncAt,
  onSyncServerNow,
  autoPublishToServer = true,
  hasPendingServerChanges = false,
  onToggleAutoPublish,
  onNavigatePublicPage,
  auditContext,
  dossier,
  primaryPhotoSrc,
}) => {
  // Lock screen state
  const [pinInput, setPinInput] = useState('');
  const [claimConfirmInput, setClaimConfirmInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Internal messages & tags moderation state
  const [siteMessages, setSiteMessages] = useState<SiteMessage[]>([]);
  const [messageTags, setMessageTags] = useState<MessageTag[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  // Workspace navigation & status
  const [activeSection, setActiveSection] = useState<BackofficeSectionId>('overview');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Textes draft
  const [configDraft, setConfigDraft] = useState<SiteContentConfig>(siteConfig);
  useEffect(() => {
    setConfigDraft(siteConfig);
  }, [siteConfig]);

  // Pages & UI editor state
  const [selectedPageEditId, setSelectedPageEditId] = useState<PublicPageId>('accueil');

  const effectiveDossier = useMemo<PersonalDossier>(
    () =>
      dossier || {
        fullName: siteConfig.fullName,
        publicRole: siteConfig.publicRole,
        domain: 'atelier.local',
        location: siteConfig.location,
        mobility: 'Bretagne',
        headline: siteConfig.headline,
        subheadline: siteConfig.subheadline,
        whoIAm: siteConfig.whoIAm,
        whatMotivatesMe: siteConfig.whatMotivatesMe,
        approachPillars: [],
        motivationsList: [],
        poles: [],
        whatILoveDoing: [],
        interests: [],
        journey: [],
        projects: [],
        skills: [],
        notebookHighlights: [],
        extractedFacts: [],
        missingInfoSuggestions: [],
      },
    [dossier, siteConfig]
  );

  // Cartes, Créations & Photos sub-tab
  const [contentSubTab, setContentSubTab] = useState<'cards' | 'workbook' | 'photos'>('cards');
  const [cardPageFilter, setCardPageFilter] = useState<string>('all');
  const [cardStatusFilter, setCardStatusFilter] = useState<ContentStatusFilter>('all');
  const [cardSearch, setCardSearch] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [confirmDeleteContentId, setConfirmDeleteContentId] = useState<string | null>(null);
  const [imagePickerContext, setImagePickerContext] = useState<ImagePickerContext | null>(null);
  const [cardForm, setCardForm] = useState<{
    pageId: PublicPageId;
    kind: ManagedCardKind;
    kicker: string;
    title: string;
    description: string;
    imageSrc: string;
    localMediaKey?: string;
    ctaLabel: string;
    externalUrl: string;
    targetPage: PublicPageId | '';
    tone: ManagedCardTone;
    hidden?: boolean;
  }>({
    pageId: 'creation-media',
    kind: 'custom',
    kicker: '',
    title: '',
    description: '',
    imageSrc: '',
    localMediaKey: undefined,
    ctaLabel: 'Découvrir →',
    externalUrl: '',
    targetPage: '',
    tone: 'card',
    hidden: false,
  });

  // Workbook CRUD state
  const [wbSearch, setWbSearch] = useState('');
  const [wbStatusFilter, setWbStatusFilter] = useState<ContentStatusFilter>('all');
  const [editingWbId, setEditingWbId] = useState<string | null>(null);
  const [wbForm, setWbForm] = useState<{
    title: string;
    family: WorkbookFamily;
    yearLabel: string;
    status: 'termine' | 'en-cours';
    summary: string;
    story: string;
    materialsText: string;
    stepsText: string;
    imageSrc: string;
    localMediaKey?: string;
    featured: boolean;
    hidden?: boolean;
  }>({
    title: '',
    family: 'bricolage-couture-modelisme-jardin',
    yearLabel: '2026',
    status: 'termine',
    summary: '',
    story: '',
    materialsText: '',
    stepsText: '',
    imageSrc: '',
    localMediaKey: undefined,
    featured: true,
    hidden: false,
  });

  // Photos CRUD state
  const [photoSearch, setPhotoSearch] = useState('');
  const [photoStatusFilter, setPhotoStatusFilter] = useState<ContentStatusFilter>('all');
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [photoForm, setPhotoForm] = useState<{
    title: string;
    caption: string;
    category: GalleryCategory;
    src: string;
    localMediaKey?: string;
    hidden?: boolean;
  }>({
    title: '',
    caption: '',
    category: 'bricolage-jardin',
    src: '',
    localMediaKey: undefined,
    hidden: false,
  });

  // Playlists & Tracks CRUD state
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    () => playlists[0]?.id || 'pl-atelier-local'
  );
  useEffect(() => {
    if (playlists.length > 0 && !playlists.some((pl) => pl.id === selectedPlaylistId)) {
      setSelectedPlaylistId(playlists[0].id);
    }
  }, [playlists, selectedPlaylistId]);
  const [plSearch, setPlSearch] = useState('');
  const [newPlTitle, setNewPlTitle] = useState('');
  const [newPlDesc, setNewPlDesc] = useState('');
  const [newPlTags, setNewPlTags] = useState('');
  const [newPlUrl, setNewPlUrl] = useState('');
  const [editingPlaylistMeta, setEditingPlaylistMeta] = useState(false);
  const [editPlTitle, setEditPlTitle] = useState('');
  const [editPlDesc, setEditPlDesc] = useState('');
  const [editPlTags, setEditPlTags] = useState('');
  const [editPlUrl, setEditPlUrl] = useState('');
  const [newTrackType, setNewTrackType] = useState<'auto' | 'audio-url' | 'video-url' | 'suno-embed' | 'youtube-embed'>('auto');
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackSource, setNewTrackSource] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackTags, setNewTrackTags] = useState('');
  const [newTrackDesc, setNewTrackDesc] = useState('');
  const [confirmDeletePlId, setConfirmDeletePlId] = useState<string | null>(null);

  // External Links / YouTube Channels / Suno creator
  const [linkKind, setLinkKind] = useState<'youtube-channel' | 'suno-profile' | 'external-link'>('youtube-channel');
  const [linkPage, setLinkPage] = useState<PublicPageId>('creation-media');
  const [linkKicker, setLinkKicker] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkCta, setLinkCta] = useState('');
  const [linkTone, setLinkTone] = useState<ManagedCardTone>('sky');

  // 3D Models CRUD state
  const [model3dMode, setModel3dMode] = useState<'file' | 'url'>('file');
  const [model3dLabel, setModel3dLabel] = useState('');
  const [model3dSubtitle, setModel3dSubtitle] = useState('');
  const [model3dUrl, setModel3dUrl] = useState('');
  const [model3dFormat, setModel3dFormat] = useState<Model3DFormat>('3MF');
  const [model3dFile, setModel3dFile] = useState<File | null>(null);
  const [isSaving3d, setIsSaving3d] = useState(false);
  const [editing3dId, setEditing3dId] = useState<string | null>(null);
  const [edit3dLabel, setEdit3dLabel] = useState('');
  const [edit3dSubtitle, setEdit3dSubtitle] = useState('');

  // Security & Backup state
  const [newPinDraft, setNewPinDraft] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const flashStatus = (msg: string) => {
    setErrorBanner(null);
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3800);
  };

  const flashError = (msg: string) => {
    setStatusMessage(null);
    setErrorBanner(msg);
    window.setTimeout(() => setErrorBanner(null), 5000);
  };

  const fetchAdminMessages = useCallback(async () => {
    if (!adminToken) return;
    setIsLoadingMessages(true);
    try {
      const headers = { Authorization: `Bearer ${adminToken}` };
      const [msgRes, tagsRes] = await Promise.all([
        fetch('/api/admin/messages', { headers }),
        fetch('/api/admin/tags', { headers }),
      ]);
      if (msgRes.status === 401 || tagsRes.status === 401) {
        onLock();
        return;
      }
      if (!msgRes.ok || !tagsRes.ok) throw new Error('Erreur lecture messagerie');
      const [msgData, tagsData] = (await Promise.all([msgRes.json(), tagsRes.json()])) as [
        { messages?: SiteMessage[] },
        { tags?: MessageTag[] },
      ];
      setSiteMessages(Array.isArray(msgData.messages) ? msgData.messages : []);
      setMessageTags(Array.isArray(tagsData.tags) ? tagsData.tags : []);
    } catch {
      flashError('Impossible de charger les messages ou les tags de la messagerie interne.');
    } finally {
      setIsLoadingMessages(false);
    }
  }, [adminToken, onLock]);

  useEffect(() => {
    if (isUnlocked && adminToken) {
      fetchAdminMessages().catch(() => {});
    } else {
      setSiteMessages([]);
      setMessageTags([]);
    }
  }, [isUnlocked, adminToken, fetchAdminMessages]);

  const handleModerateMessage = async (
    id: string,
    patch: {
      isPublic?: boolean;
      isFeatured?: boolean;
      isCensored?: boolean;
      censorReason?: string;
      isRead?: boolean;
      adminReply?: string;
      tags?: string[];
      pendingTags?: string[];
    }
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    const data = (await res.json()) as { ok?: boolean; message?: SiteMessage; error?: string };
    if (!res.ok || !data.message) {
      flashError(data.error || 'Action impossible sur ce message.');
      return;
    }
    setSiteMessages((prev) => prev.map((m) => (m.id === id ? data.message! : m)));
    if (patch.tags !== undefined || patch.pendingTags !== undefined) {
      // Refresh tag usage counts silently
      fetch('/api/admin/tags', { headers: { Authorization: `Bearer ${adminToken}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((tagPayload: { tags?: MessageTag[] } | null) => {
          if (tagPayload && Array.isArray(tagPayload.tags)) {
            setMessageTags(tagPayload.tags);
          }
        })
        .catch(() => {});
    }
    flashStatus('Modération enregistrée');
  };

  const handleDeleteAdminMessage = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    if (!res.ok) {
      flashError('Impossible de supprimer ce message.');
      return;
    }
    setSiteMessages((prev) => prev.filter((m) => m.id !== id));
    flashStatus('Message supprimé définitivement');
  };

  const handleCreateTag = async (label: string) => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/tags', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ label }),
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      tags?: MessageTag[];
      messages?: SiteMessage[];
      error?: string;
    };
    if (!res.ok) {
      flashError(data.error || 'Impossible d’ajouter ce tag.');
      return;
    }
    if (Array.isArray(data.tags)) setMessageTags(data.tags);
    if (Array.isArray(data.messages)) setSiteMessages(data.messages);
    flashStatus('Tag officiel ajouté et autorisé');
  };

  const handleUpdateTag = async (id: string, patch: { label?: string; approved?: boolean }) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/tags/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      tags?: MessageTag[];
      messages?: SiteMessage[];
      error?: string;
    };
    if (!res.ok) {
      flashError(data.error || 'Impossible de modifier ce tag.');
      return;
    }
    if (Array.isArray(data.tags)) setMessageTags(data.tags);
    if (Array.isArray(data.messages)) setSiteMessages(data.messages);
    flashStatus('Tag mis à jour');
  };

  const handleMergeTag = async (sourceId: string, targetTagId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/tags/${encodeURIComponent(sourceId)}/merge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ targetTagId }),
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      tags?: MessageTag[];
      messages?: SiteMessage[];
      error?: string;
    };
    if (!res.ok) {
      flashError(data.error || 'Impossible de réattribuer ce tag.');
      return;
    }
    if (Array.isArray(data.tags)) setMessageTags(data.tags);
    if (Array.isArray(data.messages)) setSiteMessages(data.messages);
    flashStatus('Tag réattribué et fusionné');
  };

  const handleDeleteTag = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/tags/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.status === 401) {
      onLock();
      return;
    }
    const data = (await res.json()) as {
      ok?: boolean;
      tags?: MessageTag[];
      messages?: SiteMessage[];
      error?: string;
    };
    if (!res.ok) {
      flashError(data.error || 'Impossible de supprimer ce tag.');
      return;
    }
    if (Array.isArray(data.tags)) setMessageTags(data.tags);
    if (Array.isArray(data.messages)) setSiteMessages(data.messages);
    flashStatus('Tag supprimé du catalogue');
  };

  // All merged cards (default cards with overrides + custom cards)
  const allManagedCards = useMemo(() => {
    const defaultsWithState = ALL_DEFAULT_MANAGED_CARDS.map((base) => {
      const override = adminSettings.cardOverrides[base.id];
      const merged = override ? { ...base, ...override } : base;
      const isDeleted =
        adminSettings.deletedDefaultCardIds.includes(base.id) || Boolean(merged.hidden);
      return {
        ...merged,
        isDefault: true,
        isDeleted,
        isModified: Boolean(override),
      };
    });
    const customs = adminSettings.customCards.map((c) => ({
      ...c,
      isDefault: false,
      isDeleted: Boolean(c.hidden),
      isModified: false,
    }));
    return [...customs, ...defaultsWithState];
  }, [adminSettings]);

  const activeCardsCount = useMemo(
    () => allManagedCards.filter((c) => !c.isDeleted).length,
    [allManagedCards]
  );
  const disabledCardsCount = allManagedCards.length - activeCardsCount;

  const filteredCards = useMemo(() => {
    const q = normalizeSearchText(cardSearch);
    return allManagedCards.filter((c) => {
      if (cardPageFilter !== 'all' && c.pageId !== cardPageFilter) return false;
      if (cardStatusFilter === 'active' && c.isDeleted) return false;
      if (cardStatusFilter === 'disabled' && !c.isDeleted) return false;
      if (!q) return true;
      return normalizeSearchText(`${c.title} ${c.kicker} ${c.description} ${c.externalUrl || ''}`).includes(q);
    });
  }, [allManagedCards, cardPageFilter, cardStatusFilter, cardSearch]);

  const activeWorkbookCount = useMemo(
    () => workbookItems.filter((w) => !w.hidden).length,
    [workbookItems]
  );
  const disabledWorkbookCount = workbookItems.length - activeWorkbookCount;

  const filteredWorkbookItems = useMemo(() => {
    const q = normalizeSearchText(wbSearch);
    return workbookItems.filter((w) => {
      if (wbStatusFilter === 'active' && w.hidden) return false;
      if (wbStatusFilter === 'disabled' && !w.hidden) return false;
      if (!q) return true;
      return normalizeSearchText(`${w.title} ${w.familyLabel} ${w.summary}`).includes(q);
    });
  }, [workbookItems, wbStatusFilter, wbSearch]);

  const activePhotosCount = useMemo(
    () => galleryItems.filter((g) => !g.hidden).length,
    [galleryItems]
  );
  const disabledPhotosCount = galleryItems.length - activePhotosCount;

  const filteredGalleryItems = useMemo(() => {
    const q = normalizeSearchText(photoSearch);
    return galleryItems.filter((g) => {
      if (photoStatusFilter === 'active' && g.hidden) return false;
      if (photoStatusFilter === 'disabled' && !g.hidden) return false;
      if (!q) return true;
      return normalizeSearchText(`${g.title} ${g.caption} ${g.categoryLabel}`).includes(q);
    });
  }, [galleryItems, photoStatusFilter, photoSearch]);

  const externalAndChannelCards = useMemo(
    () =>
      allManagedCards.filter(
        (c) =>
          c.kind === 'external-link' ||
          c.kind === 'youtube-channel' ||
          c.kind === 'suno-profile' ||
          Boolean(c.externalUrl)
      ),
    [allManagedCards]
  );

  const totalTracksCount = useMemo(
    () => playlists.reduce((acc, pl) => acc + pl.tracks.length, 0),
    [playlists]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null,
    [playlists, selectedPlaylistId]
  );

  const filteredPlaylists = useMemo(() => {
    const q = normalizeSearchText(plSearch);
    if (!q) return playlists;
    return playlists.filter((pl) =>
      normalizeSearchText(`${pl.title} ${pl.description} ${pl.tags.join(' ')}`).includes(q)
    );
  }, [playlists, plSearch]);

  const visiblePagesCount = useMemo(() => {
    return PUBLIC_PAGE_OPTIONS.filter(
      (p) => adminSettings.pages[p.id]?.visible !== false
    ).length;
  }, [adminSettings.pages]);

  const activeSectionMeta =
    SECTION_NAV.find((s) => s.id === activeSection) || SECTION_NAV[0];

  const unreadMessagesCount = useMemo(
    () => siteMessages.filter((m) => !m.isRead).length,
    [siteMessages]
  );

  // Lock screen view
  if (!isUnlocked) {
    const isFirstRunClaim = adminAuthSource === 'unclaimed';

    return (
      <section id="site-admin" className="max-w-lg mx-auto py-8 sm:py-12">
        <div className="bg-[#FCFDFC] border border-[#163029]/15 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-xs font-semibold text-[#8A562C]">
              {isFirstRunClaim
                ? 'Première configuration · Backoffice Administrateur'
                : 'Accès protégé · Backoffice Administrateur'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              {isFirstRunClaim
                ? 'Définir votre code d’accès administrateur'
                : 'Déverrouiller la console de configuration'}
            </h2>
            <p className="text-sm text-[#2F4E42] leading-relaxed">
              {isFirstRunClaim
                ? 'Choisissez un code personnel (4 caractères minimum) pour protéger la messagerie, la modération des commentaires et la configuration complète du site.'
                : 'Saisissez votre code d’accès pour modérer la messagerie interne, paramétrer les pages publiques, gérer les cartes, objets 3D, playlists et liens.'}
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const clean = pinInput.trim();
              if (isFirstRunClaim) {
                if (clean.length < 4) {
                  setPinError('Choisissez un code d’au moins 4 caractères.');
                  return;
                }
                if (clean !== claimConfirmInput.trim()) {
                  setPinError('Les deux saisies ne correspondent pas.');
                  return;
                }
                setIsAuthenticating(true);
                const result = await onClaim(clean);
                setIsAuthenticating(false);
                if (result.ok) {
                  setPinError('');
                  setPinInput('');
                  setClaimConfirmInput('');
                } else {
                  setPinError(result.error || 'Initialisation impossible.');
                }
                return;
              }

              setIsAuthenticating(true);
              const result = await onUnlock(clean);
              setIsAuthenticating(false);
              if (result.ok) {
                setPinError('');
                setPinInput('');
              } else {
                setPinError(result.error || 'Code d’accès incorrect.');
              }
            }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="admin-pin-input"
                className="block text-xs font-semibold text-[#1F3A30] mb-1.5"
              >
                {isFirstRunClaim ? 'Nouveau code d’accès (4+ car.)' : 'Code d’accès administrateur'}
              </label>
              <input
                id="admin-pin-input"
                type="password"
                autoComplete={isFirstRunClaim ? 'new-password' : 'current-password'}
                required
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                placeholder="••••"
                className="w-full min-h-[46px] px-4 py-2 bg-white text-base font-mono tracking-widest text-[#11241E] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0369A1]"
              />
            </div>

            {isFirstRunClaim && (
              <div>
                <label
                  htmlFor="admin-pin-confirm"
                  className="block text-xs font-semibold text-[#1F3A30] mb-1.5"
                >
                  Confirmer le code d’accès
                </label>
                <input
                  id="admin-pin-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={claimConfirmInput}
                  onChange={(e) => {
                    setClaimConfirmInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="••••"
                  className="w-full min-h-[46px] px-4 py-2 bg-white text-base font-mono tracking-widest text-[#11241E] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0369A1]"
                />
              </div>
            )}

            {pinError && (
              <p role="alert" className="text-xs font-semibold text-[#9F1239]">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full min-h-[46px] px-5 py-2.5 bg-[#163029] text-[#F4FAF6] text-sm font-semibold rounded-xl hover:bg-[#1E4339] active:scale-[0.98] disabled:opacity-50 transition-all"
            >
              {isAuthenticating
                ? 'Vérification...'
                : isFirstRunClaim
                  ? 'Enregistrer le code et ouvrir le Backoffice'
                  : 'Ouvrir le Backoffice'}
            </button>

            <p className="text-xs text-[#3D5E52] leading-relaxed pt-3 border-t border-[#163029]/10">
              Vérification sécurisée côté serveur · Vous pouvez aussi définir{' '}
              <span className="font-mono font-semibold">ADMIN_PASSCODE</span> dans les Secrets.
            </p>
          </form>
        </div>
      </section>
    );
  }

  // Helpers for Cards CRUD
  const startEditCard = (card: ManagedCardItem & { isDeleted?: boolean }) => {
    setEditingCardId(card.id);
    setConfirmDeleteContentId(null);
    setCardForm({
      pageId: card.pageId,
      kind: card.kind,
      kicker: card.kicker || '',
      title: card.title || '',
      description: card.description || '',
      imageSrc: card.imageSrc || '',
      localMediaKey: card.localMediaKey,
      ctaLabel: card.ctaLabel || '',
      externalUrl: card.externalUrl || '',
      targetPage: card.targetPage || '',
      tone: card.tone || 'card',
      hidden: Boolean(card.hidden || card.isDeleted),
    });
  };

  const resetCardForm = () => {
    setEditingCardId(null);
    setCardForm({
      pageId: 'creation-media',
      kind: 'custom',
      kicker: '',
      title: '',
      description: '',
      imageSrc: '',
      localMediaKey: undefined,
      ctaLabel: 'Découvrir →',
      externalUrl: '',
      targetPage: '',
      tone: 'card',
      hidden: false,
    });
  };

  const handleSaveCardForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardForm.title.trim()) {
      flashError('Le titre de la carte est obligatoire.');
      return;
    }
    const cleanImg = sanitizeImageSrc(cardForm.imageSrc);
    const cleanExt = sanitizeExternalUrl(cardForm.externalUrl);

    if (editingCardId) {
      const isDefault = ALL_DEFAULT_MANAGED_CARDS.some((d) => d.id === editingCardId);
      if (isDefault) {
        onUpdateAdminSettings((prev) => ({
          ...prev,
          deletedDefaultCardIds: prev.deletedDefaultCardIds.filter((id) => id !== editingCardId),
          cardOverrides: {
            ...prev.cardOverrides,
            [editingCardId]: {
              pageId: cardForm.pageId,
              kind: cardForm.kind,
              kicker: cardForm.kicker.trim(),
              title: cardForm.title.trim(),
              description: cardForm.description.trim(),
              imageSrc: cleanImg,
              localMediaKey: cleanImg ? cardForm.localMediaKey : undefined,
              ctaLabel: cardForm.ctaLabel.trim() || undefined,
              externalUrl: cleanExt,
              targetPage: cardForm.targetPage || undefined,
              tone: cardForm.tone,
              hidden: Boolean(cardForm.hidden),
            },
          },
        }));
        flashStatus('Carte existante mise à jour');
      } else {
        onUpdateAdminSettings((prev) => ({
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === editingCardId
              ? {
                  ...c,
                  pageId: cardForm.pageId,
                  kind: cardForm.kind,
                  kicker: cardForm.kicker.trim() || 'Carte personnalisée',
                  title: cardForm.title.trim(),
                  description: cardForm.description.trim(),
                  imageSrc: cleanImg,
                  localMediaKey: cleanImg ? cardForm.localMediaKey : undefined,
                  ctaLabel: cardForm.ctaLabel.trim() || undefined,
                  externalUrl: cleanExt,
                  targetPage: cardForm.targetPage || undefined,
                  tone: cardForm.tone,
                  hidden: Boolean(cardForm.hidden),
                }
              : c
          ),
        }));
        flashStatus('Carte personnalisée mise à jour');
      }
      resetCardForm();
      return;
    }

    const created: ManagedCardItem = {
      id: `card-custom-${Date.now()}`,
      pageId: cardForm.pageId,
      kind: cleanExt ? 'external-link' : cardForm.kind,
      kicker: cardForm.kicker.trim() || 'Ajout Admin',
      title: cardForm.title.trim(),
      description: cardForm.description.trim(),
      imageSrc: cleanImg,
      localMediaKey: cleanImg ? cardForm.localMediaKey : undefined,
      ctaLabel: cardForm.ctaLabel.trim() || (cleanExt ? 'Ouvrir le lien ↗' : undefined),
      externalUrl: cleanExt,
      targetPage: cardForm.targetPage || undefined,
      tone: cardForm.tone,
      hidden: Boolean(cardForm.hidden),
      isDefault: false,
    };
    onUpdateAdminSettings((prev) => ({
      ...prev,
      customCards: [created, ...prev.customCards],
    }));
    resetCardForm();
    flashStatus('Nouvelle carte ajoutée sur la page publique');
  };

  const handleToggleCardEnabled = (card: ManagedCardItem & { isDefault: boolean; isDeleted?: boolean }) => {
    const currentlyDisabled = Boolean(card.isDeleted || card.hidden);
    const nextHidden = !currentlyDisabled;

    if (card.isDefault) {
      onUpdateAdminSettings((prev) => ({
        ...prev,
        deletedDefaultCardIds: prev.deletedDefaultCardIds.filter((id) => id !== card.id),
        cardOverrides: {
          ...prev.cardOverrides,
          [card.id]: {
            ...(prev.cardOverrides[card.id] || {}),
            hidden: nextHidden,
          },
        },
      }));
    } else {
      onUpdateAdminSettings((prev) => ({
        ...prev,
        customCards: prev.customCards.map((c) =>
          c.id === card.id ? { ...c, hidden: nextHidden } : c
        ),
      }));
    }

    if (editingCardId === card.id) {
      setCardForm((prev) => ({ ...prev, hidden: nextHidden }));
    }
    setConfirmDeleteContentId(null);
    flashStatus(
      nextHidden
        ? 'Carte désactivée (masquée du site public)'
        : 'Carte réactivée sur le site public'
    );
  };

  const handlePermanentDeleteCard = (card: ManagedCardItem & { isDefault: boolean }) => {
    if (card.isDefault) return;
    onUpdateAdminSettings((prev) => ({
      ...prev,
      customCards: prev.customCards.filter((c) => c.id !== card.id),
    }));
    if (editingCardId === card.id) resetCardForm();
    setConfirmDeleteContentId(null);
    flashStatus('Carte personnalisée supprimée définitivement');
  };

  const handleRestoreDefaultCard = (cardId: string) => {
    onUpdateAdminSettings((prev) => {
      const nextOverrides = { ...prev.cardOverrides };
      delete nextOverrides[cardId];
      return {
        ...prev,
        deletedDefaultCardIds: prev.deletedDefaultCardIds.filter((id) => id !== cardId),
        cardOverrides: nextOverrides,
      };
    });
    if (editingCardId === cardId) resetCardForm();
    flashStatus('Carte d’origine restaurée');
  };

  // Workbook CRUD handlers
  const startEditWorkbook = (item: WorkbookItem) => {
    setEditingWbId(item.id);
    setConfirmDeleteContentId(null);
    setWbForm({
      title: item.title,
      family: item.family,
      yearLabel: item.yearLabel,
      status: item.status,
      summary: item.summary,
      story: item.story,
      materialsText: item.materials.join('\n'),
      stepsText: item.steps.join('\n'),
      imageSrc: item.imageSrc || '',
      localMediaKey: item.localMediaKey,
      featured: item.featured,
      hidden: Boolean(item.hidden),
    });
  };

  const resetWorkbookForm = () => {
    setEditingWbId(null);
    setWbForm({
      title: '',
      family: 'bricolage-couture-modelisme-jardin',
      yearLabel: '2026',
      status: 'termine',
      summary: '',
      story: '',
      materialsText: '',
      stepsText: '',
      imageSrc: '',
      localMediaKey: undefined,
      featured: true,
      hidden: false,
    });
  };

  const handleSaveWorkbook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wbForm.title.trim()) return;
    const famLabel =
      WORKBOOK_FAMILIES.find((f) => f.id === wbForm.family)?.label ||
      'Bricolage, Couture, Modélisme & Jardinage';
    const materials = wbForm.materialsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const steps = wbForm.stepsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const tone: WorkbookItem['tone'] =
      wbForm.family === 'bricolage-couture-modelisme-jardin' ||
      wbForm.family === 'cuisine-gastronomie'
        ? 'wood'
        : wbForm.family === 'visites-monuments-nature' || wbForm.family === 'audio-visuel'
          ? 'sky'
          : 'sage';
    const cleanImg = sanitizeImageSrc(wbForm.imageSrc);

    if (editingWbId) {
      onChangeWorkbookItems(
        workbookItems.map((w) =>
          w.id === editingWbId
            ? {
                ...w,
                title: wbForm.title.trim(),
                family: wbForm.family,
                familyLabel: famLabel,
                yearLabel: wbForm.yearLabel.trim() || '2026',
                status: wbForm.status,
                summary: wbForm.summary.trim() || w.summary,
                story: wbForm.story.trim() || w.story,
                materials: materials.length > 0 ? materials : w.materials,
                steps: steps.length > 0 ? steps : w.steps,
                imageSrc: cleanImg,
                localMediaKey: cleanImg ? wbForm.localMediaKey : undefined,
                featured: wbForm.featured,
                hidden: Boolean(wbForm.hidden),
                tone,
              }
            : w
        )
      );
      resetWorkbookForm();
      flashStatus('Fiche Création mise à jour');
      return;
    }

    const created: WorkbookItem = {
      id: `wb-${Date.now()}`,
      family: wbForm.family,
      familyLabel: famLabel,
      title: wbForm.title.trim(),
      summary: wbForm.summary.trim() || 'Réalisation documentée depuis le backoffice.',
      story: wbForm.story.trim() || wbForm.summary.trim() || 'Projet ajouté depuis le backoffice.',
      materials: materials.length > 0 ? materials : ['Outillage et fournitures d’atelier'],
      steps: steps.length > 0 ? steps : ['Conception', 'Réalisation & finition'],
      status: wbForm.status,
      yearLabel: wbForm.yearLabel.trim() || '2026',
      imageSrc: cleanImg,
      localMediaKey: cleanImg ? wbForm.localMediaKey : undefined,
      featured: wbForm.featured,
      hidden: Boolean(wbForm.hidden),
      tone,
    };
    onChangeWorkbookItems([created, ...workbookItems]);
    resetWorkbookForm();
    flashStatus('Nouvelle création publiée');
  };

  const handleToggleWorkbookEnabled = (item: WorkbookItem) => {
    const nextHidden = !item.hidden;
    onChangeWorkbookItems(
      workbookItems.map((w) => (w.id === item.id ? { ...w, hidden: nextHidden } : w))
    );
    if (editingWbId === item.id) {
      setWbForm((prev) => ({ ...prev, hidden: nextHidden }));
    }
    setConfirmDeleteContentId(null);
    flashStatus(
      nextHidden
        ? 'Création désactivée (masquée du site public)'
        : 'Création réactivée sur le site public'
    );
  };

  // Photos CRUD handlers
  const resetPhotoForm = () => {
    setEditingPhotoId(null);
    setPhotoForm({
      title: '',
      caption: '',
      category: 'bricolage-jardin',
      src: '',
      localMediaKey: undefined,
      hidden: false,
    });
  };

  const handleSavePhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoForm.title.trim()) return;
    const catMeta =
      GALLERY_CATEGORIES.find((c) => c.id === photoForm.category) || GALLERY_CATEGORIES[0];
    const cleanSrc = sanitizeImageSrc(photoForm.src);

    if (editingPhotoId) {
      onChangeGalleryItems(
        galleryItems.map((g) =>
          g.id === editingPhotoId
            ? {
                ...g,
                title: photoForm.title.trim(),
                caption: photoForm.caption.trim() || g.caption,
                category: photoForm.category,
                categoryLabel: catMeta.label,
                accentColor: catMeta.color,
                src: cleanSrc,
                localMediaKey: cleanSrc ? photoForm.localMediaKey : undefined,
                hidden: Boolean(photoForm.hidden),
              }
            : g
        )
      );
      resetPhotoForm();
      flashStatus('Photo mise à jour');
      return;
    }

    const created: GalleryPhotoItem = {
      id: `gal-admin-${Date.now()}`,
      category: photoForm.category,
      categoryLabel: catMeta.label,
      title: photoForm.title.trim(),
      caption: photoForm.caption.trim() || 'Photo ajoutée depuis le backoffice administrateur.',
      src: cleanSrc,
      localMediaKey: cleanSrc ? photoForm.localMediaKey : undefined,
      accentColor: catMeta.color,
      hidden: Boolean(photoForm.hidden),
    };
    onChangeGalleryItems([created, ...galleryItems]);
    resetPhotoForm();
    flashStatus('Nouvelle photo ajoutée à la galerie');
  };

  const handleTogglePhotoEnabled = (photo: GalleryPhotoItem) => {
    const nextHidden = !photo.hidden;
    onChangeGalleryItems(
      galleryItems.map((g) => (g.id === photo.id ? { ...g, hidden: nextHidden } : g))
    );
    if (editingPhotoId === photo.id) {
      setPhotoForm((prev) => ({ ...prev, hidden: nextHidden }));
    }
    setConfirmDeleteContentId(null);
    flashStatus(
      nextHidden
        ? 'Photo désactivée (masquée de la galerie publique)'
        : 'Photo réactivée dans la galerie publique'
    );
  };

  const handleImagePickerSelect = (result: SelectedImageResult) => {
    const ctx = imagePickerContext;
    if (!ctx) return;

    const nextSrc = result.imageSrc || '';
    const nextKey = result.imageSrc ? result.localMediaKey : undefined;

    if (ctx.target === 'form') {
      if (ctx.kind === 'card') {
        setCardForm((prev) => ({ ...prev, imageSrc: nextSrc, localMediaKey: nextKey }));
      } else if (ctx.kind === 'workbook') {
        setWbForm((prev) => ({ ...prev, imageSrc: nextSrc, localMediaKey: nextKey }));
      } else {
        setPhotoForm((prev) => ({ ...prev, src: nextSrc, localMediaKey: nextKey }));
      }
      setImagePickerContext(null);
      flashStatus(nextSrc ? 'Image sélectionnée dans le formulaire' : 'Image retirée du formulaire');
      return;
    }

    // Direct row update
    if (ctx.kind === 'card') {
      const isDefault = ALL_DEFAULT_MANAGED_CARDS.some((d) => d.id === ctx.id);
      if (isDefault) {
        onUpdateAdminSettings((prev) => ({
          ...prev,
          cardOverrides: {
            ...prev.cardOverrides,
            [ctx.id]: {
              ...(prev.cardOverrides[ctx.id] || {}),
              imageSrc: result.imageSrc,
              localMediaKey: nextKey,
            },
          },
        }));
      } else {
        onUpdateAdminSettings((prev) => ({
          ...prev,
          customCards: prev.customCards.map((c) =>
            c.id === ctx.id ? { ...c, imageSrc: result.imageSrc, localMediaKey: nextKey } : c
          ),
        }));
      }
      if (editingCardId === ctx.id) {
        setCardForm((prev) => ({ ...prev, imageSrc: nextSrc, localMediaKey: nextKey }));
      }
    } else if (ctx.kind === 'workbook') {
      onChangeWorkbookItems(
        workbookItems.map((w) =>
          w.id === ctx.id ? { ...w, imageSrc: result.imageSrc, localMediaKey: nextKey } : w
        )
      );
      if (editingWbId === ctx.id) {
        setWbForm((prev) => ({ ...prev, imageSrc: nextSrc, localMediaKey: nextKey }));
      }
    } else {
      onChangeGalleryItems(
        galleryItems.map((g) =>
          g.id === ctx.id ? { ...g, src: result.imageSrc, localMediaKey: nextKey } : g
        )
      );
      if (editingPhotoId === ctx.id) {
        setPhotoForm((prev) => ({ ...prev, src: nextSrc, localMediaKey: nextKey }));
      }
    }

    setImagePickerContext(null);
    flashStatus(result.imageSrc ? 'Image mise à jour' : 'Image retirée');
  };

  // Playlist & Track handlers
  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlTitle.trim()) return;
    const newId = `pl-custom-${Date.now()}`;
    const created: UnifiedPlaylist = {
      id: newId,
      title: newPlTitle.trim(),
      description: newPlDesc.trim() || 'Playlist créée depuis le backoffice administrateur.',
      tags: parseTagsInput(newPlTags).length > 0 ? parseTagsInput(newPlTags) : ['Personnel', 'Local'],
      externalUrl: sanitizeExternalUrl(newPlUrl),
      isLocalCustom: true,
      createdAt: new Date().toISOString(),
      tracks: [],
    };
    onChangePlaylists((prev) => [created, ...prev]);
    setSelectedPlaylistId(newId);
    setNewPlTitle('');
    setNewPlDesc('');
    setNewPlTags('');
    setNewPlUrl('');
    flashStatus('Nouvelle playlist créée');
  };

  const handleSavePlaylistMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlaylist || !editPlTitle.trim()) return;
    onChangePlaylists((prev) =>
      prev.map((pl) =>
        pl.id === activePlaylist.id
          ? {
              ...pl,
              title: editPlTitle.trim(),
              description: editPlDesc.trim(),
              tags: parseTagsInput(editPlTags),
              externalUrl: sanitizeExternalUrl(editPlUrl),
            }
          : pl
      )
    );
    setEditingPlaylistMeta(false);
    flashStatus('Playlist mise à jour');
  };

  const handleAddTrackToSelectedPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlaylist) return;
    const sourceRaw = newTrackSource.trim();
    if (!newTrackTitle.trim() || !sourceRaw) {
      flashError('Indiquez un titre et un lien / identifiant valide.');
      return;
    }

    const sunoId = extractSunoIdFromInput(sourceRaw);
    const ytId = extractYouTubeIdFromInput(sourceRaw);
    const safeUrl = sanitizeExternalUrl(sourceRaw);

    let resolvedKind = newTrackType;
    if (resolvedKind === 'auto') {
      if (sunoId) resolvedKind = 'suno-embed';
      else if (ytId) resolvedKind = 'youtube-embed';
      else if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(sourceRaw)) resolvedKind = 'video-url';
      else resolvedKind = 'audio-url';
    }

    let track: UnifiedPlaylistTrack | null = null;
    const tags = parseTagsInput(newTrackTags);

    if (resolvedKind === 'suno-embed') {
      if (!sunoId) {
        flashError('Lien ou identifiant Suno invalide.');
        return;
      }
      track = {
        id: `suno-${sunoId}-${Date.now()}`,
        kind: 'suno-embed',
        title: newTrackTitle.trim(),
        artistOrAlbum: newTrackArtist.trim() || activePlaylist.title,
        durationSec: 0,
        description: newTrackDesc.trim() || 'Morceau Suno ajouté depuis le backoffice.',
        tags: tags.length > 0 ? tags : ['Suno', 'Musique'],
        sunoId,
        embedUrl: `https://suno.com/embed/${sunoId}`,
        externalUrl: `https://suno.com/song/${sunoId}`,
      };
    } else if (resolvedKind === 'youtube-embed') {
      if (!ytId) {
        flashError('Lien ou identifiant vidéo YouTube invalide.');
        return;
      }
      track = {
        id: `yt-${ytId}-${Date.now()}`,
        kind: 'youtube-embed',
        title: newTrackTitle.trim(),
        artistOrAlbum: newTrackArtist.trim() || 'YouTube',
        durationSec: 0,
        description: newTrackDesc.trim() || 'Vidéo YouTube ajoutée depuis le backoffice.',
        tags: tags.length > 0 ? tags : ['YouTube', 'Vidéo'],
        youtubeId: ytId,
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
        externalUrl: `https://www.youtube.com/watch?v=${ytId}`,
        coverUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      };
    } else {
      if (!safeUrl) {
        flashError('Saisissez une URL https:// valide pour ce fichier audio ou vidéo.');
        return;
      }
      track = {
        id: `media-url-${Date.now()}`,
        kind: resolvedKind === 'video-url' ? 'video-url' : 'audio-url',
        title: newTrackTitle.trim(),
        artistOrAlbum: newTrackArtist.trim() || activePlaylist.title,
        durationSec: 180,
        description: newTrackDesc.trim() || 'Média ajouté depuis le backoffice.',
        tags: tags.length > 0 ? tags : [resolvedKind === 'video-url' ? 'Vidéo' : 'Audio'],
        srcUrl: safeUrl,
      };
    }

    onChangePlaylists((prev) =>
      prev.map((pl) =>
        pl.id === activePlaylist.id
          ? {
              ...pl,
              coverUrl: pl.coverUrl || track!.coverUrl,
              tracks: [...pl.tracks, track!],
            }
          : pl
      )
    );
    setNewTrackTitle('');
    setNewTrackSource('');
    setNewTrackArtist('');
    setNewTrackTags('');
    setNewTrackDesc('');
    flashStatus(`Titre ajouté dans « ${activePlaylist.title} »`);
  };

  // External Link / YouTube Channel / Suno Card creator
  const handleAddExternalCard = (e: React.FormEvent) => {
    e.preventDefault();
    const safe = sanitizeExternalUrl(linkUrl);
    if (!linkTitle.trim() || !safe) {
      flashError('Indiquez un titre et une URL https:// valide.');
      return;
    }
    const defaultKicker =
      linkKind === 'youtube-channel'
        ? 'Chaîne / Playlist YouTube'
        : linkKind === 'suno-profile'
          ? 'Musique · Suno'
          : 'Lien externe';
    const defaultCta =
      linkKind === 'youtube-channel'
        ? 'Voir sur YouTube ↗'
        : linkKind === 'suno-profile'
          ? 'Écouter sur Suno ↗'
          : 'Ouvrir le lien ↗';

    const created: ManagedCardItem = {
      id: `link-${Date.now()}`,
      pageId: linkPage,
      kind: linkKind,
      kicker: linkKicker.trim() || defaultKicker,
      title: linkTitle.trim(),
      description:
        linkDesc.trim() ||
        (linkKind === 'youtube-channel'
          ? 'Chaîne ou sélection de vidéos YouTube ajoutée depuis le backoffice.'
          : 'Ressource externe ajoutée depuis le backoffice administrateur.'),
      externalUrl: safe,
      ctaLabel: linkCta.trim() || defaultCta,
      tone: linkTone,
      hidden: false,
      isDefault: false,
    };

    onUpdateAdminSettings((prev) => ({
      ...prev,
      customCards: [created, ...prev.customCards],
    }));
    setLinkKicker('');
    setLinkTitle('');
    setLinkDesc('');
    setLinkUrl('');
    setLinkCta('');
    flashStatus('Carte lien externe ajoutée et visible sur la page cible');
  };

  // 3D Model Add / Edit / Delete / Reorder handlers
  const handleAdd3DModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (model3dMode === 'file') {
      if (!model3dFile) {
        flashError('Sélectionnez un fichier 3D (.3mf, .stl, .obj, .glb, .gltf ou .ply).');
        return;
      }
      const ext = (model3dFile.name.split('.').pop() || '').toUpperCase();
      const validExts: Model3DFormat[] = ['3MF', 'STL', 'OBJ', 'GLB', 'GLTF', 'PLY'];
      if (!validExts.includes(ext as Model3DFormat)) {
        flashError('Format non pris en charge. Utilisez .3mf, .stl, .obj, .glb, .gltf ou .ply.');
        return;
      }
      setIsSaving3d(true);
      try {
        const label =
          model3dLabel.trim() ||
          `${model3dFile.name.replace(/\.[^.]+$/, '')} (${ext})`;

        if (adminToken) {
          const uploaded = await uploadAdminMediaFile(
            model3dFile,
            'model3d',
            adminToken,
            model3dFile.name
          );
          if (uploaded.ok && uploaded.url) {
            const created: Managed3DModelItem = {
              id: `model-srv-${Date.now()}`,
              label,
              subtitle:
                model3dSubtitle.trim() ||
                `Objet ${ext} hébergé sur le serveur (${(model3dFile.size / 1024).toFixed(0)} Ko)`,
              format: ext as Model3DFormat,
              sourceType: 'url',
              url: uploaded.url,
              fileName: model3dFile.name,
              visible: true,
              isDefault: false,
              createdAt: new Date().toISOString().slice(0, 10),
            };
            onUpdateAdminSettings((prev) => ({
              ...prev,
              models3d: [created, ...prev.models3d],
            }));
            setModel3dLabel('');
            setModel3dSubtitle('');
            setModel3dFile(null);
            flashStatus(`Objet 3D « ${label} » hébergé sur le serveur`);
            return;
          }
        }

        const buffer = await model3dFile.arrayBuffer();
        const id = `model-idb-${Date.now()}`;
        const ok = await saveLocal3DFile(id, buffer);
        if (!ok) {
          flashError('Impossible de stocker ce fichier dans IndexedDB (quota ou navigateur privé).');
          return;
        }
        const created: Managed3DModelItem = {
          id,
          label,
          subtitle:
            model3dSubtitle.trim() ||
            `Objet ${ext} enregistré localement (${(model3dFile.size / 1024).toFixed(0)} Ko)`,
          format: ext as Model3DFormat,
          sourceType: 'idb',
          fileName: model3dFile.name,
          visible: true,
          isDefault: false,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        onUpdateAdminSettings((prev) => ({
          ...prev,
          models3d: [created, ...prev.models3d],
        }));
        setModel3dLabel('');
        setModel3dSubtitle('');
        setModel3dFile(null);
        flashStatus(`Objet 3D « ${label} » enregistré dans le lecteur 3D`);
      } catch {
        flashError('Erreur lors de la lecture du fichier 3D.');
      } finally {
        setIsSaving3d(false);
      }
      return;
    }

    // URL mode
    const safeUrl = sanitizeExternalUrl(model3dUrl);
    if (!model3dLabel.trim() || !safeUrl) {
      flashError('Saisissez un nom et une URL https:// valide vers un fichier 3D.');
      return;
    }
    const created: Managed3DModelItem = {
      id: `model-url-${Date.now()}`,
      label: model3dLabel.trim(),
      subtitle: model3dSubtitle.trim() || `Objet ${model3dFormat} chargé par lien URL`,
      format: model3dFormat,
      sourceType: 'url',
      url: safeUrl,
      fileName: `${model3dLabel.trim()}.${model3dFormat.toLowerCase()}`,
      visible: true,
      isDefault: false,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateAdminSettings((prev) => ({
      ...prev,
      models3d: [created, ...prev.models3d],
    }));
    setModel3dLabel('');
    setModel3dSubtitle('');
    setModel3dUrl('');
    flashStatus(`Objet 3D « ${created.label} » ajouté au catalogue`);
  };

  const handleDelete3DModel = async (model: Managed3DModelItem) => {
    if (model.sourceType === 'idb') {
      await deleteLocal3DFile(model.id);
    }
    onUpdateAdminSettings((prev) => ({
      ...prev,
      models3d: prev.models3d.filter((m) => m.id !== model.id),
    }));
    flashStatus(`Objet 3D « ${model.label} » supprimé`);
  };

  const handleMove3DModel = (index: number, delta: -1 | 1) => {
    onUpdateAdminSettings((prev) => {
      const next = [...prev.models3d];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, models3d: next };
    });
  };

  // Current selected page override draft
  const selectedPageOverride = adminSettings.pages[selectedPageEditId] || { visible: true };
  const updateSelectedPageField = (patch: Record<string, string | boolean | undefined>) => {
    onUpdateAdminSettings((prev) => ({
      ...prev,
      pages: {
        ...prev.pages,
        [selectedPageEditId]: {
          ...(prev.pages[selectedPageEditId] || {}),
          visible: prev.pages[selectedPageEditId]?.visible !== false,
          ...patch,
        },
      },
    }));
  };

  return (
    <section id="site-admin" className="space-y-5 min-w-0">
      {/* Top Contextual Header Bar (Breadcrumb + 2 primary actions) */}
      <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#3D5E52]">
            <span>Backoffice Admin</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#0369A1] font-semibold">{activeSectionMeta.label}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
            Configuration complète du site public
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onToggleAutoPublish && (
            <button
              type="button"
              onClick={onToggleAutoPublish}
              title="Basculer entre publication automatique et mode brouillon local"
              className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                autoPublishToServer
                  ? 'bg-[#EEF6FA] border-[#0284C7]/30 text-[#0369A1]'
                  : 'bg-[#FEF3C7] border-[#D97706]/40 text-[#92400E]'
              }`}
            >
              {autoPublishToServer ? 'Publication auto : Activée' : 'Mode brouillon (manuel)'}
            </button>
          )}
          {onSyncServerNow && (
            <button
              type="button"
              onClick={async () => {
                const ok = await onSyncServerNow();
                if (ok) {
                  flashStatus('Configuration publiée sur le serveur pour tous les visiteurs');
                } else {
                  flashError('Impossible de synchroniser sur le serveur pour le moment.');
                }
              }}
              title={
                serverSyncAt
                  ? `Dernière publication serveur : ${new Date(serverSyncAt).toLocaleString('fr-FR')}`
                  : 'Publier la configuration pour tous les visiteurs'
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                serverSyncStatus === 'error'
                  ? 'bg-[#FFF1F2] border-[#9F1239]/30 text-[#9F1239]'
                  : serverSyncStatus === 'saving'
                    ? 'bg-[#FEF3C7] border-[#D97706]/35 text-[#92400E]'
                    : !autoPublishToServer && hasPendingServerChanges
                      ? 'bg-[#D97706] border-[#B45309] text-white hover:bg-[#B45309]'
                      : serverSyncStatus === 'saved'
                        ? 'bg-[#E6F4EC] border-[#16A34A]/35 text-[#14532D]'
                        : 'bg-white border-[#163029]/18 text-[#11241E] hover:border-[#0369A1]'
              }`}
            >
              {serverSyncStatus === 'saving'
                ? 'Publication serveur…'
                : !autoPublishToServer && hasPendingServerChanges
                  ? 'Brouillon · Publier maintenant'
                  : serverSyncStatus === 'saved'
                    ? '✓ Publié en ligne'
                    : serverSyncStatus === 'error'
                      ? 'Réessayer publication'
                      : 'Publier en ligne'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const res = onExportJson();
              if (res && res.omittedLocalMedia > 0) {
                flashStatus(
                  `Sauvegarde JSON téléchargée (${res.omittedLocalMedia} média(s) importé(s) depuis votre appareil non inclus dans le JSON)`
                );
              } else {
                flashStatus('Sauvegarde JSON complète téléchargée');
              }
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap shrink-0"
          >
            Sauvegarder JSON
          </button>
          <button
            type="button"
            onClick={onLock}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F6ECE0] border border-[#B47846]/35 text-xs font-semibold text-[#23170E] hover:border-[#8A562C] whitespace-nowrap shrink-0"
          >
            Verrouiller
          </button>
        </div>
      </div>

      {/* Inline feedback status / alert */}
      {statusMessage && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[#E6F4EC] border border-[#16A34A]/30 text-xs sm:text-sm font-semibold text-[#14532D]"
        >
          Confirmé · {statusMessage}
        </div>
      )}
      {errorBanner && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-[#FFF1F2] border border-[#DC2626]/30 text-xs sm:text-sm font-semibold text-[#9F1239]"
        >
          Attention · {errorBanner}
        </div>
      )}

      {/* Main Workspace Grid: Fixed Sidebar (250px) + Content Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar Navigation */}
        <aside
          aria-label="Modules du backoffice"
          className="lg:col-span-3 bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-2.5 lg:sticky lg:top-24"
        >
          <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {SECTION_NAV.map((item) => {
              const isCurrent = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-left text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap lg:whitespace-normal shrink-0 flex items-center justify-between gap-2 ${
                    isCurrent
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'text-[#244237] hover:bg-[#EAF4EE] hover:text-[#11241E]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'messages' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        unreadMessagesCount > 0
                          ? 'px-1.5 py-0.5 rounded-md bg-[#0369A1] text-white'
                          : 'opacity-80'
                      }`}
                    >
                      {unreadMessagesCount > 0
                        ? `${unreadMessagesCount} non lu${unreadMessagesCount > 1 ? 's' : ''}`
                        : siteMessages.length}
                    </span>
                  )}
                  {item.id === 'models3d' && (
                    <span className="font-mono text-[11px] tabular-nums opacity-80">
                      {adminSettings.models3d.length}
                    </span>
                  )}
                  {item.id === 'playlists' && (
                    <span className="font-mono text-[11px] tabular-nums opacity-80">
                      {playlists.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 min-w-0 space-y-5">
          {/* 1. VUE D'ENSEMBLE */}
          {activeSection === 'overview' && (
            <div className="space-y-5">
              {/* Real KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                {[
                  {
                    label: 'Messagerie',
                    value:
                      unreadMessagesCount > 0
                        ? `${unreadMessagesCount} non lu${unreadMessagesCount > 1 ? 's' : ''}`
                        : String(siteMessages.length),
                    target: 'messages' as BackofficeSectionId,
                  },
                  { label: 'Pages visibles', value: `${visiblePagesCount}/${PUBLIC_PAGE_OPTIONS.length}`, target: 'pages' as BackofficeSectionId },
                  { label: 'Cartes & liens', value: String(allManagedCards.filter((c) => !c.isDeleted).length), target: 'cartes' as BackofficeSectionId },
                  { label: 'Objets 3D', value: String(adminSettings.models3d.length), target: 'models3d' as BackofficeSectionId },
                  { label: 'Playlists / Titres', value: `${playlists.length} / ${totalTracksCount}`, target: 'playlists' as BackofficeSectionId },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setActiveSection(stat.target)}
                    className="bg-[#FCFDFC] border border-[#163029]/14 hover:border-[#0369A1] rounded-2xl p-4 text-left transition-colors space-y-1"
                  >
                    <p className="text-xs text-[#3D5E52]">{stat.label}</p>
                    <p className="font-mono text-xl font-semibold text-[#11241E] tabular-nums">
                      {stat.value}
                    </p>
                  </button>
                ))}
              </div>

              {/* Quick Actions */}
              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Ajouter rapidement un contenu
                  </h3>
                  <p className="text-xs text-[#3D5E52]">
                    Chaque élément ajouté ici apparaît instantanément dans la partie publique du site.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSection('models3d')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E0F2FE]/80 border border-[#0284C7]/30 text-left text-xs font-semibold text-[#0F2734] hover:border-[#0369A1]"
                  >
                    + Ajouter un objet 3D (.3mf, .stl, .glb)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('playlists')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EAF4EE] border border-[#1E5643]/25 text-left text-xs font-semibold text-[#11241E] hover:border-[#163029]"
                  >
                    + Ajouter une playlist, musique ou vidéo
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('liens')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F6ECE0] border border-[#B47846]/30 text-left text-xs font-semibold text-[#23170E] hover:border-[#8A562C]"
                  >
                    + Ajouter une chaîne YouTube ou lien externe
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContentSubTab('cards');
                      setActiveSection('cartes');
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#163029]/16 text-left text-xs font-semibold text-[#11241E] hover:border-[#0369A1]"
                  >
                    Modifier / supprimer une carte existante
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('pages')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#163029]/16 text-left text-xs font-semibold text-[#11241E] hover:border-[#0369A1]"
                  >
                    Paramétrer les pages &amp; modules publics
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('textes')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#163029]/16 text-left text-xs font-semibold text-[#11241E] hover:border-[#0369A1]"
                  >
                    Modifier les textes d’accueil &amp; identité
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('messages')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EEF6FA] border border-[#0284C7]/30 text-left text-xs font-semibold text-[#0F2734] hover:border-[#0369A1]"
                  >
                    Modérer les messages &amp; commentaires ({siteMessages.length})
                  </button>
                </div>
              </div>

              {/* Quick Preview Links to Public Pages */}
              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#11241E]">
                  Prévisualiser une page publique
                </h3>
                <div className="flex flex-wrap gap-2">
                  {PUBLIC_PAGE_OPTIONS.map((page) => {
                    const isHidden = adminSettings.pages[page.id]?.visible === false;
                    return (
                      <button
                        key={page.id}
                        type="button"
                        onClick={() => onNavigatePublicPage(page.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                          isHidden
                            ? 'bg-[#FEF3C7]/60 border-[#D97706]/35 text-[#92400E]'
                            : 'bg-white border-[#163029]/15 text-[#11241E] hover:border-[#0369A1]'
                        }`}
                      >
                        {adminSettings.pages[page.id]?.navLabel || page.label}
                        {isHidden ? ' (masquée)' : ' →'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. PAGES & NAVIGATION */}
          {activeSection === 'pages' && (
            <div className="space-y-5">
              {/* Global Public Features Toggles */}
              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Modules globaux de la partie publique
                  </h3>
                  <p className="text-xs text-[#3D5E52]">
                    Activez ou masquez les grands blocs visibles par vos visiteurs sans code d’accès.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  {(
                    [
                      { key: 'showFloatingPlayer', label: 'Lecteur multimédia flottant (bas droite)' },
                      { key: 'show3dViewer', label: 'Lecteur d’objets 3D (page Création média)' },
                      { key: 'showMusicLibrary', label: 'Bibliothèque de playlists locales' },
                      { key: 'showHomePlaylistsCta', label: 'Bouton « Écouter mes playlists » en accueil' },
                      { key: 'showHomeDiaporama', label: 'Bouton Diaporama photo en accueil' },
                      { key: 'showHomeCrossViews', label: 'Bloc transversal Photos & Créations en accueil' },
                    ] as const
                  ).map((toggle) => (
                    <label
                      key={toggle.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#163029]/12 bg-white cursor-pointer"
                    >
                      <span className="font-medium text-[#11241E]">{toggle.label}</span>
                      <input
                        type="checkbox"
                        checked={adminSettings.ui[toggle.key]}
                        onChange={(e) => {
                          onUpdateAdminSettings((prev) => ({
                            ...prev,
                            ui: { ...prev.ui, [toggle.key]: e.target.checked },
                          }));
                          flashStatus('Option d’affichage mise à jour');
                        }}
                        className="w-4 h-4 accent-[#163029]"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#163029]/10">
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Bouton principal Accueil
                    </label>
                    <input
                      type="text"
                      value={adminSettings.ui.homePrimaryCtaLabel}
                      onChange={(e) =>
                        onUpdateAdminSettings((prev) => ({
                          ...prev,
                          ui: { ...prev.ui, homePrimaryCtaLabel: e.target.value },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Bouton Playlists Accueil
                    </label>
                    <input
                      type="text"
                      value={adminSettings.ui.homePlaylistsCtaLabel}
                      onChange={(e) =>
                        onUpdateAdminSettings((prev) => ({
                          ...prev,
                          ui: { ...prev.ui, homePlaylistsCtaLabel: e.target.value },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Signature pied de page (optionnel)
                    </label>
                    <input
                      type="text"
                      value={adminSettings.ui.footerSignature}
                      onChange={(e) =>
                        onUpdateAdminSettings((prev) => ({
                          ...prev,
                          ui: { ...prev.ui, footerSignature: e.target.value },
                        }))
                      }
                      placeholder="Par défaut : Nom · Rôle · Domaine"
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              {/* Per-Page Configurator */}
              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#11241E]">
                      Paramétrage page par page (visibilité, menu &amp; en-têtes)
                    </h3>
                    <p className="text-xs text-[#3D5E52]">
                      Sélectionnez une page pour personnaliser son intitulé dans le menu, la masquer ou surcharger son en-tête.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigatePublicPage(selectedPageEditId)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] text-xs font-semibold text-[#0369A1]"
                  >
                    Voir cette page →
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#163029]/10">
                  {PUBLIC_PAGE_OPTIONS.map((page) => {
                    const active = selectedPageEditId === page.id;
                    const hidden = adminSettings.pages[page.id]?.visible === false;
                    return (
                      <button
                        key={page.id}
                        type="button"
                        onClick={() => setSelectedPageEditId(page.id)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                            : hidden
                              ? 'bg-[#FEF3C7]/70 border-[#D97706]/35 text-[#92400E]'
                              : 'bg-white border-[#163029]/14 text-[#11241E] hover:border-[#0369A1]'
                        }`}
                      >
                        {page.label}
                        {hidden ? ' · Masquée' : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  {selectedPageEditId !== 'accueil' && (
                    <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[#163029]/12 bg-white cursor-pointer">
                      <span className="text-xs sm:text-sm font-semibold text-[#11241E]">
                        Afficher cette page dans la navigation publique
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedPageOverride.visible !== false}
                        onChange={(e) => {
                          updateSelectedPageField({ visible: e.target.checked });
                          flashStatus('Visibilité de la page mise à jour');
                        }}
                        className="w-4 h-4 accent-[#163029]"
                      />
                    </label>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                        Libellé dans le menu supérieur
                      </label>
                      <input
                        type="text"
                        value={selectedPageOverride.navLabel || ''}
                        onChange={(e) => updateSelectedPageField({ navLabel: e.target.value })}
                        placeholder="Laisser vide pour le nom par défaut"
                        className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                        Sous-titre dans le menu mobile / recherche
                      </label>
                      <input
                        type="text"
                        value={selectedPageOverride.subtitle || ''}
                        onChange={(e) => updateSelectedPageField({ subtitle: e.target.value })}
                        placeholder="Laisser vide pour le sous-titre par défaut"
                        className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                        Sur-titre personnalisé en haut de page
                      </label>
                      <input
                        type="text"
                        value={selectedPageOverride.heroKicker || ''}
                        onChange={(e) => updateSelectedPageField({ heroKicker: e.target.value })}
                        placeholder="Optionnel"
                        className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                        Titre principal personnalisé de la page
                      </label>
                      <input
                        type="text"
                        value={selectedPageOverride.heroTitle || ''}
                        onChange={(e) => updateSelectedPageField({ heroTitle: e.target.value })}
                        placeholder="Optionnel"
                        className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Bandeau d’introduction personnalisé en tête de page
                    </label>
                    <textarea
                      rows={2}
                      value={selectedPageOverride.heroIntro || ''}
                      onChange={(e) => updateSelectedPageField({ heroIntro: e.target.value })}
                      placeholder="Optionnel — affiché directement sous le titre de cette page"
                      className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <AdminPageBlocksEditor
                pageId={selectedPageEditId}
                pageLabel={
                  PUBLIC_PAGE_OPTIONS.find((p) => p.id === selectedPageEditId)?.label ||
                  selectedPageEditId
                }
                adminSettings={adminSettings}
                dossier={effectiveDossier}
                primaryPhotoSrc={primaryPhotoSrc}
                bench={siteConfig.bench}
                galleryItems={galleryItems}
                workbookItems={workbookItems}
                playlists={playlists}
                adminToken={adminToken}
                onPlayPlaylistTrack={onPlayPlaylistTrack}
                onChangeBlocks={(nextBlocks) =>
                  onUpdateAdminSettings((prev) => {
                    const nextLayouts = { ...(prev.pageLayouts || {}) };
                    if (nextBlocks === undefined) {
                      delete nextLayouts[selectedPageEditId];
                    } else {
                      nextLayouts[selectedPageEditId] = nextBlocks;
                    }
                    return { ...prev, pageLayouts: nextLayouts };
                  })
                }
                onCopyBlockToPage={(targetPageId, sourceBlock) => {
                  const targetLabel =
                    PUBLIC_PAGE_OPTIONS.find((p) => p.id === targetPageId)?.label || targetPageId;
                  let placedSlot: { col: 1 | 2; row: number } = { col: 1, row: 1 };
                  onUpdateAdminSettings((prev) => {
                    const targetBlocks = resolvePageBlocks(targetPageId, prev, {
                      dossier: effectiveDossier,
                      primaryPhotoSrc,
                      homePrimaryCtaLabel: prev.ui.homePrimaryCtaLabel,
                      homePlaylistsCtaLabel: prev.ui.homePlaylistsCtaLabel,
                      showHomePlaylistsCta: prev.ui.showHomePlaylistsCta,
                      bench: siteConfig.bench,
                    });
                    const g = sourceBlock.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
                    const slot = findFirstFreeGridSlot(targetBlocks, g.colSpan, g.rowSpan);
                    placedSlot = { col: slot.col, row: slot.row };
                    const clone: PageBlock = {
                      ...JSON.parse(JSON.stringify(sourceBlock)),
                      id: `${sourceBlock.id}-x-${Date.now().toString(36)}`,
                      grid: slot,
                    };
                    const nextTargetBlocks = sortBlocksByGrid(
                      normalizeBlocksGrid([...targetBlocks, clone])
                    );
                    return {
                      ...prev,
                      pageLayouts: {
                        ...(prev.pageLayouts || {}),
                        [targetPageId]: nextTargetBlocks,
                      },
                    };
                  });
                  flashStatus(
                    `Bloc copié vers « ${targetLabel} » (Col ${placedSlot.col} · L${placedSlot.row})`
                  );
                }}
                onStatus={flashStatus}
                onNavigatePublicPage={onNavigatePublicPage}
              />
            </div>
          )}

          {/* 3. TEXTES & IDENTITÉ */}
          {activeSection === 'textes' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const headerChanged =
                  configDraft.headline !== siteConfig.headline ||
                  configDraft.subheadline !== siteConfig.subheadline ||
                  configDraft.location !== siteConfig.location ||
                  configDraft.publicRole !== siteConfig.publicRole;
                const bioChanged =
                  configDraft.whoIAm !== siteConfig.whoIAm ||
                  configDraft.whatMotivatesMe !== siteConfig.whatMotivatesMe;
                const benchChanged =
                  configDraft.bench.craftingNow !== siteConfig.bench.craftingNow ||
                  configDraft.bench.cookingNow !== siteConfig.bench.cookingNow ||
                  configDraft.bench.readingNow !== siteConfig.bench.readingNow;

                onUpdateSiteConfig(configDraft);

                const layouts = adminSettings.pageLayouts;
                if (layouts && (headerChanged || bioChanged || benchChanged)) {
                  const paragraphs = configDraft.whoIAm
                    .split(/\n\s*\n/)
                    .map((p) => p.trim())
                    .filter(Boolean);

                  onUpdateAdminSettings((prev) => {
                    const prevLayouts = prev.pageLayouts;
                    if (!prevLayouts) return prev;
                    const nextLayouts = { ...prevLayouts };
                    let touched = false;

                    if (Array.isArray(prevLayouts.accueil) && prevLayouts.accueil.length > 0) {
                      touched = true;
                      nextLayouts.accueil = prevLayouts.accueil.map((blk) => {
                        if (headerChanged && blk.id === 'accueil-header' && blk.type === 'header') {
                          return {
                            ...blk,
                            kicker: `${configDraft.location} · ${configDraft.publicRole}`,
                            title: configDraft.headline,
                            subtitle: configDraft.subheadline,
                          };
                        }
                        if (bioChanged && blk.id === 'accueil-hero' && blk.type === 'hero-explain') {
                          return {
                            ...blk,
                            description: paragraphs[0] || configDraft.whoIAm,
                            quote: configDraft.whatMotivatesMe,
                          };
                        }
                        if (
                          benchChanged &&
                          blk.id === 'accueil-bench' &&
                          blk.type === 'text-columns'
                        ) {
                          return {
                            ...blk,
                            items: blk.items.map((col) => {
                              if (col.id === 'bench-crafting') {
                                return { ...col, body: configDraft.bench.craftingNow };
                              }
                              if (col.id === 'bench-cooking') {
                                return { ...col, body: configDraft.bench.cookingNow };
                              }
                              if (col.id === 'bench-reading') {
                                return { ...col, body: configDraft.bench.readingNow };
                              }
                              return col;
                            }),
                          };
                        }
                        return blk;
                      });
                    }

                    if (bioChanged) {
                      const themeHeroTargets: Array<{
                        pageId: PublicPageId;
                        blockId: string;
                        paraIndex: number;
                      }> = [
                        { pageId: 'atelier', blockId: 'atelier-hero', paraIndex: 0 },
                        { pageId: 'tech-ia', blockId: 'tech-hero', paraIndex: 1 },
                        { pageId: 'visites-nature', blockId: 'visites-hero', paraIndex: 2 },
                        { pageId: 'cuisine', blockId: 'cuisine-hero', paraIndex: 3 },
                      ];
                      themeHeroTargets.forEach(({ pageId, blockId, paraIndex }) => {
                        const existing = prevLayouts[pageId];
                        if (Array.isArray(existing) && existing.length > 0 && paragraphs[paraIndex]) {
                          touched = true;
                          nextLayouts[pageId] = existing.map((blk) =>
                            blk.id === blockId && blk.type === 'hero-explain'
                              ? { ...blk, description: paragraphs[paraIndex] }
                              : blk
                          );
                        }
                      });
                    }

                    return touched ? { ...prev, pageLayouts: nextLayouts } : prev;
                  });
                }

                flashStatus('Identité et textes mis à jour sur tout le site');
              }}
              className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="space-y-0.5">
                <h3 className="font-display text-lg font-semibold text-[#11241E]">
                  Identité, Accueil &amp; Récits éditoriaux
                </h3>
                <p className="text-xs text-[#3D5E52]">
                  Modifiez tous les textes principaux visibles sur l’accueil, les pages thématiques et le pied de page.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="bo-name" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Nom / Signature
                  </label>
                  <input
                    id="bo-name"
                    type="text"
                    value={configDraft.fullName}
                    onChange={(e) => setConfigDraft({ ...configDraft, fullName: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-1.5 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="bo-role" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Sous-titre identité
                  </label>
                  <input
                    id="bo-role"
                    type="text"
                    value={configDraft.publicRole}
                    onChange={(e) => setConfigDraft({ ...configDraft, publicRole: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-1.5 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="bo-loc" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Ancrage géographique
                  </label>
                  <input
                    id="bo-loc"
                    type="text"
                    value={configDraft.location}
                    onChange={(e) => setConfigDraft({ ...configDraft, location: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-1.5 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bo-headline" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Grand titre de la page d’accueil
                </label>
                <input
                  id="bo-headline"
                  type="text"
                  value={configDraft.headline}
                  onChange={(e) => setConfigDraft({ ...configDraft, headline: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white text-sm font-medium text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="bo-sub" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Introduction sous le grand titre
                </label>
                <textarea
                  id="bo-sub"
                  rows={3}
                  value={configDraft.subheadline}
                  onChange={(e) => setConfigDraft({ ...configDraft, subheadline: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="bo-who" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Textes des pages thématiques (4 paragraphes séparés par une ligne vide)
                </label>
                <textarea
                  id="bo-who"
                  rows={6}
                  value={configDraft.whoIAm}
                  onChange={(e) => setConfigDraft({ ...configDraft, whoIAm: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="bo-motiv" className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Chapitre « Ce qui me motive »
                </label>
                <textarea
                  id="bo-motiv"
                  rows={3}
                  value={configDraft.whatMotivatesMe}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, whatMotivatesMe: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#163029]/10">
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    En cours à l’établi
                  </label>
                  <input
                    type="text"
                    value={configDraft.bench.craftingNow}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        bench: { ...configDraft.bench, craftingNow: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    En cuisine / potager
                  </label>
                  <input
                    type="text"
                    value={configDraft.bench.cookingNow}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        bench: { ...configDraft.bench, cookingNow: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Lectures &amp; idées
                  </label>
                  <input
                    type="text"
                    value={configDraft.bench.readingNow}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        bench: { ...configDraft.bench, readingNow: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2 bg-[#163029] text-[#F4FAF6] text-sm font-semibold rounded-xl hover:bg-[#1E4339]"
                >
                  Enregistrer les textes
                </button>
              </div>
            </form>
          )}

          {/* 4. CARTES, CRÉATIONS & PHOTOS (CRUD COMPLET + APERÇU & BIBLIOTHÈQUE) */}
          {activeSection === 'cartes' && (
            <div className="space-y-5">
              {/* Sub-tab bar */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E6F1EA] rounded-xl w-fit">
                {(
                  [
                    {
                      id: 'cards',
                      label: `Cartes des pages (${activeCardsCount}/${allManagedCards.length})`,
                    },
                    {
                      id: 'workbook',
                      label: `Créations (${activeWorkbookCount}/${workbookItems.length})`,
                    },
                    {
                      id: 'photos',
                      label: `Photos (${activePhotosCount}/${galleryItems.length})`,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setContentSubTab(t.id);
                      setConfirmDeleteContentId(null);
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                      contentSubTab === t.id
                        ? 'bg-white text-[#11241E] shadow-xs'
                        : 'text-[#2F4E42] hover:text-[#11241E]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* SUB-TAB A: CARTES DES PAGES PUBLIQUES */}
              {contentSubTab === 'cards' && (
                <div className="space-y-5">
                  {/* Create / Edit Card Form + Live Preview */}
                  <form
                    onSubmit={handleSaveCardForm}
                    className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#11241E]">
                        {editingCardId
                          ? 'Modifier la carte sélectionnée'
                          : 'Ajouter une nouvelle carte sur une page'}
                      </h3>
                      {editingCardId && (
                        <button
                          type="button"
                          onClick={resetCardForm}
                          className="text-xs font-semibold text-[#9F1239] hover:underline"
                        >
                          Annuler l’édition
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                              Page cible
                            </label>
                            <select
                              value={cardForm.pageId}
                              onChange={(e) =>
                                setCardForm({ ...cardForm, pageId: e.target.value as PublicPageId })
                              }
                              className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                            >
                              {PUBLIC_PAGE_OPTIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                              Style visuel
                            </label>
                            <select
                              value={cardForm.tone}
                              onChange={(e) =>
                                setCardForm({ ...cardForm, tone: e.target.value as ManagedCardTone })
                              }
                              className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                            >
                              <option value="card">Atelier clair (Neutre)</option>
                              <option value="sky">Bleu média (Ciel)</option>
                              <option value="wood">Bois d’établi (Chaleureux)</option>
                              <option value="sage">Sauge (Nature / Tech)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                              Sur-titre / Rubrique
                            </label>
                            <input
                              type="text"
                              value={cardForm.kicker}
                              onChange={(e) => setCardForm({ ...cardForm, kicker: e.target.value })}
                              placeholder="Ex : Ressource · Atelier"
                              className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          required
                          value={cardForm.title}
                          onChange={(e) => setCardForm({ ...cardForm, title: e.target.value })}
                          placeholder="Titre de la carte"
                          className="w-full min-h-[42px] px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />

                        <textarea
                          rows={2}
                          value={cardForm.description}
                          onChange={(e) => setCardForm({ ...cardForm, description: e.target.value })}
                          placeholder="Description affichée dans la carte"
                          className="w-full px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={cardForm.externalUrl}
                            onChange={(e) => setCardForm({ ...cardForm, externalUrl: e.target.value })}
                            placeholder="Lien externe https://... (optionnel)"
                            className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                          <input
                            type="text"
                            value={cardForm.ctaLabel}
                            onChange={(e) => setCardForm({ ...cardForm, ctaLabel: e.target.value })}
                            placeholder="Texte du bouton (ex : Ouvrir ↗)"
                            className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setImagePickerContext({
                                  target: 'form',
                                  kind: 'card',
                                  title: cardForm.title.trim() || 'Carte sans titre',
                                  currentImageSrc: cardForm.imageSrc || undefined,
                                  currentLocalMediaKey: cardForm.localMediaKey,
                                })
                              }
                              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EEF6FA] border border-[#0369A1]/25 text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                            >
                              {cardForm.imageSrc
                                ? 'Changer l’image (Bibliothèque)…'
                                : 'Choisir une image dans la bibliothèque…'}
                            </button>
                            {cardForm.imageSrc && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCardForm({
                                    ...cardForm,
                                    imageSrc: '',
                                    localMediaKey: undefined,
                                  })
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#163029]/15 bg-white text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                              >
                                Retirer l’image
                              </button>
                            )}
                          </div>

                          <button
                            type="submit"
                            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] whitespace-nowrap"
                          >
                            {editingCardId ? 'Enregistrer les modifications' : '+ Ajouter la carte'}
                          </button>
                        </div>
                      </div>

                      <AdminCardLivePreview
                        mode="card"
                        title={cardForm.title}
                        kicker={
                          cardForm.kicker.trim() ||
                          PUBLIC_PAGE_OPTIONS.find((p) => p.id === cardForm.pageId)?.label ||
                          'Carte'
                        }
                        subtitle={cardForm.description}
                        imageSrc={cardForm.imageSrc || undefined}
                        tone={cardForm.tone}
                        ctaLabel={cardForm.ctaLabel}
                        isHidden={Boolean(cardForm.hidden)}
                        onOpenImagePicker={() =>
                          setImagePickerContext({
                            target: 'form',
                            kind: 'card',
                            title: cardForm.title.trim() || 'Carte sans titre',
                            currentImageSrc: cardForm.imageSrc || undefined,
                            currentLocalMediaKey: cardForm.localMediaKey,
                          })
                        }
                        onClearImage={
                          cardForm.imageSrc
                            ? () =>
                                setCardForm({
                                  ...cardForm,
                                  imageSrc: '',
                                  localMediaKey: undefined,
                                })
                            : undefined
                        }
                      />
                    </div>
                  </form>

                  {/* List & Filter Existing + Custom Cards */}
                  <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-semibold text-[#11241E]">
                          Cartes du site ({filteredCards.length})
                        </h3>
                        <p className="text-xs text-[#3D5E52] tabular-nums">
                          {activeCardsCount} active{activeCardsCount > 1 ? 's' : ''} · {disabledCardsCount}{' '}
                          désactivée{disabledCardsCount > 1 ? 's' : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label="Filtrer par visibilité"
                          className="inline-flex p-0.5 bg-[#E6F1EA] rounded-xl"
                        >
                          {(
                            [
                              { id: 'all', label: `Toutes (${allManagedCards.length})` },
                              { id: 'active', label: `Actives (${activeCardsCount})` },
                              { id: 'disabled', label: `Désactivées (${disabledCardsCount})` },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setCardStatusFilter(f.id)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                                cardStatusFilter === f.id
                                  ? 'bg-white text-[#11241E] shadow-xs'
                                  : 'text-[#2F4E42] hover:text-[#11241E]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>

                        <input
                          type="search"
                          value={cardSearch}
                          onChange={(e) => setCardSearch(e.target.value)}
                          placeholder="Filtrer par mot-clé…"
                          className="min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />
                        <select
                          value={cardPageFilter}
                          onChange={(e) => setCardPageFilter(e.target.value)}
                          className="min-h-[38px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                        >
                          <option value="all">Toutes les pages</option>
                          {PUBLIC_PAGE_OPTIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="divide-y divide-[#163029]/10">
                      {filteredCards.map((card) => {
                        const pageLabel =
                          PUBLIC_PAGE_OPTIONS.find((p) => p.id === card.pageId)?.label || card.pageId;
                        const deleteKey = `card:${card.id}`;
                        return (
                          <div
                            key={card.id}
                            className={`py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                              card.isDeleted ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <AdminRowThumb
                                src={card.imageSrc}
                                alt={card.title}
                                disabled={card.isDeleted}
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'card',
                                    id: card.id,
                                    title: card.title,
                                    currentImageSrc: card.imageSrc,
                                    currentLocalMediaKey: card.localMediaKey,
                                  })
                                }
                              />
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-sm font-semibold text-[#11241E] truncate">
                                  {card.title}
                                </p>
                                <p className="text-xs text-[#3D5E52] truncate">
                                  <span
                                    className={
                                      card.isDeleted
                                        ? 'font-semibold text-[#9F1239]'
                                        : 'font-semibold text-[#14532D]'
                                    }
                                  >
                                    {card.isDeleted ? 'Désactivée' : 'Active'}
                                  </span>
                                  {' · '}
                                  {pageLabel}
                                  {' · '}
                                  {card.kicker || card.kind}
                                  {card.isModified
                                    ? ' · Modifiée'
                                    : card.isDefault
                                      ? ' · Origine'
                                      : ' · Ajout Admin'}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'card',
                                    id: card.id,
                                    title: card.title,
                                    currentImageSrc: card.imageSrc,
                                    currentLocalMediaKey: card.localMediaKey,
                                  })
                                }
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#163029]/15 bg-white text-xs font-semibold text-[#11241E] hover:bg-[#F4FAF6] whitespace-nowrap"
                              >
                                Image
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleCardEnabled(card)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                                  card.isDeleted
                                    ? 'bg-[#E6F4EC] text-[#14532D] hover:bg-[#D1EBD9]'
                                    : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                                }`}
                              >
                                {card.isDeleted ? 'Réactiver' : 'Désactiver'}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditCard(card)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                              >
                                Modifier
                              </button>
                              {card.isDefault && (card.isDeleted || card.isModified) && (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreDefaultCard(card.id)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E6F4EC] text-xs font-semibold text-[#14532D] whitespace-nowrap"
                                >
                                  Restaurer
                                </button>
                              )}
                              {!card.isDefault &&
                                (confirmDeleteContentId === deleteKey ? (
                                  <button
                                    type="button"
                                    onClick={() => handlePermanentDeleteCard(card)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold whitespace-nowrap"
                                  >
                                    Confirmer ?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteContentId(deleteKey)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                                  >
                                    Supprimer
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                      {filteredCards.length === 0 && (
                        <p className="py-6 text-center text-xs text-[#3D5E52]">
                          Aucune carte ne correspond à ce filtre.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB B: CRÉATIONS (WORKBOOK CRUD + APERÇU & BIBLIOTHÈQUE) */}
              {contentSubTab === 'workbook' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSaveWorkbook}
                    className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#11241E]">
                        {editingWbId ? 'Modifier cette création' : 'Ajouter une nouvelle création'}
                      </h3>
                      {editingWbId && (
                        <button
                          type="button"
                          onClick={resetWorkbookForm}
                          className="text-xs font-semibold text-[#9F1239] hover:underline"
                        >
                          Annuler l’édition
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            required
                            value={wbForm.title}
                            onChange={(e) => setWbForm({ ...wbForm, title: e.target.value })}
                            placeholder="Nom de la création"
                            className="sm:col-span-2 min-h-[42px] px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                          <input
                            type="text"
                            value={wbForm.yearLabel}
                            onChange={(e) => setWbForm({ ...wbForm, yearLabel: e.target.value })}
                            placeholder="Année (ex : 2026)"
                            className="min-h-[42px] px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <select
                            value={wbForm.family}
                            onChange={(e) =>
                              setWbForm({ ...wbForm, family: e.target.value as WorkbookFamily })
                            }
                            className="sm:col-span-2 min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          >
                            {WORKBOOK_FAMILIES.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={wbForm.status}
                            onChange={(e) =>
                              setWbForm({ ...wbForm, status: e.target.value as 'termine' | 'en-cours' })
                            }
                            className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          >
                            <option value="termine">Terminé</option>
                            <option value="en-cours">En cours</option>
                          </select>
                        </div>

                        <input
                          type="text"
                          value={wbForm.summary}
                          onChange={(e) => setWbForm({ ...wbForm, summary: e.target.value })}
                          placeholder="Résumé court"
                          className="w-full min-h-[40px] px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />

                        <textarea
                          rows={2}
                          value={wbForm.story}
                          onChange={(e) => setWbForm({ ...wbForm, story: e.target.value })}
                          placeholder="Contexte et récit de fabrication"
                          className="w-full px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <textarea
                            rows={3}
                            value={wbForm.materialsText}
                            onChange={(e) => setWbForm({ ...wbForm, materialsText: e.target.value })}
                            placeholder="Matériaux (1 par ligne)"
                            className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                          <textarea
                            rows={3}
                            value={wbForm.stepsText}
                            onChange={(e) => setWbForm({ ...wbForm, stepsText: e.target.value })}
                            placeholder="Étapes (1 par ligne)"
                            className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setImagePickerContext({
                                  target: 'form',
                                  kind: 'workbook',
                                  title: wbForm.title.trim() || 'Création sans titre',
                                  currentImageSrc: wbForm.imageSrc || undefined,
                                  currentLocalMediaKey: wbForm.localMediaKey,
                                })
                              }
                              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EEF6FA] border border-[#0369A1]/25 text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                            >
                              {wbForm.imageSrc
                                ? 'Changer la photo (Bibliothèque)…'
                                : 'Choisir une photo dans la bibliothèque…'}
                            </button>
                            {wbForm.imageSrc && (
                              <button
                                type="button"
                                onClick={() =>
                                  setWbForm({
                                    ...wbForm,
                                    imageSrc: '',
                                    localMediaKey: undefined,
                                  })
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#163029]/15 bg-white text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                              >
                                Retirer
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#11241E] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={wbForm.featured}
                                onChange={(e) => setWbForm({ ...wbForm, featured: e.target.checked })}
                                className="accent-[#8A562C]"
                              />
                              <span>Mettre en avant</span>
                            </label>
                            <button
                              type="submit"
                              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap"
                            >
                              {editingWbId ? 'Enregistrer la fiche' : '+ Publier la création'}
                            </button>
                          </div>
                        </div>
                      </div>

                      <AdminCardLivePreview
                        mode="workbook"
                        title={wbForm.title}
                        kicker={
                          WORKBOOK_FAMILIES.find((f) => f.id === wbForm.family)?.label ||
                          'Création'
                        }
                        metaLine={`${wbForm.yearLabel || '2026'} · ${
                          wbForm.status === 'termine' ? 'Terminé' : 'En cours'
                        }${wbForm.featured ? ' · ★ En avant' : ''}`}
                        subtitle={wbForm.summary}
                        imageSrc={wbForm.imageSrc || undefined}
                        tone={
                          wbForm.family === 'bricolage-couture-modelisme-jardin' ||
                          wbForm.family === 'cuisine-gastronomie'
                            ? 'wood'
                            : wbForm.family === 'visites-monuments-nature' ||
                                wbForm.family === 'audio-visuel'
                              ? 'sky'
                              : 'sage'
                        }
                        ctaLabel="Ouvrir la fiche complète →"
                        isHidden={Boolean(wbForm.hidden)}
                        onOpenImagePicker={() =>
                          setImagePickerContext({
                            target: 'form',
                            kind: 'workbook',
                            title: wbForm.title.trim() || 'Création sans titre',
                            currentImageSrc: wbForm.imageSrc || undefined,
                            currentLocalMediaKey: wbForm.localMediaKey,
                          })
                        }
                        onClearImage={
                          wbForm.imageSrc
                            ? () =>
                                setWbForm({
                                  ...wbForm,
                                  imageSrc: '',
                                  localMediaKey: undefined,
                                })
                            : undefined
                        }
                      />
                    </div>
                  </form>

                  {/* Workbook Items List */}
                  <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-semibold text-[#11241E]">
                          Catalogue des créations ({filteredWorkbookItems.length})
                        </h3>
                        <p className="text-xs text-[#3D5E52] tabular-nums">
                          {activeWorkbookCount} active{activeWorkbookCount > 1 ? 's' : ''} ·{' '}
                          {disabledWorkbookCount} désactivée{disabledWorkbookCount > 1 ? 's' : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label="Filtrer les créations"
                          className="inline-flex p-0.5 bg-[#E6F1EA] rounded-xl"
                        >
                          {(
                            [
                              { id: 'all', label: `Toutes (${workbookItems.length})` },
                              { id: 'active', label: `Actives (${activeWorkbookCount})` },
                              { id: 'disabled', label: `Désactivées (${disabledWorkbookCount})` },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setWbStatusFilter(f.id)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                                wbStatusFilter === f.id
                                  ? 'bg-white text-[#11241E] shadow-xs'
                                  : 'text-[#2F4E42] hover:text-[#11241E]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="search"
                          value={wbSearch}
                          onChange={(e) => setWbSearch(e.target.value)}
                          placeholder="Rechercher une création…"
                          className="min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-[#163029]/10">
                      {filteredWorkbookItems.map((item) => {
                        const deleteKey = `wb:${item.id}`;
                        return (
                          <div
                            key={item.id}
                            className={`py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                              item.hidden ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <AdminRowThumb
                                src={item.imageSrc}
                                alt={item.title}
                                disabled={Boolean(item.hidden)}
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'workbook',
                                    id: item.id,
                                    title: item.title,
                                    currentImageSrc: item.imageSrc,
                                    currentLocalMediaKey: item.localMediaKey,
                                  })
                                }
                              />
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-sm font-semibold text-[#11241E] truncate">
                                  {item.title}
                                </p>
                                <p className="text-xs text-[#3D5E52] truncate">
                                  <span
                                    className={
                                      item.hidden
                                        ? 'font-semibold text-[#9F1239]'
                                        : 'font-semibold text-[#14532D]'
                                    }
                                  >
                                    {item.hidden ? 'Désactivée' : 'Active'}
                                  </span>
                                  {' · '}
                                  {item.familyLabel} · {item.yearLabel} ·{' '}
                                  {item.featured ? '★ En avant' : 'Standard'}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'workbook',
                                    id: item.id,
                                    title: item.title,
                                    currentImageSrc: item.imageSrc,
                                    currentLocalMediaKey: item.localMediaKey,
                                  })
                                }
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#163029]/15 bg-white text-xs font-semibold text-[#11241E] hover:bg-[#F4FAF6] whitespace-nowrap"
                              >
                                Image
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleWorkbookEnabled(item)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                                  item.hidden
                                    ? 'bg-[#E6F4EC] text-[#14532D] hover:bg-[#D1EBD9]'
                                    : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                                }`}
                              >
                                {item.hidden ? 'Réactiver' : 'Désactiver'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onChangeWorkbookItems(
                                    workbookItems.map((w) =>
                                      w.id === item.id ? { ...w, featured: !w.featured } : w
                                    )
                                  );
                                  flashStatus('Mise en avant modifiée');
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#163029]/15 text-xs font-semibold text-[#23170E] bg-white whitespace-nowrap"
                              >
                                {item.featured ? '★ En avant' : '☆ Épingler'}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditWorkbook(item)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                              >
                                Modifier
                              </button>
                              {confirmDeleteContentId === deleteKey ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeWorkbookItems(
                                      workbookItems.filter((w) => w.id !== item.id)
                                    );
                                    if (editingWbId === item.id) resetWorkbookForm();
                                    setConfirmDeleteContentId(null);
                                    flashStatus('Création supprimée définitivement');
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  Confirmer ?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteContentId(deleteKey)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                                >
                                  Supprimer
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {filteredWorkbookItems.length === 0 && (
                        <p className="py-6 text-center text-xs text-[#3D5E52]">
                          Aucune création ne correspond à ce filtre.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB C: PHOTOS DE LA GALERIE */}
              {contentSubTab === 'photos' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSavePhoto}
                    className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-[#11241E]">
                        {editingPhotoId ? 'Modifier cette photo' : 'Ajouter une photo à la galerie'}
                      </h3>
                      {editingPhotoId && (
                        <button
                          type="button"
                          onClick={resetPhotoForm}
                          className="text-xs font-semibold text-[#9F1239] hover:underline"
                        >
                          Annuler
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            value={photoForm.title}
                            onChange={(e) => setPhotoForm({ ...photoForm, title: e.target.value })}
                            placeholder="Titre de la photo"
                            className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                          <select
                            value={photoForm.category}
                            onChange={(e) =>
                              setPhotoForm({ ...photoForm, category: e.target.value as GalleryCategory })
                            }
                            className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          >
                            {GALLERY_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={photoForm.caption}
                          onChange={(e) => setPhotoForm({ ...photoForm, caption: e.target.value })}
                          placeholder="Légende affichée sous la photo"
                          className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setImagePickerContext({
                                  target: 'form',
                                  kind: 'photo',
                                  title: photoForm.title.trim() || 'Photo sans titre',
                                  currentImageSrc: photoForm.src || undefined,
                                  currentLocalMediaKey: photoForm.localMediaKey,
                                })
                              }
                              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#EEF6FA] border border-[#0369A1]/25 text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                            >
                              {photoForm.src
                                ? 'Changer la photo (Bibliothèque)…'
                                : 'Choisir ou importer une photo…'}
                            </button>
                            {photoForm.src && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoForm({
                                    ...photoForm,
                                    src: '',
                                    localMediaKey: undefined,
                                  })
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#163029]/15 bg-white text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                              >
                                Retirer
                              </button>
                            )}
                          </div>
                          <button
                            type="submit"
                            className="min-h-[40px] px-5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap"
                          >
                            {editingPhotoId ? 'Enregistrer' : '+ Ajouter photo'}
                          </button>
                        </div>
                      </div>

                      <AdminCardLivePreview
                        mode="photo"
                        title={photoForm.title}
                        kicker={
                          GALLERY_CATEGORIES.find((c) => c.id === photoForm.category)?.label ||
                          'Galerie photo'
                        }
                        subtitle={photoForm.caption}
                        imageSrc={photoForm.src || undefined}
                        tone="card"
                        isHidden={Boolean(photoForm.hidden)}
                        onOpenImagePicker={() =>
                          setImagePickerContext({
                            target: 'form',
                            kind: 'photo',
                            title: photoForm.title.trim() || 'Photo sans titre',
                            currentImageSrc: photoForm.src || undefined,
                            currentLocalMediaKey: photoForm.localMediaKey,
                          })
                        }
                        onClearImage={
                          photoForm.src
                            ? () =>
                                setPhotoForm({
                                  ...photoForm,
                                  src: '',
                                  localMediaKey: undefined,
                                })
                            : undefined
                        }
                      />
                    </div>
                  </form>

                  <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-semibold text-[#11241E]">
                          Photos de la galerie ({filteredGalleryItems.length})
                        </h3>
                        <p className="text-xs text-[#3D5E52] tabular-nums">
                          {activePhotosCount} active{activePhotosCount > 1 ? 's' : ''} ·{' '}
                          {disabledPhotosCount} désactivée{disabledPhotosCount > 1 ? 's' : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label="Filtrer les photos"
                          className="inline-flex p-0.5 bg-[#E6F1EA] rounded-xl"
                        >
                          {(
                            [
                              { id: 'all', label: `Toutes (${galleryItems.length})` },
                              { id: 'active', label: `Actives (${activePhotosCount})` },
                              { id: 'disabled', label: `Désactivées (${disabledPhotosCount})` },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setPhotoStatusFilter(f.id)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                                photoStatusFilter === f.id
                                  ? 'bg-white text-[#11241E] shadow-xs'
                                  : 'text-[#2F4E42] hover:text-[#11241E]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="search"
                          value={photoSearch}
                          onChange={(e) => setPhotoSearch(e.target.value)}
                          placeholder="Filtrer les photos…"
                          className="min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-[#163029]/10 max-h-[540px] overflow-y-auto pr-1">
                      {filteredGalleryItems.map((g) => {
                        const deleteKey = `photo:${g.id}`;
                        return (
                          <div
                            key={g.id}
                            className={`py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              g.hidden ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <AdminRowThumb
                                src={g.src}
                                alt={g.title}
                                disabled={Boolean(g.hidden)}
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'photo',
                                    id: g.id,
                                    title: g.title,
                                    currentImageSrc: g.src,
                                    currentLocalMediaKey: g.localMediaKey,
                                  })
                                }
                              />
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-xs sm:text-sm font-semibold text-[#11241E] truncate">
                                  {g.title}
                                </p>
                                <p className="text-[11px] text-[#3D5E52] truncate">
                                  <span
                                    className={
                                      g.hidden
                                        ? 'font-semibold text-[#9F1239]'
                                        : 'font-semibold text-[#14532D]'
                                    }
                                  >
                                    {g.hidden ? 'Désactivée' : 'Active'}
                                  </span>
                                  {' · '}
                                  {g.categoryLabel}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setImagePickerContext({
                                    target: 'row',
                                    kind: 'photo',
                                    id: g.id,
                                    title: g.title,
                                    currentImageSrc: g.src,
                                    currentLocalMediaKey: g.localMediaKey,
                                  })
                                }
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#163029]/15 bg-white text-xs font-semibold text-[#11241E] hover:bg-[#F4FAF6] whitespace-nowrap"
                              >
                                Image
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTogglePhotoEnabled(g)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                                  g.hidden
                                    ? 'bg-[#E6F4EC] text-[#14532D] hover:bg-[#D1EBD9]'
                                    : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                                }`}
                              >
                                {g.hidden ? 'Réactiver' : 'Désactiver'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhotoId(g.id);
                                  setConfirmDeleteContentId(null);
                                  setPhotoForm({
                                    title: g.title,
                                    caption: g.caption,
                                    category: g.category,
                                    src: g.src || '',
                                    localMediaKey: g.localMediaKey,
                                    hidden: Boolean(g.hidden),
                                  });
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] whitespace-nowrap"
                              >
                                Modifier
                              </button>
                              {confirmDeleteContentId === deleteKey ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeGalleryItems(
                                      galleryItems.filter((item) => item.id !== g.id)
                                    );
                                    if (editingPhotoId === g.id) resetPhotoForm();
                                    setConfirmDeleteContentId(null);
                                    flashStatus('Photo supprimée de la galerie');
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold whitespace-nowrap"
                                >
                                  Confirmer ?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteContentId(deleteKey)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                                >
                                  Supprimer
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {filteredGalleryItems.length === 0 && (
                        <p className="py-6 text-center text-xs text-[#3D5E52]">
                          Aucune photo ne correspond à ce filtre.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. PLAYLISTS, MUSIQUES & VIDÉOS */}
          {activeSection === 'playlists' && (
            <div className="space-y-5">
              {/* Create Playlist Form */}
              <form
                onSubmit={handleCreatePlaylistSubmit}
                className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3"
              >
                <h3 className="font-display text-lg font-semibold text-[#11241E]">
                  Créer une nouvelle playlist locale (Musique, Suno ou Vidéo YouTube)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newPlTitle}
                    onChange={(e) => setNewPlTitle(e.target.value)}
                    placeholder="Nom de la playlist"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <input
                    type="text"
                    value={newPlTags}
                    onChange={(e) => setNewPlTags(e.target.value)}
                    placeholder="Tags séparés par virgules (ex : Suno, Rock, Vidéo)"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newPlDesc}
                    onChange={(e) => setNewPlDesc(e.target.value)}
                    placeholder="Description courte"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPlUrl}
                      onChange={(e) => setNewPlUrl(e.target.value)}
                      placeholder="Lien externe playlist Suno / YouTube (optionnel)"
                      className="flex-1 min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      + Créer
                    </button>
                  </div>
                </div>
              </form>

              {/* Split: Playlist Selector + Active Playlist Tracks Manager */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-5 bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-base font-semibold text-[#11241E]">
                      Playlists ({playlists.length})
                    </h4>
                  </div>
                  <input
                    type="search"
                    value={plSearch}
                    onChange={(e) => setPlSearch(e.target.value)}
                    placeholder="Filtrer les playlists…"
                    className="w-full min-h-[36px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1">
                    {filteredPlaylists.map((pl) => {
                      const active = activePlaylist?.id === pl.id;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlaylistId(pl.id);
                            setEditingPlaylistMeta(false);
                            setConfirmDeletePlId(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl border transition-colors ${
                            active
                              ? 'bg-[#163029] border-[#163029] text-[#F4FAF6]'
                              : 'bg-white border-[#163029]/10 text-[#11241E] hover:border-[#0369A1]'
                          }`}
                        >
                          <p className="text-xs font-semibold truncate">{pl.title}</p>
                          <p
                            className={`text-[11px] font-mono tabular-nums ${
                              active ? 'text-[#CBE4D5]' : 'text-[#3D5E52]'
                            }`}
                          >
                            {pl.tracks.length} titre{pl.tracks.length > 1 ? 's' : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7 bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-4 sm:p-5 space-y-4">
                  {activePlaylist ? (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#163029]/10">
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="font-display text-lg font-semibold text-[#11241E]">
                            {activePlaylist.title}
                          </h4>
                          <p className="text-xs text-[#3D5E52]">{activePlaylist.description}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlaylistMeta((v) => !v);
                              setEditPlTitle(activePlaylist.title);
                              setEditPlDesc(activePlaylist.description);
                              setEditPlTags(activePlaylist.tags.join(', '));
                              setEditPlUrl(activePlaylist.externalUrl || '');
                            }}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1]"
                          >
                            Modifier infos
                          </button>
                          {playlists.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePlId(activePlaylist.id)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                            >
                              Supprimer
                            </button>
                          )}
                        </div>
                      </div>

                      {confirmDeletePlId === activePlaylist.id && (
                        <div className="p-3 rounded-xl bg-[#FFF1F2] border border-[#9F1239]/30 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#881337]">
                            Supprimer définitivement « {activePlaylist.title} » ?
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onChangePlaylists((prev) =>
                                  prev.filter((p) => p.id !== activePlaylist.id)
                                );
                                setConfirmDeletePlId(null);
                                flashStatus('Playlist supprimée');
                              }}
                              className="px-3 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePlId(null)}
                              className="px-3 py-1 rounded-lg bg-white text-xs font-semibold text-[#11241E]"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      )}

                      {editingPlaylistMeta && (
                        <form
                          onSubmit={handleSavePlaylistMeta}
                          className="p-3.5 rounded-xl bg-[#F4FAF6] border border-[#163029]/12 space-y-2.5"
                        >
                          <input
                            type="text"
                            required
                            value={editPlTitle}
                            onChange={(e) => setEditPlTitle(e.target.value)}
                            className="w-full min-h-[38px] px-3 py-1 bg-white text-xs font-semibold border border-[#163029]/18 rounded-lg"
                          />
                          <input
                            type="text"
                            value={editPlDesc}
                            onChange={(e) => setEditPlDesc(e.target.value)}
                            placeholder="Description"
                            className="w-full min-h-[38px] px-3 py-1 bg-white text-xs border border-[#163029]/18 rounded-lg"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editPlTags}
                              onChange={(e) => setEditPlTags(e.target.value)}
                              placeholder="Tags"
                              className="min-h-[38px] px-3 py-1 bg-white text-xs border border-[#163029]/18 rounded-lg"
                            />
                            <input
                              type="text"
                              value={editPlUrl}
                              onChange={(e) => setEditPlUrl(e.target.value)}
                              placeholder="URL externe Suno/YouTube"
                              className="min-h-[38px] px-3 py-1 bg-white text-xs border border-[#163029]/18 rounded-lg"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingPlaylistMeta(false)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#3D5E52]"
                            >
                              Annuler
                            </button>
                            <button
                              type="submit"
                              className="px-3.5 py-1.5 rounded-lg bg-[#163029] text-white text-xs font-semibold"
                            >
                              Enregistrer
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Add Track / Video / Suno / YouTube to this playlist */}
                      <form
                        onSubmit={handleAddTrackToSelectedPlaylist}
                        className="space-y-2.5 pt-1"
                      >
                        <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                          Ajouter une musique, vidéo YouTube ou piste Suno dans cette playlist
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={newTrackType}
                            onChange={(e) =>
                              setNewTrackType(
                                e.target.value as
                                  | 'auto'
                                  | 'audio-url'
                                  | 'video-url'
                                  | 'suno-embed'
                                  | 'youtube-embed'
                              )
                            }
                            className="min-h-[38px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          >
                            <option value="auto">Détection auto (Suno / YT / URL)</option>
                            <option value="suno-embed">Musique Suno</option>
                            <option value="youtube-embed">Vidéo YouTube</option>
                            <option value="audio-url">Audio MP3/WAV (URL)</option>
                            <option value="video-url">Vidéo MP4/WebM (URL)</option>
                          </select>
                          <input
                            type="text"
                            required
                            value={newTrackTitle}
                            onChange={(e) => setNewTrackTitle(e.target.value)}
                            placeholder="Titre du morceau ou de la vidéo"
                            className="sm:col-span-2 min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={newTrackSource}
                            onChange={(e) => setNewTrackSource(e.target.value)}
                            placeholder="URL YouTube, Suno, MP3 ou MP4…"
                            className="min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                          <input
                            type="text"
                            value={newTrackTags}
                            onChange={(e) => setNewTrackTags(e.target.value)}
                            placeholder="Tags (ex : Jazz, Bretagne)"
                            className="min-h-[38px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="min-h-[36px] px-3 py-1 rounded-xl bg-[#EAF4EE] border border-[#1E5643]/25 text-xs font-semibold text-[#11241E] cursor-pointer inline-flex items-center">
                            <span>+ Importer MP3/MP4 local</span>
                            <input
                              type="file"
                              accept="audio/*,video/*"
                              multiple
                              className="sr-only"
                              onChange={(e) => {
                                if (e.target.files) {
                                  onAddLocalFilesToPlaylist(activePlaylist.id, e.target.files);
                                  flashStatus('Fichier(s) ajouté(s) à la playlist');
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="submit"
                            className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold"
                          >
                            Ajouter le titre
                          </button>
                        </div>
                      </form>

                      {/* Tracks list */}
                      <div className="divide-y divide-[#163029]/10 max-h-[320px] overflow-y-auto pt-2 border-t border-[#163029]/10">
                        {activePlaylist.tracks.map((tr) => (
                          <div
                            key={tr.id}
                            className="py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#11241E] truncate">
                                {tr.title}
                              </p>
                              <p className="text-[11px] font-mono text-[#3D5E52] truncate">
                                {tr.kind === 'suno-embed'
                                  ? 'Suno'
                                  : tr.kind === 'youtube-embed'
                                    ? 'YouTube'
                                    : tr.kind === 'video-url'
                                      ? 'Vidéo'
                                      : 'Audio'}
                                {tr.tags.length > 0 ? ` · ${tr.tags.slice(0, 3).join(', ')}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onPlayPlaylistTrack(activePlaylist.id, tr.id, true)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#163029] text-white text-[11px] font-semibold"
                              >
                                ▶ Lire
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onChangePlaylists((prev) =>
                                    prev.map((pl) =>
                                      pl.id === activePlaylist.id
                                        ? {
                                            ...pl,
                                            tracks: pl.tracks.filter((t) => t.id !== tr.id),
                                          }
                                        : pl
                                    )
                                  );
                                  flashStatus('Titre retiré de la playlist');
                                }}
                                className="min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                              >
                                Retirer
                              </button>
                            </div>
                          </div>
                        ))}
                        {activePlaylist.tracks.length === 0 && (
                          <p className="py-5 text-center text-xs text-[#3D5E52]">
                            Cette playlist ne contient pas encore de titre. Ajoutez une musique, une vidéo YouTube ou un lien Suno ci-dessus.
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#3D5E52]">Sélectionnez une playlist à gauche.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 6. CHAÎNES YOUTUBE, SUNO & LIENS EXTERNES */}
          {activeSection === 'liens' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddExternalCard}
                className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3.5"
              >
                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Ajouter une chaîne YouTube, un profil Suno ou un lien externe
                  </h3>
                  <p className="text-xs text-[#3D5E52]">
                    Génère automatiquement une carte cliquable avec redirection sur la page publique de votre choix.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Type de destination
                    </label>
                    <select
                      value={linkKind}
                      onChange={(e) =>
                        setLinkKind(
                          e.target.value as 'youtube-channel' | 'suno-profile' | 'external-link'
                        )
                      }
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    >
                      <option value="youtube-channel">Chaîne / Playlist YouTube</option>
                      <option value="suno-profile">Musique / Profil Suno</option>
                      <option value="external-link">Lien externe (site, dépôt, outil…)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Afficher sur la page
                    </label>
                    <select
                      value={linkPage}
                      onChange={(e) => setLinkPage(e.target.value as PublicPageId)}
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    >
                      {PUBLIC_PAGE_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                      Style de carte
                    </label>
                    <select
                      value={linkTone}
                      onChange={(e) => setLinkTone(e.target.value as ManagedCardTone)}
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    >
                      <option value="sky">Bleu ciel</option>
                      <option value="wood">Bois d’établi</option>
                      <option value="sage">Sauge</option>
                      <option value="card">Neutre clair</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder="Titre de la carte (ex : Ma chaîne YouTube Atelier)"
                    className="min-h-[42px] px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <input
                    type="url"
                    required
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://www.youtube.com/@... ou https://..."
                    className="min-h-[42px] px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>

                <textarea
                  rows={2}
                  value={linkDesc}
                  onChange={(e) => setLinkDesc(e.target.value)}
                  placeholder="Courte présentation affichée sur la carte"
                  className="w-full px-3.5 py-2 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <input
                    type="text"
                    value={linkCta}
                    onChange={(e) => setLinkCta(e.target.value)}
                    placeholder="Texte du bouton (optionnel)"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7]"
                    >
                      + Publier la carte lien
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#11241E]">
                  Chaînes &amp; liens externes actifs ({externalAndChannelCards.filter((c) => !c.isDeleted).length})
                </h3>
                <div className="divide-y divide-[#163029]/10">
                  {externalAndChannelCards.map((card) => {
                    const pageLabel =
                      PUBLIC_PAGE_OPTIONS.find((p) => p.id === card.pageId)?.label || card.pageId;
                    return (
                      <div
                        key={card.id}
                        className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          card.isDeleted ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#11241E] truncate">{card.title}</p>
                          <p className="text-xs text-[#3D5E52] truncate">
                            Page : {pageLabel} · {card.externalUrl || 'Sans URL'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleCardEnabled(card)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                              card.isDeleted
                                ? 'bg-[#E6F4EC] text-[#14532D]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {card.isDeleted ? 'Réactiver' : 'Désactiver'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              startEditCard(card);
                              setContentSubTab('cards');
                              setActiveSection('cartes');
                            }}
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1]"
                          >
                            Modifier
                          </button>
                          {!card.isDefault && (
                            <button
                              type="button"
                              onClick={() => handlePermanentDeleteCard(card)}
                              className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                            >
                              Supprimer
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 7. OBJETS 3D (3MF / STL / OBJ / GLB / PLY) */}
          {activeSection === 'models3d' && (
            <div className="space-y-5">
              {/* Add 3D Object Form */}
              <form
                onSubmit={handleAdd3DModel}
                className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="font-display text-lg font-semibold text-[#11241E]">
                      Ajouter un objet 3D dans le lecteur public
                    </h3>
                    <p className="text-xs text-[#3D5E52]">
                      Importez un fichier local (.3mf, .stl, .obj, .glb, .gltf, .ply) conservé dans votre navigateur (IndexedDB) ou référencez un lien URL.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigatePublicPage('creation-media')}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#E0F2FE] text-xs font-semibold text-[#0369A1]"
                  >
                    Ouvrir le lecteur 3D →
                  </button>
                </div>

                <div className="flex items-center gap-1.5 p-1 bg-[#E6F1EA] rounded-xl w-fit">
                  <button
                    type="button"
                    onClick={() => setModel3dMode('file')}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold ${
                      model3dMode === 'file' ? 'bg-white text-[#11241E]' : 'text-[#2F4E42]'
                    }`}
                  >
                    Importer un fichier local
                  </button>
                  <button
                    type="button"
                    onClick={() => setModel3dMode('url')}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold ${
                      model3dMode === 'url' ? 'bg-white text-[#11241E]' : 'text-[#2F4E42]'
                    }`}
                  >
                    Ajouter par lien URL
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={model3dLabel}
                    onChange={(e) => setModel3dLabel(e.target.value)}
                    placeholder="Nom affiché (ex : Signal gare HO)"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                  <input
                    type="text"
                    value={model3dSubtitle}
                    onChange={(e) => setModel3dSubtitle(e.target.value)}
                    placeholder="Description / détail (optionnel)"
                    className="min-h-[40px] px-3 py-1.5 bg-white text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>

                {model3dMode === 'file' ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-[#0369A1]/40 bg-[#F4FAFE]">
                    <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#0369A1]/30 text-xs font-semibold text-[#0369A1] cursor-pointer inline-flex items-center">
                      <span>Choisir un fichier 3D (.3mf, .stl, .obj, .glb, .ply)</span>
                      <input
                        type="file"
                        accept=".3mf,.stl,.obj,.glb,.gltf,.ply"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setModel3dFile(f);
                          if (f && !model3dLabel.trim()) {
                            setModel3dLabel(f.name.replace(/\.[^.]+$/, ''));
                          }
                        }}
                      />
                    </label>
                    <span className="text-xs font-mono text-[#1F3A30] truncate max-w-xs">
                      {model3dFile
                        ? `${model3dFile.name} (${(model3dFile.size / 1024).toFixed(0)} Ko)`
                        : 'Aucun fichier sélectionné'}
                    </span>
                    <button
                      type="submit"
                      disabled={isSaving3d}
                      className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] disabled:opacity-60"
                    >
                      {isSaving3d ? 'Enregistrement…' : '+ Enregistrer l’objet 3D'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <select
                      value={model3dFormat}
                      onChange={(e) => setModel3dFormat(e.target.value as Model3DFormat)}
                      className="min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    >
                      <option value="3MF">3MF</option>
                      <option value="STL">STL</option>
                      <option value="OBJ">OBJ</option>
                      <option value="GLB">GLB</option>
                      <option value="GLTF">GLTF</option>
                      <option value="PLY">PLY</option>
                    </select>
                    <input
                      type="url"
                      required
                      value={model3dUrl}
                      onChange={(e) => setModel3dUrl(e.target.value)}
                      placeholder="https://.../mon-modele.3mf"
                      className="sm:col-span-2 min-h-[40px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold"
                    >
                      + Ajouter
                    </button>
                  </div>
                )}
              </form>

              {/* Existing 3D Objects List */}
              <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Objets 3D du catalogue ({adminSettings.models3d.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateAdminSettings((prev) => {
                        const existingIds = new Set(prev.models3d.map((m) => m.id));
                        const missing = DEFAULT_3D_MODELS.filter((d) => !existingIds.has(d.id));
                        return { ...prev, models3d: [...prev.models3d, ...missing] };
                      });
                      flashStatus('Modèles 3MF d’origine vérifiés / restaurés');
                    }}
                    className="text-xs font-semibold text-[#0369A1] hover:underline"
                  >
                    Restaurer les 2 modèles 3MF d’origine
                  </button>
                </div>

                <div className="divide-y divide-[#163029]/10">
                  {adminSettings.models3d.map((model, idx) => (
                    <div
                      key={model.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      {editing3dId === model.id ? (
                        <div className="flex-1 flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={edit3dLabel}
                            onChange={(e) => setEdit3dLabel(e.target.value)}
                            className="min-h-[36px] px-3 py-1 bg-white text-xs font-semibold border border-[#163029]/20 rounded-lg"
                          />
                          <input
                            type="text"
                            value={edit3dSubtitle}
                            onChange={(e) => setEdit3dSubtitle(e.target.value)}
                            className="flex-1 min-h-[36px] px-3 py-1 bg-white text-xs border border-[#163029]/20 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateAdminSettings((prev) => ({
                                ...prev,
                                models3d: prev.models3d.map((m) =>
                                  m.id === model.id
                                    ? {
                                        ...m,
                                        label: edit3dLabel.trim() || m.label,
                                        subtitle: edit3dSubtitle.trim(),
                                      }
                                    : m
                                ),
                              }));
                              setEditing3dId(null);
                              flashStatus('Objet 3D renommé');
                            }}
                            className="px-3 py-1 rounded-lg bg-[#163029] text-white text-xs font-semibold"
                          >
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing3dId(null)}
                            className="px-2.5 py-1 text-xs text-[#3D5E52]"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#11241E] truncate">
                            {model.label}
                          </p>
                          <p className="text-xs text-[#3D5E52] truncate">
                            {model.format} ·{' '}
                            {model.sourceType === 'bundled'
                              ? 'Fichier intégré au site'
                              : model.sourceType === 'idb'
                                ? 'Fichier local (IndexedDB)'
                                : 'Lien externe'}{' '}
                            · {model.visible ? 'Visible' : 'Masqué'}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMove3DModel(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Monter"
                          className="min-h-[32px] px-2 py-1 rounded-lg border border-[#163029]/15 text-xs disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove3DModel(idx, 1)}
                          disabled={idx === adminSettings.models3d.length - 1}
                          aria-label="Descendre"
                          className="min-h-[32px] px-2 py-1 rounded-lg border border-[#163029]/15 text-xs disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAdminSettings((prev) => ({
                              ...prev,
                              models3d: prev.models3d.map((m) =>
                                m.id === model.id ? { ...m, visible: !m.visible } : m
                              ),
                            }));
                            flashStatus('Visibilité de l’objet 3D mise à jour');
                          }}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#163029]/15 text-xs font-semibold"
                        >
                          {model.visible ? 'Masquer' : 'Afficher'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing3dId(model.id);
                            setEdit3dLabel(model.label);
                            setEdit3dSubtitle(model.subtitle);
                          }}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1]"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete3DModel(model)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  ))}
                  {adminSettings.models3d.length === 0 && (
                    <p className="py-5 text-center text-xs text-[#3D5E52]">
                      Aucun objet 3D dans le catalogue. Ajoutez un fichier `.3mf`, `.stl` ou `.glb` ci-dessus.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MESSAGERIE INTERNE & MODÉRATION DES COMMENTAIRES */}
          {activeSection === 'messages' && (
            <AdminMessagesPanel
              messages={siteMessages}
              tags={messageTags}
              isLoading={isLoadingMessages}
              onRefresh={() => {
                fetchAdminMessages().catch(() => {});
              }}
              onModerate={handleModerateMessage}
              onDelete={handleDeleteAdminMessage}
              onCreateTag={handleCreateTag}
              onUpdateTag={handleUpdateTag}
              onMergeTag={handleMergeTag}
              onDeleteTag={handleDeleteTag}
            />
          )}

          {/* 8. SÉCURITÉ ACCÈS, SAUVEGARDE JSON & AUDIT */}
          {activeSection === 'securite' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = newPinDraft.trim();
                    if (clean.length < 4) {
                      flashError('Le code d’accès doit contenir au moins 4 caractères.');
                      return;
                    }
                    const res = await onChangePin(clean);
                    if (res.ok) {
                      setNewPinDraft('');
                      flashStatus('Code d’accès mis à jour sur le serveur');
                    } else {
                      flashError(res.error || 'Impossible de modifier le code d’accès.');
                    }
                  }}
                  className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Code d’accès Admin
                  </h3>
                  {adminAuthSource === 'env' ? (
                    <p className="text-xs text-[#3D5E52] leading-relaxed">
                      Ce code est actuellement piloté par la variable d’environnement{' '}
                      <span className="font-mono font-semibold">ADMIN_PASSCODE</span> dans les
                      Secrets de votre projet.
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-[#3D5E52]">
                        Modifiez le code secret vérifié côté serveur pour ouvrir ce backoffice et
                        modérer la messagerie.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={newPinDraft}
                          onChange={(e) => setNewPinDraft(e.target.value)}
                          placeholder="Nouveau code (4+ car.)"
                          className="flex-1 min-h-[42px] px-3 py-1.5 bg-white text-sm font-mono text-[#11241E] border border-[#163029]/18 rounded-xl"
                        />
                        <button
                          type="submit"
                          className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold"
                        >
                          Changer
                        </button>
                      </div>
                    </>
                  )}
                </form>

                <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-lg font-semibold text-[#11241E]">
                    Sauvegarde &amp; Transfert JSON
                  </h3>
                  <p className="text-xs text-[#3D5E52]">
                    Exporte toute la configuration (pages, textes, cartes, créations, photos,
                    playlists, liens, catalogue 3D, outils, idées, références et audit). Note : les
                    fichiers importés localement depuis votre disque restent stockés dans le
                    navigateur et ne sont pas embarqués dans le JSON.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = onExportJson();
                        if (res && res.omittedLocalMedia > 0) {
                          flashStatus(
                            `Sauvegarde JSON téléchargée (${res.omittedLocalMedia} média(s) locaux exclus du fichier)`
                          );
                        } else {
                          flashStatus('Sauvegarde JSON complète téléchargée');
                        }
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
                    >
                      Télécharger ma sauvegarde complète (.json)
                    </button>

                    <label className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#163029]/18 text-xs font-semibold text-[#11241E] hover:border-[#0369A1] cursor-pointer flex items-center justify-center">
                      <span>Importer une sauvegarde (.json)</span>
                      <input
                        type="file"
                        accept="application/json,.json"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const ok = onImportJson(String(reader.result || ''));
                            if (ok) {
                              flashStatus('Sauvegarde JSON importée avec succès');
                            } else {
                              flashError('Fichier JSON invalide ou incompatible');
                            }
                          };
                          reader.readAsText(file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[#9F1239] hover:underline"
                      >
                        Réinitialiser tout aux valeurs d’origine
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-[#FFF1F2] border border-[#9F1239]/30 space-y-2">
                        <p className="text-xs font-semibold text-[#881337]">
                          Confirmer la réinitialisation complète ?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onResetAll();
                              setConfirmReset(false);
                              flashStatus('Configuration restaurée aux valeurs d’origine');
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold"
                          >
                            Oui, réinitialiser
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-white text-xs font-semibold text-[#11241E]"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <AuditWorkspacePanel context={auditContext} onFlashStatus={flashStatus} />
            </div>
          )}
        </div>
      </div>

      <AdminImagePickerModal
        isOpen={Boolean(imagePickerContext)}
        title={imagePickerContext?.title || ''}
        currentImageSrc={imagePickerContext?.currentImageSrc}
        currentLocalMediaKey={imagePickerContext?.currentLocalMediaKey}
        galleryItems={galleryItems}
        adminToken={adminToken}
        onClose={() => setImagePickerContext(null)}
        onSelect={handleImagePickerSelect}
      />
    </section>
  );
};
