import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AI_REINTEGRATION_META_PROMPT,
  AUDIT_CHAPTERS,
  AuditGenerationContext,
  generateSiteAuditMarkdown,
} from '../data/siteAuditMarkdown';

const AUDIT_STORAGE_KEY = 'gm-atelier-audit-md-v1';

interface AuditWorkspacePanelProps {
  context: AuditGenerationContext;
  onFlashStatus: (message: string) => void;
}

type AuditViewMode = 'edit' | 'preview' | 'prompt';

const copyTextSafely = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when iframe blocks Clipboard API
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
};

const renderInlineTokens = (line: string): React.ReactNode[] => {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#11241E]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-[#E2EFE6] font-mono text-[12px] text-[#11241E]"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if ((raw.startsWith('_') && raw.endsWith('_')) || (raw.startsWith('*') && raw.endsWith('*'))) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic text-[#3D5E52]">
          {raw.slice(1, -1)}
        </em>
      );
    } else {
      tokens.push(raw);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }
  return tokens;
};

interface MarkdownPreviewProps {
  markdown: string;
}

const SafeMarkdownPreview: React.FC<MarkdownPreviewProps> = ({ markdown }) => {
  const blocks = useMemo(() => {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const nodes: React.ReactNode[] = [];
    let i = 0;
    let key = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      if (trimmed === '---') {
        nodes.push(<hr key={`hr-${key++}`} className="border-[#163029]/12 my-4" />);
        i += 1;
        continue;
      }

      if (trimmed.startsWith('```')) {
        const codeLines: string[] = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1;
        nodes.push(
          <pre
            key={`pre-${key++}`}
            className="p-4 rounded-2xl bg-[#142822] text-[#E6F4EC] font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        continue;
      }

      if (trimmed.startsWith('# ')) {
        nodes.push(
          <h3
            key={`h1-${key++}`}
            className="font-display text-2xl sm:text-3xl font-semibold text-[#11241E] pt-1"
          >
            {renderInlineTokens(trimmed.slice(2))}
          </h3>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('## ')) {
        const titleText = trimmed.slice(3);
        const chapterMatch = AUDIT_CHAPTERS.find((c) => c.headingMarker === trimmed);
        nodes.push(
          <h4
            key={`h2-${key++}`}
            id={chapterMatch ? `audit-preview-${chapterMatch.id}` : undefined}
            className="font-display text-xl font-semibold text-[#11241E] pt-4 pb-1.5 border-b border-[#163029]/12 scroll-mt-24"
          >
            {renderInlineTokens(titleText)}
          </h4>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('### ')) {
        nodes.push(
          <h5
            key={`h3-${key++}`}
            className="font-display text-base sm:text-lg font-semibold text-[#1E5643] pt-2"
          >
            {renderInlineTokens(trimmed.slice(4))}
          </h5>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('#### ')) {
        nodes.push(
          <h6
            key={`h4-${key++}`}
            className="font-mono text-xs font-semibold text-[#8A562C] pt-2"
          >
            {renderInlineTokens(trimmed.slice(5))}
          </h6>
        );
        i += 1;
        continue;
      }

      // Markdown table
      if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
        const headerCells = trimmed
          .slice(1, trimmed.endsWith('|') ? -1 : undefined)
          .split('|')
          .map((c) => c.trim());
        i += 2; // skip header & separator
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          const rowRaw = lines[i].trim();
          rows.push(
            rowRaw
              .slice(1, rowRaw.endsWith('|') ? -1 : undefined)
              .split('|')
              .map((c) => c.trim())
          );
          i += 1;
        }
        nodes.push(
          <div
            key={`tbl-${key++}`}
            className="overflow-x-auto rounded-2xl border border-[#163029]/12 bg-white/80"
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#E2EFE6]/80 border-b border-[#163029]/12">
                  {headerCells.map((cell, ci) => (
                    <th key={ci} className="px-3 py-2 font-semibold text-[#11241E]">
                      {renderInlineTokens(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr
                    key={ri}
                    className="border-b last:border-b-0 border-[#163029]/10 align-top"
                  >
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 text-[#244237] leading-relaxed">
                        {renderInlineTokens(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Blockquote (highlight MA CORRECTION lines cleanly)
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        const combined = quoteLines.join(' ');
        const isCorrectionSlot = combined.includes('[MA CORRECTION');
        nodes.push(
          <div
            key={`bq-${key++}`}
            className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed border ${
              isCorrectionSlot
                ? 'bg-[#F6ECE0] border-[#B47846]/35 text-[#5A391E] font-mono text-xs'
                : 'bg-[#E8F3EC] border-[#1E5643]/20 text-[#1F3A30]'
            }`}
          >
            {quoteLines.map((ql, qi) => (
              <p key={qi}>{renderInlineTokens(ql)}</p>
            ))}
          </div>
        );
        continue;
      }

      // Bullet / checklist / numbered list items
      if (/^([-*]|\d+\.)\s/.test(trimmed)) {
        const listItems: { text: string; checked?: boolean; indent: boolean }[] = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          if (/^([-*]|\d+\.)\s/.test(curTrim)) {
            const indent = cur.startsWith('  ');
            const body = curTrim.replace(/^([-*]|\d+\.)\s+/, '');
            if (body.startsWith('[x] ') || body.startsWith('[X] ')) {
              listItems.push({ text: body.slice(4), checked: true, indent });
            } else if (body.startsWith('[ ] ')) {
              listItems.push({ text: body.slice(4), checked: false, indent });
            } else {
              listItems.push({ text: body, indent });
            }
            i += 1;
          } else {
            break;
          }
        }
        nodes.push(
          <ul key={`ul-${key++}`} className="space-y-1.5 text-sm text-[#244237]">
            {listItems.map((item, li) => (
              <li
                key={li}
                className={`flex items-start gap-2 leading-relaxed ${item.indent ? 'pl-5 text-xs sm:text-sm text-[#3D5E52]' : ''}`}
              >
                {item.checked !== undefined ? (
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded border text-[10px] font-bold shrink-0 ${
                      item.checked
                        ? 'bg-[#1E5643] border-[#1E5643] text-white'
                        : 'bg-white border-[#163029]/30 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                ) : (
                  <span aria-hidden="true" className="text-[#8A562C] font-bold shrink-0">
                    ·
                  </span>
                )}
                <span>{renderInlineTokens(item.text)}</span>
              </li>
            ))}
          </ul>
        );
        continue;
      }

      // Regular paragraph
      nodes.push(
        <p key={`p-${key++}`} className="text-sm text-[#244237] leading-[1.72] max-w-[72ch]">
          {renderInlineTokens(trimmed)}
        </p>
      );
      i += 1;
    }

    return nodes;
  }, [markdown]);

  return <div className="space-y-3">{blocks}</div>;
};

export const AuditWorkspacePanel: React.FC<AuditWorkspacePanelProps> = ({
  context,
  onFlashStatus,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [viewMode, setViewMode] = useState<AuditViewMode>('edit');
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const [markdownDraft, setMarkdownDraft] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(AUDIT_STORAGE_KEY);
      if (saved && saved.trim().length > 100) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return generateSiteAuditMarkdown(context);
  });

  const [isCustomized, setIsCustomized] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(AUDIT_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(AUDIT_STORAGE_KEY, markdownDraft);
      window.dispatchEvent(new CustomEvent('gm-atelier-local-change', { detail: { key: AUDIT_STORAGE_KEY } }));
    } catch {
      // Ignore storage quota errors
    }
  }, [markdownDraft]);

  useEffect(() => {
    const onSync = () => {
      try {
        const saved = window.localStorage.getItem(AUDIT_STORAGE_KEY);
        if (saved && saved.trim().length > 100) {
          setMarkdownDraft(saved);
          setIsCustomized(true);
        } else {
          setMarkdownDraft(generateSiteAuditMarkdown(context));
          setIsCustomized(false);
        }
      } catch {
        // Ignore storage error
      }
    };
    window.addEventListener('gm-atelier-storage-sync', onSync);
    return () => window.removeEventListener('gm-atelier-storage-sync', onSync);
  }, [context]);

  const stats = useMemo(() => {
    const lines = markdownDraft.split('\n').length;
    const corrections = (markdownDraft.match(/\[MA CORRECTION\s*:\s*[^\]]+\]/g) || []).filter(
      (m) => !/\[MA CORRECTION\s*:\s*\]/.test(m)
    ).length;
    return {
      lines,
      chars: markdownDraft.length,
      corrections,
    };
  }, [markdownDraft]);

  const handleDownloadMd = () => {
    const blob = new Blob([markdownDraft], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-site-gm-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onFlashStatus('Fichier audit-site-gm.md téléchargé');
  };

  const handleCopyFullWithPrompt = async () => {
    const alreadyHasPrompt = markdownDraft.includes('RÈGLES STRICTES DE LECTURE ET D’EXÉCUTION');
    const payload = alreadyHasPrompt
      ? markdownDraft
      : `${AI_REINTEGRATION_META_PROMPT}\n\n---\n\n${markdownDraft}`;
    const ok = await copyTextSafely(payload);
    onFlashStatus(
      ok
        ? 'Audit + Prompt IA copiés, prêts à coller'
        : 'Copie bloquée par le navigateur : téléchargez le .md'
    );
  };

  const handleCopyPromptOnly = async () => {
    const ok = await copyTextSafely(AI_REINTEGRATION_META_PROMPT);
    onFlashStatus(
      ok
        ? 'Prompt IA seul copié dans le presse-papiers'
        : 'Copie bloquée par le navigateur'
    );
  };

  const handleJumpToChapter = (chapterId: string, headingMarker: string) => {
    if (viewMode === 'preview') {
      const target = document.getElementById(`audit-preview-${chapterId}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    setViewMode('edit');
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const idx = markdownDraft.indexOf(headingMarker);
      if (idx < 0) return;
      el.focus();
      el.setSelectionRange(idx, idx + headingMarker.length);
      const linesBefore = markdownDraft.slice(0, idx).split('\n').length;
      const approxLineHeight = 20;
      el.scrollTop = Math.max(0, (linesBefore - 3) * approxLineHeight);
    });
  };

  const handleRegenerateFromLiveSite = () => {
    const fresh = generateSiteAuditMarkdown({
      ...context,
      generatedAt: new Date().toISOString(),
    });
    setMarkdownDraft(fresh);
    setIsCustomized(false);
    setConfirmRegenerate(false);
    onFlashStatus('Audit régénéré avec les données actuelles du site');
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Intro & Primary Action Bar */}
      <div className="atelier-card border border-[#163029]/12 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="font-mono text-xs font-semibold text-[#8A562C]">
              Audit complet · Charte · Idées · Prompt IA
            </p>
            <h3 className="font-display text-2xl font-semibold text-[#11241E]">
              Votre fichier maître modifiable &amp; réintégrable dans une IA
            </h3>
            <p className="text-xs sm:text-sm text-[#2F4E42] leading-relaxed">
              Annotez vos choix avec <code className="font-mono text-xs">[x]</code> ou{' '}
              <code className="font-mono text-xs">&gt; [MA CORRECTION : ...]</code>, téléchargez le{' '}
              <code className="font-mono text-xs">.md</code> pour l’éditer chez vous, puis copiez le
              tout avec le prompt intégré pour demander à une IA d’appliquer exactement vos
              arbitrages.
            </p>
          </div>

          <div className="text-xs font-mono text-[#3D5E52] flex flex-wrap items-center gap-2 shrink-0">
            <span className="tabular-nums">{stats.lines} lignes</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{stats.corrections} correction(s) saisie(s)</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#1E5643]">
              {isCustomized ? 'Enregistré localement' : 'Synchronisé'}
            </span>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#163029]/10">
          <button
            type="button"
            onClick={handleDownloadMd}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] transition-colors whitespace-nowrap"
          >
            Télécharger (.md)
          </button>

          <button
            type="button"
            onClick={handleCopyFullWithPrompt}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
          >
            Copier avec prompt IA
          </button>

          <label className="min-h-[42px] px-4 py-2 rounded-xl bg-white/90 border border-[#163029]/18 text-xs font-semibold text-[#11241E] hover:bg-white cursor-pointer inline-flex items-center whitespace-nowrap">
            <span>Importer un .md modifié</span>
            <input
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const text = String(reader.result || '');
                  if (text.trim().length > 0) {
                    setMarkdownDraft(text);
                    setIsCustomized(true);
                    onFlashStatus(`Fichier ${file.name} importé dans l’éditeur`);
                  }
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
          </label>

          {!confirmRegenerate ? (
            <button
              type="button"
              onClick={() => setConfirmRegenerate(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl atelier-wood border border-[#B47846]/35 text-xs font-semibold text-[#23170E] hover:border-[#8A562C] transition-colors whitespace-nowrap"
            >
              Régénérer depuis le site
            </button>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFF1F2] border border-[#9F1239]/30">
              <span className="text-xs font-medium text-[#881337]">
                Écraser vos annotations locales ?
              </span>
              <button
                type="button"
                onClick={handleRegenerateFromLiveSite}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#9F1239] text-white text-xs font-semibold whitespace-nowrap"
              >
                Oui, régénérer
              </button>
              <button
                type="button"
                onClick={() => setConfirmRegenerate(false)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white text-xs font-semibold text-[#11241E] whitespace-nowrap"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mode Switch + 8-Chapter Quick Jump */}
      <div className="atelier-sage-panel border border-[#1E5643]/20 rounded-2xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Mode d’affichage de l’audit"
          className="inline-flex items-center gap-1.5 bg-white/75 p-1 rounded-xl border border-[#163029]/12 self-start"
        >
          {(
            [
              { id: 'edit', label: 'Éditer (.md)' },
              { id: 'preview', label: 'Aperçu lisible' },
              { id: 'prompt', label: 'Prompt IA seul' },
            ] as { id: AuditViewMode; label: string }[]
          ).map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setViewMode(mode.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#163029] text-[#F4FAF6]'
                    : 'text-[#2E4D41] hover:text-[#11241E]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {viewMode !== 'prompt' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {AUDIT_CHAPTERS.map((chap) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => handleJumpToChapter(chap.id, chap.headingMarker)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/80 border border-[#163029]/12 text-[11px] font-medium text-[#1F3A30] hover:border-[#0284C7]/60 hover:text-[#0369A1] transition-colors whitespace-nowrap"
              >
                {chap.shortLabel}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Workspace Area */}
      {viewMode === 'edit' && (
        <div className="atelier-card border border-[#163029]/15 rounded-3xl p-4 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#3D5E52]">
            <label htmlFor="audit-markdown-editor" className="font-semibold text-[#11241E]">
              Éditeur Markdown direct (sauvegarde automatique locale)
            </label>
            <span>Nom du fichier d’export : AUDIT_ET_CAHIER_DES_CHARGES_SITE.md</span>
          </div>
          <textarea
            id="audit-markdown-editor"
            ref={textareaRef}
            value={markdownDraft}
            onChange={(e) => {
              setMarkdownDraft(e.target.value);
              setIsCustomized(true);
            }}
            spellCheck={false}
            rows={26}
            className="w-full p-4 rounded-2xl bg-[#FCFDFC] border border-[#163029]/18 font-mono text-xs sm:text-[13px] leading-[1.65] text-[#11241E] focus:outline-none focus:border-[#0284C7] resize-y"
          />
        </div>
      )}

      {viewMode === 'preview' && (
        <div className="atelier-card border border-[#163029]/15 rounded-3xl p-5 sm:p-8">
          <SafeMarkdownPreview markdown={markdownDraft} />
        </div>
      )}

      {viewMode === 'prompt' && (
        <div className="atelier-sky border border-[#0284C7]/24 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-xs font-semibold text-[#0369A1]">
                Consigne de réintégration universelle
              </p>
              <h4 className="font-display text-xl font-semibold text-[#11241E]">
                Prompt IA à coller avant votre fichier Markdown annoté
              </h4>
            </div>
            <button
              type="button"
              onClick={handleCopyPromptOnly}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] whitespace-nowrap shrink-0"
            >
              Copier ce prompt seul
            </button>
          </div>
          <pre className="p-4 sm:p-5 rounded-2xl bg-[#142822] text-[#E6F4EC] font-mono text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap overflow-x-auto">
            <code>{AI_REINTEGRATION_META_PROMPT}</code>
          </pre>
          <p className="text-xs text-[#244237] leading-relaxed">
            Astuce : le bouton <strong>Copier avec prompt IA</strong> ci-dessus copie directement ce
            prompt suivi de votre document complet — il vous suffit alors de le coller dans l’IA de
            votre choix ou de joindre votre fichier <code className="font-mono">.md</code> téléchargé.
          </p>
        </div>
      )}
    </div>
  );
};
