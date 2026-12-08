import React, { useEffect, useState } from 'react';
import { ManagedCardTone, getCardSurfaceClasses } from '../data/adminBackofficeStore';

export type PreviewCardMode = 'card' | 'workbook' | 'photo';

export interface AdminCardLivePreviewProps {
  mode: PreviewCardMode;
  title: string;
  kicker?: string;
  subtitle?: string;
  metaLine?: string;
  imageSrc?: string;
  tone?: ManagedCardTone;
  ctaLabel?: string;
  isHidden?: boolean;
  onOpenImagePicker: () => void;
  onClearImage?: () => void;
}

export const AdminCardLivePreview: React.FC<AdminCardLivePreviewProps> = ({
  mode,
  title,
  kicker,
  subtitle,
  metaLine,
  imageSrc,
  tone = 'card',
  ctaLabel,
  isHidden = false,
  onOpenImagePicker,
  onClearImage,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  const toneClasses = getCardSurfaceClasses(tone);
  const displayTitle =
    title.trim() ||
    (mode === 'card'
      ? 'Titre de votre carte'
      : mode === 'workbook'
        ? 'Titre de votre création'
        : 'Titre de votre photo');
  const displaySubtitle =
    subtitle?.trim() ||
    (mode === 'card'
      ? 'La description de la carte apparaîtra ici telle que vue sur le site.'
      : mode === 'workbook'
        ? 'Le résumé court de la création apparaîtra sous le titre dans le catalogue.'
        : 'La légende de la photo apparaîtra ici.');

  return (
    <aside
      aria-label="Aperçu en direct sur le site"
      className="rounded-2xl border border-[#163029]/14 bg-[#F4FAF6] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-mono font-semibold text-[#11241E]">Aperçu carte en direct</span>
        <span
          className={`font-mono font-medium ${
            isHidden ? 'text-[#9F1239]' : 'text-[#1E5643]'
          }`}
        >
          {isHidden ? 'Désactivée en public' : 'Visible sur le site'}
        </span>
      </div>

      {/* Live Card Mockup matching Public Card Aesthetic */}
      <div
        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-opacity ${
          toneClasses.surface
        } ${isHidden ? 'opacity-60' : ''}`}
      >
        <div className="space-y-2.5 min-w-0">
          {imageSrc && !imgFailed ? (
            <div className="w-full rounded-xl overflow-hidden bg-[#0F231C]/5 flex items-center justify-center p-1.5">
              <img
                src={imageSrc}
                alt={displayTitle}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-auto h-auto max-w-full max-h-52 object-contain rounded-lg mx-auto block"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenImagePicker}
              className="w-full min-h-[140px] rounded-xl border border-dashed border-[#163029]/25 bg-[#E6F1EA]/70 hover:bg-[#DCECE1] transition-colors flex flex-col items-center justify-center p-4 text-center gap-1"
            >
              <span className="text-xs font-semibold text-[#11241E]">
                {imgFailed ? 'Aperçu image indisponible' : 'Aucune image sélectionnée'}
              </span>
              <span className="text-[11px] text-[#3D5E52]">
                Cliquez pour choisir dans la bibliothèque
              </span>
            </button>
          )}

          {(kicker || metaLine) && (
            <p className={`font-mono text-[11px] font-medium truncate ${toneClasses.kicker}`}>
              {[kicker, metaLine].filter(Boolean).join(' · ')}
            </p>
          )}

          <h4 className="font-display text-base font-semibold text-[#11241E] leading-snug line-clamp-2">
            {displayTitle}
          </h4>

          <p className="text-xs text-[#244237] leading-relaxed line-clamp-3">{displaySubtitle}</p>
        </div>

        {(ctaLabel || mode === 'workbook' || mode === 'photo') && (
          <div className="pt-2 border-t border-[#163029]/10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center min-h-[30px] px-3 rounded-lg bg-[#163029] text-[#F4FAF6] text-[11px] font-semibold whitespace-nowrap">
              {ctaLabel ||
                (mode === 'workbook'
                  ? 'Ouvrir la fiche →'
                  : mode === 'photo'
                    ? 'Agrandir'
                    : 'Ouvrir →')}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenImagePicker}
          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] transition-colors whitespace-nowrap"
        >
          {imageSrc ? 'Changer l’image…' : 'Choisir une image…'}
        </button>
        {imageSrc && onClearImage && (
          <button
            type="button"
            onClick={onClearImage}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#163029]/18 bg-white text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
          >
            Retirer
          </button>
        )}
      </div>
    </aside>
  );
};
