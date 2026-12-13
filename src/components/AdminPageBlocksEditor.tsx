import React, { useEffect, useMemo, useState } from 'react';
import {
  GalleryPhotoItem,
  PersonalDossier,
  SiteContentConfig,
  WorkbookItem,
} from '../types';
import {
  ALL_DEFAULT_MANAGED_CARDS,
  AdminSiteSettings,
  PUBLIC_PAGE_OPTIONS,
  PublicPageId,
  resolveManagedCard,
  sanitizeImageSrc,
} from '../data/adminBackofficeStore';
import { UnifiedPlaylist } from '../data/playlistLibrary';
import {
  GRID_ROWS,
  GRID_SIZE_PRESETS,
  PAGE_BLOCK_TONE_OPTIONS,
  PAGE_BLOCK_TYPE_LABELS,
  PAGE_MODULE_OPTIONS,
  PAGE_TEMPLATES,
  PageBlock,
  PageBlockAction,
  PageBlockGrid,
  PageBlockTone,
  PageBlockType,
  PageCardItem,
  PageHeroSubItem,
  PageMediaSelectionBlock,
  PageModuleId,
  PageTextColumnItem,
  buildDefaultPageBlocks,
  clampGrid,
  compactBlocksSideBySide,
  createBlankPageBlock,
  findFirstFreeGridSlot,
  gridsOverlap,
  normalizeBlocksGrid,
  placeBlockOnGrid,
  resolvePageBlocks,
  sortBlocksByGrid,
} from '../data/pageBlocksStore';
import { AdminImagePickerModal, SelectedImageResult } from './AdminImagePickerModal';
import { PageBlockRenderer } from './PageBlockRenderer';

export interface AdminPageBlocksEditorProps {
  pageId: PublicPageId;
  pageLabel: string;
  adminSettings: AdminSiteSettings;
  dossier: PersonalDossier;
  primaryPhotoSrc?: string;
  bench?: SiteContentConfig['bench'];
  galleryItems: GalleryPhotoItem[];
  workbookItems?: WorkbookItem[];
  playlists?: UnifiedPlaylist[];
  adminToken?: string | null;
  onPlayPlaylistTrack?: (playlistId: string, trackId: string, autoPlay?: boolean) => void;
  onChangeBlocks: (nextBlocks: PageBlock[] | undefined) => void;
  onCopyBlockToPage?: (targetPageId: PublicPageId, block: PageBlock) => void;
  onStatus?: (message: string) => void;
  onNavigatePublicPage: (pageId: PublicPageId) => void;
}

type BlockStatusFilter = 'all' | 'active' | 'disabled';
type EditorViewMode = 'grid' | 'preview' | 'split';
type ActionDestinationMode = 'page' | 'external' | 'discuss' | 'special';

type BlockImagePickerTarget =
  | {
      kind: 'hero';
      blockId: string;
      title: string;
      currentImageSrc?: string;
      currentLocalMediaKey?: string;
    }
  | {
      kind: 'card';
      blockId: string;
      cardId: string;
      title: string;
      currentImageSrc?: string;
      currentLocalMediaKey?: string;
    };

type DragPayload =
  | { kind: 'move-block'; blockId: string }
  | { kind: 'new-block'; blockType: PageBlockType };

const ROW_NUMBERS = Array.from({ length: GRID_ROWS }, (_, i) => i + 1);

const GRID_ROW_START_CLASS: Record<number, string> = {
  1: 'md:row-start-1',
  2: 'md:row-start-2',
  3: 'md:row-start-3',
  4: 'md:row-start-4',
  5: 'md:row-start-5',
  6: 'md:row-start-6',
  7: 'md:row-start-7',
  8: 'md:row-start-8',
  9: 'md:row-start-9',
  10: 'md:row-start-10',
  11: 'md:row-start-11',
  12: 'md:row-start-12',
  13: 'md:row-start-13',
  14: 'md:row-start-14',
  15: 'md:row-start-15',
  16: 'md:row-start-16',
  17: 'md:row-start-17',
  18: 'md:row-start-18',
  19: 'md:row-start-19',
  20: 'md:row-start-20',
};

const GRID_ROW_END_CLASS: Record<number, string> = {
  2: 'md:row-end-2',
  3: 'md:row-end-3',
  4: 'md:row-end-4',
  5: 'md:row-end-5',
  6: 'md:row-end-6',
  7: 'md:row-end-7',
  8: 'md:row-end-8',
  9: 'md:row-end-9',
  10: 'md:row-end-10',
  11: 'md:row-end-11',
  12: 'md:row-end-12',
  13: 'md:row-end-13',
  14: 'md:row-end-14',
  15: 'md:row-end-15',
  16: 'md:row-end-16',
  17: 'md:row-end-17',
  18: 'md:row-end-18',
  19: 'md:row-end-19',
  20: 'md:row-end-20',
  21: 'md:row-end-21',
};

const SPECIAL_ACTION_OPTIONS: {
  id: NonNullable<PageBlockAction['specialAction']>;
  label: string;
}[] = [
  { id: 'open-playlists', label: 'Ouvrir les playlists locales' },
  { id: 'open-diaporama', label: 'Lancer le diaporama photo' },
  { id: 'open-3d-viewer', label: 'Ouvrir le lecteur 3D' },
  { id: 'open-admin', label: 'Ouvrir Atelier Admin' },
];

const ALL_BLOCK_TYPES: PageBlockType[] = [
  'header',
  'hero-explain',
  'cards-grid',
  'photos-selection',
  'media-selection',
  'text-columns',
  'cta-banner',
  'module',
];

const getBlockSummaryTitle = (block: PageBlock): string => {
  switch (block.type) {
    case 'header':
      return block.title || block.kicker || 'En-tête sans titre';
    case 'hero-explain':
      return block.title || block.kicker || 'Bloc Image + Texte';
    case 'cards-grid':
      return (
        block.sectionTitle ||
        `Cartes (${block.cards.length + (block.linkedCardIds?.length || 0) + (block.linkedWorkbookIds?.length || 0)})`
      );
    case 'photos-selection':
      return block.sectionTitle || `Sélection photos (${block.selectedPhotoIds.length})`;
    case 'media-selection':
      return (
        block.sectionTitle ||
        `Médias & 3D (${block.selectedPlaylistIds.length + block.selectedModel3dIds.length})`
      );
    case 'text-columns':
      return block.sectionTitle || `Colonnes (${block.items.length})`;
    case 'cta-banner':
      return block.title || block.kicker || 'Bandeau passerelle';
    case 'module': {
      const meta = PAGE_MODULE_OPTIONS.find((m) => m.id === block.moduleId);
      return block.title || meta?.label || block.moduleId;
    }
  }
};

const getBlockMetaSummary = (block: PageBlock): string => {
  switch (block.type) {
    case 'header':
      return block.kicker || 'Petit thème · Grand titre · Sous-titre';
    case 'hero-explain':
      return `${block.subItems.length} point${block.subItems.length > 1 ? 's' : ''} d’explication`;
    case 'cards-grid': {
      const linkedCards = block.linkedCardIds?.length || 0;
      const linkedWb = block.linkedWorkbookIds?.length || 0;
      return `${block.cards.length} libre(s) · ${linkedCards} carte(s) site · ${linkedWb} création(s)`;
    }
    case 'photos-selection':
      return `${block.selectedPhotoIds.length} photo(s) · ${block.columns || 3} col.`;
    case 'media-selection':
      return `${block.selectedPlaylistIds.length} playlist(s) · ${block.selectedModel3dIds.length} objet(s) 3D`;
    case 'text-columns':
      return `${block.items.length} colonne(s) · ${block.columns || 3} col.`;
    case 'cta-banner':
      return `${block.actions.length} bouton(s)`;
    case 'module': {
      const meta = PAGE_MODULE_OPTIONS.find((m) => m.id === block.moduleId);
      return meta ? meta.label : block.moduleId;
    }
  }
};

const getToneSwatch = (tone: PageBlockTone): string =>
  PAGE_BLOCK_TONE_OPTIONS.find((t) => t.id === tone)?.swatch || '#F5FAF6';

const getActionMode = (act: PageBlockAction): ActionDestinationMode => {
  if (act.specialAction) return 'special';
  if (act.externalUrl) return 'external';
  if (act.discussTopic) return 'discuss';
  return 'page';
};

