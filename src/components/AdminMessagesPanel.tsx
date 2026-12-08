import React, { useMemo, useState } from 'react';
import { MessageTag, SiteMessage } from '../types';
import { sanitizeMailtoHref } from '../data/adminBackofficeStore';

type MessageFilter = 'all' | 'unread' | 'pending-public' | 'public' | 'featured' | 'censored';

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

export interface AdminMessagesPanelProps {
  messages: SiteMessage[];
  tags: MessageTag[];
  isLoading: boolean;
  onRefresh: () => void;
  onModerate: (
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
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateTag: (label: string) => Promise<void>;
  onUpdateTag: (id: string, patch: { label?: string; approved?: boolean }) => Promise<void>;
  onMergeTag: (sourceId: string, targetTagId: string) => Promise<void>;
  onDeleteTag: (id: string) => Promise<void>;
}

export const AdminMessagesPanel: React.FC<AdminMessagesPanelProps> = ({
  messages,
  tags,
  isLoading,
  onRefresh,
  onModerate,
  onDelete,
  onCreateTag,
  onUpdateTag,
  onMergeTag,
  onDeleteTag,
}) => {
  const [filter, setFilter] = useState<MessageFilter>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showTagManager, setShowTagManager] = useState(true);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [renamingTagId, setRenamingTagId] = useState<string | null>(null);
  const [renameTagDraft, setRenameTagDraft] = useState('');
  const [mergeTargetByTag, setMergeTargetByTag] = useState<Record<string, string>>({});

  const [tagEditorMsgId, setTagEditorMsgId] = useState<string | null>(null);
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const [censorOpenId, setCensorOpenId] = useState<string | null>(null);
  const [censorReasonDraft, setCensorReasonDraft] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const pendingTags = useMemo(() => tags.filter((t) => !t.approved), [tags]);
  const approvedTags = useMemo(() => tags.filter((t) => t.approved), [tags]);

  const stats = useMemo(
    () => ({
      total: messages.length,
      unread: messages.filter((m) => !m.isRead).length,
      pendingPublic: messages.filter((m) => m.wantsPublic && !m.isPublic && !m.isCensored).length,
      publicCount: messages.filter((m) => m.isPublic && !m.isCensored).length,
      featured: messages.filter((m) => m.isFeatured).length,
      censored: messages.filter((m) => m.isCensored).length,
    }),
    [messages]
  );

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (filter === 'unread' && m.isRead) return false;
      if (filter === 'pending-public' && !(m.wantsPublic && !m.isPublic && !m.isCensored)) {
        return false;
      }
      if (filter === 'public' && !m.isPublic) return false;
      if (filter === 'featured' && !m.isFeatured) return false;
      if (filter === 'censored' && !m.isCensored) return false;
      if (
        tagFilter !== 'all' &&
        !m.tags.includes(tagFilter) &&
        !m.pendingTags.includes(tagFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return `${m.authorName} ${m.contactEmail || ''} ${m.subject} ${m.body} ${m.tags.join(' ')} ${m.adminReply || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [messages, filter, tagFilter, search]);

  const runAction = async (id: string, task: () => Promise<void>) => {
    setBusyId(id);
    try {
      await task();
    } finally {
      setBusyId(null);
    }
  };

  const filterButtons: { id: MessageFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Tous', count: stats.total },
    { id: 'pending-public', label: 'À valider (public)', count: stats.pendingPublic },
    { id: 'unread', label: 'Non lus', count: stats.unread },
    { id: 'public', label: 'En ligne', count: stats.publicCount },
    { id: 'featured', label: 'Mis en avant', count: stats.featured },
    { id: 'censored', label: 'Censurés', count: stats.censored },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Message Filters */}
      <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#11241E]">
              Messagerie interne, tags &amp; modération
            </h3>
            <p className="text-xs text-[#3D5E52]">
              Validez les messages avant affichage public, consultez l’e-mail privé éventuel pour
              recontacter l’auteur, autorisez ou réattribuez les tags, répondez et censurez si besoin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTagManager((v) => !v)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                pendingTags.length > 0
                  ? 'bg-[#FEF3C7] border-[#D97706]/40 text-[#92400E]'
                  : 'bg-white border-[#163029]/18 text-[#11241E]'
              }`}
            >
              {showTagManager ? 'Masquer gestion des tags' : 'Gérer les tags'} (
              {approvedTags.length}
              {pendingTags.length > 0 ? ` · ${pendingTags.length} en attente` : ''})
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] disabled:opacity-50"
            >
              {isLoading ? 'Actualisation...' : 'Actualiser'}
            </button>
          </div>
        </div>

