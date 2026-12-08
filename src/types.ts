export interface GatheredFact {
  id: string;
  category: 'identite' | 'motivation' | 'passion' | 'parcours' | 'projet' | 'competence';
  fact: string;
  sourceTitle: string;
}

export interface TimelineEntry {
  period: string;
  title: string;
  organization: string;
  description: string;
  sourceTitle: string;
}

export interface PassionItem {
  title: string;
  description: string;
  sourceTitle: string;
}

export interface PoleSubItem {
  label: string;
  details: string;
}

export interface CompetencePole {
  index: string;
  title: string;
  summary: string;
  imageSrc?: string;
  imageAlt?: string;
  themeTone?: 'sage' | 'forest' | 'wood' | 'sky';
  items: PoleSubItem[];
}

export interface ProjectItem {
  title: string;
  context: string;
  summary: string;
  sourceTitle: string;
}

export interface PersonalDossier {
  fullName: string;
  publicRole: string;
  domain: string;
  location: string;
  mobility: string;
  headline: string;
  subheadline: string;
  whoIAm: string;
  whatMotivatesMe: string;
  approachPillars: string[];
  motivationsList: string[];
  poles: CompetencePole[];
  whatILoveDoing: PassionItem[];
  interests: string[];
  journey: TimelineEntry[];
  projects: ProjectItem[];
  skills: string[];
  notebookHighlights: string[];
  extractedFacts: GatheredFact[];
  missingInfoSuggestions: string[];
  lastSynthesizedAt?: string;
}

export type GalleryCategory =
  | 'visites-monuments-nature'
  | 'bricolage-jardin'
  | 'cuisine-gastronomie'
  | 'tech-ia-visuel';

export interface GalleryPhotoItem {
  id: string;
  category: GalleryCategory;
  categoryLabel: string;
  title: string;
  caption: string;
  src?: string;
  localMediaKey?: string;
  accentColor: 'emerald' | 'amber' | 'rose' | 'blue';
  hidden?: boolean;
}

export type WorkbookFamily =
  | 'intellectuel'
  | 'bricolage-couture-modelisme-jardin'
  | 'informatique-tech-ia'
  | 'visites-monuments-nature'
  | 'cuisine-gastronomie'
  | 'audio-visuel';

export interface WorkbookItem {
  id: string;
  family: WorkbookFamily;
  familyLabel: string;
  title: string;
  summary: string;
  story: string;
  materials: string[];
  steps: string[];
  status: 'termine' | 'en-cours';
  yearLabel: string;
  imageSrc?: string;
  imageAlt?: string;
  localMediaKey?: string;
  featured: boolean;
  hidden?: boolean;
  tone: 'sage' | 'wood' | 'sky';
  linkedMediaId?: string;
}

export type MediaTrackKind = 'audio-synth' | 'audio-url' | 'video-url';

export interface MediaTrack {
  id: string;
  kind: MediaTrackKind;
  title: string;
  categoryLabel: string;
  durationSec: number;
  description: string;
  srcUrl?: string;
  localMediaKey?: string;
  posterSrc?: string;
  featured: boolean;
}

export interface SiteBenchStatus {
  craftingNow: string;
  cookingNow: string;
  readingNow: string;
}

export interface SiteContentConfig {
  fullName: string;
  publicRole: string;
  location: string;
  headline: string;
  subheadline: string;
  whoIAm: string;
  whatMotivatesMe: string;
  bench: SiteBenchStatus;
}

export type AdminAuthSource = 'env' | 'claimed' | 'unclaimed';

export interface MessageTag {
  id: string;
  label: string;
  approved: boolean;
  isDefault?: boolean;
  usageCount?: number;
  createdAt: string;
}

export interface SiteMessage {
  id: string;
  authorName: string;
  contactEmail?: string;
  subject: string;
  body: string;
  tags: string[];
  pendingTags: string[];
  wantsPublic: boolean;
  isPublic: boolean;
  isFeatured: boolean;
  isCensored: boolean;
  censorReason?: string;
  isRead: boolean;
  adminReply?: string;
  adminReplyAt?: string;
  createdAt: string;
}

export interface PublicSiteMessage {
  id: string;
  authorName: string;
  subject: string;
  body: string;
  tags: string[];
  isFeatured: boolean;
  isCensored: boolean;
  censorReason?: string;
  adminReply?: string;
  adminReplyAt?: string;
  createdAt: string;
}