function convertBlockTypeSafely(orig: PageBlock, nextType: PageBlockType): PageBlock {
  if (orig.type === nextType) return orig;
  const blank = createBlankPageBlock(nextType, orig.grid);
  const commonTitle =
    'title' in orig && orig.title
      ? orig.title
      : 'sectionTitle' in orig && orig.sectionTitle
        ? orig.sectionTitle
        : '';
  const commonKicker =
    'kicker' in orig && orig.kicker
      ? orig.kicker
      : 'sectionKicker' in orig && orig.sectionKicker
        ? orig.sectionKicker
        : '';
  const commonDesc =
    'description' in orig && orig.description
      ? orig.description
      : 'subtitle' in orig && orig.subtitle
        ? orig.subtitle
        : 'sectionIntro' in orig && orig.sectionIntro
          ? orig.sectionIntro
          : '';

  const base = {
    ...blank,
    id: orig.id,
    enabled: orig.enabled,
    tone: orig.tone,
    grid: orig.grid,
  };

  if (base.type === 'header') {
    return {
      ...base,
      kicker: commonKicker || base.kicker,
      title: commonTitle || base.title,
      subtitle: commonDesc || base.subtitle,
    };
  }
  if (base.type === 'hero-explain') {
    return {
      ...base,
      kicker: commonKicker || base.kicker,
      title: commonTitle || base.title,
      description: commonDesc || base.description,
    };
  }
  if (base.type === 'cta-banner') {
    return {
      ...base,
      kicker: commonKicker || base.kicker,
      title: commonTitle || base.title,
      description: commonDesc || base.description,
    };
  }
  if (base.type === 'module') {
    return {
      ...base,
      kicker: commonKicker || base.kicker,
      title: commonTitle || base.title,
      subtitle: commonDesc || base.subtitle,
    };
  }
  return {
    ...base,
    sectionKicker: commonKicker || base.sectionKicker,
    sectionTitle: commonTitle || base.sectionTitle,
    sectionIntro: commonDesc || base.sectionIntro,
  };
}