        {/* Tag Catalog & Moderation Manager */}
        {showTagManager && (
          <div className="rounded-2xl bg-[#F6FAF7] border border-[#163029]/14 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-semibold text-[#11241E]">
                  Gestion des tags ({approvedTags.length} autorisés · {pendingTags.length} proposés)
                </p>
                <p className="text-[11px] text-[#3D5E52]">
                  Autorisez ou refusez les tags créés par les visiteurs, renommez ou fusionnez les
                  doublons pour garder une liste propre.
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = newTagLabel.replace(/#/g, '').trim();
                  if (clean.length < 2) return;
                  await runAction('new-tag', async () => {
                    await onCreateTag(clean);
                    setNewTagLabel('');
                  });
                }}
                className="flex gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  maxLength={32}
                  value={newTagLabel}
                  onChange={(e) => setNewTagLabel(e.target.value)}
                  placeholder="Nouveau tag officiel..."
                  className="min-h-[36px] px-3 py-1 bg-white text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={newTagLabel.trim().length < 2 || busyId === 'new-tag'}
                  className="min-h-[36px] px-3 py-1 rounded-xl bg-[#163029] text-white text-xs font-semibold disabled:opacity-45"
                >
                  + Ajouter
                </button>
              </form>
            </div>

            {/* Pending Proposed Tags */}
            {pendingTags.length > 0 && (
              <div className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 p-3 space-y-2">
                <p className="font-mono text-[11px] font-semibold text-[#92400E]">
                  Nouveaux tags proposés par les visiteurs ({pendingTags.length})
                </p>
                <div className="space-y-2">
                  {pendingTags.map((tag) => {
                    const targetChoice =
                      mergeTargetByTag[tag.id] || approvedTags[0]?.id || '';
                    return (
                      <div
                        key={tag.id}
                        className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-white border border-[#D97706]/25 rounded-xl px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#92400E]">
                            #{tag.label}
                          </span>
                          <span className="text-[11px] text-[#64748B]">
                            ({tag.usageCount || 0} msg)
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === tag.id}
                            onClick={() =>
                              runAction(tag.id, () => onUpdateTag(tag.id, { approved: true }))
                            }
                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#166534] text-white text-[11px] font-semibold"
                          >
                            Autoriser
                          </button>

                          {approvedTags.length > 0 && (
                            <div className="flex items-center gap-1">
                              <select
                                value={targetChoice}
                                onChange={(e) =>
                                  setMergeTargetByTag((prev) => ({
                                    ...prev,
                                    [tag.id]: e.target.value,
                                  }))
                                }
                                aria-label={`Réattribuer ${tag.label} vers`}
                                className="min-h-[30px] px-2 py-1 bg-[#FCFDFC] border border-[#163029]/18 rounded-lg text-[11px] text-[#11241E]"
                              >
                                {approvedTags.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    → #{t.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!targetChoice || busyId === tag.id}
                                onClick={() =>
                                  runAction(tag.id, () => onMergeTag(tag.id, targetChoice))
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#EEF6FA] text-[#0369A1] text-[11px] font-semibold"
                              >
                                Réattribuer
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={busyId === tag.id}
                            onClick={() => runAction(tag.id, () => onDeleteTag(tag.id))}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                          >
                            Refuser
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Approved Tag Catalog */}
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {approvedTags.map((tag) => {
                const otherApproved = approvedTags.filter((t) => t.id !== tag.id);
                const mergeTarget =
                  mergeTargetByTag[tag.id] || otherApproved[0]?.id || '';
                const isRenaming = renamingTagId === tag.id;

                return (
                  <div
                    key={tag.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-[#163029]/12 rounded-xl px-3 py-2"
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const clean = renameTagDraft.replace(/#/g, '').trim();
                          if (clean.length < 2) return;
                          await runAction(tag.id, async () => {
                            await onUpdateTag(tag.id, { label: clean });
                            setRenamingTagId(null);
                          });
                        }}
                        className="flex-1 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          maxLength={32}
                          value={renameTagDraft}
                          onChange={(e) => setRenameTagDraft(e.target.value)}
                          className="min-h-[30px] px-2.5 py-1 bg-[#FCFDFC] border border-[#0369A1] rounded-lg text-xs text-[#11241E]"
                        />
                        <button
                          type="submit"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#163029] text-white text-[11px] font-semibold"
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingTagId(null)}
                          className="text-[11px] text-[#3D5E52] px-1.5"
                        >
                          Annuler
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setTagFilter((prev) => (prev === tag.label ? 'all' : tag.label))
                          }
                          className={`font-mono text-xs font-semibold truncate ${
                            tagFilter === tag.label ? 'text-[#0369A1] underline' : 'text-[#1E5643]'
                          }`}
                        >
                          #{tag.label}
                        </button>
                        <span className="text-[11px] text-[#64748B] shrink-0">
                          ({tag.usageCount || 0} msg)
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingTagId(tag.id);
                          setRenameTagDraft(tag.label);
                        }}
                        className="min-h-[28px] px-2 py-0.5 rounded-lg bg-[#EEF6FA] text-[#0369A1] text-[11px] font-semibold"
                      >
                        Renommer
                      </button>

                      {otherApproved.length > 0 && (
                        <div className="flex items-center gap-1">
                          <select
                            value={mergeTarget}
                            onChange={(e) =>
                              setMergeTargetByTag((prev) => ({
                                ...prev,
                                [tag.id]: e.target.value,
                              }))
                            }
                            aria-label={`Fusionner ${tag.label} vers`}
                            className="min-h-[28px] px-1.5 py-0.5 bg-[#FCFDFC] border border-[#163029]/15 rounded-lg text-[11px] text-[#11241E]"
                          >
                            {otherApproved.map((t) => (
                              <option key={t.id} value={t.id}>
                                → #{t.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!mergeTarget || busyId === tag.id}
                            onClick={() =>
                              runAction(tag.id, () => onMergeTag(tag.id, mergeTarget))
                            }
                            className="min-h-[28px] px-2 py-0.5 rounded-lg border border-[#163029]/18 text-[#11241E] text-[11px] font-semibold hover:border-[#0369A1]"
                          >
                            Fusionner
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={busyId === tag.id}
                        onClick={() =>
                          runAction(tag.id, () => onUpdateTag(tag.id, { approved: false }))
                        }
                        className="min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                      >
                        Suspendre
                      </button>

                      <button
                        type="button"
                        disabled={busyId === tag.id}
                        onClick={() => runAction(tag.id, () => onDeleteTag(tag.id))}
                        className="min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                      >
                        Suppr.
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                filter === btn.id
                  ? 'bg-[#163029] text-[#F4FAF6] border-[#163029]'
                  : 'bg-white text-[#1F3A30] border-[#163029]/15 hover:border-[#0369A1]'
              }`}
            >
              {btn.label} ({btn.count})
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par auteur, e-mail privé, sujet, tag ou contenu..."
            className="flex-1 min-h-[42px] px-3.5 py-2 bg-white text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0369A1]"
          />
          {tagFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#E0F2FE] text-xs font-semibold text-[#0369A1] shrink-0"
            >
              Filtre tag : #{tagFilter} ×
            </button>
          )}
        </div>
      </div>

      {/* Messages List */}
      {isLoading && messages.length === 0 ? (
        <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-6 text-sm text-[#3D5E52]">
          Chargement des messages…
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="bg-[#FCFDFC] border border-[#163029]/14 rounded-2xl p-8 text-center space-y-1.5">
          <p className="font-display text-base font-semibold text-[#11241E]">
            Aucun message dans cette vue
          </p>
          <p className="text-xs text-[#3D5E52]">
            Les messages envoyés depuis la page Contact apparaîtront automatiquement ici pour
            validation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMessages.map((msg) => {
            const isBusy = busyId === msg.id;
            const isTagEditOpen = tagEditorMsgId === msg.id;
            const isReplyOpen = replyOpenId === msg.id;
            const isCensorOpen = censorOpenId === msg.id;
            const isDeleteOpen = confirmDeleteId === msg.id;

            return (
              <article
                key={msg.id}
                className={`bg-[#FCFDFC] border rounded-2xl p-4 sm:p-5 space-y-3 ${
                  msg.isCensored
                    ? 'border-[#9F1239]/35 bg-[#FFF8F9]'
                    : msg.isFeatured
                      ? 'border-[#B47846]/50 bg-[#FFFDF9]'
                      : !msg.isRead
                        ? 'border-[#0369A1]/45'
                        : 'border-[#163029]/14'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-base font-semibold text-[#11241E]">
                        {msg.authorName}
                      </h4>
                      <span className="font-mono text-[11px] text-[#3D5E52]">
                        · {formatFrenchDate(msg.createdAt)}
                      </span>
                    </div>
                    {msg.contactEmail && (
                      <p className="text-xs text-[#0369A1] flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#E0F2FE] text-[#0369A1]">
                          Contact privé :{' '}
                          {(() => {
                            const safeMailto = sanitizeMailtoHref(msg.contactEmail);
                            return safeMailto ? (
                              <a href={safeMailto} className="underline font-semibold">
                                {msg.contactEmail}
                              </a>
                            ) : (
                              <span className="font-semibold">{msg.contactEmail}</span>
                            );
                          })()}
                        </span>
                        <span className="text-[11px] text-[#64748B]">(non visible en public)</span>
                      </p>
                    )}
                    <p className="text-xs font-mono font-semibold text-[#1F3A30]">{msg.subject}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {!msg.isRead && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] font-mono text-[11px] font-semibold">
                        Non lu
                      </span>
                    )}
                    {msg.wantsPublic && !msg.isPublic && !msg.isCensored && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#FEF3C7] text-[#92400E] font-mono text-[11px] font-semibold">
                        En attente de validation
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-semibold ${
                        msg.isPublic
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {msg.isPublic ? 'Validé · Public' : 'Privé (masqué)'}
                    </span>
                    {msg.isFeatured && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#8A562C] text-white font-mono text-[11px] font-semibold">
                        ★ Mis en avant
                      </span>
                    )}
                    {msg.isCensored && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#9F1239] text-white font-mono text-[11px] font-semibold">
                        Censuré
                      </span>
                    )}
                  </div>
                </div>

                {/* Tags on this message */}
                {(msg.tags.length > 0 || msg.pendingTags.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {msg.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md bg-[#EAF5EE] border border-[#163029]/15 font-mono text-[11px] font-medium text-[#1E5643]"
                      >
                        #{t}
                      </span>
                    ))}
                    {msg.pendingTags.map((pt) => {
                      const tagObj = tags.find(
                        (item) => item.label.toLowerCase() === pt.toLowerCase()
                      );
                      return (
                        <span
                          key={pt}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF3C7] border border-[#D97706]/35 font-mono text-[11px] font-medium text-[#92400E]"
                        >
                          <span>#{pt} (nouveau proposé)</span>
                          {tagObj && !tagObj.approved && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(msg.id, () =>
                                  onUpdateTag(tagObj.id, { approved: true })
                                )
                              }
                              className="px-1.5 py-0.2 rounded bg-[#166534] text-white text-[10px] font-semibold"
                            >
                              Autoriser
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}

                {msg.isCensored && (
                  <div className="rounded-xl bg-[#FFF1F2] border border-[#9F1239]/25 px-3 py-2 text-xs text-[#9F1239]">
                    <strong>Contenu censuré en vue publique</strong>
                    {msg.censorReason ? ` · Motif : ${msg.censorReason}` : ''}
                    <span className="block text-[11px] text-[#7F1D1D] mt-0.5">
                      Le texte d’origine reste archivé ici pour l’administrateur mais n’est plus
                      affiché publiquement.
                    </span>
                  </div>
                )}

                <p className="text-sm text-[#1F3A30] leading-relaxed whitespace-pre-wrap bg-white border border-[#163029]/10 rounded-xl p-3">
                  {msg.body}
                </p>

                {msg.adminReply && (
                  <div className="rounded-xl bg-[#EAF5EE] border border-[#163029]/15 p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#1E5643]">
                        Votre réponse
                      </span>
                      {msg.adminReplyAt && (
                        <span className="font-mono text-[10px] text-[#3D5E52]">
                          {formatFrenchDate(msg.adminReplyAt)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#11241E] whitespace-pre-wrap">{msg.adminReply}</p>
                  </div>
                )}

                {/* Moderation action toolbar */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      runAction(msg.id, () =>
                        onModerate(msg.id, { isPublic: !msg.isPublic, isRead: true })
                      )
                    }
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
                      msg.isPublic
                        ? 'bg-white border-[#163029]/20 text-[#11241E] hover:border-[#0369A1]'
                        : 'bg-[#163029] border-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]'
                    }`}
                  >
                    {msg.isPublic ? 'Masquer du public' : 'Valider & afficher en public'}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      runAction(msg.id, () =>
                        onModerate(msg.id, { isFeatured: !msg.isFeatured, isRead: true })
                      )
                    }
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
                      msg.isFeatured
                        ? 'bg-[#8A562C] border-[#8A562C] text-white'
                        : 'bg-[#FDF5EC] border-[#B47846]/35 text-[#8A562C] hover:border-[#8A562C]'
                    }`}
                  >
                    {msg.isFeatured ? 'Retirer de la une' : '★ Mettre en avant'}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      setTagEditorMsgId((prev) => (prev === msg.id ? null : msg.id))
                    }
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-[#163029]/18 text-xs font-semibold text-[#1E5643] hover:border-[#0369A1] disabled:opacity-50"
                  >
                    Modifier les tags
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      if (isReplyOpen) {
                        setReplyOpenId(null);
                      } else {
                        setReplyOpenId(msg.id);
                        setReplyDraft(msg.adminReply || '');
                        setCensorOpenId(null);
                      }
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EEF6FA] text-xs font-semibold text-[#0369A1] hover:bg-[#E0F2FE] disabled:opacity-50"
                  >
                    {msg.adminReply ? 'Modifier la réponse' : 'Répondre'}
                  </button>

                  {msg.isCensored ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runAction(msg.id, () =>
                          onModerate(msg.id, { isCensored: false, censorReason: '' })
                        )
                      }
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-[#163029]/20 text-xs font-semibold text-[#11241E] hover:border-[#16A34A] disabled:opacity-50"
                    >
                      Lever la censure
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (isCensorOpen) {
                          setCensorOpenId(null);
                        } else {
                          setCensorOpenId(msg.id);
                          setCensorReasonDraft(msg.censorReason || '');
                          setReplyOpenId(null);
                        }
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FFF1F2] text-xs font-semibold text-[#9F1239] hover:bg-[#FFE4E6] disabled:opacity-50"
                    >
                      Censurer
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      runAction(msg.id, () => onModerate(msg.id, { isRead: !msg.isRead }))
                    }
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-[#163029]/15 text-xs font-semibold text-[#3D5E52] hover:text-[#11241E] disabled:opacity-50"
                  >
                    {msg.isRead ? 'Marquer non lu' : 'Marquer lu'}
                  </button>

                  {!isDeleteOpen ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(msg.id)}
                      className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] disabled:opacity-50 ml-auto"
                    >
                      Supprimer
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(msg.id, async () => {
                            await onDelete(msg.id);
                            setConfirmDeleteId(null);
                          })
                        }
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold"
                      >
                        Confirmer suppression
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-[#163029]/18 text-xs font-semibold text-[#11241E]"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Message Tag Reassignment Drawer */}
                {isTagEditOpen && (
                  <div className="rounded-xl bg-[#F6FAF7] border border-[#163029]/18 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#11241E]">
                        Réattribuer les tags autorisés sur ce message :
                      </p>
                      <button
                        type="button"
                        onClick={() => setTagEditorMsgId(null)}
                        className="text-xs font-semibold text-[#3D5E52]"
                      >
                        Fermer
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {approvedTags.map((tag) => {
                        const assigned = msg.tags.includes(tag.label);
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              const nextTags = assigned
                                ? msg.tags.filter((t) => t !== tag.label)
                                : [...msg.tags, tag.label];
                              runAction(msg.id, () => onModerate(msg.id, { tags: nextTags }));
                            }}
                            className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                              assigned
                                ? 'bg-[#163029] text-white border-[#163029]'
                                : 'bg-white text-[#1F3A30] border-[#163029]/18 hover:border-[#0369A1]'
                            }`}
                          >
                            {assigned ? '✓ ' : '+ '}#{tag.label}
                          </button>
                        );
                      })}
                    </div>
                    {msg.pendingTags.length > 0 && (
                      <div className="pt-2 border-t border-[#163029]/10 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-[#92400E]">
                          Proposés sur ce message :
                        </span>
                        {msg.pendingTags.map((pt) => {
                          const catalogEntry = tags.find(
                            (t) => t.label.toLowerCase() === pt.toLowerCase()
                          );
                          return (
                            <span
                              key={pt}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FEF3C7] text-[11px] text-[#92400E]"
                            >
                              <span>#{pt}</span>
                              {catalogEntry && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    runAction(msg.id, () =>
                                      onUpdateTag(catalogEntry.id, { approved: true })
                                    )
                                  }
                                  className="underline font-semibold text-[#166534]"
                                >
                                  Autoriser
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(msg.id, () =>
                                    onModerate(msg.id, {
                                      pendingTags: msg.pendingTags.filter((p) => p !== pt),
                                    })
                                  )
                                }
                                className="underline font-semibold text-[#9F1239]"
                              >
                                Retirer
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Reply Drawer */}
                {isReplyOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction(msg.id, async () => {
                        await onModerate(msg.id, { adminReply: replyDraft });
                        setReplyOpenId(null);
                      });
                    }}
                    className="rounded-xl bg-white border border-[#0369A1]/25 p-3.5 space-y-2.5"
                  >
                    <label className="block text-xs font-semibold text-[#11241E]">
                      Réponse de l’atelier
                    </label>
                    <textarea
                      rows={3}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Rédigez votre réponse publique ou note de suivi..."
                      className="w-full px-3 py-2 bg-[#FCFDFC] text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0369A1]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#163029] text-[#F4FAF6] text-xs font-semibold"
                      >
                        Enregistrer la réponse
                      </button>
                      {msg.adminReply && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(msg.id, async () => {
                              await onModerate(msg.id, { adminReply: '' });
                              setReplyOpenId(null);
                            })
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2]"
                        >
                          Effacer la réponse
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReplyOpenId(null)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#3D5E52]"
                      >
                        Fermer
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Censor Drawer */}
                {isCensorOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction(msg.id, async () => {
                        await onModerate(msg.id, {
                          isCensored: true,
                          censorReason: censorReasonDraft,
                          isRead: true,
                        });
                        setCensorOpenId(null);
                      });
                    }}
                    className="rounded-xl bg-[#FFF1F2] border border-[#9F1239]/25 p-3.5 space-y-2.5"
                  >
                    <label className="block text-xs font-semibold text-[#881337]">
                      Censurer ce message (masque son contenu du mur public)
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={censorReasonDraft}
                      onChange={(e) => setCensorReasonDraft(e.target.value)}
                      placeholder="Motif optionnel (ex : Hors-sujet, propos inappropriés...)"
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white text-sm text-[#11241E] border border-[#9F1239]/25 rounded-xl focus:outline-none focus:border-[#9F1239]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#9F1239] text-white text-xs font-semibold"
                      >
                        Confirmer la censure
                      </button>
                      <button
                        type="button"
                        onClick={() => setCensorOpenId(null)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-[#11241E]"
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
