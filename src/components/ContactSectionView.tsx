import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { PageId } from '../data/navigationConfig';
import { MessageTag, PublicSiteMessage } from '../types';
import { AdminSiteSettings } from '../data/adminBackofficeStore';
import { ManagedCustomCardsSection, PageOverrideBanner } from './ManagedCustomCardsSection';

const QUICK_CONTACT_TOPICS = [
  'Sauver un vieux PC',
  'Trains HO & bois',
  'Cuisine & philo',
  'Couture & 3D',
  'Drone en Bretagne',
  'Juste dire bonjour',
];

const formatFrenchDate = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export interface ContactSectionViewProps {
  location: string;
  initialSubject?: string;
  adminSettings: AdminSiteSettings;
  onNavigatePage: (page: PageId) => void;
  hideHeader?: boolean;
}

const CONTACT_DRAFT_STORAGE_KEY = 'gm-atelier-contact-draft-v1';

interface ContactDraft {
  authorName?: string;
  contactEmail?: string;
  subject?: string;
  body?: string;
  selectedTags?: string[];
  proposedTags?: string[];
  wantsPublic?: boolean;
}

const readContactDraft = (): ContactDraft => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(CONTACT_DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ContactDraft) : {};
  } catch {
    return {};
  }
};

export const ContactSectionView: React.FC<ContactSectionViewProps> = ({
  location,
  initialSubject = '',
  adminSettings,
  onNavigatePage,
  hideHeader = false,
}) => {
  const initialDraft = useMemo(() => readContactDraft(), []);
  const [authorName, setAuthorName] = useState(initialDraft.authorName || '');
  const [contactEmail, setContactEmail] = useState(initialDraft.contactEmail || '');
  const [subject, setSubject] = useState(initialSubject || initialDraft.subject || '');
  const [body, setBody] = useState(initialDraft.body || '');
  const [selectedTags, setSelectedTags] = useState<string[]>(
    Array.isArray(initialDraft.selectedTags) ? initialDraft.selectedTags : []
  );
  const [newTagInput, setNewTagInput] = useState('');
  const [proposedTags, setProposedTags] = useState<string[]>(
    Array.isArray(initialDraft.proposedTags) ? initialDraft.proposedTags : []
  );
  const [wantsPublic, setWantsPublic] = useState(
    typeof initialDraft.wantsPublic === 'boolean' ? initialDraft.wantsPublic : false
  );
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [approvedTags, setApprovedTags] = useState<MessageTag[]>([]);
  const [publicMessages, setPublicMessages] = useState<PublicSiteMessage[]>([]);
  const [activeTagFilter, setActiveTagFilter] = useState<string>('all');
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubject) {
      setSubject(initialSubject);
    }
  }, [initialSubject]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const hasContent =
        authorName ||
        contactEmail ||
        subject ||
        body ||
        selectedTags.length > 0 ||
        proposedTags.length > 0 ||
        wantsPublic;
      if (!hasContent) {
        window.sessionStorage.removeItem(CONTACT_DRAFT_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(
          CONTACT_DRAFT_STORAGE_KEY,
          JSON.stringify({
            authorName,
            contactEmail,
            subject,
            body,
            selectedTags,
            proposedTags,
            wantsPublic,
          })
        );
      }
    } catch {
      // ignore sessionStorage failure
    }
  }, [authorName, contactEmail, subject, body, selectedTags, proposedTags, wantsPublic]);

  const loadPublicBoard = useCallback(async () => {
    setIsLoadingMessages(true);
    setMessagesError(null);
    try {
      const [msgRes, tagRes] = await Promise.all([
        fetch('/api/messages/public'),
        fetch('/api/messages/tags'),
      ]);
      if (!msgRes.ok) throw new Error('Impossible de charger les messages publics.');
      const msgData = (await msgRes.json()) as { messages?: PublicSiteMessage[] };
      setPublicMessages(Array.isArray(msgData.messages) ? msgData.messages : []);

      if (tagRes.ok) {
        const tagData = (await tagRes.json()) as { tags?: MessageTag[] };
        setApprovedTags(Array.isArray(tagData.tags) ? tagData.tags : []);
      }
    } catch {
      setMessagesError('Impossible d’afficher les messages publics pour le moment.');
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    loadPublicBoard().catch(() => {});
  }, [loadPublicBoard]);

  const toggleBaseTag = (label: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(label)) return prev.filter((t) => t !== label);
      if (prev.length >= 5) return prev;
      return [...prev, label];
    });
  };

  const handleAddProposedTag = () => {
    const clean = newTagInput.replace(/#/g, '').trim().slice(0, 32);
    if (clean.length < 2) return;

    const matchingApproved = approvedTags.find(
      (t) => t.label.toLowerCase() === clean.toLowerCase()
    );
    if (matchingApproved) {
      if (!selectedTags.includes(matchingApproved.label) && selectedTags.length < 5) {
        setSelectedTags((prev) => [...prev, matchingApproved.label]);
      }
      setNewTagInput('');
      return;
    }

    if (
      !proposedTags.some((t) => t.toLowerCase() === clean.toLowerCase()) &&
      proposedTags.length < 3
    ) {
      setProposedTags((prev) => [...prev, clean]);
    }
    setNewTagInput('');
  };

  const handleSubmitMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    setFeedback(null);

    // Include typed-but-not-yet-clicked new tag if valid
    const pendingTagClean = newTagInput.replace(/#/g, '').trim().slice(0, 32);
    const finalProposed = [...proposedTags];
    const finalSelected = [...selectedTags];
    if (pendingTagClean.length >= 2) {
      const matchingApproved = approvedTags.find(
        (t) => t.label.toLowerCase() === pendingTagClean.toLowerCase()
      );
      if (matchingApproved) {
        if (!finalSelected.includes(matchingApproved.label)) {
          finalSelected.push(matchingApproved.label);
        }
      } else if (!finalProposed.some((t) => t.toLowerCase() === pendingTagClean.toLowerCase())) {
        finalProposed.push(pendingTagClean);
      }
    }

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName,
          contactEmail: contactEmail.trim() || undefined,
          subject,
          body,
          tags: finalSelected,
          proposedTags: finalProposed,
          wantsPublic,
          website: honeypotWebsite,
        }),
      });

      const data = (await res.json()) as { ok?: boolean; confirmation?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de l’enregistrement du message.');
      }

      setFeedback({
        type: 'success',
        text: data.confirmation || 'Message enregistré dans la messagerie interne.',
      });
      setAuthorName('');
      setContactEmail('');
      setSubject('');
      setBody('');
      setSelectedTags([]);
      setProposedTags([]);
      setNewTagInput('');
      setHoneypotWebsite('');
      try {
        window.sessionStorage.removeItem(CONTACT_DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      loadPublicBoard().catch(() => {});
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Impossible d’enregistrer le message.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const wallFilterTags = useMemo(() => {
    const used = new Set<string>();
    publicMessages.forEach((m) => m.tags.forEach((t) => used.add(t)));
    return Array.from(used);
  }, [publicMessages]);

  const filteredPublicMessages = useMemo(() => {
    if (activeTagFilter === 'all') return publicMessages;
    return publicMessages.filter((m) => m.tags.includes(activeTagFilter));
  }, [publicMessages, activeTagFilter]);

  return (
    <div className="space-y-10 min-w-0">
      {!hideHeader && <PageOverrideBanner pageId="contact" adminSettings={adminSettings} />}

      <section
        id="site-contact"
        className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start"
      >
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <p className="text-xs font-mono font-medium text-[#1E5643]">
            Messagerie interne · Modérée avant affichage
          </p>
          {hideHeader ? (
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E] prose-readable">
              Écrire un message ou choisir un sujet
            </h3>
          ) : (
            <>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#11241E] prose-readable hover-text-lift">
                Laisser un message directement sur le site
              </h2>
              <p className="text-[16px] sm:text-base text-[#1F3A30] leading-[1.78] max-w-[56ch] prose-readable hover-text-lift">
                Écrivez librement ici : vous pouvez laisser un e-mail facultatif (strictement privé,
                uniquement visible par moi pour vous recontacter en cas de besoin) et classer votre
                message avec un ou plusieurs tags. Chaque message et tout nouveau tag proposé sont
                validés dans l’Atelier Admin avant tout affichage public.
              </p>
            </>
          )}
          <div className="space-y-2 pt-1">
            <p className="font-mono text-[11px] font-medium text-[#0369A1]">
              Un sujet rapide pour lancer la discussion :
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CONTACT_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setSubject(topic)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-medium border transition-colors ${
                    subject === topic
                      ? 'bg-[#163029] text-[#F4FAF6] border-[#163029]'
                      : 'bg-[#F4FAF6] text-[#1F3A30] border-[#163029]/15 hover:border-[#0284C7]/55'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-[#5A4230] pt-1">
            {location} · Aucun e-mail obligatoire, aucune adresse affichée publiquement
          </p>
        </div>

        <div className="lg:col-span-7 min-w-0 w-full atelier-wood border border-[#B47846]/28 rounded-3xl p-5 sm:p-7">
          <form onSubmit={handleSubmitMessage} className="space-y-4">
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="internal-msg-website">Site web</label>
              <input
                id="internal-msg-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypotWebsite}
                onChange={(e) => setHoneypotWebsite(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="internal-msg-author"
                  className="block text-xs font-semibold text-[#2D1F14] mb-1.5"
                >
                  Votre prénom ou pseudo *
                </label>
                <input
                  id="internal-msg-author"
                  type="text"
                  required
                  maxLength={80}
                  autoComplete="nickname"
                  enterKeyHint="next"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ex : Sam, BreizhMaker..."
                  className="w-full min-h-[48px] px-3.5 py-2 bg-[#FCFDFC] text-base sm:text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <div>
                <label
                  htmlFor="internal-msg-email"
                  className="block text-xs font-semibold text-[#2D1F14] mb-1.5"
                >
                  Votre e-mail (facultatif · privé)
                </label>
                <input
                  id="internal-msg-email"
                  type="email"
                  maxLength={180}
                  autoComplete="email"
                  inputMode="email"
                  enterKeyHint="next"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Pour être recontacté si besoin (jamais public)"
                  className="w-full min-h-[48px] px-3.5 py-2 bg-[#FCFDFC] text-base sm:text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="internal-msg-subject"
                className="block text-xs font-semibold text-[#2D1F14] mb-1.5"
              >
                Sujet de l’échange
              </label>
              <input
                id="internal-msg-subject"
                type="text"
                maxLength={140}
                enterKeyHint="next"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Un sujet, une question, un bonjour..."
                className="w-full min-h-[48px] px-3.5 py-2 bg-[#FCFDFC] text-base sm:text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            {/* Base Tags + Propose New Tag */}
            <div className="space-y-2.5 rounded-2xl bg-[#FCFDFC]/85 border border-[#163029]/15 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#2D1F14]">
                  Tags du message (optionnel)
                </p>
                <span className="font-mono text-[11px] text-[#5A4230]">
                  {selectedTags.length + proposedTags.length} sélectionné(s)
                </span>
              </div>

              {approvedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {approvedTags.map((tag) => {
                    const active = selectedTags.includes(tag.label);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleBaseTag(tag.label)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#163029] text-[#F4FAF6] border-[#163029]'
                            : 'bg-white text-[#1F3A30] border-[#163029]/15 hover:border-[#0284C7]'
                        }`}
                      >
                        #{tag.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {proposedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {proposedTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#D97706]/35 text-xs font-medium text-[#92400E]"
                    >
                      <span>#{tag} (proposé)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setProposedTags((prev) => prev.filter((item) => item !== tag))
                        }
                        aria-label={`Retirer le tag proposé ${tag}`}
                        className="font-bold hover:text-[#78350F]"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  maxLength={32}
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddProposedTag();
                    }
                  }}
                  placeholder="Proposer un nouveau tag (soumis à validation admin)..."
                  className="flex-1 min-h-[38px] px-3 py-1.5 bg-white text-xs text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0284C7]"
                />
                <button
                  type="button"
                  onClick={handleAddProposedTag}
                  disabled={newTagInput.trim().length < 2 || proposedTags.length >= 3}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#163029]/20 text-xs font-semibold text-[#11241E] hover:border-[#0284C7] disabled:opacity-45 shrink-0"
                >
                  + Proposer ce tag
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="internal-msg-body"
                className="block text-xs font-semibold text-[#2D1F14] mb-1.5"
              >
                Votre message ou commentaire *
              </label>
              <textarea
                id="internal-msg-body"
                rows={4}
                required
                maxLength={3000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Partagez librement une remarque, une question technique ou un retour..."
                className="w-full px-3.5 py-2.5 bg-[#FCFDFC] text-base sm:text-sm text-[#11241E] placeholder:text-[#6B7D75] border border-[#163029]/20 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl bg-[#FCFDFC]/85 border border-[#163029]/15 px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={wantsPublic}
                onChange={(e) => setWantsPublic(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#163029] rounded shrink-0"
              />
              <span className="text-xs text-[#2D1F14] leading-relaxed">
                <strong>Consentement de publication publique (optionnel) :</strong> j’accepte que mon
                prénom/pseudo, le sujet, les tags et ce message soient affichés publiquement sur le
                mur du site après validation par l’administrateur (laissez décoché pour un message
                strictement privé).
              </span>
            </label>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 sm:gap-4 pt-1">
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 bg-[#163029] text-[#F4FAF6] text-sm font-semibold rounded-xl hover:bg-[#1E4339] active:scale-[0.98] disabled:opacity-50 transition-all"
              >
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                {isSending ? 'Enregistrement...' : 'Envoyer dans la messagerie'}
              </button>

              {feedback && (
                <span
                  role="status"
                  className={`text-xs font-medium ${
                    feedback.type === 'success' ? 'text-[#166534]' : 'text-[#9F1239]'
                  }`}
                >
                  {feedback.text}
                </span>
              )}
            </div>

            <p className="text-[11px] text-[#4B3626] leading-relaxed pt-1 border-t border-[#B47846]/20">
              <strong>Données personnelles :</strong> votre message et votre e-mail facultatif sont
              chiffrés sur le serveur afin de traiter votre demande et modérer le mur public.
              L’e-mail est effacé 90 jours après lecture et les messages privés sont purgés après
              180 jours. Vous disposez d’un droit d’accès, de rectification et de suppression —{' '}
              <button
                type="button"
                onClick={() => onNavigatePage('confidentialite')}
                className="font-semibold text-[#0369A1] underline"
              >
                Consulter la politique de confidentialité
              </button>
              .
            </p>
          </form>
        </div>
      </section>

      {/* Mur des messages & commentaires publics */}
      <section className="space-y-5 pt-2 border-t border-[#163029]/12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-xs font-medium text-[#0369A1]">
              Mur d’échanges &amp; livre d’or validés
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E]">
              Commentaires et messages publics ({publicMessages.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadPublicBoard()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#163029]/15 text-xs font-semibold text-[#11241E] hover:border-[#0284C7]"
            >
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('admin')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FDF5EC] border border-[#B47846]/30 text-xs font-semibold text-[#8A562C] hover:border-[#8A562C]"
            >
              Modérer dans l’Admin →
            </button>
          </div>
        </div>

        {wallFilterTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTagFilter('all')}
              className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                activeTagFilter === 'all'
                  ? 'bg-[#163029] text-[#F4FAF6] border-[#163029]'
                  : 'bg-white text-[#1F3A30] border-[#163029]/15 hover:border-[#0284C7]'
              }`}
            >
              Tous les tags ({publicMessages.length})
            </button>
            {wallFilterTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTagFilter(tag)}
                className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                  activeTagFilter === tag
                    ? 'bg-[#0369A1] text-white border-[#0369A1]'
                    : 'bg-white text-[#1F3A30] border-[#163029]/15 hover:border-[#0284C7]'
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {isLoadingMessages ? (
          <div className="rounded-2xl atelier-card border border-[#163029]/12 p-6 text-sm text-[#3D5E52]">
            Chargement des échanges publics…
          </div>
        ) : messagesError ? (
          <div className="rounded-2xl bg-[#FFF1F2] border border-[#9F1239]/25 p-5 text-sm text-[#9F1239]">
            {messagesError}
          </div>
        ) : filteredPublicMessages.length === 0 ? (
          <div className="rounded-3xl atelier-card border border-[#163029]/14 p-6 sm:p-8 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-[#11241E]">
              {activeTagFilter === 'all'
                ? 'Aucun message public affiché pour le moment'
                : `Aucun message public avec le tag #${activeTagFilter}`}
            </p>
            <p className="text-sm text-[#3D5E52] max-w-xl mx-auto">
              Tout message envoyé reste privé jusqu’à validation manuelle dans l’Atelier Admin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPublicMessages.map((msg) => (
              <article
                key={msg.id}
                className={`rounded-3xl border p-5 space-y-3 ${
                  msg.isFeatured
                    ? 'atelier-wood border-[#B47846]/45 shadow-sm'
                    : msg.isCensored
                      ? 'bg-[#F8FAFC] border-[#163029]/14 opacity-85'
                      : 'atelier-card border-[#163029]/14'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-[#11241E] truncate">
                      {msg.authorName}
                    </p>
                    <p className="font-mono text-[11px] text-[#3D5E52]">
                      {formatFrenchDate(msg.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {msg.isFeatured && !msg.isCensored && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#8A562C] text-white font-mono text-[11px] font-semibold">
                        ★ Mis en avant
                      </span>
                    )}
                    {msg.isCensored && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF1F2] text-[#9F1239] border border-[#9F1239]/25 font-mono text-[11px] font-semibold">
                        Censuré
                      </span>
                    )}
                  </div>
                </div>

                {msg.subject && (
                  <p className="text-xs font-mono font-semibold text-[#0369A1]">{msg.subject}</p>
                )}

                {msg.tags.length > 0 && !msg.isCensored && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setActiveTagFilter(tag)}
                        className="px-2 py-0.5 rounded-md bg-white/90 border border-[#163029]/15 font-mono text-[11px] font-medium text-[#1E5643] hover:border-[#0284C7]"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}

                {msg.isCensored ? (
                  <p className="text-sm italic text-[#64748B] bg-white/70 border border-[#163029]/10 rounded-xl px-3.5 py-2.5">
                    {msg.body}
                  </p>
                ) : (
                  <p className="text-sm text-[#1F3A30] leading-relaxed whitespace-pre-wrap">
                    {msg.body}
                  </p>
                )}

                {msg.adminReply && (
                  <div className="rounded-2xl bg-[#EAF5EE] border border-[#163029]/15 p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#1E5643]">
                        Réponse de l’Atelier
                      </span>
                      {msg.adminReplyAt && (
                        <span className="font-mono text-[10px] text-[#3D5E52]">
                          {formatFrenchDate(msg.adminReplyAt)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#11241E] leading-relaxed whitespace-pre-wrap">
                      {msg.adminReply}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {!hideHeader && (
        <ManagedCustomCardsSection
          pageId="contact"
          adminSettings={adminSettings}
          onNavigatePage={onNavigatePage}
        />
      )}
    </div>
  );
};