export const AdminPageBlocksEditor: React.FC<AdminPageBlocksEditorProps> = ({
  pageId,
  pageLabel,
  adminSettings,
  dossier,
  primaryPhotoSrc,
  bench,
  galleryItems,
  workbookItems = [],
  playlists = [],
  adminToken,
  onPlayPlaylistTrack,
  onChangeBlocks,
  onCopyBlockToPage,
  onStatus,
  onNavigatePublicPage,
}) => {
  const [viewMode, setViewMode] = useState<EditorViewMode>('grid');
  const [statusFilter, setStatusFilter] = useState<BlockStatusFilter>('all');
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState<string | null>(null);
  const [confirmResetPage, setConfirmResetPage] = useState(false);
  const [showTemplatesDrawer, setShowTemplatesDrawer] = useState(false);
  const [undoHistory, setUndoHistory] = useState<PageBlock[][]>([]);
  const [pickerTarget, setPickerTarget] = useState<BlockImagePickerTarget | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [hoverCell, setHoverCell] = useState<{ col: 1 | 2; row: number } | null>(null);
  const [photoSearch, setPhotoSearch] = useState('');
  const [cardSearch, setCardSearch] = useState('');

  useEffect(() => {
    setExpandedBlockId(null);
    setExpandedCardIds({});
    setConfirmDeleteBlockId(null);
    setConfirmResetPage(false);
    setShowTemplatesDrawer(false);
    setUndoHistory([]);
    setStatusFilter('all');
    setPhotoSearch('');
    setCardSearch('');
  }, [pageId]);

  const customBlocks = adminSettings.pageLayouts?.[pageId];
  const isCustomized = Array.isArray(customBlocks) && customBlocks.length > 0;

  const defaultBlocks = useMemo(
    () =>
      buildDefaultPageBlocks(pageId, {
        dossier,
        primaryPhotoSrc,
        homePrimaryCtaLabel: adminSettings.ui.homePrimaryCtaLabel,
        homePlaylistsCtaLabel: adminSettings.ui.homePlaylistsCtaLabel,
        showHomePlaylistsCta: adminSettings.ui.showHomePlaylistsCta,
        bench,
      }),
    [
      pageId,
      dossier,
      primaryPhotoSrc,
      adminSettings.ui.homePrimaryCtaLabel,
      adminSettings.ui.homePlaylistsCtaLabel,
      adminSettings.ui.showHomePlaylistsCta,
      bench,
    ]
  );

  const currentBlocks = useMemo(
    () => sortBlocksByGrid(isCustomized ? customBlocks : defaultBlocks),
    [isCustomized, customBlocks, defaultBlocks]
  );

  const previewBlocks = useMemo(
    () =>
      resolvePageBlocks(pageId, adminSettings, {
        dossier,
        primaryPhotoSrc,
        homePrimaryCtaLabel: adminSettings.ui.homePrimaryCtaLabel,
        homePlaylistsCtaLabel: adminSettings.ui.homePlaylistsCtaLabel,
        showHomePlaylistsCta: adminSettings.ui.showHomePlaylistsCta,
        bench,
      }),
    [pageId, adminSettings, dossier, primaryPhotoSrc, bench]
  );

  const counts = useMemo(() => {
    const active = currentBlocks.filter((b) => b.enabled !== false).length;
    const disabled = currentBlocks.length - active;
    const maxUsedRow = currentBlocks.reduce((acc, b) => {
      const g = b.grid;
      if (!g) return acc;
      return Math.max(acc, g.row + g.rowSpan - 1);
    }, 0);
    return { all: currentBlocks.length, active, disabled, maxUsedRow };
  }, [currentBlocks]);

  const visibleGridBlocks = useMemo(() => {
    return currentBlocks.filter((b) => {
      const enabled = b.enabled !== false;
      if (statusFilter === 'active') return enabled;
      if (statusFilter === 'disabled') return !enabled;
      return true;
    });
  }, [currentBlocks, statusFilter]);

  const availableManagedCards = useMemo(() => {
    const defaults = ALL_DEFAULT_MANAGED_CARDS.map((c) =>
      resolveManagedCard(c, adminSettings)
    ).filter((c): c is NonNullable<typeof c> => Boolean(c));
    const customs = adminSettings.customCards.filter((c) => !c.hidden);
    return [...customs, ...defaults];
  }, [adminSettings]);

  const activeGalleryPhotos = useMemo(
    () => galleryItems.filter((p) => !p.hidden),
    [galleryItems]
  );

  const activeWorkbookItems = useMemo(
    () => workbookItems.filter((w) => !w.hidden),
    [workbookItems]
  );

  const commitBlocks = (next: PageBlock[], statusMsg?: string, recordUndo = true) => {
    const normalized = sortBlocksByGrid(normalizeBlocksGrid(next));
    if (recordUndo) {
      setUndoHistory((prev) => [...prev.slice(-14), currentBlocks]);
    }
    onChangeBlocks(normalized);
    if (statusMsg && onStatus) onStatus(statusMsg);
  };

  const handleUndo = () => {
    if (undoHistory.length === 0) return;
    const prevSnapshot = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    onChangeBlocks(prevSnapshot);
    onStatus?.('Dernière modification annulée');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (undoHistory.length > 0) {
        e.preventDefault();
        const prevSnapshot = undoHistory[undoHistory.length - 1];
        setUndoHistory((prev) => prev.slice(0, -1));
        onChangeBlocks(prevSnapshot);
        onStatus?.('Dernière modification annulée');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoHistory, onChangeBlocks, onStatus]);

  const updateBlockById = (
    blockId: string,
    updater: (block: PageBlock) => PageBlock,
    statusMsg?: string
  ) => {
    const next = currentBlocks.map((b) => (b.id === blockId ? updater(b) : b));
    commitBlocks(next, statusMsg);
  };

  const handleResizeOrMoveBlock = (
    blockId: string,
    nextPartial: Partial<PageBlockGrid>,
    statusMsg?: string
  ) => {
    const target = currentBlocks.find((b) => b.id === blockId);
    if (!target) return;
    const currentGrid = target.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    const candidate = clampGrid({ ...currentGrid, ...nextPartial });
    const next = placeBlockOnGrid(currentBlocks, blockId, candidate);
    commitBlocks(next, statusMsg);
  };

  const handleToggleBlock = (blockId: string) => {
    const target = currentBlocks.find((b) => b.id === blockId);
    if (!target) return;
    const nextEnabled = target.enabled === false;
    updateBlockById(
      blockId,
      (b) => ({ ...b, enabled: nextEnabled }),
      nextEnabled ? 'Bloc activé sur la page publique' : 'Bloc masqué sur la page publique'
    );
  };

  const handleDeleteBlock = (blockId: string) => {
    const next = currentBlocks.filter((b) => b.id !== blockId);
    setConfirmDeleteBlockId(null);
    if (expandedBlockId === blockId) setExpandedBlockId(null);
    commitBlocks(next, 'Bloc supprimé de la grille');
  };

  const handleAddBlockAt = (type: PageBlockType, preferredCol?: 1 | 2, preferredRow?: number) => {
    const defaultSpan = type === 'header' || type === 'cta-banner' ? 1 : 2;
    const colSpan: 1 | 2 = preferredCol ? 1 : 2;
    const slot = findFirstFreeGridSlot(
      currentBlocks,
      colSpan,
      defaultSpan,
      undefined,
      preferredCol,
      preferredRow
    );
    const created = createBlankPageBlock(type, slot);
    const next = [...currentBlocks, created];
    setExpandedBlockId(created.id);
    setStatusFilter('all');
    commitBlocks(
      next,
      `Bloc « ${PAGE_BLOCK_TYPE_LABELS[type]} » placé en Col ${slot.col} · L${slot.row}`
    );
  };

  const handleDuplicateBlock = (blockId: string) => {
    const orig = currentBlocks.find((b) => b.id === blockId);
    if (!orig) return;
    const g = orig.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    const slot = findFirstFreeGridSlot(
      currentBlocks,
      g.colSpan,
      g.rowSpan,
      undefined,
      g.col,
      g.row + g.rowSpan
    );
    const clone: PageBlock = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `${orig.id}-copy-${Date.now().toString(36)}`,
      grid: slot,
    };
    const next = [...currentBlocks, clone];
    setExpandedBlockId(clone.id);
    commitBlocks(next, `Bloc dupliqué en Col ${slot.col} · L${slot.row}`);
  };

  const handleDropOnCell = (col: 1 | 2, row: number) => {
    setHoverCell(null);
    if (!dragPayload) return;

    if (dragPayload.kind === 'new-block') {
      handleAddBlockAt(dragPayload.blockType, col, row);
      setDragPayload(null);
      return;
    }

    const moving = currentBlocks.find((b) => b.id === dragPayload.blockId);
    setDragPayload(null);
    if (!moving) return;

    const g = moving.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    const nextGrid = clampGrid({
      col: g.colSpan === 2 ? 1 : col,
      row,
      colSpan: g.colSpan,
      rowSpan: g.rowSpan,
    });
    const next = placeBlockOnGrid(currentBlocks, moving.id, nextGrid);
    commitBlocks(next, `Bloc déplacé en Col ${nextGrid.col} · L${nextGrid.row}`);
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = PAGE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const nextBlocks = tpl.buildBlocks(pageLabel);
    setExpandedBlockId(nextBlocks[0]?.id || null);
    setShowTemplatesDrawer(false);
    commitBlocks(nextBlocks, `Modèle « ${tpl.label} » appliqué à ${pageLabel}`);
  };

  const handleImageSelected = (result: SelectedImageResult) => {
    if (!pickerTarget) return;
    if (pickerTarget.kind === 'hero') {
      updateBlockById(
        pickerTarget.blockId,
        (block) => {
          if (block.type !== 'hero-explain') return block;
          return {
            ...block,
            imageSrc: result.imageSrc,
            localMediaKey: result.localMediaKey,
            imageAlt: block.imageAlt || result.label || block.title,
          };
        },
        result.imageSrc ? 'Image du bloc mise à jour' : 'Image retirée du bloc'
      );
      return;
    }

    updateBlockById(
      pickerTarget.blockId,
      (block) => {
        if (block.type !== 'cards-grid') return block;
        return {
          ...block,
          cards: block.cards.map((card) =>
            card.id === pickerTarget.cardId
              ? {
                  ...card,
                  imageSrc: result.imageSrc,
                  localMediaKey: result.localMediaKey,
                  imageAlt: card.imageAlt || result.label || card.title,
                }
              : card
          ),
        };
      },
      result.imageSrc ? 'Image de la carte mise à jour' : 'Image retirée de la carte'
    );
  };

  // Compute uncovered 2x20 cells so empty cells stay interactive without fighting active blocks
  const uncoveredCells = useMemo(() => {
    const cells: { col: 1 | 2; row: number }[] = [];
    for (const row of ROW_NUMBERS) {
      for (const col of [1, 2] as const) {
        const cellRect: PageBlockGrid = { col, row, colSpan: 1, rowSpan: 1 };
        const covered = visibleGridBlocks.some(
          (b) => b.grid && gridsOverlap(cellRect, b.grid)
        );
        if (!covered) {
          cells.push({ col, row });
        }
      }
    }
    return cells;
  }, [visibleGridBlocks]);

  const renderToneSelector = (
    currentTone: PageBlockTone,
    onSelectTone: (tone: PageBlockTone) => void
  ) => (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-[#1F3A30]">Thème visuel de la case</span>
      <div className="flex flex-wrap gap-1.5">
        {PAGE_BLOCK_TONE_OPTIONS.map((toneOpt) => {
          const active = currentTone === toneOpt.id;
          return (
            <button
              key={toneOpt.id}
              type="button"
              onClick={() => onSelectTone(toneOpt.id)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#163029] bg-[#163029] text-white'
                  : 'border-[#163029]/15 bg-white text-[#11241E] hover:border-[#0284C7]/50'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: toneOpt.swatch }}
                aria-hidden="true"
              />
              <span>{toneOpt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderActionsEditor = (
    actions: PageBlockAction[],
    onChangeActions: (next: PageBlockAction[]) => void
  ) => (
    <div className="space-y-2 pt-2 border-t border-[#163029]/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1F3A30]">
          Boutons d’action ({actions.length})
        </span>
        <button
          type="button"
          onClick={() =>
            onChangeActions([
              ...actions,
              {
                id: `act-${Date.now().toString(36)}`,
                label: 'Nouveau bouton',
                variant: 'secondary',
                targetPage: 'creations',
              },
            ])
          }
          className="min-h-[32px] px-3 py-1 rounded-lg bg-[#EAF4EE] text-xs font-semibold text-[#163029] hover:bg-[#D7EAE0] whitespace-nowrap"
        >
          + Ajouter un bouton
        </button>
      </div>

      {actions.map((act, idx) => {
        const mode = getActionMode(act);
        return (
          <div
            key={act.id}
            className="rounded-xl border border-[#163029]/12 bg-white p-3 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#3D5E52] mb-0.5">
                  Texte du bouton
                </label>
                <input
                  type="text"
                  value={act.label}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) => (i === idx ? { ...a, label: e.target.value } : a))
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-[#3D5E52] mb-0.5">
                  Style
                </label>
                <select
                  value={act.variant || 'secondary'}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) =>
                        i === idx
                          ? { ...a, variant: e.target.value as PageBlockAction['variant'] }
                          : a
                      )
                    )
                  }
                  className="w-full min-h-[36px] px-2 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                >
                  <option value="primary">Principal</option>
                  <option value="secondary">Secondaire</option>
                  <option value="ghost">Discret</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold text-[#3D5E52] mb-0.5">
                  Type de lien
                </label>
                <select
                  value={mode}
                  onChange={(e) => {
                    const nextMode = e.target.value as ActionDestinationMode;
                    onChangeActions(
                      actions.map((a, i) => {
                        if (i !== idx) return a;
                        const cleaned: PageBlockAction = {
                          id: a.id,
                          label: a.label,
                          variant: a.variant,
                        };
                        if (nextMode === 'page') cleaned.targetPage = 'creations';
                        if (nextMode === 'external') cleaned.externalUrl = 'https://';
                        if (nextMode === 'discuss') cleaned.discussTopic = pageLabel;
                        if (nextMode === 'special') cleaned.specialAction = 'open-playlists';
                        return cleaned;
                      })
                    );
                  }}
                  className="w-full min-h-[36px] px-2 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                >
                  <option value="page">Page du site</option>
                  <option value="external">Lien externe</option>
                  <option value="discuss">Ouvrir contact</option>
                  <option value="special">Action rapide</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode === 'page' && (
                <select
                  value={act.targetPage || 'creations'}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) =>
                        i === idx ? { ...a, targetPage: e.target.value as PublicPageId } : a
                      )
                    )
                  }
                  className="flex-1 min-h-[36px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                >
                  {PUBLIC_PAGE_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              )}

              {mode === 'external' && (
                <input
                  type="url"
                  value={act.externalUrl || ''}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) =>
                        i === idx ? { ...a, externalUrl: e.target.value } : a
                      )
                    )
                  }
                  placeholder="https://..."
                  className="flex-1 min-h-[36px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                />
              )}

              {mode === 'discuss' && (
                <input
                  type="text"
                  value={act.discussTopic || ''}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) =>
                        i === idx ? { ...a, discussTopic: e.target.value } : a
                      )
                    )
                  }
                  placeholder="Sujet pré-rempli pour Contact"
                  className="flex-1 min-h-[36px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                />
              )}

              {mode === 'special' && (
                <select
                  value={act.specialAction || 'open-playlists'}
                  onChange={(e) =>
                    onChangeActions(
                      actions.map((a, i) =>
                        i === idx
                          ? {
                              ...a,
                              specialAction: e.target.value as PageBlockAction['specialAction'],
                            }
                          : a
                      )
                    )
                  }
                  className="flex-1 min-h-[36px] px-2.5 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-lg"
                >
                  {SPECIAL_ACTION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => onChangeActions(actions.filter((_, i) => i !== idx))}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-xs font-semibold text-[#9F1239] whitespace-nowrap"
              >
                Retirer
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderInlineBlockEditor = (block: PageBlock) => {
    return (
      <div className="pt-3 mt-3 border-t border-[#163029]/14 space-y-4">
        {/* Block Type Switcher + Tone */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 rounded-xl bg-[#F4FAF6] border border-[#163029]/12">
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
              Type de contenu dans cette case
            </label>
            <select
              value={block.type}
              onChange={(e) => {
                const nextType = e.target.value as PageBlockType;
                updateBlockById(
                  block.id,
                  (prev) => convertBlockTypeSafely(prev, nextType),
                  `Type changé en « ${PAGE_BLOCK_TYPE_LABELS[nextType]} »`
                );
              }}
              className="w-full min-h-[38px] px-2.5 py-1 bg-white text-xs font-semibold text-[#11241E] border border-[#163029]/20 rounded-xl"
            >
              {ALL_BLOCK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {PAGE_BLOCK_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-7">
            {renderToneSelector(block.tone, (tone) =>
              updateBlockById(block.id, (b) => ({ ...b, tone }))
            )}
          </div>
        </div>

        {/* 1. HEADER */}
        {block.type === 'header' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Petit thème (sur-titre)
                </label>
                <input
                  type="text"
                  value={block.kicker}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'header' ? { ...b, kicker: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Grand titre
                </label>
                <input
                  type="text"
                  value={block.title}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'header' ? { ...b, title: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                Sous-titre explicatif
              </label>
              <textarea
                rows={2}
                value={block.subtitle || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'header' ? { ...b, subtitle: e.target.value } : b
                  )
                }
                className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
              />
            </div>
            {renderActionsEditor(block.actions || [], (nextActions) =>
              updateBlockById(block.id, (b) =>
                b.type === 'header' ? { ...b, actions: nextActions } : b
              )
            )}
          </div>
        )}

        {/* 2. HERO-EXPLAIN */}
        {block.type === 'hero-explain' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Petit sur-titre
                </label>
                <input
                  type="text"
                  value={block.kicker || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'hero-explain' ? { ...b, kicker: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                  Titre principal du bloc
                </label>
                <input
                  type="text"
                  value={block.title}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'hero-explain' ? { ...b, title: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start p-3 rounded-xl bg-white border border-[#163029]/12">
              <div className="sm:col-span-4 space-y-2">
                {sanitizeImageSrc(block.imageSrc) ? (
                  <div className="w-full rounded-xl border border-[#163029]/12 bg-[#F4FAF6] p-1.5 flex items-center justify-center">
                    <img
                      src={sanitizeImageSrc(block.imageSrc)}
                      alt={block.imageAlt || block.title}
                      referrerPolicy="no-referrer"
                      className="w-auto h-auto max-w-full max-h-48 object-contain rounded-lg mx-auto block"
                    />
                  </div>
                ) : (
                  <div className="w-full min-h-[140px] rounded-xl border border-dashed border-[#163029]/25 bg-[#F4FAF6] flex items-center justify-center text-[11px] text-[#3D5E52]">
                    Aucune image
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerTarget({
                        kind: 'hero',
                        blockId: block.id,
                        title: block.title || 'Bloc Image + Texte',
                        currentImageSrc: block.imageSrc,
                        currentLocalMediaKey: block.localMediaKey,
                      })
                    }
                    className="flex-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] whitespace-nowrap"
                  >
                    Choisir une image…
                  </button>
                  {block.imageSrc && (
                    <button
                      type="button"
                      onClick={() =>
                        updateBlockById(block.id, (b) =>
                          b.type === 'hero-explain'
                            ? { ...b, imageSrc: undefined, localMediaKey: undefined }
                            : b
                        )
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-xs font-semibold text-[#9F1239]"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-8 space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Texte d’explication principal
                  </label>
                  <textarea
                    rows={3}
                    value={block.description}
                    onChange={(e) =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'hero-explain' ? { ...b, description: e.target.value } : b
                      )
                    }
                    className="w-full px-3 py-2 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                    Note / Citation (optionnel)
                  </label>
                  <input
                    type="text"
                    value={block.quote || ''}
                    onChange={(e) =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'hero-explain' ? { ...b, quote: e.target.value } : b
                      )
                    }
                    className="w-full min-h-[36px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* SubItems */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1F3A30]">
                  Points d’explication ({block.subItems.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateBlockById(block.id, (b) => {
                      if (b.type !== 'hero-explain') return b;
                      const nextItem: PageHeroSubItem = {
                        id: `sub-${Date.now().toString(36)}`,
                        title: 'Nouveau repère',
                        detail: 'Explication concise.',
                      };
                      return { ...b, subItems: [...b.subItems, nextItem] };
                    })
                  }
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EAF4EE] text-xs font-semibold text-[#163029]"
                >
                  + Ajouter un point
                </button>
              </div>
              {block.subItems.map((sub, idx) => (
                <div
                  key={sub.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-[#163029]/12"
                >
                  <input
                    type="text"
                    value={sub.title}
                    onChange={(e) =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'hero-explain'
                          ? {
                              ...b,
                              subItems: b.subItems.map((s, i) =>
                                i === idx ? { ...s, title: e.target.value } : s
                              ),
                            }
                          : b
                      )
                    }
                    placeholder="Titre"
                    className="sm:col-span-4 min-h-[34px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg"
                  />
                  <input
                    type="text"
                    value={sub.detail}
                    onChange={(e) =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'hero-explain'
                          ? {
                              ...b,
                              subItems: b.subItems.map((s, i) =>
                                i === idx ? { ...s, detail: e.target.value } : s
                              ),
                            }
                          : b
                      )
                    }
                    placeholder="Détail"
                    className="sm:col-span-6 min-h-[34px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'hero-explain'
                          ? { ...b, subItems: b.subItems.filter((_, i) => i !== idx) }
                          : b
                      )
                    }
                    className="sm:col-span-2 min-h-[34px] px-2 py-1 rounded-lg bg-[#FFF1F2] text-xs font-semibold text-[#9F1239]"
                  >
                    Retirer
                  </button>
                </div>
              ))}
            </div>

            {renderActionsEditor(block.actions || [], (nextActions) =>
              updateBlockById(block.id, (b) =>
                b.type === 'hero-explain' ? { ...b, actions: nextActions } : b
              )
            )}
          </div>
        )}

        {/* 3. CARDS-GRID (with inline pickers for Site Cards & Creations + custom cards) */}
        {block.type === 'cards-grid' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Sur-titre</label>
                <input
                  type="text"
                  value={block.sectionKicker || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'cards-grid' ? { ...b, sectionKicker: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Titre section</label>
                <input
                  type="text"
                  value={block.sectionTitle || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'cards-grid' ? { ...b, sectionTitle: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Colonnes internes</label>
                <select
                  value={block.columns || 3}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'cards-grid'
                        ? { ...b, columns: Number(e.target.value) as 2 | 3 | 4 }
                        : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                >
                  <option value={2}>2 colonnes</option>
                  <option value={3}>3 colonnes</option>
                  <option value={4}>4 colonnes</option>
                </select>
              </div>
            </div>

            {/* Inline Picker: Existing Site Cards & Workbook Creations */}
            <div className="rounded-xl border border-[#163029]/14 bg-white p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#11241E]">
                  Piochez parmi vos cartes et créations existantes
                </span>
                <input
                  type="search"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder="Filtrer par titre…"
                  className="min-h-[32px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg bg-[#FCFDFC]"
                />
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[11px] font-semibold text-[#1E5643]">
                  Cartes du site ({(block.linkedCardIds || []).length} cochée(s))
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {availableManagedCards
                    .filter((c) =>
                      !cardSearch.trim()
                        ? true
                        : c.title.toLowerCase().includes(cardSearch.trim().toLowerCase())
                    )
                    .map((card) => {
                      const checked = (block.linkedCardIds || []).includes(card.id);
                      const thumb = sanitizeImageSrc(card.imageSrc);
                      return (
                        <label
                          key={card.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs ${
                            checked
                              ? 'border-[#0284C7] bg-[#E7F4FB]'
                              : 'border-[#163029]/12 bg-[#FCFDFC] hover:border-[#163029]/30'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              updateBlockById(block.id, (b) => {
                                if (b.type !== 'cards-grid') return b;
                                const prevIds = b.linkedCardIds || [];
                                const nextIds = e.target.checked
                                  ? [...prevIds, card.id]
                                  : prevIds.filter((id) => id !== card.id);
                                return { ...b, linkedCardIds: nextIds };
                              })
                            }
                            className="w-4 h-4 accent-[#0369A1] shrink-0"
                          />
                          {thumb && (
                            <img
                              src={thumb}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded object-cover shrink-0"
                            />
                          )}
                          <span className="truncate font-medium text-[#11241E]">{card.title}</span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#163029]/10">
                <p className="font-mono text-[11px] font-semibold text-[#8A562C]">
                  Créations du carnet ({(block.linkedWorkbookIds || []).length} cochée(s))
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {activeWorkbookItems
                    .filter((w) =>
                      !cardSearch.trim()
                        ? true
                        : w.title.toLowerCase().includes(cardSearch.trim().toLowerCase())
                    )
                    .map((wb) => {
                      const checked = (block.linkedWorkbookIds || []).includes(wb.id);
                      const thumb = sanitizeImageSrc(wb.imageSrc);
                      return (
                        <label
                          key={wb.id}
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs ${
                            checked
                              ? 'border-[#B47846] bg-[#F5ECE1]'
                              : 'border-[#163029]/12 bg-[#FCFDFC] hover:border-[#163029]/30'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              updateBlockById(block.id, (b) => {
                                if (b.type !== 'cards-grid') return b;
                                const prevIds = b.linkedWorkbookIds || [];
                                const nextIds = e.target.checked
                                  ? [...prevIds, wb.id]
                                  : prevIds.filter((id) => id !== wb.id);
                                return { ...b, linkedWorkbookIds: nextIds };
                              })
                            }
                            className="w-4 h-4 accent-[#8A562C] shrink-0"
                          />
                          {thumb && (
                            <img
                              src={thumb}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded object-cover shrink-0"
                            />
                          )}
                          <span className="truncate font-medium text-[#11241E]">{wb.title}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Custom free cards inside block */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1F3A30]">
                  Cartes libres propres à ce bloc ({block.cards.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const newCard: PageCardItem = {
                      id: `c-${Date.now().toString(36)}`,
                      kicker: 'Repère',
                      title: 'Nouvelle carte',
                      description: 'Description courte.',
                      tone: 'card',
                    };
                    updateBlockById(block.id, (b) =>
                      b.type === 'cards-grid' ? { ...b, cards: [...b.cards, newCard] } : b
                    );
                    setExpandedCardIds((prev) => ({ ...prev, [newCard.id]: true }));
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EAF4EE] text-xs font-semibold text-[#163029]"
                >
                  + Ajouter une carte libre
                </button>
              </div>

              {block.cards.map((card, cIdx) => {
                const isCardOpen = Boolean(expandedCardIds[card.id]);
                const thumb = sanitizeImageSrc(card.imageSrc);
                return (
                  <div
                    key={card.id}
                    className="rounded-xl border border-[#163029]/12 bg-white p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCardIds((prev) => ({
                            ...prev,
                            [card.id]: !prev[card.id],
                          }))
                        }
                        className="flex items-center gap-2 text-left min-w-0 flex-1"
                      >
                        {thumb && (
                          <img
                            src={thumb}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded object-cover shrink-0"
                          />
                        )}
                        <span className="text-xs font-semibold text-[#11241E] truncate">
                          {card.title || `Carte ${cIdx + 1}`}
                        </span>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCardIds((prev) => ({
                              ...prev,
                              [card.id]: !prev[card.id],
                            }))
                          }
                          className="min-h-[30px] px-2 py-0.5 rounded-lg border border-[#163029]/15 text-[11px] font-semibold"
                        >
                          {isCardOpen ? 'Replier' : 'Éditer'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlockById(block.id, (b) =>
                              b.type === 'cards-grid'
                                ? { ...b, cards: b.cards.filter((_, i) => i !== cIdx) }
                                : b
                            )
                          }
                          className="min-h-[30px] px-2 py-0.5 rounded-lg bg-[#FFF1F2] text-[11px] font-semibold text-[#9F1239]"
                        >
                          Retirer
                        </button>
                      </div>
                    </div>

                    {isCardOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#163029]/10">
                        <input
                          type="text"
                          value={card.kicker || ''}
                          onChange={(e) =>
                            updateBlockById(block.id, (b) =>
                              b.type === 'cards-grid'
                                ? {
                                    ...b,
                                    cards: b.cards.map((c, i) =>
                                      i === cIdx ? { ...c, kicker: e.target.value } : c
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Petit thème"
                          className="min-h-[34px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg"
                        />
                        <input
                          type="text"
                          value={card.title}
                          onChange={(e) =>
                            updateBlockById(block.id, (b) =>
                              b.type === 'cards-grid'
                                ? {
                                    ...b,
                                    cards: b.cards.map((c, i) =>
                                      i === cIdx ? { ...c, title: e.target.value } : c
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Titre de la carte"
                          className="min-h-[34px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg"
                        />
                        <textarea
                          rows={2}
                          value={card.description}
                          onChange={(e) =>
                            updateBlockById(block.id, (b) =>
                              b.type === 'cards-grid'
                                ? {
                                    ...b,
                                    cards: b.cards.map((c, i) =>
                                      i === cIdx ? { ...c, description: e.target.value } : c
                                    ),
                                  }
                                : b
                            )
                          }
                          placeholder="Description"
                          className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-[#163029]/18 rounded-lg"
                        />
                        <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                kind: 'card',
                                blockId: block.id,
                                cardId: card.id,
                                title: card.title || 'Carte',
                                currentImageSrc: card.imageSrc,
                                currentLocalMediaKey: card.localMediaKey,
                              })
                            }
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0369A1] text-white text-xs font-semibold"
                          >
                            {card.imageSrc ? 'Changer l’image…' : 'Choisir une image…'}
                          </button>
                          <select
                            value={card.targetPage || ''}
                            onChange={(e) =>
                              updateBlockById(block.id, (b) =>
                                b.type === 'cards-grid'
                                  ? {
                                      ...b,
                                      cards: b.cards.map((c, i) =>
                                        i === cIdx
                                          ? {
                                              ...c,
                                              targetPage: e.target.value
                                                ? (e.target.value as PublicPageId)
                                                : undefined,
                                            }
                                          : c
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="min-h-[34px] px-2 py-1 text-xs border border-[#163029]/18 rounded-lg bg-white"
                          >
                            <option value="">Sans redirection</option>
                            {PUBLIC_PAGE_OPTIONS.map((p) => (
                              <option key={p.id} value={p.id}>
                                Vers : {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. PHOTOS-SELECTION (inline visual multi-picker) */}
        {block.type === 'photos-selection' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Sur-titre</label>
                <input
                  type="text"
                  value={block.sectionKicker || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'photos-selection' ? { ...b, sectionKicker: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Titre</label>
                <input
                  type="text"
                  value={block.sectionTitle || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'photos-selection' ? { ...b, sectionTitle: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Disposition</label>
                <select
                  value={block.columns || 3}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'photos-selection'
                        ? { ...b, columns: Number(e.target.value) as 2 | 3 | 4 }
                        : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                >
                  <option value={2}>2 colonnes</option>
                  <option value={3}>3 colonnes</option>
                  <option value={4}>4 colonnes</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-[#163029]/14 bg-white p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#11241E] tabular-nums">
                  Sélectionnez les photos à afficher ({block.selectedPhotoIds.length} /{' '}
                  {activeGalleryPhotos.length})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="search"
                    value={photoSearch}
                    onChange={(e) => setPhotoSearch(e.target.value)}
                    placeholder="Filtrer…"
                    className="min-h-[30px] px-2.5 py-0.5 text-xs border border-[#163029]/18 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'photos-selection'
                          ? { ...b, selectedPhotoIds: activeGalleryPhotos.map((p) => p.id) }
                          : b
                      )
                    }
                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[#EAF4EE] text-[11px] font-semibold text-[#163029]"
                  >
                    Tout cocher
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'photos-selection' ? { ...b, selectedPhotoIds: [] } : b
                      )
                    }
                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[#F4FAF6] border border-[#163029]/15 text-[11px] font-semibold"
                  >
                    Vider
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
                {activeGalleryPhotos
                  .filter((p) =>
                    !photoSearch.trim()
                      ? true
                      : p.title.toLowerCase().includes(photoSearch.trim().toLowerCase()) ||
                        p.categoryLabel.toLowerCase().includes(photoSearch.trim().toLowerCase())
                  )
                  .map((photo) => {
                    const checked = block.selectedPhotoIds.includes(photo.id);
                    const thumb = sanitizeImageSrc(photo.src);
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() =>
                          updateBlockById(block.id, (b) => {
                            if (b.type !== 'photos-selection') return b;
                            const exists = b.selectedPhotoIds.includes(photo.id);
                            return {
                              ...b,
                              selectedPhotoIds: exists
                                ? b.selectedPhotoIds.filter((id) => id !== photo.id)
                                : [...b.selectedPhotoIds, photo.id],
                            };
                          })
                        }
                        className={`rounded-xl border p-1.5 text-left transition-colors ${
                          checked
                            ? 'border-[#0284C7] bg-[#E7F4FB] ring-1 ring-[#0284C7]/40'
                            : 'border-[#163029]/14 bg-[#FCFDFC] hover:border-[#163029]/35'
                        }`}
                      >
                        {thumb ? (
                          <div className="w-full h-24 rounded-lg bg-[#EEF5F0] flex items-center justify-center overflow-hidden mb-1 p-1">
                            <img
                              src={thumb}
                              alt={photo.title}
                              referrerPolicy="no-referrer"
                              className="w-auto h-auto max-w-full max-h-full object-contain rounded block"
                            />
                          </div>
                        ) : (
                          <div className="w-full h-24 rounded-lg bg-[#DCE8E0] mb-1" />
                        )}
                        <p className="text-[11px] font-semibold text-[#11241E] line-clamp-1">
                          {checked ? '✓ ' : ''}
                          {photo.title}
                        </p>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* 5. MEDIA-SELECTION (inline playlists + 3D models picker) */}
        {block.type === 'media-selection' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Sur-titre</label>
                <input
                  type="text"
                  value={block.sectionKicker || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'media-selection' ? { ...b, sectionKicker: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Titre</label>
                <input
                  type="text"
                  value={block.sectionTitle || ''}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'media-selection' ? { ...b, sectionTitle: e.target.value } : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F3A30] mb-1">Contenu</label>
                <select
                  value={block.mediaMode}
                  onChange={(e) =>
                    updateBlockById(block.id, (b) =>
                      b.type === 'media-selection'
                        ? {
                            ...b,
                            mediaMode: e.target.value as PageMediaSelectionBlock['mediaMode'],
                          }
                        : b
                    )
                  }
                  className="w-full min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
                >
                  <option value="both">Playlists + Objets 3D</option>
                  <option value="playlists">Playlists audio / vidéo seules</option>
                  <option value="models3d">Objets 3D seuls</option>
                </select>
              </div>
            </div>

            {(block.mediaMode === 'playlists' || block.mediaMode === 'both') && (
              <div className="rounded-xl border border-[#163029]/14 bg-white p-3 space-y-2">
                <p className="font-mono text-[11px] font-semibold text-[#0369A1]">
                  Playlists & Albums à afficher ({block.selectedPlaylistIds.length} cochée(s))
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
                  {playlists.map((pl) => {
                    const checked = block.selectedPlaylistIds.includes(pl.id);
                    return (
                      <label
                        key={pl.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer text-xs ${
                          checked
                            ? 'border-[#0284C7] bg-[#E7F4FB]'
                            : 'border-[#163029]/12 bg-[#FCFDFC]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              updateBlockById(block.id, (b) => {
                                if (b.type !== 'media-selection') return b;
                                const next = e.target.checked
                                  ? [...b.selectedPlaylistIds, pl.id]
                                  : b.selectedPlaylistIds.filter((id) => id !== pl.id);
                                return { ...b, selectedPlaylistIds: next };
                              })
                            }
                            className="w-4 h-4 accent-[#0369A1] shrink-0"
                          />
                          <span className="truncate font-medium text-[#11241E]">{pl.title}</span>
                        </span>
                        <span className="font-mono text-[11px] text-[#3D5E52] tabular-nums shrink-0">
                          {pl.tracks.length} pistes
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {(block.mediaMode === 'models3d' || block.mediaMode === 'both') && (
              <div className="rounded-xl border border-[#163029]/14 bg-white p-3 space-y-2">
                <p className="font-mono text-[11px] font-semibold text-[#8A562C]">
                  Objets 3D à mettre en avant ({block.selectedModel3dIds.length} coché(s))
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {adminSettings.models3d
                    .filter((m) => m.visible)
                    .map((model) => {
                      const checked = block.selectedModel3dIds.includes(model.id);
                      return (
                        <label
                          key={model.id}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer text-xs ${
                            checked
                              ? 'border-[#B47846] bg-[#F5ECE1]'
                              : 'border-[#163029]/12 bg-[#FCFDFC]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                updateBlockById(block.id, (b) => {
                                  if (b.type !== 'media-selection') return b;
                                  const next = e.target.checked
                                    ? [...b.selectedModel3dIds, model.id]
                                    : b.selectedModel3dIds.filter((id) => id !== model.id);
                                  return { ...b, selectedModel3dIds: next };
                                })
                              }
                              className="w-4 h-4 accent-[#8A562C] shrink-0"
                            />
                            <span className="truncate font-medium text-[#11241E]">{model.label}</span>
                          </span>
                          <span className="font-mono text-[11px] text-[#8A562C] shrink-0">
                            {model.format}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. TEXT-COLUMNS */}
        {block.type === 'text-columns' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={block.sectionKicker || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'text-columns' ? { ...b, sectionKicker: e.target.value } : b
                  )
                }
                placeholder="Sur-titre"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
              <input
                type="text"
                value={block.sectionTitle || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'text-columns' ? { ...b, sectionTitle: e.target.value } : b
                  )
                }
                placeholder="Titre"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
              <select
                value={block.columns || 2}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'text-columns'
                      ? { ...b, columns: Number(e.target.value) as 2 | 3 | 4 }
                      : b
                  )
                }
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              >
                <option value={2}>2 colonnes</option>
                <option value={3}>3 colonnes</option>
                <option value={4}>4 colonnes</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1F3A30]">
                  Colonnes ({block.items.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateBlockById(block.id, (b) => {
                      if (b.type !== 'text-columns') return b;
                      const colItem: PageTextColumnItem = {
                        id: `col-${Date.now().toString(36)}`,
                        kicker: 'Repère',
                        title: 'Nouvelle colonne',
                        body: 'Contenu explicatif court.',
                      };
                      return { ...b, items: [...b.items, colItem] };
                    })
                  }
                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EAF4EE] text-xs font-semibold text-[#163029]"
                >
                  + Ajouter une colonne
                </button>
              </div>
              {block.items.map((col, i) => (
                <div
                  key={col.id}
                  className="rounded-xl border border-[#163029]/12 bg-white p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={col.kicker || ''}
                      onChange={(e) =>
                        updateBlockById(block.id, (b) =>
                          b.type === 'text-columns'
                            ? {
                                ...b,
                                items: b.items.map((it, idx) =>
                                  idx === i ? { ...it, kicker: e.target.value } : it
                                ),
                              }
                            : b
                        )
                      }
                      placeholder="Indice"
                      className="w-24 min-h-[34px] px-2 py-1 text-xs border border-[#163029]/18 rounded-lg"
                    />
                    <input
                      type="text"
                      value={col.title}
                      onChange={(e) =>
                        updateBlockById(block.id, (b) =>
                          b.type === 'text-columns'
                            ? {
                                ...b,
                                items: b.items.map((it, idx) =>
                                  idx === i ? { ...it, title: e.target.value } : it
                                ),
                              }
                            : b
                        )
                      }
                      placeholder="Titre colonne"
                      className="flex-1 min-h-[34px] px-2.5 py-1 text-xs border border-[#163029]/18 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateBlockById(block.id, (b) =>
                          b.type === 'text-columns'
                            ? { ...b, items: b.items.filter((_, idx) => idx !== i) }
                            : b
                        )
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-xs font-semibold text-[#9F1239]"
                    >
                      Retirer
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={col.body}
                    onChange={(e) =>
                      updateBlockById(block.id, (b) =>
                        b.type === 'text-columns'
                          ? {
                              ...b,
                              items: b.items.map((it, idx) =>
                                idx === i ? { ...it, body: e.target.value } : it
                              ),
                            }
                          : b
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-[#163029]/18 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. CTA-BANNER */}
        {block.type === 'cta-banner' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={block.kicker || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'cta-banner' ? { ...b, kicker: e.target.value } : b
                  )
                }
                placeholder="Sur-titre"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
              <input
                type="text"
                value={block.title}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'cta-banner' ? { ...b, title: e.target.value } : b
                  )
                }
                placeholder="Titre passerelle"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
            </div>
            <textarea
              rows={2}
              value={block.description || ''}
              onChange={(e) =>
                updateBlockById(block.id, (b) =>
                  b.type === 'cta-banner' ? { ...b, description: e.target.value } : b
                )
              }
              placeholder="Texte court"
              className="w-full px-3 py-1.5 bg-white text-xs border border-[#163029]/18 rounded-xl"
            />
            {renderActionsEditor(block.actions, (nextActions) =>
              updateBlockById(block.id, (b) =>
                b.type === 'cta-banner' ? { ...b, actions: nextActions } : b
              )
            )}
          </div>
        )}

        {/* 8. MODULE */}
        {block.type === 'module' && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#1F3A30] mb-1">
                Module interactif à afficher dans cette case
              </label>
              <select
                value={block.moduleId}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'module'
                      ? { ...b, moduleId: e.target.value as PageModuleId }
                      : b
                  )
                }
                className="w-full min-h-[38px] px-2.5 py-1 bg-white text-xs font-semibold border border-[#163029]/18 rounded-xl"
              >
                {PAGE_MODULE_OPTIONS.map((mod) => (
                  <option key={mod.id} value={mod.id}>
                    {mod.label} — {mod.hint}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={block.kicker || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'module' ? { ...b, kicker: e.target.value } : b
                  )
                }
                placeholder="Sur-titre optionnel"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
              <input
                type="text"
                value={block.title || ''}
                onChange={(e) =>
                  updateBlockById(block.id, (b) =>
                    b.type === 'module' ? { ...b, title: e.target.value } : b
                  )
                }
                placeholder="Titre optionnel"
                className="min-h-[36px] px-2.5 py-1 bg-white text-xs border border-[#163029]/18 rounded-xl"
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-4 sm:p-6 space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#163029]/10">
        <div className="space-y-1">
          <p className="font-mono text-xs font-semibold text-[#8A562C]">
            Grille visuelle 2 × 20 · {pageLabel}
          </p>
          <h3 className="font-display text-xl font-semibold text-[#11241E]">
            Construisez votre page bloc par bloc
          </h3>
          <p className="text-xs text-[#3D5E52]">
            Glissez les blocs sur la grille (2 colonnes × 20 lignes), ajustez leur taille (1×1, 2×1, 1×4…) et cliquez sur une case pour modifier son contenu directement dedans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* View Mode Switch */}
          <div
            role="group"
            aria-label="Mode de travail"
            className="inline-flex items-center gap-1 bg-[#F4FAF6] p-1 rounded-xl border border-[#163029]/12"
          >
            {(
              [
                { id: 'grid', label: 'Grille 2×20' },
                { id: 'split', label: 'Côte à côte' },
                { id: 'preview', label: 'Aperçu public' },
              ] as const
            ).map((mode) => {
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'text-[#244237] hover:text-[#11241E]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowTemplatesDrawer((prev) => !prev)}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              showTemplatesDrawer
                ? 'bg-[#E7F4FB] border-[#0284C7] text-[#0369A1]'
                : 'bg-white border-[#163029]/18 text-[#11241E] hover:border-[#0284C7]/50'
            }`}
          >
            Modèles préfaits
          </button>

          <button
            type="button"
            onClick={() =>
              commitBlocks(
                compactBlocksSideBySide(currentBlocks),
                'Blocs 1 colonne regroupés côte à côte sur 2 colonnes'
              )
            }
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#163029]/18 bg-white text-xs font-semibold text-[#11241E] hover:border-[#0284C7]/50 whitespace-nowrap"
          >
            Compacter 2 colonnes
          </button>

          <button
            type="button"
            disabled={undoHistory.length === 0}
            onClick={handleUndo}
            title="Annuler la dernière modification (Ctrl+Z / Cmd+Z)"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#163029]/18 bg-white text-xs font-semibold text-[#11241E] disabled:opacity-40 whitespace-nowrap"
          >
            Annuler
          </button>

          <button
            type="button"
            onClick={() => onNavigatePublicPage(pageId)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] whitespace-nowrap"
          >
            Ouvrir la page →
          </button>
        </div>
      </div>

      {/* Ready-made Templates Drawer */}
      {showTemplatesDrawer && (
        <div className="rounded-2xl border border-[#0284C7]/30 bg-[#EDF8FE] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#0B2230]">
                Appliquer un modèle tout prêt sur « {pageLabel} »
              </p>
              <p className="text-[11px] text-[#335C70]">
                Vous pourrez toujours revenir en arrière avec « Annuler » juste après.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTemplatesDrawer(false)}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white text-xs font-semibold text-[#11241E]"
            >
              Fermer
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PAGE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-[#0284C7]/25 bg-white p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#0369A1]">
                    <span>Modèle</span>
                    <span>{tpl.recommendedSizeLabel}</span>
                  </div>
                  <h4 className="font-display text-sm font-semibold text-[#11241E]">{tpl.label}</h4>
                  <p className="text-xs text-[#3D5E52] leading-relaxed">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyTemplate(tpl.id)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
                >
                  Appliquer ce modèle
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick-Add Palette (clickable + draggable directly onto 2x20 grid) */}
      {viewMode !== 'preview' && (
        <div className="rounded-2xl border border-[#163029]/12 bg-[#F4FAF6] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#11241E]">
              Ajouter un bloc (cliquez ou glissez sur la grille 2×20) :
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-[#3D5E52] tabular-nums">
                {counts.all} blocs · {counts.maxUsedRow} / {GRID_ROWS} lignes utilisées
              </span>
              {isCustomized && (
                <>
                  {!confirmResetPage ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetPage(true)}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#F5ECE1] border border-[#B47846]/35 text-[11px] font-semibold text-[#23170E] whitespace-nowrap"
                    >
                      Réinitialiser cette page
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmResetPage(false);
                          onChangeBlocks(undefined);
                          onStatus?.(`Mise en page de « ${pageLabel} » remise par défaut`);
                        }}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#9F1239] text-white text-[11px] font-semibold"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetPage(false)}
                        className="min-h-[30px] px-2 py-1 rounded-lg bg-white text-[11px] font-semibold"
                      >
                        Non
                      </button>
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_BLOCK_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                draggable
                onDragStart={() => setDragPayload({ kind: 'new-block', blockType: type })}
                onDragEnd={() => {
                  setDragPayload(null);
                  setHoverCell(null);
                }}
                onClick={() => handleAddBlockAt(type)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-white border border-[#163029]/16 text-xs font-semibold text-[#11241E] hover:border-[#0284C7] hover:text-[#0369A1] transition-colors cursor-grab active:cursor-grabbing whitespace-nowrap"
              >
                + {PAGE_BLOCK_TYPE_LABELS[type]}
              </button>
            ))}
          </div>

          {/* Filter by status */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#163029]/10">
            <span className="text-[11px] font-mono text-[#3D5E52] mr-1">Affichage grille :</span>
            {(
              [
                { id: 'all', label: `Tous (${counts.all})` },
                { id: 'active', label: `Visibles (${counts.active})` },
                { id: 'disabled', label: `Masqués (${counts.disabled})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`min-h-[28px] px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                  statusFilter === f.id
                    ? 'bg-[#163029] text-white'
                    : 'bg-white border border-[#163029]/15 text-[#244237]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Split / Grid / Preview Workspace */}
      <div className="grid grid-cols-1 gap-6 items-start">
        {/* 2 x 20 GRID EDITOR CANVAS */}
        {viewMode !== 'preview' && (
          <div className="min-w-0">
            {/* Column Header Bar */}
            <div className="hidden md:grid md:grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] gap-2 mb-2 px-1 text-[11px] font-mono font-semibold text-[#3D5E52]">
              <span className="text-center">Lig.</span>
              <span className="px-2 py-1 rounded-lg bg-[#EAF4EE] text-center text-[#163029]">
                Colonne 1 (Gauche)
              </span>
              <span className="px-2 py-1 rounded-lg bg-[#EAF4EE] text-center text-[#163029]">
                Colonne 2 (Droite)
              </span>
            </div>

            {/* 2x20 CSS Grid */}
            <div className="grid grid-cols-1 md:grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] auto-rows-[minmax(62px,auto)] gap-2 bg-[#EEF5F0] border border-[#163029]/14 rounded-2xl p-2.5">
              {/* Row Ruler L1..L20 */}
              {ROW_NUMBERS.map((rowNum) => (
                <div
                  key={`ruler-${rowNum}`}
                  className={`hidden md:flex items-center justify-center rounded-lg bg-white/75 border border-[#163029]/10 text-[11px] font-mono font-semibold text-[#3D5E52] tabular-nums md:col-start-1 md:col-end-2 ${GRID_ROW_START_CLASS[rowNum]} ${GRID_ROW_END_CLASS[rowNum + 1]}`}
                >
                  L{rowNum}
                </div>
              ))}

              {/* Uncovered Empty Interactive Cells (Drop targets & quick click-to-add) */}
              {uncoveredCells.map(({ col, row }) => {
                const isHover = hoverCell?.col === col && hoverCell?.row === row;
                const colClass =
                  col === 1 ? 'md:col-start-2 md:col-end-3' : 'md:col-start-3 md:col-end-4';
                const rowClass = `${GRID_ROW_START_CLASS[row]} ${GRID_ROW_END_CLASS[row + 1]}`;
                return (
                  <div
                    key={`cell-${col}-${row}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isHover) setHoverCell({ col, row });
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      setHoverCell({ col, row });
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnCell(col, row);
                    }}
                    className={`hidden md:flex items-center justify-between px-3 py-2 rounded-xl border border-dashed transition-colors ${colClass} ${rowClass} ${
                      isHover
                        ? 'border-[#0284C7] bg-[#DFF2FD] text-[#0369A1]'
                        : 'border-[#163029]/15 bg-white/45 text-[#5D7A6E] hover:border-[#0284C7]/50 hover:bg-white/80'
                    }`}
                  >
                    <span className="font-mono text-[11px] tabular-nums">
                      Col {col} · L{row}
                    </span>
                    {dragPayload ? (
                      <span className="text-[11px] font-semibold text-[#0369A1]">
                        Déposer ici
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddBlockAt('cards-grid', col, row)}
                        className="text-[11px] font-semibold text-[#3D5E52] hover:text-[#0369A1]"
                      >
                        + Ajouter ici
                      </button>
                    )}
                  </div>
                );
              })}

              {/* Placed Blocks */}
              {visibleGridBlocks.map((block) => {
                const g = block.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
                const isExpanded = expandedBlockId === block.id;
                const isDisabled = block.enabled === false;
                const isConfirmDelete = confirmDeleteBlockId === block.id;
                const isDragTarget =
                  hoverCell?.col === g.col && hoverCell?.row === g.row && dragPayload?.kind === 'move-block';

                // Explicit col-start/col-end and row-start/row-end (never mix with col-span/row-span shorthands)
                const colRangeCls =
                  g.colSpan === 2
                    ? 'md:col-start-2 md:col-end-4'
                    : g.col === 2
                      ? 'md:col-start-3 md:col-end-4'
                      : 'md:col-start-2 md:col-end-3';
                const rowEndLine = Math.max(g.row + 1, Math.min(GRID_ROWS + 1, g.row + g.rowSpan));
                const rowStartCls = GRID_ROW_START_CLASS[g.row] || 'md:row-start-1';
                const rowEndCls = GRID_ROW_END_CLASS[rowEndLine] || 'md:row-end-2';

                return (
                  <article
                    key={block.id}
                    draggable={!isExpanded}
                    onDragStart={(e) => {
                      if (isExpanded) {
                        e.preventDefault();
                        return;
                      }
                      setDragPayload({ kind: 'move-block', blockId: block.id });
                    }}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setHoverCell(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setHoverCell({ col: g.col, row: g.row });
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnCell(g.col, g.row);
                    }}
                    className={`z-10 rounded-2xl border p-3.5 flex flex-col justify-between transition-all min-w-0 ${colRangeCls} ${rowStartCls} ${rowEndCls} ${
                      isExpanded
                        ? 'bg-[#FCFDFC] border-[#0284C7] ring-2 ring-[#0284C7]/25 shadow-md'
                        : isDragTarget
                          ? 'bg-[#EDF8FE] border-[#0284C7] shadow-sm'
                          : isDisabled
                            ? 'bg-[#F5F7F6] border-[#9F1239]/30 opacity-70'
                            : 'bg-white border-[#163029]/18 hover:border-[#0284C7]/60 shadow-xs'
                    }`}
                  >
                    {/* Tile Header & Drag Handle */}
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBlockId((prev) => (prev === block.id ? null : block.id))
                          }
                          className="flex items-start gap-2.5 text-left min-w-0 flex-1 group"
                        >
                          <span
                            title="Glisser pour déplacer sur la grille"
                            className="mt-0.5 px-1.5 py-0.5 rounded bg-[#EAF4EE] text-[#163029] font-mono text-xs cursor-grab select-none shrink-0"
                            aria-hidden="true"
                          >
                            ⋮⋮
                          </span>
                          <span
                            className="mt-1.5 w-3 h-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: getToneSwatch(block.tone) }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-semibold text-[#3D5E52] tabular-nums">
                              {PAGE_BLOCK_TYPE_LABELS[block.type]} · Col {g.col} · L{g.row} ·{' '}
                              {g.colSpan}×{g.rowSpan} ·{' '}
                              <span className={isDisabled ? 'text-[#9F1239]' : 'text-[#1E5643]'}>
                                {isDisabled ? 'Masqué' : 'Visible'}
                              </span>
                            </p>
                            <h4 className="font-display text-sm sm:text-base font-semibold text-[#11241E] group-hover:text-[#0369A1] truncate">
                              {getBlockSummaryTitle(block)}
                            </h4>
                            <p className="text-[11px] text-[#3D5E52] truncate">
                              {getBlockMetaSummary(block)}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBlockId((prev) => (prev === block.id ? null : block.id))
                          }
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isExpanded
                              ? 'bg-[#163029] text-white'
                              : 'bg-[#E7F4FB] text-[#0369A1] hover:bg-[#D5ECF9]'
                          }`}
                        >
                          {isExpanded ? 'Fermer la case' : 'Modifier dedans'}
                        </button>
                      </div>

                      {/* Quick Size Presets + Position Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#163029]/10">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] font-mono text-[#3D5E52] mr-0.5">
                            Taille :
                          </span>
                          {GRID_SIZE_PRESETS.map((preset) => {
                            const isCurrentSize =
                              g.colSpan === preset.colSpan && g.rowSpan === preset.rowSpan;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() =>
                                  handleResizeOrMoveBlock(
                                    block.id,
                                    {
                                      colSpan: preset.colSpan,
                                      rowSpan: preset.rowSpan,
                                      col: preset.colSpan === 2 ? 1 : g.col,
                                    },
                                    `Taille réglée sur ${preset.label}`
                                  )
                                }
                                className={`min-h-[26px] px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                                  isCurrentSize
                                    ? 'bg-[#163029] text-white'
                                    : 'bg-[#F4FAF6] border border-[#163029]/15 text-[#1F3A30] hover:border-[#0284C7]'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}

                          {/* Custom Height Stepper up to 20 */}
                          <div className="inline-flex items-center gap-1 ml-1 pl-1.5 border-l border-[#163029]/15 text-[11px] font-mono">
                            <button
                              type="button"
                              aria-label="Réduire hauteur"
                              disabled={g.rowSpan <= 1}
                              onClick={() =>
                                handleResizeOrMoveBlock(block.id, { rowSpan: g.rowSpan - 1 })
                              }
                              className="w-6 h-6 rounded bg-white border border-[#163029]/15 disabled:opacity-40"
                            >
                              -
                            </button>
                            <span className="tabular-nums px-0.5">H:{g.rowSpan}</span>
                            <button
                              type="button"
                              aria-label="Augmenter hauteur"
                              disabled={g.rowSpan >= GRID_ROWS}
                              onClick={() =>
                                handleResizeOrMoveBlock(block.id, { rowSpan: g.rowSpan + 1 })
                              }
                              className="w-6 h-6 rounded bg-white border border-[#163029]/15 disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Position & Lifecycle Actions */}
                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          {g.colSpan === 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleResizeOrMoveBlock(block.id, { col: g.col === 1 ? 2 : 1 })
                              }
                              className="min-h-[28px] px-2 py-0.5 rounded-lg bg-white border border-[#163029]/15 text-[11px] font-semibold text-[#11241E] whitespace-nowrap"
                            >
                              {g.col === 1 ? '→ Col 2' : '← Col 1'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={g.row <= 1}
                            onClick={() =>
                              handleResizeOrMoveBlock(block.id, { row: g.row - 1 })
                            }
                            aria-label="Monter d’une ligne"
                            className="min-h-[28px] px-2 py-0.5 rounded-lg bg-white border border-[#163029]/15 text-[11px] font-semibold disabled:opacity-35"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={g.row + g.rowSpan - 1 >= GRID_ROWS}
                            onClick={() =>
                              handleResizeOrMoveBlock(block.id, { row: g.row + 1 })
                            }
                            aria-label="Descendre d’une ligne"
                            className="min-h-[28px] px-2 py-0.5 rounded-lg bg-white border border-[#163029]/15 text-[11px] font-semibold disabled:opacity-35"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBlock(block.id)}
                            className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                              isDisabled
                                ? 'bg-[#E6F4EC] text-[#14532D]'
                                : 'bg-[#FFF1F2] text-[#9F1239]'
                            }`}
                          >
                            {isDisabled ? 'Activer' : 'Masquer'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateBlock(block.id)}
                            className="min-h-[28px] px-2 py-0.5 rounded-lg bg-white border border-[#163029]/15 text-[11px] font-semibold text-[#11241E] whitespace-nowrap"
                          >
                            Dupliquer
                          </button>
                          {onCopyBlockToPage && (
                            <select
                              aria-label="Copier ce bloc vers une autre page"
                              value=""
                              onChange={(e) => {
                                const targetId = e.target.value as PublicPageId;
                                if (!targetId) return;
                                onCopyBlockToPage(targetId, block);
                              }}
                              className="min-h-[28px] max-w-[140px] px-1.5 py-0.5 rounded-lg bg-[#E7F4FB] border border-[#0284C7]/30 text-[11px] font-semibold text-[#0369A1]"
                            >
                              <option value="">Copier vers…</option>
                              {PUBLIC_PAGE_OPTIONS.filter((p) => p.id !== pageId).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          )}
                          {!isConfirmDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBlockId(block.id)}
                              className="min-h-[28px] px-2 py-0.5 rounded-lg bg-[#FFF1F2] text-[11px] font-semibold text-[#9F1239] whitespace-nowrap"
                            >
                              Supprimer
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteBlock(block.id)}
                                className="min-h-[28px] px-2 py-0.5 rounded-lg bg-[#9F1239] text-white text-[11px] font-semibold"
                              >
                                Oui
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBlockId(null)}
                                className="min-h-[28px] px-2 py-0.5 rounded-lg bg-white border text-[11px]"
                              >
                                Non
                              </button>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* In-Tile Inline Editor */}
                    {isExpanded && renderInlineBlockEditor(block)}
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* LIVE PUBLIC PREVIEW */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className="rounded-2xl border border-[#163029]/16 bg-atelier-sage p-4 sm:p-6 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#163029]/12">
              <span className="font-mono text-xs font-semibold text-[#163029]">
                Aperçu en direct · {pageLabel} (colonnes auto-ajustées)
              </span>
              <span className="font-mono text-[11px] text-[#3D5E52] tabular-nums">
                {previewBlocks.filter((b) => b.enabled !== false).length} bloc(s) actif(s)
              </span>
            </div>

            <PageBlockRenderer
              pageId={pageId}
              blocks={previewBlocks}
              adminSettings={adminSettings}
              onNavigatePage={(p) => {
                if (
                  p !== 'admin' &&
                  p !== 'mentions-legales' &&
                  p !== 'confidentialite'
                ) {
                  onNavigatePublicPage(p);
                }
              }}
              onDiscussTopic={() => onNavigatePublicPage('contact')}
              galleryItems={galleryItems}
              workbookItems={workbookItems}
              playlists={playlists}
              onPlayPlaylistTrack={onPlayPlaylistTrack}
              isPreviewMode
            />
          </div>
        )}
      </div>

      {/* Image Picker Modal */}
      <AdminImagePickerModal
        isOpen={Boolean(pickerTarget)}
        title={pickerTarget?.title || ''}
        currentImageSrc={pickerTarget?.currentImageSrc}
        currentLocalMediaKey={pickerTarget?.currentLocalMediaKey}
        galleryItems={galleryItems}
        adminToken={adminToken}
        onClose={() => setPickerTarget(null)}
        onSelect={handleImageSelected}
      />
    </div>
  );
};
