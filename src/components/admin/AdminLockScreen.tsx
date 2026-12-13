import React, { useState } from 'react';
import type { AdminAuthSource } from '../../types';

interface AdminLockScreenProps {
  adminAuthSource: AdminAuthSource;
  onUnlock: (passcodeAttempt: string) => Promise<{ ok: boolean; error?: string }>;
  onClaim: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
}

export const AdminLockScreen: React.FC<AdminLockScreenProps> = ({
  adminAuthSource,
  onUnlock,
  onClaim,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [claimConfirmInput, setClaimConfirmInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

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
              ? 'Choisissez un mot de passe robuste (12 caractères minimum) pour protéger la messagerie, la modération des commentaires et la configuration complète du site.'
              : 'Saisissez votre code d’accès pour modérer la messagerie interne, paramétrer les pages publiques, gérer les cartes, objets 3D, playlists et liens.'}
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = pinInput.trim();
            if (isFirstRunClaim) {
              if (clean.length < 12) {
                setPinError('Choisissez un code d’accès d’au moins 12 caractères.');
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
              {isFirstRunClaim ? 'Nouveau code d’accès (12+ car.)' : 'Code d’accès administrateur'}
            </label>
            <input
              id="admin-pin-input"
              type="password"
              autoComplete={isFirstRunClaim ? 'new-password' : 'current-password'}
              minLength={isFirstRunClaim ? 12 : undefined}
              required
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder="••••••••••••"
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
                minLength={12}
                required
                value={claimConfirmInput}
                onChange={(e) => {
                  setClaimConfirmInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                placeholder="••••••••••••"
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
};
