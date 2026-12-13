# G. M. — Atelier numérique (`gmacquart.fr`)

Application web React + Express dédiée à un atelier numérique personnel : bricolage, réemploi de vieux PC sous Linux (« PC zombis »), modélisme ferroviaire HO, impression 3D avec visionneuse WebGL, cuisine, philosophie buissonnière, médiathèque Suno/YouTube et back-office complet.

## Prérequis

- **Node.js 22+** et **npm**

## Installation et lancement en local

```bash
npm ci
cp .env.example .env
npm run dev
```

Le serveur Express + Vite démarre sur `http://localhost:3000`.

### Scripts disponibles

- `npm run dev` : démarre Express avec Vite en mode middleware de développement (`tsx server.ts`).
- `npm run lint` : exécute la vérification TypeScript stricte (`tsc --noEmit`).
- `npm test` : lance la suite de tests unitaires Node (`node --test tests/*.test.ts`).
- `npm run build` : vérifie les types TypeScript puis génère le bundle front dans `dist/`.
- `npm start` : démarre le serveur de production (`node server.ts`, nécessite `dist/` et `ADMIN_PASSCODE`).

## Variables d’environnement

Voir `.env.example` :

| Variable | Rôle | Production |
| --- | --- | --- |
| `PORT` | Port HTTP d’écoute (défaut `3000`) | Optionnel |
| `APP_URL` | URL publique du site | Recommandé |
| `ADMIN_PASSCODE` | Mot de passe du back-office `/admin` (**12 caractères min.**) | **Obligatoire** |
| `SESSION_SECRET` | Secret HMAC pour signer les jetons admin | Recommandé |
| `MESSAGE_ENCRYPTION_KEY` | Clé AES-256-GCM (64 hex ou phrase) chiffrant `messages.json` | Recommandé |
| `MESSAGE_RETENTION_DAYS` | Durée de conservation des messages privés non épinglés (défaut `180`) | Optionnel |
| `DATA_DIR` | Répertoire persistant des données et médias envoyés | Recommandé |

## Persistance en production (hébergement & disques éphémères)

Par défaut, l’application écrit dans `/data/` :
- `site-state.json` (verrouillage optimiste par numéro de version + sauvegardes datées tournantes dans `data/backups/`)
- `messages.json` (chiffré au repos en AES-256-GCM avec purge automatique des e-mails après 90 jours et des messages privés après 180 jours)
- `message-tags.json`, `admin-auth.json`, `ideabox-state.json`
- `uploads/` (images, audio, vidéo, modèles 3D `.3mf`/`.stl`/`.glb`/`.obj`/`.ply`)

Sur un hébergement à système de fichiers éphémère (conteneurs PaaS sans disque local durable), **montez un volume persistant et définissez `DATA_DIR`** sur ce point de montage afin d’éviter toute perte de données ou de médias au redémarrage.

## Structure du projet

- `server.ts` : point d’entrée Express, en-têtes de sécurité (`helmet` + CSP stricte) et service SPA.
- `server/` : modules serveur (`security.ts`, `storage.ts`, `middleware.ts`) et routeurs par domaine (`routes/`).
- `src/` : application React + Tailwind CSS, librairie média, visionneuse 3D Three.js chargée à la demande et back-office `/admin`.
- `tests/` : tests unitaires natifs (`node:test`).
