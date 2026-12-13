import React from 'react';
import type { PageId } from '../data/navigationConfig';

export interface LegalPagesViewProps {
  page: 'mentions-legales' | 'confidentialite';
  ownerName: string;
  domain: string;
  location: string;
  retentionDays?: number;
  onNavigatePage: (page: PageId) => void;
}

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  page,
  ownerName,
  domain,
  location,
  retentionDays = 180,
  onNavigatePage,
}) => {
  const isLegal = page === 'mentions-legales';

  return (
    <section
      id={isLegal ? 'site-mentions-legales' : 'site-confidentialite'}
      className="max-w-4xl mx-auto space-y-8 py-4 sm:py-6"
    >
      <header className="atelier-card border border-[#163029]/14 rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs font-semibold text-[#1E5643]">
            {isLegal ? 'Informations légales · LCEN' : 'Protection des données · RGPD'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onNavigatePage(isLegal ? 'confidentialite' : 'mentions-legales')
              }
              className="min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#163029]/15 text-xs font-semibold text-[#0369A1] hover:border-[#0284C7]"
            >
              {isLegal ? 'Politique de confidentialité →' : 'Mentions légales →'}
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('accueil')}
              className="min-h-[36px] px-3 py-1 rounded-xl bg-[#E6F1EA] text-xs font-semibold text-[#122922] hover:bg-[#D5E7DB]"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#11241E]">
          {isLegal ? 'Mentions légales' : 'Politique de confidentialité'}
        </h1>
        <p className="text-sm sm:text-base text-[#244237] leading-relaxed max-w-[68ch]">
          {isLegal
            ? `Informations éditoriales relatives au site personnel non marchand « ${ownerName} » (${domain || 'atelier numérique'}).`
            : 'Transparence sur les données collectées via la messagerie, la boîte à idées et les lecteurs externes.'}
        </p>
      </header>

      {isLegal ? (
        <div className="space-y-5">
          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              1. Éditeur du site
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Site personnel édité à titre non professionnel et non commercial par{' '}
              <strong>{ownerName}</strong>, situé en {location || 'Bretagne (France)'}.
            </p>
            <p className="text-sm text-[#244237] leading-relaxed">
              Conformément à l’article 6-III-2 de la loi n° 2004-575 du 21 juin 2004 pour la
              confiance dans l’économie numérique (LCEN), vous pouvez contacter l’éditeur à tout
              moment via le{' '}
              <button
                type="button"
                onClick={() => onNavigatePage('contact')}
                className="font-semibold text-[#0369A1] underline"
              >
                formulaire de messagerie du site
              </button>
              .
            </p>
          </article>

          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              2. Hébergement &amp; infrastructure
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Ce site applicatif est servi par un serveur Node.js/Express hébergé sur
              infrastructure cloud sécurisée avec stockage persistant des configurations et médias
              téléversés. Les coordonnées complètes de l’hébergeur peuvent être communiquées
              directement sur demande via la page Contact.
            </p>
          </article>

          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              3. Propriété intellectuelle &amp; licences libres
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Les textes originaux, photographies d’atelier, créations audio/visuelles et modèles 3D
              personnels présentés sur ce site restent la propriété de leur auteur sauf mention
              contraire (projets et outils open source cités sous leurs licences respectives).
              Toute réutilisation commerciale sans accord préalable est interdite.
            </p>
          </article>

          <article className="atelier-sage-panel border border-[#1E5643]/20 rounded-3xl p-6 space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#11241E]">
              4. Responsabilité &amp; liens externes
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Les liens vers des ressources tierces (documentation open source, chaînes YouTube ou
              pistes Suno) sont fournis à titre informatif et ne chargent aucun contenu tiers sans
              action volontaire du visiteur.
            </p>
          </article>
        </div>
      ) : (
        <div className="space-y-5">
          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              1. Données collectées &amp; finalités
            </h2>
            <ul className="space-y-2 text-sm text-[#244237] leading-relaxed list-disc pl-5">
              <li>
                <strong>Messagerie de contact :</strong> prénom ou pseudo, sujet, contenu du
                message et adresse e-mail <em>facultative</em>. Ces données servent uniquement à
                recevoir votre message, vous répondre en privé et, si vous cochez explicitement
                l’option correspondante, publier votre commentaire (sans votre e-mail) après
                modération.
              </li>
              <li>
                <strong>Boîte à idées :</strong> compteurs de votes anonymes agrégés et notes
                partagées côté serveur sans collecte d’adresse IP ni profilage publicitaire.
              </li>
              <li>
                <strong>Aucun traceur publicitaire :</strong> ce site n’utilise ni Google
                Analytics, ni pixel de suivi, ni cookie publicitaire. Les polices de caractères
                sont hébergées localement sur le serveur du site.
              </li>
            </ul>
          </article>

          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              2. Sécurité &amp; durée de conservation
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Les messages envoyés via le formulaire sont chiffrés au repos sur le serveur
              (AES-256-GCM). Les adresses e-mail facultatives associées aux messages lus sont
              automatiquement purgées au bout de <strong>90 jours</strong>, et les messages privés
              non archivés sont supprimés automatiquement au-delà de{' '}
              <strong>{retentionDays} jours</strong>.
            </p>
          </article>

          <article className="atelier-card border border-[#163029]/12 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              3. Lecteurs externes (YouTube &amp; Suno)
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Aucun lecteur vidéo ou audio tiers n’est chargé à l’ouverture du site. Les vidéos
              YouTube utilisent le domaine sans cookies (<code className="font-mono text-xs">youtube-nocookie.com</code>)
              et ni YouTube ni Suno ne sont chargés tant que vous n’avez pas cliqué volontairement
              sur le bouton de chargement du lecteur externe.
            </p>
          </article>

          <article className="atelier-sage-panel border border-[#1E5643]/20 rounded-3xl p-6 space-y-2.5">
            <h2 className="font-display text-xl font-semibold text-[#11241E]">
              4. Vos droits (accès, rectification, suppression)
            </h2>
            <p className="text-sm text-[#244237] leading-relaxed">
              Conformément au RGPD, vous disposez d’un droit d’accès, de rectification, de retrait
              de consentement et de suppression des données vous concernant. Vous pouvez exercer ces
              droits à tout moment depuis la{' '}
              <button
                type="button"
                onClick={() => onNavigatePage('contact')}
                className="font-semibold text-[#0369A1] underline"
              >
                page Contact
              </button>
              .
            </p>
          </article>
        </div>
      )}
    </section>
  );
};
