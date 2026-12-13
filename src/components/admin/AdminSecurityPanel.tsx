import React, { useState } from 'react';
import type { AdminAuthSource } from '../../types';

interface AdminSecurityPanelProps {
  adminAuthSource: AdminAuthSource;
  onChangePin: (nextPasscode: string) => Promise<{ ok: boolean; error?: string }>;
  onExportJson: () => { omittedLocalMedia: number } | void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
  onFlashStatus: (msg: string) => void;
  onFlashError: (msg: string) => void;
}

export const AdminSecurityPanel: React.FC<AdminSecurityPanelProps> = ({
  adminAuthSource,
  onChangePin,
  onExportJson,
  onImportJson,
  onResetAll,
  onFlashStatus,
  onFlashError,
}) => {
  const [newPinDraft, setNewPinDraft] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = newPinDraft.trim();
            if (clean.length < 12) {
              onFlashError('Le code d’accès doit contenir au moins 12 caractères.');
              return;
            }
            const res = await onChangePin(clean);
            if (res.ok) {
              setNewPinDraft('');
              onFlashStatus('Code d’accès mis à jour sur le serveur');
            } else {
              onFlashError(res.error || 'Impossible de modifier le code d’accès.');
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
                Modifiez le code secret vérifié côté serveur (12 caractères minimum) pour ouvrir ce
                backoffice et modérer la messagerie.
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  minLength={12}
                  value={newPinDraft}
                  onChange={(e) => setNewPinDraft(e.target.value)}
                  placeholder="Nouveau code (12+ car.)"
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
            Exporte toute la configuration (pages, textes, cartes, créations, photos, playlists,
            liens, catalogue 3D, outils et références). Note : les fichiers importés localement
            depuis votre disque restent stockés dans le navigateur et ne sont pas embarqués dans le
            JSON.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                const res = onExportJson();
                if (res && res.omittedLocalMedia > 0) {
                  onFlashStatus(
                    `Sauvegarde JSON téléchargée (${res.omittedLocalMedia} média(s) locaux exclus du fichier)`
                  );
                } else {
                  onFlashStatus('Sauvegarde JSON complète téléchargée');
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
                      onFlashStatus('Sauvegarde JSON importée avec succès');
                    } else {
                      onFlashError('Fichier JSON invalide ou incompatible');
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
                      onFlashStatus('Configuration restaurée aux valeurs d’origine');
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
    </div>
  );
};
