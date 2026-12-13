import React, { useEffect, useMemo, useState } from 'react';
import type { PageId } from '../data/navigationConfig';

export type ToolCategoryId =
  | 'informatique-linux'
  | 'atelier-bois-3d'
  | 'couture-modelisme'
  | 'notes-image-terrain';

export type ToolKind = 'Logiciel libre' | 'Matériel' | 'Machine' | 'Service & web';

export interface UsedToolItem {
  id: string;
  name: string;
  category: ToolCategoryId;
  kind: ToolKind;
  usage: string;
  why: string;
  url?: string;
  essential?: boolean;
}

const STORAGE_KEY = 'gm-atelier-outils-utilises-v1';

const CATEGORY_META: { id: 'all' | ToolCategoryId; label: string; shortLabel: string }[] = [
  { id: 'all', label: 'Tous les outils', shortLabel: 'Tous' },
  { id: 'informatique-linux', label: 'Informatique, Linux & IA', shortLabel: 'Informatique & Linux' },
  { id: 'atelier-bois-3d', label: 'Atelier, Bois & 3D', shortLabel: 'Atelier & 3D' },
  { id: 'couture-modelisme', label: 'Couture & Modélisme HO', shortLabel: 'Couture & HO' },
  { id: 'notes-image-terrain', label: 'Notes, Image & Terrain', shortLabel: 'Notes & Terrain' },
];

const TOOL_KINDS: ToolKind[] = ['Logiciel libre', 'Matériel', 'Machine', 'Service & web'];

const INITIAL_TOOLS: UsedToolItem[] = [
  {
    id: 'tool-debian',
    name: 'Debian Linux',
    category: 'informatique-linux',
    kind: 'Logiciel libre',
    usage: 'Système principal pour réanimer les vieux PC « zombis » et héberger des services sobres.',
    why: 'Stable, léger, zéro superflu et durable pendant des années sur du matériel ancien.',
    url: 'https://www.debian.org/',
    essential: true,
  },
  {
    id: 'tool-docker',
    name: 'Docker',
    category: 'informatique-linux',
    kind: 'Logiciel libre',
    usage: 'Conteneurisation de petits utilitaires domestiques, services réseau et tests rapides.',
    why: 'Permet d’isoler chaque service proprement et de le déplacer d’une machine à l’autre sans tout casser.',
    url: 'https://www.docker.com/',
    essential: true,
  },
  {
    id: 'tool-ia-locale',
    name: 'Modèles d’IA locaux (hors ligne)',
    category: 'informatique-linux',
    kind: 'Logiciel libre',
    usage: 'Tri de notes, synthèses rapides et petits coups de main sur scripts directement en local.',
    why: 'Garder la maîtrise de ses données et voir ce qu’une configuration modeste sait faire sans cloud.',
    essential: false,
  },
  {
    id: 'tool-freecad',
    name: 'FreeCAD',
    category: 'atelier-bois-3d',
    kind: 'Logiciel libre',
    usage: 'Modélisation CAO paramétrique de pièces de réparation, entretoises et berceaux de servomoteurs HO.',
    why: '100 % libre, précis au dixième de millimètre et parfait pour refaire une pièce introuvable.',
    url: 'https://www.freecad.org/',
    essential: true,
  },
  {
    id: 'tool-imprimante-3d',
    name: 'Imprimante 3D & pied à coulisse numérique',
    category: 'atelier-bois-3d',
    kind: 'Machine',
    usage: 'Relevé de cotes exactes et impression PETG / PLA de pièces utiles pour éviter de jeter.',
    why: 'Le duo idéal entre la mesure réelle et la fabrication sur demande à l’atelier.',
    essential: true,
  },
  {
    id: 'tool-etabli-bois',
    name: 'Établi chêne & outillage manuel bois',
    category: 'atelier-bois-3d',
    kind: 'Matériel',
    usage: 'Menuiserie simple, cadres rigides de réseau HO, ajustages à l’équerre et bricolage maison.',
    why: 'Des outils simples, réparables et fiables qui traversent les projets sans obsolescence.',
    essential: false,
  },
  {
    id: 'tool-seamly2d',
    name: 'Seamly2D / SeamlyMe',
    category: 'couture-modelisme',
    kind: 'Logiciel libre',
    usage: 'Création de patrons de couture paramétriques (tabliers, trousses, housses d’outils).',
    why: 'Changer une cote recalcule tout le patron proprement avant même de sortir les ciseaux.',
    url: 'https://seamly.io/',
    essential: true,
  },
  {
    id: 'tool-machine-coudre',
    name: 'Machine à coudre mécanique (tout engrenages)',
    category: 'couture-modelisme',
    kind: 'Machine',
    usage: 'Assemblage de toile épaisse, sangles, poches d’atelier et réparations textiles.',
    why: 'Zéro carte électronique fragile : facile à huiler, robuste et fidèle sur les grosses épaisseurs.',
    essential: true,
  },
  {
    id: 'tool-servos-ho',
    name: 'Micro-servomoteurs & câblage HO 1:87',
    category: 'couture-modelisme',
    kind: 'Matériel',
    usage: 'Commande douce et silencieuse des aiguillages sous le plateau miniature.',
    why: 'Un mouvement réaliste, des fins de course précises et un câblage proprement repéré.',
    essential: false,
  },
  {
    id: 'tool-markdown-notes',
    name: 'Base de notes Markdown (Cerveau secondaire)',
    category: 'notes-image-terrain',
    kind: 'Logiciel libre',
    usage: 'Centraliser commandes Linux, cotes d’atelier, lectures de philosophie et idées en vrac.',
    why: 'Des fichiers texte brut lisibles partout, sans verrou propriétaire, pour garder la tête légère.',
    essential: true,
  },
  {
    id: 'tool-drone-nd',
    name: 'Drone compact & filtres ND',
    category: 'notes-image-terrain',
    kind: 'Matériel',
    usage: 'Prises de vues aériennes sur la Côte d’Émeraude, manoirs et lumières côtières.',
    why: 'Léger dans le sac, discret et précis pour capturer le patrimoine et les saisons vus d’en haut.',
    essential: false,
  },
  {
    id: 'tool-audio-video',
    name: 'Outils audio & montage vidéo sobre',
    category: 'notes-image-terrain',
    kind: 'Logiciel libre',
    usage: 'Ambiances musicales calmes d’atelier, habillage sonore et tri photo sans lourdeur.',
    why: 'Aller à l’essentiel sans usine à gaz pour illustrer et sonoriser les carnets du site.',
    essential: false,
  },
];

const sanitizeHttpUrl = (raw: string): string | undefined => {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
};

interface OutilsUtilisesViewProps {
  onNavigatePage: (page: PageId) => void;
  onDiscussTopic: (topic: string) => void;
  hideHeader?: boolean;
}

export const OutilsUtilisesView: React.FC<OutilsUtilisesViewProps> = ({
  onNavigatePage,
  onDiscussTopic,
  hideHeader = false,
}) => {
  const [tools, setTools] = useState<UsedToolItem[]>(() => {
    try {
      if (typeof window === 'undefined') return INITIAL_TOOLS;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return INITIAL_TOOLS;
      const parsed = JSON.parse(raw) as UsedToolItem[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_TOOLS;
    } catch {
      return INITIAL_TOOLS;
    }
  });

  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyEssentials, setOnlyEssentials] = useState(false);

  // Add / Edit form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<ToolCategoryId>('informatique-linux');
  const [kindInput, setKindInput] = useState<ToolKind>('Logiciel libre');
  const [usageInput, setUsageInput] = useState('');
  const [whyInput, setWhyInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [essentialInput, setEssentialInput] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tools));
      window.dispatchEvent(new CustomEvent('gm-atelier-local-change', { detail: { key: STORAGE_KEY } }));
    } catch {
      // Ignore storage quota issues
    }
  }, [tools]);

  useEffect(() => {
    const onSync = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          setTools(INITIAL_TOOLS);
          return;
        }
        const parsed = JSON.parse(raw) as UsedToolItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTools(parsed);
        } else {
          setTools(INITIAL_TOOLS);
        }
      } catch {
        // Ignore parse error
      }
    };
    window.addEventListener('gm-atelier-storage-sync', onSync);
    return () => window.removeEventListener('gm-atelier-storage-sync', onSync);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | ToolCategoryId, number> = {
      all: tools.length,
      'informatique-linux': 0,
      'atelier-bois-3d': 0,
      'couture-modelisme': 0,
      'notes-image-terrain': 0,
    };
    tools.forEach((t) => {
      if (counts[t.category] !== undefined) counts[t.category] += 1;
    });
    return counts;
  }, [tools]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      if (activeCategory !== 'all' && tool.category !== activeCategory) return false;
      if (onlyEssentials && !tool.essential) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.usage.toLowerCase().includes(q) ||
        tool.why.toLowerCase().includes(q) ||
        tool.kind.toLowerCase().includes(q)
      );
    });
  }, [tools, activeCategory, onlyEssentials, searchQuery]);

  const openCreateForm = () => {
    setEditingId(null);
    setNameInput('');
    setCategoryInput(activeCategory === 'all' ? 'informatique-linux' : activeCategory);
    setKindInput('Logiciel libre');
    setUsageInput('');
    setWhyInput('');
    setUrlInput('');
    setEssentialInput(false);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (tool: UsedToolItem) => {
    setEditingId(tool.id);
    setNameInput(tool.name);
    setCategoryInput(tool.category);
    setKindInput(tool.kind);
    setUsageInput(tool.usage);
    setWhyInput(tool.why);
    setUrlInput(tool.url || '');
    setEssentialInput(Boolean(tool.essential));
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSaveTool = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanUsage = usageInput.trim();
    if (!cleanName || !cleanUsage) {
      setFormError('Indiquez au minimum le nom de l’outil et son usage concret.');
      return;
    }

    const safeUrl = sanitizeHttpUrl(urlInput);
    if (urlInput.trim() && !safeUrl) {
      setFormError('Le lien doit commencer par https:// ou http:// (ou rester vide).');
      return;
    }

    const nextItem: UsedToolItem = {
      id: editingId || `tool-custom-${Date.now()}`,
      name: cleanName,
      category: categoryInput,
      kind: kindInput,
      usage: cleanUsage,
      why: whyInput.trim() || 'Adopté au quotidien pour sa simplicité et sa fiabilité.',
      url: safeUrl,
      essential: essentialInput,
    };

    if (editingId) {
      setTools((prev) => prev.map((t) => (t.id === editingId ? nextItem : t)));
    } else {
      setTools((prev) => [nextItem, ...prev]);
    }

    closeForm();
  };

  const handleDeleteTool = (id: string) => {
    setTools((prev) => prev.filter((t) => t.id !== id));
    setPendingDeleteId(null);
  };

  const toggleEssential = (id: string) => {
    setTools((prev) =>
      prev.map((t) => (t.id === id ? { ...t, essential: !t.essential } : t))
    );
  };

  const handleResetDefaults = () => {
    setTools(INITIAL_TOOLS);
    setConfirmReset(false);
    setActiveCategory('all');
    setSearchQuery('');
    setOnlyEssentials(false);
  };

  const getCategoryLabel = (cat: ToolCategoryId) =>
    CATEGORY_META.find((c) => c.id === cat)?.shortLabel || cat;

  return (
    <section id="site-outils" className="space-y-8 sm:space-y-10 min-w-0">
      {/* 1. En-tête éditorial pleine largeur */}
      {!hideHeader && (
        <header className="space-y-3 w-full min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <p className="text-xs font-mono font-medium text-[#1E5643]">
                Boîte à outils &amp; logiciels
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#11241E] tracking-tight prose-readable hover-text-lift">
                Outils utilisés
              </h2>
            </div>

            <button
              type="button"
              onClick={() => (isFormOpen && !editingId ? closeForm() : openCreateForm())}
              className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold hover:bg-[#1E4339] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              {isFormOpen && !editingId ? 'Fermer le formulaire' : '+ Référencer un outil'}
            </button>
          </div>

          <p className="w-full text-sm sm:text-base text-[#2F4E42] leading-[1.75] prose-readable">
            L’inventaire concret des logiciels libres, machines et outils matériels qui servent
            vraiment au quotidien — entre systèmes Linux, CAO, couture mécanique, modélisme HO, prise
            de notes et terrain. Vous pouvez ajouter, modifier ou retirer vos propres références à
            tout moment.
          </p>
        </header>
      )}

      {/* 2. Formulaire pliable d'ajout / édition */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveTool}
          className="atelier-card border border-[#163029]/16 rounded-3xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-semibold text-[#0369A1]">
                {editingId ? 'Modifier une référence' : 'Nouvelle référence'}
              </p>
              <h3 className="font-display text-xl font-semibold text-[#11241E]">
                {editingId ? 'Mettre à jour cet outil' : 'Ajouter un outil utilisé'}
              </h3>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="min-h-[36px] px-3 py-1 rounded-xl border border-[#163029]/15 text-xs font-semibold text-[#2F4E42] hover:bg-[#E6F1EA]"
            >
              Annuler
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="tool-name" className="block text-xs font-semibold text-[#11241E]">
                Nom de l’outil *
              </label>
              <input
                id="tool-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ex. : Obsidian, KiCad, perceuse à colonne..."
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tool-cat" className="block text-xs font-semibold text-[#11241E]">
                Catégorie
              </label>
              <select
                id="tool-cat"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value as ToolCategoryId)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              >
                {CATEGORY_META.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tool-kind" className="block text-xs font-semibold text-[#11241E]">
                Nature
              </label>
              <select
                id="tool-kind"
                value={kindInput}
                onChange={(e) => setKindInput(e.target.value as ToolKind)}
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              >
                {TOOL_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="tool-usage" className="block text-xs font-semibold text-[#11241E]">
                À quoi il me sert *
              </label>
              <textarea
                id="tool-usage"
                rows={2}
                value={usageInput}
                onChange={(e) => setUsageInput(e.target.value)}
                placeholder="Usage concret à l’atelier, sur PC ou sur le terrain..."
                className="w-full px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tool-why" className="block text-xs font-semibold text-[#11241E]">
                Pourquoi je le garde (optionnel)
              </label>
              <textarea
                id="tool-why"
                rows={2}
                value={whyInput}
                onChange={(e) => setWhyInput(e.target.value)}
                placeholder="Ce qui le rend fiable, libre, pratique ou durable..."
                className="w-full px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-7 space-y-1.5">
              <label htmlFor="tool-url" className="block text-xs font-semibold text-[#11241E]">
                Lien officiel ou documentation (optionnel)
              </label>
              <input
                id="tool-url"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[42px] px-3.5 py-2 bg-[#FCFDFC] text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="md:col-span-5 flex flex-wrap items-center justify-between gap-3 pt-4 md:pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#11241E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={essentialInput}
                  onChange={(e) => setEssentialInput(e.target.checked)}
                  className="h-4 w-4 accent-[#163029]"
                />
                Marquer comme ★ Indispensable
              </label>

              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs sm:text-sm font-semibold hover:bg-[#1E4339] active:scale-[0.98] transition-all"
              >
                {editingId ? 'Enregistrer' : 'Ajouter à ma liste'}
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-[#991B1B]" role="alert">
              {formError}
            </p>
          )}
        </form>
      )}

      {/* 3. Barre de filtres + recherche */}
      <div className="atelier-card border border-[#163029]/12 rounded-2xl p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrer les outils par domaine"
            className="flex flex-wrap items-center gap-1.5"
          >
            {CATEGORY_META.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#163029] text-[#F4FAF6]'
                      : 'bg-[#F4FAF6] border border-[#163029]/12 text-[#244237] hover:border-[#0284C7]/45'
                  }`}
                >
                  {cat.shortLabel}{' '}
                  <span className="font-mono opacity-75 tabular-nums">
                    ({categoryCounts[cat.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un outil..."
              aria-label="Rechercher un outil"
              className="w-full sm:w-52 min-h-[38px] px-3 py-1.5 bg-[#FCFDFC] text-xs sm:text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/16 rounded-xl focus:outline-none focus:border-[#0284C7]"
            />
            <button
              type="button"
              onClick={() => setOnlyEssentials((prev) => !prev)}
              aria-pressed={onlyEssentials}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                onlyEssentials
                  ? 'bg-[#8A562C] text-white border-[#8A562C]'
                  : 'bg-[#FCFDFC] text-[#4A3525] border-[#B47846]/35 hover:border-[#8A562C]'
              }`}
            >
              ★ Indispensables
            </button>
            {hideHeader && (
              <button
                type="button"
                onClick={() => (isFormOpen && !editingId ? closeForm() : openCreateForm())}
                className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap shrink-0"
              >
                {isFormOpen && !editingId ? 'Fermer' : '+ Référencer un outil'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Grille des outils référencés */}
      {filteredTools.length === 0 ? (
        <div className="atelier-card border border-[#163029]/12 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm text-[#2F4E42]">
            Aucun outil ne correspond à ce filtre pour le moment.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setSearchQuery('');
                setOnlyEssentials(false);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E6F1EA] text-xs font-semibold text-[#11241E]"
            >
              Tout afficher
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#163029] text-xs font-semibold text-[#F4FAF6]"
            >
              + Ajouter cet outil
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredTools.map((tool) => {
            const cardSurface =
              tool.category === 'atelier-bois-3d' || tool.category === 'couture-modelisme'
                ? 'atelier-wood border-[#B47846]/26'
                : tool.category === 'notes-image-terrain'
                  ? 'atelier-sky border-[#0284C7]/22'
                  : 'atelier-card border-[#163029]/12';
            const kickerTone =
              tool.category === 'atelier-bois-3d' || tool.category === 'couture-modelisme'
                ? 'text-[#8A562C]'
                : tool.category === 'notes-image-terrain'
                  ? 'text-[#0369A1]'
                  : 'text-[#1E5643]';

            return (
              <article
                key={tool.id}
                className={`hover-card-lift rounded-2xl border p-5 flex flex-col justify-between gap-4 min-w-0 ${cardSurface}`}
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`font-mono text-[11px] font-semibold leading-snug ${kickerTone}`}>
                      {getCategoryLabel(tool.category)} · {tool.kind}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleEssential(tool.id)}
                      title={
                        tool.essential
                          ? 'Retirer des indispensables'
                          : 'Marquer comme indispensable'
                      }
                      aria-label={
                        tool.essential
                          ? `Retirer ${tool.name} des indispensables`
                          : `Marquer ${tool.name} comme indispensable`
                      }
                      className={`text-sm leading-none px-1.5 py-0.5 rounded-lg transition-colors shrink-0 ${
                        tool.essential
                          ? 'text-[#8A562C] font-bold'
                          : 'text-[#3D5E52]/40 hover:text-[#8A562C]'
                      }`}
                    >
                      {tool.essential ? '★' : '☆'}
                    </button>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[#11241E] leading-snug">
                    {tool.name}
                  </h3>

                  <p className="text-xs sm:text-sm text-[#1D362D] leading-[1.68]">{tool.usage}</p>

                  {tool.why && (
                    <p className="text-xs text-[#3D5E52] leading-[1.62] pt-1">
                      <span className="font-semibold text-[#244237]">Pourquoi :</span> {tool.why}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#163029]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    {(() => {
                      const safeUrl = tool.url ? sanitizeHttpUrl(tool.url) : undefined;
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#0369A1] hover:underline"
                        >
                          Site officiel ↗
                        </a>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      onClick={() => onDiscussTopic(`Retour d’expérience sur ${tool.name}`)}
                      className="font-medium text-[#2F4E42] hover:text-[#11241E] hover:underline"
                    >
                      En discuter
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(tool)}
                      className="text-[11px] font-semibold text-[#3D5E52] hover:text-[#11241E] hover:underline"
                    >
                      Modifier
                    </button>
                    {pendingDeleteId === tool.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteTool(tool.id)}
                        className="text-[11px] font-semibold text-[#991B1B] hover:underline"
                      >
                        Confirmer ?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(tool.id)}
                        className="text-[11px] font-medium text-[#3D5E52]/75 hover:text-[#991B1B]"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 5. Pied de page utile : lien Références / Contact & réinitialisation douce */}
      <div className="atelier-sage-panel border border-[#1E5643]/20 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <p className="font-mono text-xs font-semibold text-[#1E5643]">
            Inventaire sauvegardé sur cet appareil
          </p>
          <p className="text-sm text-[#1D362D] leading-relaxed">
            Vous utilisez un logiciel libre ou un outil malin à recommander ? Partagez-le ou
            retrouvez aussi la page des chaînes et lectures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigatePage('references')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339]"
          >
            Voir les Références →
          </button>
          <button
            type="button"
            onClick={() => onDiscussTopic('Suggestion d’outil libre ou matériel d’atelier')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/85 border border-[#163029]/15 text-xs font-semibold text-[#11241E] hover:bg-white"
          >
            Suggérer un outil →
          </button>
          {confirmReset ? (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#991B1B] text-white text-xs font-semibold"
            >
              Confirmer la réinitialisation
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3 py-2 text-xs font-medium text-[#3D5E52] hover:text-[#11241E] hover:underline"
            >
              Liste par défaut
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
