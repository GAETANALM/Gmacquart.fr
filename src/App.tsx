import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminAuthSource,
  GalleryCategory,
  GalleryPhotoItem,
  MediaTrack,
  PersonalDossier,
  SiteContentConfig,
  WorkbookItem,
} from './types';
import { PersonalSitePreview } from './components/PersonalSitePreview';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { MultimediaDock } from './components/MultimediaDock';
import { GlobalSiteSearch } from './components/GlobalSiteSearch';
import {
  INITIAL_MEDIA_TRACKS,
  INITIAL_SITE_CONFIG,
  INITIAL_WORKBOOK_ITEMS,
} from './data/siteStudioDefaults';
import {
  UnifiedPlaylist,
  UnifiedPlaylistTrack,
  buildInitialUnifiedPlaylists,
  mergeStoredPlaylistsWithDefaults,
} from './data/playlistLibrary';
import {
  ADMIN_SETTINGS_STORAGE_KEY,
  AdminSiteSettings,
  INITIAL_ADMIN_SITE_SETTINGS,
  PublicPageId,
  loadAdminSiteSettings,
  sanitizeEmbedUrl,
  sanitizeExternalUrl,
  sanitizeImageSrc,
} from './data/adminBackofficeStore';
import { clearLocal3DFiles } from './utils/model3dStorage';
import {
  IDB_MEDIA_PREFIX,
  clearLocalMediaBlobs,
  deleteLocalMediaBlob,
  listLocalMediaKeys,
  loadLocalMediaBlobUrl,
  optimizeLocalImageFile,
  revokeBlobUrlSafe,
  saveLocalMediaBlob,
} from './utils/localMediaStorage';
import { uploadAdminMediaFile } from './utils/serverMediaUpload';
import logoGmUrl from './assets/images/logo_gm.webp';
import atelierPcZombisUrl from './assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import atelierTrainsHoUrl from './assets/images/atelier_trains_ho_bois_1796385554087.webp';
import atelierMultimediaDroneUrl from './assets/images/atelier_multimedia_drone_1796466111694.webp';
import couteauSuisseUrl from './assets/images/couteau_suisse_polyvalent_1796237195632.webp';
import tourZombieUrl from './assets/images/tour_zombie_composants_linux_1796238337850.webp';
import cerveauAssistantUrl from './assets/images/cerveau_cybernetique_assistant_1796238336723.webp';
import cuisinePhiloUrl from './assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import cabinetPhiloEtabliUrl from './assets/images/cabinet_philo_etabli_1796489939235.webp';
import creationMediaStudioUrl from './assets/images/creation_media_studio_1796494108882.webp';

const PRIMARY_PHOTO_SRC = '/assets/aistudio/WhatsApp_Image_2026-12-02_at_18.17.18_2d68689c.webp';
const SECONDARY_PHOTO_SRC = couteauSuisseUrl;
const BRAND_LOGO_SRC = logoGmUrl;

const PERSONAL_DOSSIER: PersonalDossier = {
  fullName: 'G. M.',
  publicRole: 'Curieux, bricoleur & faiseur de zombis',
  domain: 'gmacquat.fr',
  location: 'Bretagne (entre Rennes et Saint-Malo)',
  mobility: '',
  headline: 'Polyvalent par nature, adepte du système D et faiseur de zombis',
  subheadline:
    'Ici, pas de CV ni rien à vendre : juste un atelier numérique pour raconter qui je suis, pourquoi je refuse de rester enfermé dans une seule case et comment je redonne vie au bois, aux fils comme aux vieux PC — tout en prenant le temps de cuisiner et de philosopher à feu doux.',
  whoIAm:
    'Mon trait principal ? La polyvalence — ou, dit plus honnêtement, une incapacité chronique à rester concentré sur un seul sujet quand il y a autant de choses passionnantes à démonter, comprendre et assembler.\n\nJe passe volontiers du bois à la couture, d’un terminal Linux à un chantier de pose, ou d’un train miniature à un drone. Ce qui m’amuse par-dessus tout, c’est de « faire des zombis » : récupérer un vieux PC que tout le monde croyait bon pour l’autopsie, lui greffer un système libre léger et le voir revenir hanter le réseau avec une deuxième vie parfaitement digne.\n\nJ’ai aussi un faible assumé pour la philosophie — même si je n’en ai jamais fait à l’école, et ça reste un vrai regret. Heureusement, personne ne vérifie le diplôme quand on se pose de grandes questions existentielles : ça ouvre l’esprit, ça aide à relativiser quand un logiciel plante à 17h55, et ça donne un vernis presque métaphysique au bricolage. Entre le bateau de Thésée et un vieux PC dont j’ai changé la RAM, le disque et l’OS… est-ce encore la même machine, ou juste une façon têtue de négocier avec l’obsolescence ?\n\nEt puis il y a la cuisine et la gastronomie — qui sont au fond de la philosophie appliquée à feu doux. Épicure l’avait déjà compris : le vrai goût du bonheur tient souvent dans des produits simples, quelques herbes du jardin et de la patience. Cuisiner oblige à observer, sentir, goûter et rectifier sans orgueil, exactement comme à l’atelier quand on règle un mécanisme, sauf qu’à la fin la réflexion se partage autour d’une bonne table.',
  whatMotivatesMe:
    'Je crois au bon sens du réemploi, à la culture open source et à la sobriété budgétaire : pas besoin d’une machine de guerre neuve quand un peu d’ingéniosité, de réflexion et de système D suffisent. J’aime savoir comment les choses fonctionnent sous le capot — dans un ordinateur comme dans une marmite ou nos façons de penser — et garder les pieds autant dans le réel (l’atelier, la cuisine, le jardin, le terrain) que dans les idées.',
  approachPillars: [
    'Culture open source',
    'Philosophie buissonnière',
    'Cuisine & gastronomie',
    'Sobriété & « zombis »',
    'Système D & humour sec',
  ],
  motivationsList: [
    'Faire des zombis : redonner vie à du matériel ancien ou condamné (Thésée aurait approuvé, avec un tournevis).',
    'Philosopher en autodidacte : rattraper avec curiosité l’absence de cours de philo à l’école, pour garder l’esprit ouvert et prendre de la hauteur.',
    'Ne jamais m’enfermer dans une routine : alterner écrans, outils, cuisine, lectures, grand air et bricolage.',
    'Comprendre par la pratique : tester, goûter, casser parfois, réparer souvent, et en rire quand la logique de la machine défie la mienne.',
  ],
  poles: [
    {
      index: 'Intellectuel & Philosophie',
      title: 'Philosophie buissonnière, esprit critique & sciences humaines',
      summary:
        'Rattraper en autodidacte l’absence de philosophie à l’école, relier la pensée aux gestes concrets de l’établi et cultiver un doute curieux face aux certitudes toutes faites.',
      imageSrc: cabinetPhiloEtabliUrl,
      imageAlt:
        'Carnet de philosophie ouvert, stylo plume, boussole et livres sur un établi en chêne devant une fenêtre bretonne',
      themeTone: 'sage',
      items: [
        {
          label: 'Philosophie en autodidacte',
          details:
            'Épicure sur le goût du simple, Montaigne sur l’art d’essayer et le bateau de Thésée face aux vieux PC réparés : lire sans diplôme pour penser calmement le réel.',
        },
        {
          label: 'Esprit critique & méthode',
          details:
            'Vérifier avant de relayer, distinguer un fait d’une opinion et repérer nos biais cognitifs plutôt que d’avaler un slogan tout prêt.',
        },
        {
          label: 'Vulgarisation & sciences humaines',
          details:
            'Histoire des techniques, sociologie du quotidien, psychologie, essais et conférences rigoureuses qui ouvrent l’horizon sans jamais imposer de dogme.',
        },
        {
          label: 'Sobriété & éthique du réemploi',
          details:
            'Réparer plutôt que jeter, préférer les outils libres et durables au neuf jetable : traduire concrètement ses idées dans les objets qui nous entourent.',
        },
      ],
    },
    {
      index: 'Bricolage, Couture, Modélisme & Jardinage',
      title: 'Bois, trains HO, couture mécanique, 3D & jardin',
      summary:
        'Tout ce qui se façonne avec les mains, de la méthode et de la patience : du chêne au tissu, du 1:87 à la pièce de réparation en CAO et jusqu’à la pleine terre.',
      imageSrc: atelierTrainsHoUrl,
      imageAlt:
        'Réseau ferroviaire miniature HO 1:87 monté sur plateau de menuiserie en chêne avec servomoteurs et outillage',
      themeTone: 'wood',
      items: [
        {
          label: 'Menuiserie & bricolage du quotidien',
          details:
            'Bases de charpente, cadres rigides en chêne ou contreplaqué de récupération, ajustages propres à l’équerre et entretien concret de la maison.',
        },
        {
          label: 'Modélisme ferroviaire HO (1:87)',
          details:
            'Réseau modulaire démontable sur plateau bois, voie ballastée, câblage proprement repéré sous table et aiguillages lents sur micro-servomoteurs.',
        },
        {
          label: 'Couture mécanique & patronage Seamly2D',
          details:
            'Patronage paramétrique dessiné sur mesure (trousses, tabliers, housses d’outils) puis assemblé sur une machine mécanique tout en engrenages.',
        },
        {
          label: 'CAO FreeCAD, impression 3D utile & jardinage',
          details:
            'Pièces de sauvetage modélisées au pied à coulisse pour éviter la déchetterie, et carré d’herbes aromatiques cultivé en pleine terre au fil des saisons.',
        },
      ],
    },
    {
      index: 'Informatique, Tech & IA',
      title: 'PC « zombis », Linux, réseaux & IA locale',
      summary:
        'Réanimer du matériel ancien sans usine à gaz, automatiser l’utile et tester l’IA hors ligne sur petite config.',
      imageSrc: atelierPcZombisUrl,
      imageAlt:
        'Vieille tour PC ouverte sur un établi en bois avec câbles verts et bleu ciel, terminal Linux sur moniteur',
      themeTone: 'forest',
      items: [
        {
          label: 'Systèmes libres & réemploi',
          details:
            'Linux (Debian), Windows, virtualisation, Docker, stockage mixte et affichage dynamique sur matériel sobre ou ressuscité.',
        },
        {
          label: 'IA locale & scripts utiles',
          details:
            'Expérimentations de modèles d’IA locaux sur configurations modestes et petits scripts pour gagner du temps sans dépendance superflue.',
        },
      ],
    },
    {
      index: 'Visites, Monuments & Nature',
      title: 'Bretagne vue du ciel, patrimoine, rails & grand air',
      summary:
        'Prendre de la hauteur sur la Côte d’Émeraude, observer la pierre ancienne, suivre les saisons sur un même lieu et garder un œil curieux sur les grands ouvrages ferroviaires et aériens.',
      imageSrc: atelierMultimediaDroneUrl,
      imageAlt:
        'Drone compact, objectif photo et établi face au jardin breton et à la mer',
      themeTone: 'sky',
      items: [
        {
          label: 'Côte d’Émeraude & survols au drone',
          details:
            'Repérages météo, marées et lumières rasantes entre les remparts de Saint-Malo, le phare du Môle et les falaises du Fort la Latte.',
        },
        {
          label: 'Monuments, pierre & grandes charpentes',
          details:
            'Longères bretonnes, manoirs, grandes salles à voûtes peintes et charpentes monumentales qui traversent les siècles sans artifice.',
        },
        {
          label: 'Nature, jardins & changement de saisons',
          details:
            'Observer la végétation et les teintes d’un même domaine du printemps à l’automne, des labyrinthes de haies aux tournesols d’été.',
        },
        {
          label: 'Rails grandeur nature & aviation mythique',
          details:
            'Prolonger la passion du modélisme HO par les géants du réel : TGV à quai et silhouettes aéronautiques légendaires comme le Concorde.',
        },
      ],
    },
    {
      index: 'Cuisine & Gastronomie',
      title: 'Cuisine à feu doux, braise & goût du simple',
      summary:
        'De la philosophie appliquée autour d’une bonne table : herbes fraîches du jardin, cuisson patiente et zéro chichi.',
      imageSrc: cuisinePhiloUrl,
      imageAlt:
        'Cocotte en fonte, herbes fraîches du jardin et carnet ouvert sur table en bois',
      themeTone: 'wood',
      items: [
        {
          label: 'Braise & feu patient',
          details:
            'Truites entières farcies aux herbes du jardin sur braise retombée, grilles en plein air et cuisson tranquille sans brusquer la chair.',
        },
        {
          label: 'Recettes libres & zéro gaspi',
          details:
            'Cuisiner à l’instinct selon le panier et le fond de frigo, sans balance rigide : on observe, on goûte, on rectifie sans orgueil.',
        },
        {
          label: 'Du jardin à la cocotte',
          details:
            'Persil plat, ciboulette, thym et basilic cueillis à la volée pour parfumer potées lentes en fonte et poêlées du quotidien.',
        },
        {
          label: 'Épicurisme, cave & partage',
          details:
            'Goût des produits simples, belles caves voûtées et vrai plaisir de prendre le temps autour d’une assiette honnête.',
        },
      ],
    },
    {
      index: 'Création média',
      title: 'Musique, retouche photo, montage vidéo, jeux vidéo & 3D',
      summary:
        'Un terrain de jeu multimédia complet : composer des ambiances sonores, retoucher des photos, monter des vidéos, prototyper autour du jeu vidéo et concevoir des volumes en 3D.',
      imageSrc: creationMediaStudioUrl,
      imageAlt:
        'Bureau de création média lumineux réunissant clavier MIDI, manette de jeu, appareil photo, casque studio et écran de modélisation 3D et montage vidéo',
      themeTone: 'sky',
      items: [
        {
          label: 'Création musicale & sonore',
          details:
            'Composer des ambiances calmes d’atelier, expérimenter au clavier MIDI et soigner l’habillage audio sans surcharge.',
        },
        {
          label: 'Retouche photo & montage vidéo',
          details:
            'Développement photo, équilibre des lumières, recadrage de panoramas et montage vidéo sobre de séquences de terrain, d’atelier ou de drone.',
        },
        {
          label: 'Jeux vidéo & univers interactifs',
          details:
            'Curiosité côté coulisses du jeu vidéo : mécaniques ludiques, level design, modding et petits prototypes interactifs faits maison.',
        },
        {
          label: 'Conception 3D & créations visuelles',
          details:
            'Modélisation 3D de pièces, décors ou scènes, illustrations d’autodérision et mise en scène graphique sur le web.',
        },
      ],
    },
  ],
  whatILoveDoing: [],
  interests: [
    'Philosophie (en autodidacte)',
    'Vulgarisation et sciences humaines',
    'Nouvelles technologies',
    'Modélisme ferroviaire',
    'Pratique du drone',
    'Jardinage',
    'Musiques variées',
    'Gastronomie',
  ],
  journey: [
    {
      period: 'Aujourd’hui',
      title: 'Entre expéditions, affichage dynamique, atelier et dépannage maison',
      organization: 'Supports de communication & signalétique',
      description:
        'Je travaille au service expédition et logistique dans une boîte qui conçoit et pose tout un éventail de supports (textile hors vêtement, covering de véhicules et magasins, enseignes, signalétique, bâches, panneaux contrecollés, événementiel et digital). J’y touche aussi au digital et à l’affichage dynamique, je file un coup de main à l’atelier ou sur les chantiers quand il manque des bras, et je dépanne le parc informatique ainsi que notre logiciel de gestion quand ils décident de faire grève.',
      sourceTitle: 'Poste actuel — Supports de communication, Logistique & Digital',
    },
    {
      period: 'Auparavant · Côté écrans',
      title: 'Des années à dépanner systèmes, réseaux et utilisateurs',
      organization: 'TPE / PME & ESN',
      description:
        'Infogérance, administration systèmes, virtualisation, maintenance matérielle et helpdesk : une excellente école de patience, de logique et de traduction entre le langage humain et les caprices informatiques.',
      sourceTitle: 'Fiche de Profil — G. M.',
    },
    {
      period: 'Côté humain',
      title: 'Accueil, transmission & vie locale',
      organization: 'Mairie, associatif & chambres d’hôtes',
      description:
        'Accompagnement numérique et technique, animation associative, accueil de visiteurs et service : prendre le temps d’écouter, d’expliquer simplement et de donner un coup de main dans la vie locale sans jamais rester spectateur.',
      sourceTitle: 'Fiche de Profil — G. M.',
    },
    {
      period: 'Côté jardin & plein air',
      title: 'Jardinage, entretien & mains dans la terre',
      organization: 'Espaces verts, carré aromatique & terrain',
      description:
        'Entretien de jardins et d’extérieurs, boutures, taille au fil des saisons, carré d’herbes aromatiques et travaux concrets au grand air : ce qui apprend la patience, l’observation et garde les pieds solidement ancrés dans le réel.',
      sourceTitle: 'Terrain & Jardin — G. M.',
    },
    {
      period: 'En fil rouge · Autodidacte',
      title: 'Apprendre sans attendre de diplôme, de l’établi aux idées',
      organization: 'Atelier personnel, culture libre & lectures',
      description:
        'En parallèle du boulot, c’est la curiosité qui sert de moteur : modélisation 3D sous FreeCAD, patronage paramétrique Seamly2D, couture sur machine mécanique, modélisme HO, serveurs Linux sur vieux PC « zombis », cuisine patiente et philosophie en autodidacte.',
      sourceTitle: 'Atelier & pratiques personnelles — G. M.',
    },
  ],
  projects: [],
  skills: [],
  notebookHighlights: [],
  extractedFacts: [],
  missingInfoSuggestions: [],
};

export const INITIAL_GALLERY_ITEMS: GalleryPhotoItem[] = [
  {
    id: 'gal-st-malo',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Saint-Malo Intra-Muros & le phare du Môle',
    caption: 'Lumière dorée sur les remparts et la jetée côté mer.',
    src: '/assets/aistudio/IMG_20261030_092432_2_5d103486.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-fort-la-latte',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Survol du Fort la Latte',
    caption: 'La Côte d’Émeraude et le fort vus sous l’aile, entre roche et grand large.',
    src: '/assets/aistudio/IMG_20200831_115945172_2_9b27bf20.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-manoir-printemps',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Manoir & labyrinthe végétal (printemps)',
    caption: 'Prise de vue par drone au-dessus des haies taillées au cordeau.',
    src: '/assets/aistudio/IMG-20240420-WA0003_e7dd7acd.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-manoir-automne',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Le même domaine en automne',
    caption: 'Changement de palette saisonnière vu d’en haut sur les jardins et le bâti.',
    src: '/assets/aistudio/100000760842_2ef18b13.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-ferme-bretonne',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Corps de ferme breton en pierre',
    caption: 'Vue aérienne des longères et prairies bretonnes.',
    src: '/assets/aistudio/test_af30bf03.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-salle-etoilee',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Grande salle à la voûte étoilée',
    caption: 'Panorama d’architecture ancienne entre pierres, boiseries et ciel peint.',
    src: '/assets/aistudio/PANO_20250818_115822_0_5bdf9a2a.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-tgv-391',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'TGV InOui 391 à quai',
    caption: 'Un peu de grande vitesse grandeur nature, clin d’œil à la passion ferroviaire.',
    src: '/assets/aistudio/IMG_20250803_103821_c3ccf95e.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-concorde',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Concorde Air France — grand panorama',
    caption: 'Silhouette supersonique intemporelle capturée sans recadrage.',
    src: '/assets/aistudio/PANO_20251008_173344_e5383855.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-tournesols',
    category: 'visites-monuments-nature',
    categoryLabel: 'Visites, Monuments & Nature',
    title: 'Tournesols devant la maison',
    caption: 'Un coin de cour lumineux en fin de journée d’été.',
    src: '/assets/aistudio/IMG_20250808_211704_dac23435.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-aromatiques',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Carré d’herbes aromatiques',
    caption: 'Persil, basilic et ciboulette prêts à passer directement du jardin à la cuisine.',
    src: '/assets/aistudio/IMG_20240727_150106_7295c934.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-3d-charpente-verriere',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Charpente de verrière HO imprimée en 3D',
    caption: 'Assemblage sur la table d’atelier de la structure métallique de gare conçue et imprimée en 3D.',
    src: '/assets/aistudio/IMG_20230527_214540_resultat_46c7cafd.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-verriere-voies',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Verrière de gare 3D posée sur les voies',
    caption: 'Toiture vitrée imprimée en 3D couvrant trois voies ballastées et les voitures voyageurs.',
    src: '/assets/aistudio/IMG_20230802_192059_resultat_4fa0ac1c.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-halle-aerienne',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Vue aérienne de la grande halle vitrée HO',
    caption: 'Longue halle ferroviaire imprimée en 3D avec vitrages transparents au-dessus des quais.',
    src: '/assets/aistudio/IMG_20230802_192236_resultat_5db9c004.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-locomotives-halle',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Locomotives SNCF sous la halle imprimée en 3D',
    caption: 'Perspective sous la charpente 3D : CC 40100 inox, locomotive verte et voitures à quai.',
    src: '/assets/aistudio/IMG_20230802_192221_resultat_a5b35cd7.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-depot-briques',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Dépôt locomotives en briques (2 voies)',
    caption: 'Remise ferroviaire peinte et patinée avec doubles portes cintrées vertes et verrières d’atelier.',
    src: '/assets/aistudio/IMG_20230802_192042_resultat_aaa39059.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-station-gasoil',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Station gasoil éclairée & CC 70002',
    caption: 'Abri de ravitaillement avec cuve blanche, pompe miniature et éclairage LED devant le dépôt.',
    src: '/assets/aistudio/IMG_20230810_104052_resultat_65317af7.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-3d-depot-activite',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Dépôt HO en activité : CC 70002 & BB 67001',
    caption: 'Vue complète du dépôt en briques avec station de ravitaillement éclairée et BB 67001 en sortie de remise.',
    src: '/assets/aistudio/IMG_20230810_104901_resultat_f2662adc.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-ho-diorama-2d2',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Diorama de présentation — SNCF 2D2-5516',
    caption: 'Motrice électrique 2D2-5516 posée sur un socle rond ballasté avec chemin, herbes et clôture.',
    src: '/assets/aistudio/PIC_20230916_192309588_resultat_897b4f87.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-croisement-tgv-corail',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Croisement TGV Atlantique & rame Corail',
    caption: 'BB 66000 tractant une rame Corail orange face au TGV Atlantique sous caténaire et pont routier.',
    src: '/assets/aistudio/IMG_20220809_170509_resultat_757e3172.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-tgv-ras-rail',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'TGV Atlantique à ras de rail',
    caption: 'Prise de vue rasante le long du ballast et des poteaux caténaires faits main.',
    src: '/assets/aistudio/IMG_20220724_172222_551_resultat_757ec8eb.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-4cv-tgv-pont',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Sous le pont : Renault 4CV & TGV HO',
    caption: 'Scène à échelle humaine entre petite voiture rouge sur chemin creux et passage du TGV.',
    src: '/assets/aistudio/IMG_20220724_172533_944_resultat_0579efb1.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-passage-sous-pont',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Passage sous le pont ferroviaire',
    caption: 'Plan large réunissant talus végétalisé, chemin de campagne, caténaire et motrice TGV.',
    src: '/assets/aistudio/IMG_20220724_172525_931_resultat_c3731f9e.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-voie-chemin-campagne',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Voie électrifiée & chemin de campagne',
    caption: 'La rame TGV longe le chemin creux où circule une petite berline rouge au milieu des arbres miniatures.',
    src: '/assets/aistudio/IMG_20220724_172441_807_resultat_08ea9c70.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-pont-routier-dessus',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Pont routier métallique terminé vu du dessus',
    caption: 'Tablier peint avec marquage routier franchissant la tranchée ferroviaire animée par deux rames.',
    src: '/assets/aistudio/IMG_20220809_170543_resultat_7f3f02ce.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-vue-ensemble-module',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Vue d’ensemble du module HO en construction',
    caption: 'Organisation globale du relief : double voie en tranchée, pont routier, route et pâturage.',
    src: '/assets/aistudio/IMG_20220731_162710_resultat_6a0153a9.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-ho-route-voies-ciel',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Route départementale & voies vues du ciel',
    caption: 'Marquage au sol, muret de soutènement, parcelle agricole et circulation ferroviaire en contrebas.',
    src: '/assets/aistudio/IMG_20220810_232035_resultat_bb694935.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-angle-campagne-corail',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Angle campagne, route & rame Corail',
    caption: 'Tracteur, presse à balles, cabanon et clôtures surplombant le passage du train derrière la haie.',
    src: '/assets/aistudio/IMG_20220809_170558_resultat_35f0164e.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-panorama-route-campagne',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Panorama sur la route de campagne HO',
    caption: 'Tracteur Claas sur le bitume patiné entre muret de soutènement, chemin de terre et petit hangar.',
    src: '/assets/aistudio/IMG_20220809_165956-PANO_resultat_6aa1fdbd.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-parcelle-agricole-abri',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Parcelle agricole, presse à balles & abri',
    caption: 'Scène rurale en bord de route avec tracteur, presse Claas, cabanon et arbres faits main.',
    src: '/assets/aistudio/IMG_20220731_163102_resultat_0f84c323.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-presse-balles-tracteur',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Presse à balles & tracteur sur chemin de terre',
    caption: 'Gros plan sur les engins agricoles miniatures au milieu du pré et des buissons.',
    src: '/assets/aistudio/IMG_20220731_162908_resultat_9d278f96.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-abri-toile-miniature',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Micro-détail : abri de toile miniature',
    caption: 'Petite tente artisanale confectionnée avec tiges de bois, ficelle et toile fine sur l’herbe floquée.',
    src: '/assets/aistudio/IMG_20220731_162854_resultat_d8cfd9ce.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-ho-courbe-route-muret',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Courbe de route & muret au soleil',
    caption: 'Jeu d’ombres portées par les arbres miniatures le long de la route et du mur de soutènement.',
    src: '/assets/aistudio/IMG_20220724_172212_986_resultat_0a37be88.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-chemin-creux-pont',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Chemin creux vers le passage sous pont',
    caption: 'Perspective rasante sur le chemin de terre, l’ouvrage en pierre et le TGV qui file à gauche.',
    src: '/assets/aistudio/IMG_20220724_172320_600_resultat_bb5a81af.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-traces-roues-pre',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Traces de roues boueuses dans le pré',
    caption: 'Empreintes de pneus sculptées dans la terre derrière le tracteur Claas, vaches et TGV en arrière-plan.',
    src: '/assets/aistudio/IMG_20220710_170454_875_resultat_ef8b6e03.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-tracteur-vaches-paturage',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Tracteur Claas & vaches au pâturage',
    caption: 'Ambiance bocagère avec clôture en piquets bois, vaches Pie Noire et ornières dans l’herbe.',
    src: '/assets/aistudio/IMG_20220724_172309_947_resultat_359017e7.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-troupeau-tracteur',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Troupeau autour du tracteur au pré',
    caption: 'Quatre vaches miniatures dans l’herbe électrostatique près de la clôture surplombant la voie.',
    src: '/assets/aistudio/IMG_20220724_172418_207_resultat_23773815.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-regard-train-cloture',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Regard sur le train depuis la clôture',
    caption: 'Une vache au bord des fils tendus observant le TGV passer dans la vallée miniature.',
    src: '/assets/aistudio/IMG_20220724_172433_061_resultat_dd3cdb2e.webp',
    accentColor: 'blue',
  },
  {
    id: 'gal-ho-talus-paturage-pont',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Talus, pâturage & tablier du pont',
    caption: 'Jonction entre le chemin en contrebas, le talus herbeux, le champ du tracteur et le pont routier.',
    src: '/assets/aistudio/IMG_20220731_162728_resultat_4f2af78c.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-ho-lumiere-ete-pre',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Lumière d’été sur le pré miniature',
    caption: 'Rayon de soleil naturel traversant le décor du troupeau et du tracteur sur le module HO.',
    src: '/assets/aistudio/IMG_20220809_165535_resultat_4c110855.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-ho-vue-plongeante-paturage',
    category: 'bricolage-jardin',
    categoryLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Vue plongeante sur le pâturage & les ornières',
    caption: 'Détail de la texture du flocage, des traces de pneus et de la clôture au bord du module.',
    src: '/assets/aistudio/IMG_20220724_172352_398_resultat_42f23bff.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-truites-grill',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Truites farcies aux herbes sur le gril',
    caption: 'Côté gastronomie : simple, frais, parfumé au feu de braise — une petite leçon d’épicurisme sans chichis.',
    src: '/assets/aistudio/IMG_20250412_115959_4312bbb7.webp',
    accentColor: 'rose',
  },
  {
    id: 'gal-cave-futs',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Cave voûtée & fûts de garde',
    caption: 'Ambiance boisée et lumière tamisée au milieu des tonneaux.',
    src: '/assets/aistudio/IMG_20261121_112807_da911ae8.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-cocotte-pains',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Cocotte mijotée & fournée de pains maison',
    caption: 'Viande mijotée dans sa cocotte en fonte à côté de trois pains croustillants tout juste sortis du four.',
    src: '/assets/aistudio/IMG-20260408-WA0003_resultat_b906b524.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-pate-campagne',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Pâté de campagne maison à la coupe',
    caption: 'Terrine maison bien dorée tranchée à table — cuisine rustique et partage.',
    src: '/assets/aistudio/IMG_20230219_125048_resultat_9dc4d9e9.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-gratin-ravioles',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Gratin crémeux de ravioles & chorizo',
    caption: 'Plat généreux prêt à passer au four : demi-lunes garnies, sauce onctueuse et tranches de chorizo.',
    src: '/assets/aistudio/IMG_20230304_191601_resultat_4f84c763.webp',
    accentColor: 'rose',
  },
  {
    id: 'gal-cuisine-pains-burger',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Pains burger maison au sésame',
    caption: 'Quatre pains moelleux bien dorés tout juste sortis du four pour des burgers 100 % maison.',
    src: '/assets/aistudio/IMG-20210320-WA0000_resultat_5b3507b9.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-gateau-four',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Gâteau maison qui dore au four',
    caption: 'Cuisson tranquille dans le moule à charnière, au moment où le dessus commence à blondir.',
    src: '/assets/aistudio/IMG-20210320-WA0001_resultat_9de450c8.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-houmous-paprika',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Houmous maison au paprika & olives noires',
    caption: 'Tartinade maison relevée d’un voile de paprika et garnie d’olives noires pour l’apéritif.',
    src: '/assets/aistudio/IMG-20201025-WA0001_resultat_97d4aa0e.webp',
    accentColor: 'rose',
  },
  {
    id: 'gal-cuisine-bocaux-sauces',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Bocaux, sauces & conserves maison',
    caption: 'Préparations anti-gaspi mises en bocaux sur la table en bois : sauces, veloutés et réserves du garde-manger.',
    src: '/assets/aistudio/IMG_20230422_125806_resultat_2189c770.webp',
    accentColor: 'amber',
  },
  {
    id: 'gal-cuisine-romarin-deshydrateur',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Romarin du jardin au déshydrateur',
    caption: 'Séchage doux des rameaux de romarin maison pour parfumer les plats mijotés tout l’hiver.',
    src: '/assets/aistudio/IMG_20211010_195825_732_resultat_a01aeb08.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-cuisine-recolte-printemps',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Récolte printanière sur la table',
    caption: 'Radis croquants, pousses d’épinards, salades fraîches et premiers pois gourmands tout juste cueillis.',
    src: '/assets/aistudio/IMG_20210508_110410_334_resultat_e00996ee.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-cuisine-oignons-haricots',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Oignons nouveaux, haricots verts & salade',
    caption: 'Cueillette estivale posée sur la table en bois juste avant la préparation.',
    src: '/assets/aistudio/IMG-20200627-WA0002_resultat_345f3343.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-cuisine-courgettes-aubergine',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Courgettes géantes, aubergine & oignons',
    caption: 'Belles récoltes d’été prêtes pour la ratatouille, les poêlées ou la grille.',
    src: '/assets/aistudio/IMG-20200710-WA0000_resultat_4aca4d66.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-cuisine-retour-potager',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Retour du potager sur les fourneaux',
    caption: 'Seau de haricots verts, courgettes, tomates mûres et pommes de terre prêts à passer en cuisine.',
    src: '/assets/aistudio/IMG-20200724-WA0000_resultat_a0473626.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-cuisine-carre-aromatiques',
    category: 'cuisine-gastronomie',
    categoryLabel: 'Cuisine & Gastronomie',
    title: 'Carré d’aromatiques débordant de fraîcheur',
    caption: 'Persil plat, basilic et ciboulette en pleine forme, à deux pas de la cuisine.',
    src: '/assets/aistudio/IMG_20240727_150106_resultat_ee1d6d7e.webp',
    accentColor: 'emerald',
  },
  {
    id: 'gal-zombie-diorama',
    category: 'tech-ia-visuel',
    categoryLabel: 'Tech, IA & Clins d’œil visuels',
    title: 'Traitement d’urgence : PC Zombie & Linux',
    caption:
      '« Une dose de système libre en intraveineuse, et la tour zombie lâche enfin le portable. »',
    src: tourZombieUrl,
    accentColor: 'emerald',
  },
  {
    id: 'gal-assistant-poche',
    category: 'tech-ia-visuel',
    categoryLabel: 'Tech, IA & Clins d’œil visuels',
    title: 'Un cerveau secondaire de poche',
    caption:
      'Centraliser mes carnets d’atelier, relier mes lectures philo, retrouver une commande Linux ou une côte FreeCAD en deux secondes et trier mille idées grâce à une base de notes portable épaulée par l’IA locale.',
    src: cerveauAssistantUrl,
    accentColor: 'blue',
  },
];

export type PageId =
  | 'accueil'
  | 'intellectuel'
  | 'atelier'
  | 'tech-ia'
  | 'parcours'
  | 'visites-nature'
  | 'cuisine'
  | 'creation-media'
  | 'creations'
  | 'photos'
  | 'idees'
  | 'outils'
  | 'references'
  | 'contact'
  | 'admin';

export interface NavItemConfig {
  id: PageId;
  hash: string;
  label: string;
  navLabel: string;
  subtitle: string;
}

export const THEME_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'intellectuel',
    hash: '#intellectuel',
    label: 'Intellectuel & Philosophie',
    navLabel: 'Intellectuel',
    subtitle: 'Philosophie buissonnière, polyvalence & sciences humaines',
  },
  {
    id: 'atelier',
    hash: '#atelier',
    label: 'Atelier & Savoir-faire',
    navLabel: 'Atelier',
    subtitle: 'Bricolage, bois, couture Seamly2D, modélisme HO, 3D & jardinage',
  },
  {
    id: 'tech-ia',
    hash: '#tech-ia',
    label: 'Tech & IA',
    navLabel: 'Tech & IA',
    subtitle: 'Informatique, PC « zombis », Linux, réseaux & IA locale',
  },
  {
    id: 'parcours',
    hash: '#parcours',
    label: 'Parcours',
    navLabel: 'Parcours',
    subtitle: 'Cheminement vécu sans format CV : terrain, écrans & curiosités',
  },
  {
    id: 'visites-nature',
    hash: '#visites-nature',
    label: 'Visites & Nature',
    navLabel: 'Visites & Nature',
    subtitle: 'Monuments, Bretagne vue du ciel, trains, aviation & grand air',
  },
  {
    id: 'cuisine',
    hash: '#cuisine',
    label: 'Cuisine & Gastronomie',
    navLabel: 'Cuisine',
    subtitle: 'Cuisine à feu doux, braise, herbes du jardin & recettes libres',
  },
  {
    id: 'creation-media',
    hash: '#creation-media',
    label: 'Création média',
    navLabel: 'Création média',
    subtitle: 'Musique, retouche photo, montage vidéo, jeux vidéo & conception 3D',
  },
];

export const EXPLORE_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'creations',
    hash: '#creations',
    label: 'Créations',
    navLabel: 'Créations',
    subtitle: 'Toutes les réalisations classées par grand thème',
  },
  {
    id: 'photos',
    hash: '#photos',
    label: 'Photos',
    navLabel: 'Photos',
    subtitle: 'Photothèque complète des clichés, panoramas & clins d’œil',
  },
  {
    id: 'idees',
    hash: '#idees',
    label: 'Idées',
    navLabel: 'Idées',
    subtitle: 'Pistes ouvertes, votes & suggestions pour le site',
  },
  {
    id: 'outils',
    hash: '#outils',
    label: 'Outils utilisés',
    navLabel: 'Outils utilisés',
    subtitle: 'Logiciels libres, machines & matériel du quotidien',
  },
  {
    id: 'references',
    hash: '#references',
    label: 'Références',
    navLabel: 'Références',
    subtitle: 'YouTube, mails, docs libres & lectures utiles',
  },
];

export const PAGE_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'accueil',
    hash: '#accueil',
    label: 'Accueil',
    navLabel: 'Accueil',
    subtitle: 'Vue d’ensemble par grand thème & accès directs',
  },
  ...THEME_NAV_ITEMS,
  ...EXPLORE_NAV_ITEMS,
  {
    id: 'contact',
    hash: '#contact',
    label: 'Contact',
    navLabel: 'Contact',
    subtitle: 'Messagerie interne & discussions sur le site',
  },
];

const LEGACY_SYNTH_IDS = new Set([
  'media-breton-mist',
  'media-atelier-vinyl',
  'media-train-pulse',
  'media-hearth-acoustic',
]);

const LEGACY_HASH_REDIRECTS: Record<string, PageId> = {
  '#admin': 'admin',
  '#esprit': 'intellectuel',
  '#apropos': 'intellectuel',
  '#ateliers': 'atelier',
  '#poles': 'atelier',
  '#sans-cv': 'parcours',
  '#album': 'photos',
  '#galerie': 'photos',
  '#workbook': 'creations',
  '#blog': 'creations',
  '#boite-a-idees': 'idees',
  '#bloc-notes': 'idees',
  '#outils-utilises': 'outils',
  '#cuisine-son': 'cuisine',
  '#son': 'creation-media',
  '#media': 'creation-media',
  '#echanger': 'contact',
};

const normalizeAssetUrl = (url?: string): string | undefined => {
  if (!url) return url;
  if (url.startsWith('/assets/aistudio/')) {
    return url.replace(/\.(jpe?g|png)$/i, '.webp');
  }
  return url;
};

const getCleanPathForPage = (pageId: PageId): string =>
  pageId === 'accueil' ? '/' : `/${pageId}`;

const resolvePageFromLocation = (pathname: string, hash: string): PageId => {
  const cleanHash = hash.trim().toLowerCase();
  if (cleanHash) {
    if (LEGACY_HASH_REDIRECTS[cleanHash]) return LEGACY_HASH_REDIRECTS[cleanHash];
    const matchedHash = PAGE_NAV_ITEMS.find((p) => p.hash === cleanHash);
    if (matchedHash) return matchedHash.id;
  }
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();
  if (!cleanPath || cleanPath === '') return 'accueil';
  const asHash = `#${cleanPath.replace(/^\//, '')}`;
  if (LEGACY_HASH_REDIRECTS[asHash]) return LEGACY_HASH_REDIRECTS[asHash];
  const matchedPath = PAGE_NAV_ITEMS.find((p) => p.hash === asHash);
  return matchedPath ? matchedPath.id : 'accueil';
};

const readStoredJson = <T,>(key: string, fallback: T): T => {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [galleryItems, setGalleryItems] = useState<GalleryPhotoItem[]>(() => {
    const stored = readStoredJson<GalleryPhotoItem[] | null>('gm-atelier-gallery-v1', null);
    if (!Array.isArray(stored) || stored.length === 0) return INITIAL_GALLERY_ITEMS;
    return stored.map((g) => ({
      ...g,
      src: normalizeAssetUrl(g.src),
    }));
  });
  const [activePage, setActivePage] = useState<PageId>(() =>
    typeof window !== 'undefined'
      ? resolvePageFromLocation(window.location.pathname, window.location.hash)
      : 'accueil'
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isExploreMenuOpen, setIsExploreMenuOpen] = useState(false);
  const exploreMenuRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Persistent Admin-managed Content & Backoffice Settings
  const [siteConfig, setSiteConfig] = useState<SiteContentConfig>(() => {
    const loaded = readStoredJson('gm-atelier-site-config-v1', INITIAL_SITE_CONFIG);
    const bench = loaded.bench || INITIAL_SITE_CONFIG.bench;
    return {
      ...INITIAL_SITE_CONFIG,
      ...loaded,
      headline:
        loaded.headline ===
        'Entre établi en bois, machines rescapées sous Linux et carnets de philosophie pratique.'
          ? INITIAL_SITE_CONFIG.headline
          : loaded.headline || INITIAL_SITE_CONFIG.headline,
      subheadline:
        loaded.subheadline ===
        'Un atelier personnel sans posture ni jargon inutile : réparer ce qui peut encore vivre, comprendre ce qu’on utilise, cuisiner lentement et partager ce qu’on découvre.'
          ? INITIAL_SITE_CONFIG.subheadline
          : loaded.subheadline || INITIAL_SITE_CONFIG.subheadline,
      whoIAm:
        loaded.whoIAm ===
        'Installé en Bretagne, j’explore les ponts concrets entre la main qui fabrique, le code qui prolonge la vie des vieux ordinateurs et les lectures qui aident à garder les pieds sur terre.'
          ? INITIAL_SITE_CONFIG.whoIAm
          : loaded.whoIAm || INITIAL_SITE_CONFIG.whoIAm,
      whatMotivatesMe:
        loaded.whatMotivatesMe ===
        'Éviter le gaspillage technique et intellectuel : redonner du souffle aux objets jugés obsolètes, relier les idées à des gestes réels et cultiver la curiosité sur le long terme.'
          ? INITIAL_SITE_CONFIG.whatMotivatesMe
          : loaded.whatMotivatesMe || INITIAL_SITE_CONFIG.whatMotivatesMe,
      bench: {
        craftingNow:
          bench.craftingNow ===
          'Câblage d’un module HO 120×60 cm et sauvetage d’un ThinkPad sous Linux Mint.'
            ? INITIAL_SITE_CONFIG.bench.craftingNow
            : bench.craftingNow || INITIAL_SITE_CONFIG.bench.craftingNow,
        cookingNow:
          bench.cookingNow ===
          'Bouillon lent aux légumes racines, herbes du jardin et pain au levain maison.'
            ? INITIAL_SITE_CONFIG.bench.cookingNow
            : bench.cookingNow || INITIAL_SITE_CONFIG.bench.cookingNow,
        readingNow:
          bench.readingNow ===
          'Essais sur l’attention, la sobriété technique et l’histoire des techniques.'
            ? INITIAL_SITE_CONFIG.bench.readingNow
            : bench.readingNow || INITIAL_SITE_CONFIG.bench.readingNow,
      },
    };
  });
  const [adminSettings, setAdminSettings] = useState<AdminSiteSettings>(() =>
    loadAdminSiteSettings()
  );
  const [workbookItems, setWorkbookItems] = useState<WorkbookItem[]>(() => {
    const stored = readStoredJson<WorkbookItem[]>(
      'gm-atelier-workbook-v1',
      INITIAL_WORKBOOK_ITEMS
    );
    const migrateFamily = (
      item: WorkbookItem
    ): { family: WorkbookItem['family']; familyLabel: string } => {
      const fam = String(item.family);
      if (fam === 'bois-ho-3d' || fam === 'couture-seamly') {
        return {
          family: 'bricolage-couture-modelisme-jardin',
          familyLabel: 'Bricolage, Couture, Modélisme & Jardinage',
        };
      }
      if (fam === 'pc-zombis-linux') {
        return {
          family: 'informatique-tech-ia',
          familyLabel: 'Informatique, Tech & IA',
        };
      }
      if (fam === 'audio-video-drone-cuisine') {
        if (item.id.includes('truites') || item.title.toLowerCase().includes('truite')) {
          return {
            family: 'cuisine-gastronomie',
            familyLabel: 'Cuisine & Gastronomie',
          };
        }
        return {
          family: 'visites-monuments-nature',
          familyLabel: 'Visites, Monuments & Nature',
        };
      }
      return { family: item.family, familyLabel: item.familyLabel };
    };
    let migrated: WorkbookItem[] = stored
      .filter((item) => !item.id.startsWith('wb-the-steady'))
      .map((item) => {
        const nextItem: WorkbookItem = {
          ...item,
          ...migrateFamily(item),
          imageSrc: normalizeAssetUrl(item.imageSrc),
        };
        if (nextItem.linkedMediaId?.startsWith('media-steady')) {
          delete nextItem.linkedMediaId;
        }
        return nextItem;
      });
    if (!migrated.some((item) => item.family === 'intellectuel')) {
      const defaultIntellectuel = INITIAL_WORKBOOK_ITEMS.filter(
        (item) => item.family === 'intellectuel'
      );
      migrated = [...defaultIntellectuel, ...migrated];
    }
    try {
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-jardin-v1') !== '1'
      ) {
        const jardinItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-carre-aromatiques-jardin'
        );
        if (jardinItem && !migrated.some((item) => item.id === jardinItem.id)) {
          migrated = [...migrated, jardinItem];
        }
        window.localStorage.setItem('gm-atelier-seed-jardin-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-cerveau-v1') !== '1'
      ) {
        const cerveauItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-cerveau-secondaire-poche'
        );
        if (cerveauItem && !migrated.some((item) => item.id === cerveauItem.id)) {
          migrated = [...migrated, cerveauItem];
        }
        window.localStorage.setItem('gm-atelier-seed-cerveau-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-visites-v1') !== '1'
      ) {
        const visitesItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-patrimoine-saisons-bretagne'
        );
        if (visitesItem && !migrated.some((item) => item.id === visitesItem.id)) {
          migrated = [...migrated, visitesItem];
        }
        window.localStorage.setItem('gm-atelier-seed-visites-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-cuisine-v1') !== '1'
      ) {
        const cuisineItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-potee-feu-doux-cocotte'
        );
        if (cuisineItem && !migrated.some((item) => item.id === cuisineItem.id)) {
          migrated = [...migrated, cuisineItem];
        }
        window.localStorage.setItem('gm-atelier-seed-cuisine-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-media-v1') !== '1'
      ) {
        const mediaItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-caricatures-illustrations-atelier'
        );
        if (mediaItem && !migrated.some((item) => item.id === mediaItem.id)) {
          migrated = [...migrated, mediaItem];
        }
        window.localStorage.setItem('gm-atelier-seed-media-v1', '1');
      }
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('gm-atelier-seed-media-3d-v1') !== '1'
      ) {
        const media3dItem = INITIAL_WORKBOOK_ITEMS.find(
          (item) => item.id === 'wb-3d-jeux-photo-video'
        );
        if (media3dItem && !migrated.some((item) => item.id === media3dItem.id)) {
          migrated = [...migrated, media3dItem];
        }
        window.localStorage.setItem('gm-atelier-seed-media-3d-v1', '1');
      }
    } catch {
      // Ignore storage quota errors
    }
    return migrated;
  });
  const [mediaTracks, setMediaTracks] = useState<MediaTrack[]>(() => {
    const stored = readStoredJson<MediaTrack[]>(
      'gm-atelier-media-tracks-v1',
      INITIAL_MEDIA_TRACKS
    );
    return stored.filter(
      (t) =>
        !LEGACY_SYNTH_IDS.has(t.id) &&
        !t.id.startsWith('media-steady') &&
        t.kind !== 'audio-synth'
    );
  });
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthSource, setAdminAuthSource] = useState<AdminAuthSource>('claimed');
  const isAdminUnlocked = Boolean(adminToken);

  const createdBlobUrlsRef = useRef<Set<string>>(new Set());
  const [serverSyncStatus, setServerSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [serverSyncAt, setServerSyncAt] = useState<string | null>(null);
  const [autoPublishToServer, setAutoPublishToServer] = useState<boolean>(() =>
    readStoredJson('gm-atelier-auto-publish-v1', true)
  );
  const [hasPendingServerChanges, setHasPendingServerChanges] = useState(false);
  const [localChangeTick, setLocalChangeTick] = useState(0);
  const isHydratingServerRef = useRef(true);
  const lastSyncedHashRef = useRef<string>('');
  const adminPagesRef = useRef(adminSettings.pages);
  adminPagesRef.current = adminSettings.pages;

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-auto-publish-v1', JSON.stringify(autoPublishToServer));
    } catch {
      // Ignore storage error
    }
  }, [autoPublishToServer]);

  const trackBlobUrl = (url: string): string => {
    if (url.startsWith('blob:')) {
      createdBlobUrlsRef.current.add(url);
    }
    return url;
  };

  const revokeTrackedBlobUrl = (url?: string) => {
    if (!url || !url.startsWith('blob:')) return;
    createdBlobUrlsRef.current.delete(url);
    revokeBlobUrlSafe(url);
  };

  useEffect(() => {
    const urls = createdBlobUrlsRef.current;
    return () => {
      urls.forEach((u) => revokeBlobUrlSafe(u));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const onLocalChange = () => {
      setLocalChangeTick((n) => n + 1);
    };
    window.addEventListener('gm-atelier-local-change', onLocalChange);
    return () => window.removeEventListener('gm-atelier-local-change', onLocalChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.removeItem('gm-atelier-admin-pin-v1');
      window.sessionStorage.removeItem('gm-atelier-admin-open');
    } catch {
      // Ignore storage error
    }
    let cancelled = false;
    fetch('/api/admin/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { source?: AdminAuthSource } | null) => {
        if (!cancelled && data?.source) {
          setAdminAuthSource(data.source);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Unified local playlist library (Pistes locales + Suno + YouTube + playlists personnalisées)
  const [playlists, setPlaylists] = useState<UnifiedPlaylist[]>(() => {
    const defaults = buildInitialUnifiedPlaylists(mediaTracks);
    const stored = readStoredJson<UnifiedPlaylist[] | null>(
      'gm-atelier-unified-playlists-v1',
      null
    );
    return mergeStoredPlaylistsWithDefaults(stored, defaults);
  });

  // Persistent Multimedia Player State (unifié sur toutes les playlists)
  const [activePlaylistId, setActivePlaylistId] = useState<string>(
    () => playlists[0]?.id || 'pl-atelier-local'
  );
  const [activeTrackId, setActiveTrackId] = useState<string>(
    () => playlists[0]?.tracks[0]?.id || ''
  );
  const [isMediaPlaying, setIsMediaPlaying] = useState(false);
  const [playRequestNonce, setPlayRequestNonce] = useState(0);
  const [isMediaDrawerOpen, setIsMediaDrawerOpen] = useState(false);
  const [isMediaMinimized, setIsMediaMinimized] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem('gm-atelier-site-config-v1', JSON.stringify(siteConfig));
    } catch {
      // Ignore storage restriction
    }
  }, [siteConfig]);

  useEffect(() => {
    try {
      const serializableCards = adminSettings.customCards.map((c) => {
        if (c.localMediaKey) {
          return { ...c, imageSrc: c.localMediaKey };
        }
        if (c.imageSrc?.startsWith('blob:')) {
          const copy = { ...c };
          delete copy.imageSrc;
          return copy;
        }
        return c;
      });
      const serializableOverrides: typeof adminSettings.cardOverrides = {};
      Object.entries(adminSettings.cardOverrides).forEach(([id, ov]) => {
        if (!ov) return;
        if (ov.localMediaKey) {
          serializableOverrides[id] = { ...ov, imageSrc: ov.localMediaKey };
        } else if (ov.imageSrc?.startsWith('blob:')) {
          const copy = { ...ov };
          delete copy.imageSrc;
          serializableOverrides[id] = copy;
        } else {
          serializableOverrides[id] = ov;
        }
      });
      const serializablePageLayouts: NonNullable<AdminSiteSettings['pageLayouts']> = {};
      if (adminSettings.pageLayouts) {
        Object.entries(adminSettings.pageLayouts).forEach(([pageKey, blocks]) => {
          if (!Array.isArray(blocks)) return;
          serializablePageLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
            if (blk.type === 'hero-explain') {
              if (blk.localMediaKey) {
                return { ...blk, imageSrc: blk.localMediaKey };
              }
              if (blk.imageSrc?.startsWith('blob:')) {
                const copy = { ...blk };
                delete copy.imageSrc;
                return copy;
              }
              return blk;
            }
            if (blk.type === 'cards-grid') {
              return {
                ...blk,
                cards: blk.cards.map((card) => {
                  if (card.localMediaKey) {
                    return { ...card, imageSrc: card.localMediaKey };
                  }
                  if (card.imageSrc?.startsWith('blob:')) {
                    const copy = { ...card };
                    delete copy.imageSrc;
                    return copy;
                  }
                  return card;
                }),
              };
            }
            return blk;
          });
        });
      }
      const serializableSettings: AdminSiteSettings = {
        ...adminSettings,
        customCards: serializableCards,
        cardOverrides: serializableOverrides,
        pageLayouts: serializablePageLayouts,
      };
      window.localStorage.setItem(ADMIN_SETTINGS_STORAGE_KEY, JSON.stringify(serializableSettings));
    } catch {
      // Ignore storage restriction
    }
  }, [adminSettings]);

  useEffect(() => {
    try {
      const serializable = galleryItems
        .map((g) => {
          if (g.localMediaKey) {
            return { ...g, src: g.localMediaKey };
          }
          if (g.src?.startsWith('blob:')) return null;
          return g;
        })
        .filter((g): g is GalleryPhotoItem => Boolean(g));
      window.localStorage.setItem('gm-atelier-gallery-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [galleryItems]);

  useEffect(() => {
    try {
      const serializable = workbookItems.map((w) => {
        if (w.localMediaKey) {
          return { ...w, imageSrc: w.localMediaKey };
        }
        if (w.imageSrc?.startsWith('blob:')) {
          const copy = { ...w };
          delete copy.imageSrc;
          return copy;
        }
        return w;
      });
      window.localStorage.setItem('gm-atelier-workbook-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [workbookItems]);

  useEffect(() => {
    try {
      const serializable = mediaTracks
        .map((t) => {
          if (t.localMediaKey) {
            return { ...t, srcUrl: t.localMediaKey };
          }
          if (t.srcUrl?.startsWith('blob:')) return null;
          return t;
        })
        .filter((t): t is MediaTrack => Boolean(t));
      window.localStorage.setItem('gm-atelier-media-tracks-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [mediaTracks]);

  useEffect(() => {
    try {
      // Persist all local playlists (built-in + Suno + user-created), preserving idb:// references for local files
      const serializable: UnifiedPlaylist[] = playlists.map((pl) => ({
        ...pl,
        tracks: pl.tracks
          .map((t) => {
            if (t.localMediaKey) {
              return { ...t, srcUrl: t.localMediaKey };
            }
            if (t.srcUrl?.startsWith('blob:')) return null;
            return t;
          })
          .filter((t): t is UnifiedPlaylistTrack => Boolean(t)),
      }));
      window.localStorage.setItem('gm-atelier-unified-playlists-v1', JSON.stringify(serializable));
    } catch {
      // Ignore storage restriction
    }
  }, [playlists]);

  // Hydrate locally persisted photos, audio, and video blobs from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    const hydrateLocalMedia = async () => {
      const imageKeys = new Set<string>();
      galleryItems.forEach((g) => {
        const key = g.localMediaKey || (g.src?.startsWith(IDB_MEDIA_PREFIX) ? g.src : undefined);
        if (key && (!g.src || g.src.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      workbookItems.forEach((w) => {
        const key =
          w.localMediaKey || (w.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? w.imageSrc : undefined);
        if (key && (!w.imageSrc || w.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      adminSettings.customCards.forEach((c) => {
        const key =
          c.localMediaKey || (c.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? c.imageSrc : undefined);
        if (key && (!c.imageSrc || c.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      Object.values(adminSettings.cardOverrides).forEach((ov) => {
        if (!ov) return;
        const key =
          ov.localMediaKey || (ov.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? ov.imageSrc : undefined);
        if (key && (!ov.imageSrc || ov.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
          imageKeys.add(key);
        }
      });
      if (adminSettings.pageLayouts) {
        Object.values(adminSettings.pageLayouts).forEach((blocks) => {
          if (!Array.isArray(blocks)) return;
          blocks.forEach((blk) => {
            if (blk.type === 'hero-explain') {
              const key =
                blk.localMediaKey ||
                (blk.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? blk.imageSrc : undefined);
              if (key && (!blk.imageSrc || blk.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
                imageKeys.add(key);
              }
            } else if (blk.type === 'cards-grid') {
              blk.cards.forEach((card) => {
                const key =
                  card.localMediaKey ||
                  (card.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? card.imageSrc : undefined);
                if (key && (!card.imageSrc || card.imageSrc.startsWith(IDB_MEDIA_PREFIX))) {
                  imageKeys.add(key);
                }
              });
            }
          });
        });
      }

      if (imageKeys.size > 0) {
        const resolvedMap = new Map<string, string>();
        await Promise.all(
          Array.from(imageKeys).map(async (key) => {
            const blobUrl = await loadLocalMediaBlobUrl(key);
            if (blobUrl) resolvedMap.set(key, blobUrl);
          })
        );
        if (!cancelled && resolvedMap.size > 0) {
          setGalleryItems((prev) =>
            prev.map((g) => {
              const key =
                g.localMediaKey || (g.src?.startsWith(IDB_MEDIA_PREFIX) ? g.src : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              return blobUrl ? { ...g, src: blobUrl, localMediaKey: key } : g;
            })
          );
          setWorkbookItems((prev) =>
            prev.map((w) => {
              const key =
                w.localMediaKey ||
                (w.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? w.imageSrc : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              return blobUrl ? { ...w, imageSrc: blobUrl, localMediaKey: key } : w;
            })
          );
          setAdminSettings((prev) => {
            const nextOverrides: typeof prev.cardOverrides = {};
            Object.entries(prev.cardOverrides).forEach(([id, ov]) => {
              if (!ov) return;
              const key =
                ov.localMediaKey ||
                (ov.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? ov.imageSrc : undefined);
              const blobUrl = key ? resolvedMap.get(key) : undefined;
              nextOverrides[id] = blobUrl ? { ...ov, imageSrc: blobUrl, localMediaKey: key } : ov;
            });
            const nextPageLayouts: NonNullable<AdminSiteSettings['pageLayouts']> = {};
            if (prev.pageLayouts) {
              Object.entries(prev.pageLayouts).forEach(([pageKey, blocks]) => {
                if (!Array.isArray(blocks)) return;
                nextPageLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
                  if (blk.type === 'hero-explain') {
                    const key =
                      blk.localMediaKey ||
                      (blk.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? blk.imageSrc : undefined);
                    const blobUrl = key ? resolvedMap.get(key) : undefined;
                    return blobUrl ? { ...blk, imageSrc: blobUrl, localMediaKey: key } : blk;
                  }
                  if (blk.type === 'cards-grid') {
                    return {
                      ...blk,
                      cards: blk.cards.map((card) => {
                        const key =
                          card.localMediaKey ||
                          (card.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? card.imageSrc : undefined);
                        const blobUrl = key ? resolvedMap.get(key) : undefined;
                        return blobUrl ? { ...card, imageSrc: blobUrl, localMediaKey: key } : card;
                      }),
                    };
                  }
                  return blk;
                });
              });
            }
            return {
              ...prev,
              customCards: prev.customCards.map((c) => {
                const key =
                  c.localMediaKey ||
                  (c.imageSrc?.startsWith(IDB_MEDIA_PREFIX) ? c.imageSrc : undefined);
                const blobUrl = key ? resolvedMap.get(key) : undefined;
                return blobUrl ? { ...c, imageSrc: blobUrl, localMediaKey: key } : c;
              }),
              cardOverrides: nextOverrides,
              pageLayouts: nextPageLayouts,
            };
          });
        }
      }

      const mediaKeys = new Set<string>();
      mediaTracks.forEach((t) => {
        const key =
          t.localMediaKey || (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
        if (key && (!t.srcUrl || t.srcUrl.startsWith(IDB_MEDIA_PREFIX))) {
          mediaKeys.add(key);
        }
      });
      playlists.forEach((pl) => {
        pl.tracks.forEach((t) => {
          const key =
            t.localMediaKey || (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
          if (key && (!t.srcUrl || t.srcUrl.startsWith(IDB_MEDIA_PREFIX))) {
            mediaKeys.add(key);
          }
        });
      });

      if (mediaKeys.size > 0) {
        const resolvedMedia = new Map<string, string>();
        await Promise.all(
          Array.from(mediaKeys).map(async (key) => {
            const blobUrl = await loadLocalMediaBlobUrl(key);
            if (blobUrl) resolvedMedia.set(key, blobUrl);
          })
        );
        if (!cancelled && resolvedMedia.size > 0) {
          setMediaTracks((prev) =>
            prev.map((t) => {
              const key =
                t.localMediaKey ||
                (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
              const blobUrl = key ? resolvedMedia.get(key) : undefined;
              return blobUrl ? { ...t, srcUrl: blobUrl, localMediaKey: key } : t;
            })
          );
          setPlaylists((prev) =>
            prev.map((pl) => ({
              ...pl,
              tracks: pl.tracks.map((t) => {
                const key =
                  t.localMediaKey ||
                  (t.srcUrl?.startsWith(IDB_MEDIA_PREFIX) ? t.srcUrl : undefined);
                const blobUrl = key ? resolvedMedia.get(key) : undefined;
                return blobUrl ? { ...t, srcUrl: blobUrl, localMediaKey: key } : t;
              }),
            }))
          );
        }
      }
    };

    hydrateLocalMedia().catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run once on initial mount to restore IndexedDB blob URLs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveDossier = useMemo<PersonalDossier>(
    () => ({
      ...PERSONAL_DOSSIER,
      fullName: siteConfig.fullName,
      publicRole: siteConfig.publicRole,
      location: siteConfig.location,
      headline: siteConfig.headline,
      subheadline: siteConfig.subheadline,
      whoIAm: siteConfig.whoIAm,
      whatMotivatesMe: siteConfig.whatMotivatesMe,
    }),
    [siteConfig]
  );

  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      setScrollY(window.scrollY);
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [activePage]);

  useEffect(() => {
    const onLocationChange = () => {
      const resolved = resolvePageFromLocation(window.location.pathname, window.location.hash);
      const isHiddenPublicPage =
        resolved !== 'admin' && adminPagesRef.current[resolved]?.visible === false;
      const target: PageId = isHiddenPublicPage ? 'accueil' : resolved;
      if (isHiddenPublicPage && typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/');
      }
      setActivePage(target);
      setIsMobileMenuOpen(false);
      setIsExploreMenuOpen(false);
    };
    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('popstate', onLocationChange);
    return () => {
      window.removeEventListener('hashchange', onLocationChange);
      window.removeEventListener('popstate', onLocationChange);
    };
  }, []);

  // Redirect visitors away from hidden public pages (direct URL or after live toggle)
  useEffect(() => {
    if (activePage === 'admin') return;
    if (adminSettings.pages[activePage]?.visible === false) {
      setActivePage('accueil');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/');
      }
    }
  }, [activePage, adminSettings.pages]);

  // Synchronize document title & meta description dynamically with active page
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseName = siteConfig.fullName?.trim() || 'G. M.';
    const pageMeta = PAGE_NAV_ITEMS.find((p) => p.id === activePage);
    const pageOverride = activePage !== 'admin' ? adminSettings.pages[activePage] : undefined;
    const activeLabel =
      activePage === 'admin'
        ? 'Atelier Admin'
        : pageOverride?.label?.trim() ||
          pageOverride?.navLabel?.trim() ||
          pageMeta?.label ||
          'Accueil';
    const activeSubtitle =
      activePage === 'admin'
        ? 'Configuration locale complète du site, médias et lecteur 3D.'
        : pageOverride?.subtitle?.trim() || pageMeta?.subtitle || siteConfig.subheadline;

    document.title =
      activePage === 'accueil'
        ? `${baseName} — Atelier numérique, système D & carnets bretons`
        : `${activeLabel} — ${baseName}`;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && activeSubtitle) {
      descMeta.setAttribute('content', activeSubtitle);
    }
    const ogTitleMeta = document.querySelector('meta[property="og:title"]');
    if (ogTitleMeta) {
      ogTitleMeta.setAttribute('content', document.title);
    }
    const ogDescMeta = document.querySelector('meta[property="og:description"]');
    if (ogDescMeta && activeSubtitle) {
      ogDescMeta.setAttribute('content', activeSubtitle);
    }
  }, [activePage, adminSettings.pages, siteConfig.fullName, siteConfig.subheadline]);

  useEffect(() => {
    if (!isMobileMenuOpen && !isExploreMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsExploreMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        isExploreMenuOpen &&
        exploreMenuRef.current &&
        !exploreMenuRef.current.contains(e.target as Node)
      ) {
        setIsExploreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [isMobileMenuOpen, isExploreMenuOpen]);

  const applyNavOverride = (item: NavItemConfig): NavItemConfig | null => {
    if (item.id === 'admin') return item;
    const ov = adminSettings.pages[item.id];
    if (ov?.visible === false) return null;
    return {
      ...item,
      label: ov?.label?.trim() || ov?.navLabel?.trim() || item.label,
      navLabel: ov?.navLabel?.trim() || item.navLabel,
      subtitle: ov?.subtitle?.trim() || item.subtitle,
    };
  };

  const visibleThemeNavItems = THEME_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );
  const visibleExploreNavItems = EXPLORE_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );
  const visiblePageNavItems = PAGE_NAV_ITEMS.map(applyNavOverride).filter(
    (item): item is NavItemConfig => Boolean(item)
  );

  const isExploreSectionActive = visibleExploreNavItems.some((item) => item.id === activePage);

  const navigateToPage = (nextPage: PageId) => {
    const resolvedPage: PageId =
      nextPage !== 'admin' && adminSettings.pages[nextPage]?.visible === false
        ? 'accueil'
        : nextPage;
    const nextPath = getCleanPathForPage(resolvedPage);
    setActivePage(resolvedPage);
    setIsMobileMenuOpen(false);
    setIsExploreMenuOpen(false);
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname !== nextPath || window.location.hash)
    ) {
      window.history.pushState(null, '', nextPath);
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleOpenLocalPlaylists = () => {
    if (activePage !== 'creation-media') {
      navigateToPage('creation-media');
      window.setTimeout(() => {
        document
          .getElementById('mediatheque-locale')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 220);
    } else {
      document
        .getElementById('mediatheque-locale')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePlayPlaylistTrack = (
    playlistId: string,
    trackId: string,
    autoPlay = true
  ) => {
    const targetPl = playlists.find((p) => p.id === playlistId) || playlists[0];
    if (!targetPl) return;
    const targetTrack =
      targetPl.tracks.find((t) => t.id === trackId) || targetPl.tracks[0];
    if (!targetTrack) return;

    setActivePlaylistId(targetPl.id);
    setActiveTrackId(targetTrack.id);
    setIsMediaMinimized(false);
    if (targetTrack.kind === 'video-url') {
      setIsMediaDrawerOpen(true);
    }
    setIsMediaPlaying(autoPlay);
    if (autoPlay) {
      setPlayRequestNonce((n) => n + 1);
    }
  };

  const handlePlayMediaTrack = (trackId: string, autoPlay = true) => {
    const ownerPlaylist =
      playlists.find((pl) => pl.tracks.some((t) => t.id === trackId)) ||
      playlists.find((pl) => pl.id === 'pl-atelier-local') ||
      playlists[0];
    if (ownerPlaylist) {
      handlePlayPlaylistTrack(ownerPlaylist.id, trackId, autoPlay);
    }
  };

  const handleToggleMediaPlay = () => {
    const currentPl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
    const currentTrack =
      currentPl?.tracks.find((t) => t.id === activeTrackId) || currentPl?.tracks[0];
    setIsMediaMinimized(false);
    if (
      currentTrack?.kind === 'suno-embed' ||
      currentTrack?.kind === 'youtube-embed'
    ) {
      setIsMediaPlaying((prev) => {
        const next = !prev;
        setPlayRequestNonce((n) => n + 1);
        return next;
      });
      return;
    }
    setIsMediaPlaying((prev) => !prev);
  };

  const handleStepTrack = (delta: 1 | -1) => {
    const currentPl = playlists.find((p) => p.id === activePlaylistId) || playlists[0];
    if (!currentPl || currentPl.tracks.length === 0) return;
    const currentIdx = Math.max(
      0,
      currentPl.tracks.findIndex((t) => t.id === activeTrackId)
    );
    const nextIdx =
      (currentIdx + delta + currentPl.tracks.length) % currentPl.tracks.length;
    const nextTrack = currentPl.tracks[nextIdx];
    handlePlayPlaylistTrack(currentPl.id, nextTrack.id, true);
  };

  const handleOpenBottomPlayer = () => {
    setIsMediaMinimized(false);
    setIsMediaDrawerOpen(true);
  };

  const handleCreatePlaylist = (input: {
    title: string;
    description: string;
    tags: string[];
    externalUrl?: string;
  }): string => {
    const newId = `pl-custom-${Date.now()}`;
    const newPlaylist: UnifiedPlaylist = {
      id: newId,
      title: input.title.trim(),
      description:
        input.description.trim() || 'Playlist créée localement dans votre bibliothèque.',
      tags: input.tags.length > 0 ? input.tags : ['personnel', 'local'],
      externalUrl: input.externalUrl?.trim() || undefined,
      isLocalCustom: true,
      createdAt: new Date().toISOString(),
      tracks: [],
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    return newId;
  };

  const handleDeletePlaylist = (playlistId: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId || !p.isLocalCustom);
      if (activePlaylistId === playlistId && next[0]) {
        setActivePlaylistId(next[0].id);
        if (next[0].tracks[0]) {
          setActiveTrackId(next[0].tracks[0].id);
        }
      }
      return next;
    });
  };

  const handleUpdatePlaylistTags = (playlistId: string, nextTags: string[]) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === playlistId ? { ...pl, tags: nextTags } : pl))
    );
  };

  const handleAddTrackToPlaylist = (
    playlistId: string,
    track: UnifiedPlaylistTrack
  ) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        return {
          ...pl,
          coverUrl: pl.coverUrl || track.coverUrl,
          tracks: [...pl.tracks, track],
        };
      })
    );
  };

  const collectReferencedLocalMediaKeys = (overrides?: {
    gallery?: GalleryPhotoItem[];
    playlists?: UnifiedPlaylist[];
  }): Set<string> => {
    const refs = new Set<string>();
    const addIfKey = (candidate?: string) => {
      if (candidate && candidate.startsWith(IDB_MEDIA_PREFIX)) refs.add(candidate);
    };
    (overrides?.gallery || galleryItems).forEach((g) => {
      addIfKey(g.localMediaKey);
      addIfKey(g.src);
    });
    workbookItems.forEach((w) => {
      addIfKey(w.localMediaKey);
      addIfKey(w.imageSrc);
    });
    adminSettings.customCards.forEach((c) => {
      addIfKey(c.localMediaKey);
      addIfKey(c.imageSrc);
    });
    Object.values(adminSettings.cardOverrides).forEach((ov) => {
      if (!ov) return;
      addIfKey(ov.localMediaKey);
      addIfKey(ov.imageSrc);
    });
    if (adminSettings.pageLayouts) {
      Object.values(adminSettings.pageLayouts).forEach((blocks) => {
        if (!Array.isArray(blocks)) return;
        blocks.forEach((blk) => {
          if (blk.type === 'hero-explain') {
            addIfKey(blk.localMediaKey);
            addIfKey(blk.imageSrc);
          } else if (blk.type === 'cards-grid') {
            blk.cards.forEach((card) => {
              addIfKey(card.localMediaKey);
              addIfKey(card.imageSrc);
            });
          }
        });
      });
    }
    mediaTracks.forEach((t) => {
      addIfKey(t.localMediaKey);
      addIfKey(t.srcUrl);
    });
    (overrides?.playlists || playlists).forEach((pl) => {
      pl.tracks.forEach((t) => {
        addIfKey(t.localMediaKey);
        addIfKey(t.srcUrl);
      });
    });
    return refs;
  };

  // Safe background cleanup of unreferenced local IndexedDB blobs once public session is settled
  useEffect(() => {
    if (isAdminUnlocked) return;
    const timer = window.setTimeout(() => {
      const referenced = collectReferencedLocalMediaKeys();
      listLocalMediaKeys()
        .then((storedKeys) => {
          for (const key of storedKeys) {
            if (key.startsWith(IDB_MEDIA_PREFIX) && !referenced.has(key)) {
              deleteLocalMediaBlob(key).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminUnlocked]);

  const handleRemoveTrackFromPlaylist = (playlistId: string, trackId: string) => {
    const ownerPl = playlists.find((pl) => pl.id === playlistId);
    const removed = ownerPl?.tracks.find((t) => t.id === trackId);
    const nextPlaylists = playlists.map((pl) =>
      pl.id === playlistId
        ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) }
        : pl
    );
    if (removed?.localMediaKey) {
      const stillReferenced = collectReferencedLocalMediaKeys({ playlists: nextPlaylists });
      if (!stillReferenced.has(removed.localMediaKey)) {
        deleteLocalMediaBlob(removed.localMediaKey).catch(() => {});
      }
    }
    setPlaylists(nextPlaylists);
  };

  const handleAddLocalFilesToPlaylist = async (
    playlistId: string,
    fileList: FileList
  ) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || f.type.startsWith('video/')
    );
    if (files.length === 0) return;

    const targetPlId =
      playlists.some((p) => p.id === playlistId)
        ? playlistId
        : playlists[0]?.id || 'pl-atelier-local';

    const stamp = Date.now();
    const addedMediaTracks: MediaTrack[] = await Promise.all(
      files.map(async (file, idx) => {
        const id = `local-media-${stamp}-${idx}`;
        const isVideo = file.type.startsWith('video/');

        if (adminToken) {
          const uploaded = await uploadAdminMediaFile(
            file,
            isVideo ? 'video' : 'audio',
            adminToken,
            file.name
          );
          if (uploaded.ok && uploaded.url) {
            return {
              id,
              kind: isVideo ? 'video-url' : 'audio-url',
              title: file.name.replace(/\.[^.]+$/, ''),
              categoryLabel: isVideo ? 'Vidéo hébergée' : 'Audio hébergé',
              durationSec: 180,
              description: `Fichier hébergé sur le serveur (${file.name}).`,
              srcUrl: uploaded.url,
              featured: false,
            };
          }
        }

        const localMediaKey = `${IDB_MEDIA_PREFIX}media-${id}`;
        await saveLocalMediaBlob(localMediaKey, file).catch(() => {});
        return {
          id,
          kind: isVideo ? 'video-url' : 'audio-url',
          title: file.name.replace(/\.[^.]+$/, ''),
          categoryLabel: isVideo ? 'Vidéo locale' : 'Audio local',
          durationSec: 180,
          description: `Fichier local chargé depuis votre appareil (${file.name}).`,
          srcUrl: trackBlobUrl(URL.createObjectURL(file)),
          localMediaKey,
          featured: false,
        };
      })
    );

    const addedUnifiedTracks: UnifiedPlaylistTrack[] = addedMediaTracks.map((mt) => ({
      id: mt.id,
      kind: mt.kind === 'video-url' ? 'video-url' : 'audio-url',
      title: mt.title,
      artistOrAlbum: mt.categoryLabel,
      description: mt.description,
      durationSec: mt.durationSec,
      tags: mt.kind === 'video-url' ? ['vidéo', 'local'] : ['audio', 'local'],
      srcUrl: mt.srcUrl,
      localMediaKey: mt.localMediaKey,
      coverUrl: mt.posterSrc,
    }));

    setMediaTracks((prev) => [...addedMediaTracks, ...prev]);
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === targetPlId
          ? { ...pl, tracks: [...addedUnifiedTracks, ...pl.tracks] }
          : pl
      )
    );
    setActivePlaylistId(targetPlId);
    setActiveTrackId(addedUnifiedTracks[0].id);
    setIsMediaMinimized(false);
    if (addedUnifiedTracks[0].kind === 'video-url') {
      setIsMediaDrawerOpen(true);
    }
    setIsMediaPlaying(true);
  };

  const handleAddLocalMediaFromDock = (
    fileList: FileList,
    targetPlaylistId?: string
  ) => {
    handleAddLocalFilesToPlaylist(
      targetPlaylistId || 'pl-atelier-local',
      fileList
    );
  };

  const handleChangeMediaTracks = (nextTracks: MediaTrack[]) => {
    setMediaTracks(nextTracks);
    const localDefaults = buildInitialUnifiedPlaylists(nextTracks)[0];
    if (!localDefaults) return;
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === 'pl-atelier-local'
          ? {
              ...pl,
              tracks: localDefaults.tracks,
            }
          : pl
      )
    );
  };

  const handleUnlockAdmin = async (
    passcodeAttempt: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeAttempt }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Code d’accès incorrect.' };
      }
      setAdminToken(data.token);
      if (data.source) setAdminAuthSource(data.source);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur d’authentification.' };
    }
  };

  const handleClaimAdmin = async (
    passcode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Impossible de définir le code d’accès.' };
      }
      setAdminToken(data.token);
      setAdminAuthSource(data.source || 'claimed');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur.' };
    }
  };

  const handleLockAdmin = () => {
    setAdminToken(null);
  };

  const handleChangeAdminPasscode = async (
    nextPasscode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return { ok: false, error: 'Session administrateur expirée.' };
    }
    try {
      const res = await fetch('/api/admin/auth/change-passcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ nextPasscode }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Mise à jour impossible.' };
      }
      if (data.token) setAdminToken(data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Impossible de joindre le serveur.' };
    }
  };

  const readExtendedLocalData = () => {
    const tools = readStoredJson<unknown[] | null>('gm-atelier-outils-utilises-v1', null);
    const checkedNoteIds = readStoredJson<string[]>('gm-atelier-notebook-checks-v1', []);
    const votes = readStoredJson<Record<string, 'like' | 'dislike'>>(
      'gm-atelier-ideabox-votes-v1',
      {}
    );
    const customNotes = readStoredJson<unknown[]>('gm-atelier-notebook-custom-v1', []);
    const customRefs = readStoredJson<unknown[]>('gm-atelier-refs-custom-v1', []);
    const refOverrides = readStoredJson<Record<string, unknown>>('gm-atelier-refs-overrides-v1', {});
    let auditMarkdown: string | undefined;
    try {
      const savedAudit = window.localStorage.getItem('gm-atelier-audit-md-v1');
      if (savedAudit && savedAudit.trim().length > 0) {
        auditMarkdown = savedAudit;
      }
    } catch {
      // Ignore storage read error
    }
    return {
      ...(Array.isArray(tools) ? { tools } : {}),
      ideas: {
        checkedNoteIds: Array.isArray(checkedNoteIds) ? checkedNoteIds : [],
        votes: votes && typeof votes === 'object' ? votes : {},
        customNotes: Array.isArray(customNotes) ? customNotes : [],
      },
      references: {
        custom: Array.isArray(customRefs) ? customRefs : [],
        overrides: refOverrides && typeof refOverrides === 'object' ? refOverrides : {},
      },
      ...(auditMarkdown ? { auditMarkdown } : {}),
    };
  };

  const buildSerializableSitePayload = () => {
    const isEphemeralOrIdb = (u?: string) =>
      Boolean(u && (u.startsWith('blob:') || u.startsWith(IDB_MEDIA_PREFIX)));
    let omittedLocalMedia = 0;

    const cleanCards = adminSettings.customCards.map((c) => {
      if (c.localMediaKey || isEphemeralOrIdb(c.imageSrc)) {
        omittedLocalMedia += 1;
        return { ...c, imageSrc: undefined, localMediaKey: undefined };
      }
      return c;
    });

    const cleanOverrides: AdminSiteSettings['cardOverrides'] = {};
    Object.entries(adminSettings.cardOverrides).forEach(([id, ov]) => {
      if (!ov) return;
      if (ov.localMediaKey || isEphemeralOrIdb(ov.imageSrc)) {
        omittedLocalMedia += 1;
        cleanOverrides[id] = { ...ov, imageSrc: undefined, localMediaKey: undefined };
      } else {
        cleanOverrides[id] = ov;
      }
    });

    const cleanModels3d = adminSettings.models3d.map((m) => {
      if (m.sourceType === 'idb') {
        omittedLocalMedia += 1;
      }
      return m;
    });

    const cleanPageLayouts = adminSettings.pageLayouts
      ? Object.fromEntries(
          Object.entries(adminSettings.pageLayouts).map(([pageKey, blocks]) => [
            pageKey,
            Array.isArray(blocks)
              ? blocks.map((blk) => {
                  if (blk.type === 'hero-explain') {
                    if (blk.localMediaKey || isEphemeralOrIdb(blk.imageSrc)) {
                      omittedLocalMedia += 1;
                      return { ...blk, imageSrc: undefined, localMediaKey: undefined };
                    }
                    return blk;
                  }
                  if (blk.type === 'cards-grid') {
                    return {
                      ...blk,
                      cards: blk.cards.map((card) => {
                        if (card.localMediaKey || isEphemeralOrIdb(card.imageSrc)) {
                          omittedLocalMedia += 1;
                          return { ...card, imageSrc: undefined, localMediaKey: undefined };
                        }
                        return card;
                      }),
                    };
                  }
                  return blk;
                })
              : blocks,
          ])
        )
      : undefined;

    const cleanGallery = galleryItems.filter((g) => {
      if (g.localMediaKey || isEphemeralOrIdb(g.src)) {
        omittedLocalMedia += 1;
        return false;
      }
      return true;
    });

    const cleanWorkbook = workbookItems.map((w) => {
      if (w.localMediaKey || isEphemeralOrIdb(w.imageSrc)) {
        omittedLocalMedia += 1;
        return { ...w, imageSrc: undefined, localMediaKey: undefined };
      }
      return w;
    });

    const cleanTracks = mediaTracks.filter((t) => {
      if (t.localMediaKey || isEphemeralOrIdb(t.srcUrl)) {
        omittedLocalMedia += 1;
        return false;
      }
      return true;
    });

    const cleanPlaylists = playlists.map((pl) => ({
      ...pl,
      tracks: pl.tracks.filter((t) => {
        if (t.localMediaKey || isEphemeralOrIdb(t.srcUrl)) {
          omittedLocalMedia += 1;
          return false;
        }
        return true;
      }),
    }));

    const extended = readExtendedLocalData();
    const payload = {
      siteConfig,
      adminSettings: {
        ...adminSettings,
        customCards: cleanCards,
        cardOverrides: cleanOverrides,
        models3d: cleanModels3d,
        pageLayouts: cleanPageLayouts,
      },
      galleryItems: cleanGallery,
      workbookItems: cleanWorkbook,
      mediaTracks: cleanTracks,
      playlists: cleanPlaylists,
      ...extended,
    };

    return { payload, omittedLocalMedia };
  };

  const applySerializedSitePayload = (parsedRaw: unknown): boolean => {
    try {
      const parsed = parsedRaw as {
        siteConfig?: SiteContentConfig;
        adminSettings?: AdminSiteSettings;
        galleryItems?: GalleryPhotoItem[];
        workbookItems?: WorkbookItem[];
        mediaTracks?: MediaTrack[];
        playlists?: UnifiedPlaylist[];
        tools?: Array<Record<string, unknown>>;
        ideas?: {
          checkedNoteIds?: string[];
          votes?: Record<string, 'like' | 'dislike'>;
          customNotes?: unknown[];
        };
        references?: {
          custom?: Array<Record<string, unknown>>;
          overrides?: Record<string, Record<string, unknown>>;
        };
        auditMarkdown?: string;
      };
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;

      if (parsed.siteConfig && typeof parsed.siteConfig.headline === 'string') {
        setSiteConfig({
          ...INITIAL_SITE_CONFIG,
          ...parsed.siteConfig,
          bench: {
            ...INITIAL_SITE_CONFIG.bench,
            ...(parsed.siteConfig.bench || {}),
          },
        });
      }

      if (parsed.adminSettings && typeof parsed.adminSettings === 'object') {
        const imp = parsed.adminSettings;
        const sanitizeCard = <T extends { imageSrc?: string; externalUrl?: string }>(c: T): T => ({
          ...c,
          ...(c.imageSrc !== undefined ? { imageSrc: sanitizeImageSrc(c.imageSrc) } : {}),
          ...(c.externalUrl !== undefined ? { externalUrl: sanitizeExternalUrl(c.externalUrl) } : {}),
        });

        const safeOverrides: AdminSiteSettings['cardOverrides'] = {};
        if (imp.cardOverrides && typeof imp.cardOverrides === 'object') {
          Object.entries(imp.cardOverrides).forEach(([id, ov]) => {
            if (!ov || typeof ov !== 'object') return;
            safeOverrides[id] = sanitizeCard(ov);
          });
        }

        const safeLayouts: AdminSiteSettings['pageLayouts'] = {};
        if (imp.pageLayouts && typeof imp.pageLayouts === 'object') {
          Object.entries(imp.pageLayouts).forEach(([pageKey, blocks]) => {
            if (!Array.isArray(blocks)) return;
            safeLayouts[pageKey as PublicPageId] = blocks.map((blk) => {
              if (blk.type === 'hero-explain') {
                return {
                  ...blk,
                  imageSrc: blk.imageSrc ? sanitizeImageSrc(blk.imageSrc) : undefined,
                };
              }
              if (blk.type === 'cards-grid') {
                return {
                  ...blk,
                  cards: Array.isArray(blk.cards) ? blk.cards.map(sanitizeCard) : [],
                };
              }
              if (blk.type === 'cta-banner') {
                return {
                  ...blk,
                  actions: Array.isArray(blk.actions)
                    ? blk.actions.map((act) => ({
                        ...act,
                        externalUrl: act.externalUrl
                          ? sanitizeExternalUrl(act.externalUrl)
                          : undefined,
                      }))
                    : [],
                };
              }
              return blk;
            });
          });
        }

        const safeModels3d = Array.isArray(imp.models3d)
          ? imp.models3d.map((m) => ({
              ...m,
              url: m.url ? sanitizeExternalUrl(m.url) : undefined,
            }))
          : [];

        setAdminSettings({
          ...INITIAL_ADMIN_SITE_SETTINGS,
          ...imp,
          pages: imp.pages || {},
          ui: {
            ...INITIAL_ADMIN_SITE_SETTINGS.ui,
            ...(imp.ui || {}),
          },
          customCards: Array.isArray(imp.customCards) ? imp.customCards.map(sanitizeCard) : [],
          cardOverrides: safeOverrides,
          deletedDefaultCardIds: Array.isArray(imp.deletedDefaultCardIds)
            ? imp.deletedDefaultCardIds
            : [],
          models3d:
            safeModels3d.length > 0 ? safeModels3d : INITIAL_ADMIN_SITE_SETTINGS.models3d,
          pageLayouts: safeLayouts,
        });
      }

      if (Array.isArray(parsed.galleryItems) && parsed.galleryItems.length > 0) {
        setGalleryItems(
          parsed.galleryItems.map((g) => ({
            ...g,
            src: sanitizeImageSrc(normalizeAssetUrl(g.src)),
          }))
        );
      }

      if (Array.isArray(parsed.workbookItems) && parsed.workbookItems.length > 0) {
        setWorkbookItems(
          parsed.workbookItems
            .filter((item) => !item.id.startsWith('wb-the-steady'))
            .map((item) => ({
              ...item,
              imageSrc: sanitizeImageSrc(normalizeAssetUrl(item.imageSrc)),
            }))
        );
      }

      let nextTracksForPlaylists = mediaTracks;
      if (Array.isArray(parsed.mediaTracks)) {
        const cleanedTracks = parsed.mediaTracks
          .filter(
            (t) =>
              !LEGACY_SYNTH_IDS.has(t.id) &&
              !t.id.startsWith('media-steady') &&
              t.kind !== 'audio-synth'
          )
          .map((t) => ({
            ...t,
            srcUrl: t.srcUrl ? sanitizeExternalUrl(t.srcUrl) : undefined,
            posterSrc: t.posterSrc ? sanitizeImageSrc(t.posterSrc) : undefined,
          }));
        nextTracksForPlaylists = cleanedTracks;
        setMediaTracks(cleanedTracks);
      }

      if (Array.isArray(parsed.playlists) && parsed.playlists.length > 0) {
        const sanitizedPls = parsed.playlists.map((pl) => ({
          ...pl,
          coverUrl: pl.coverUrl ? sanitizeImageSrc(pl.coverUrl) : undefined,
          externalUrl: pl.externalUrl ? sanitizeExternalUrl(pl.externalUrl) : undefined,
          tracks: Array.isArray(pl.tracks)
            ? pl.tracks.map((tr) => ({
                ...tr,
                srcUrl: tr.srcUrl ? sanitizeExternalUrl(tr.srcUrl) : undefined,
                embedUrl: tr.embedUrl ? sanitizeEmbedUrl(tr.embedUrl) : undefined,
                externalUrl: tr.externalUrl ? sanitizeExternalUrl(tr.externalUrl) : undefined,
                coverUrl: tr.coverUrl ? sanitizeImageSrc(tr.coverUrl) : undefined,
              }))
            : [],
        }));
        setPlaylists(
          mergeStoredPlaylistsWithDefaults(
            sanitizedPls,
            buildInitialUnifiedPlaylists(nextTracksForPlaylists)
          )
        );
      }

      // Unified extended sections (Tools, Ideas, References, Audit Markdown)
      try {
        if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
          const cleanTools = parsed.tools.map((t) => ({
            ...t,
            ...(typeof t.url === 'string' ? { url: sanitizeExternalUrl(t.url) } : {}),
          }));
          window.localStorage.setItem('gm-atelier-outils-utilises-v1', JSON.stringify(cleanTools));
        }
        if (parsed.ideas && typeof parsed.ideas === 'object') {
          if (Array.isArray(parsed.ideas.checkedNoteIds)) {
            window.localStorage.setItem(
              'gm-atelier-notebook-checks-v1',
              JSON.stringify(parsed.ideas.checkedNoteIds)
            );
          }
          if (parsed.ideas.votes && typeof parsed.ideas.votes === 'object') {
            window.localStorage.setItem(
              'gm-atelier-ideabox-votes-v1',
              JSON.stringify(parsed.ideas.votes)
            );
          }
          if (Array.isArray(parsed.ideas.customNotes)) {
            window.localStorage.setItem(
              'gm-atelier-notebook-custom-v1',
              JSON.stringify(parsed.ideas.customNotes)
            );
          }
        }
        if (parsed.references && typeof parsed.references === 'object') {
          if (Array.isArray(parsed.references.custom)) {
            const cleanCustomRefs = parsed.references.custom.map((r) => ({
              ...r,
              ...(typeof r.linkHref === 'string'
                ? { linkHref: sanitizeExternalUrl(r.linkHref) }
                : {}),
            }));
            window.localStorage.setItem(
              'gm-atelier-refs-custom-v1',
              JSON.stringify(cleanCustomRefs)
            );
          }
          if (parsed.references.overrides && typeof parsed.references.overrides === 'object') {
            const cleanRefOv: Record<string, Record<string, unknown>> = {};
            Object.entries(parsed.references.overrides).forEach(([k, v]) => {
              if (!v || typeof v !== 'object') return;
              cleanRefOv[k] = {
                ...v,
                ...(typeof v.linkHref === 'string'
                  ? { linkHref: sanitizeExternalUrl(v.linkHref) }
                  : {}),
              };
            });
            window.localStorage.setItem(
              'gm-atelier-refs-overrides-v1',
              JSON.stringify(cleanRefOv)
            );
          }
        }
        if (typeof parsed.auditMarkdown === 'string' && parsed.auditMarkdown.trim().length > 0) {
          window.localStorage.setItem('gm-atelier-audit-md-v1', parsed.auditMarkdown);
        }
        window.dispatchEvent(new CustomEvent('gm-atelier-storage-sync'));
      } catch {
        // Ignore extended localStorage restore failure
      }

      return true;
    } catch {
      return false;
    }
  };

  // Load published site configuration from server on initial startup
  useEffect(() => {
    let cancelled = false;
    const loadServerState = async () => {
      try {
        const res = await fetch('/api/site-state');
        if (!res.ok) return;
        const data = (await res.json()) as {
          state?: (Record<string, unknown> & { updatedAt?: string }) | null;
        };
        if (!cancelled && data?.state && typeof data.state === 'object') {
          applySerializedSitePayload(data.state);
          if (typeof data.state.updatedAt === 'string') {
            setServerSyncAt(data.state.updatedAt);
          }
          setServerSyncStatus('saved');
        }
      } catch {
        // Offline or unreachable server — keep localStorage defaults
      } finally {
        if (!cancelled) {
          window.setTimeout(() => {
            isHydratingServerRef.current = false;
          }, 50);
        }
      }
    };
    loadServerState().catch(() => {});
    return () => {
      cancelled = true;
    };
    // Run once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncSiteStateToServer = async (force = false): Promise<boolean> => {
    if (!adminToken) return false;
    const { payload } = buildSerializableSitePayload();
    const serialized = JSON.stringify(payload);
    if (!force && serialized === lastSyncedHashRef.current) {
      setHasPendingServerChanges(false);
      return true;
    }
    setServerSyncStatus('saving');
    try {
      const res = await fetch('/api/admin/site-state', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: serialized,
      });
      if (!res.ok) {
        setServerSyncStatus('error');
        return false;
      }
      const data = (await res.json()) as { ok?: boolean; updatedAt?: string };
      lastSyncedHashRef.current = serialized;
      if (data.updatedAt) setServerSyncAt(data.updatedAt);
      setHasPendingServerChanges(false);
      setServerSyncStatus('saved');
      return true;
    } catch {
      setServerSyncStatus('error');
      return false;
    }
  };

  // Track pending edits and debounce automatic publication when autoPublishToServer is enabled
  useEffect(() => {
    if (!isAdminUnlocked || !adminToken || isHydratingServerRef.current) return;
    const { payload } = buildSerializableSitePayload();
    const currentHash = JSON.stringify(payload);
    if (!lastSyncedHashRef.current && serverSyncStatus === 'saved') {
      lastSyncedHashRef.current = currentHash;
      setHasPendingServerChanges(false);
      return;
    }
    const dirty = currentHash !== lastSyncedHashRef.current;
    setHasPendingServerChanges(dirty);

    if (!autoPublishToServer || !dirty) return;
    const timer = window.setTimeout(() => {
      syncSiteStateToServer(false).catch(() => {});
    }, 850);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    autoPublishToServer,
    isAdminUnlocked,
    adminToken,
    serverSyncStatus,
    siteConfig,
    adminSettings,
    galleryItems,
    workbookItems,
    mediaTracks,
    playlists,
    localChangeTick,
  ]);

  const handleExportBackupJson = (): { omittedLocalMedia: number } => {
    const { payload, omittedLocalMedia } = buildSerializableSitePayload();
    const exportObj = {
      exportedAt: new Date().toISOString(),
      ...payload,
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atelier-gm-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { omittedLocalMedia };
  };

  const handleImportBackupJson = (rawText: string): boolean => {
    try {
      const parsed = JSON.parse(rawText);
      const ok = applySerializedSitePayload(parsed);
      if (ok && adminToken) {
        window.setTimeout(() => {
          syncSiteStateToServer(true).catch(() => {});
        }, 120);
      }
      return ok;
    } catch {
      return false;
    }
  };

  const handleResetAllStudioData = () => {
    createdBlobUrlsRef.current.forEach((u) => revokeBlobUrlSafe(u));
    createdBlobUrlsRef.current.clear();

    setSiteConfig(INITIAL_SITE_CONFIG);
    setAdminSettings(INITIAL_ADMIN_SITE_SETTINGS);
    setGalleryItems(INITIAL_GALLERY_ITEMS);
    setWorkbookItems(INITIAL_WORKBOOK_ITEMS);
    setMediaTracks(INITIAL_MEDIA_TRACKS);
    const resetPlaylists = buildInitialUnifiedPlaylists(INITIAL_MEDIA_TRACKS);
    setPlaylists(resetPlaylists);
    setActivePlaylistId(resetPlaylists[0]?.id || 'pl-suno-histoire');
    setActiveTrackId(resetPlaylists[0]?.tracks[0]?.id || '');

    try {
      [
        'gm-atelier-outils-utilises-v1',
        'gm-atelier-notebook-checks-v1',
        'gm-atelier-ideabox-votes-v1',
        'gm-atelier-notebook-custom-v1',
        'gm-atelier-refs-custom-v1',
        'gm-atelier-refs-overrides-v1',
        'gm-atelier-audit-md-v1',
      ].forEach((k) => window.localStorage.removeItem(k));
      window.dispatchEvent(new CustomEvent('gm-atelier-storage-sync'));
    } catch {
      // Ignore storage error
    }

    if (adminToken) {
      fetch('/api/admin/site-state', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
        .then(() => {
          lastSyncedHashRef.current = '';
          setServerSyncAt(null);
          setServerSyncStatus('idle');
        })
        .catch(() => {});
    }

    clearLocal3DFiles().catch(() => {});
    clearLocalMediaBlobs().catch(() => {});
  };

  const handleAddGalleryPhoto = async (
    fileList: FileList,
    category: GalleryCategory,
    targetSlotId?: string
  ) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const categoryMeta: Record<
      GalleryCategory,
      { label: string; color: GalleryPhotoItem['accentColor'] }
    > = {
      'visites-monuments-nature': { label: 'Visites, Monuments & Nature', color: 'blue' },
      'bricolage-jardin': {
        label: 'Bricolage, Couture, Modélisme & Jardinage',
        color: 'emerald',
      },
      'cuisine-gastronomie': { label: 'Cuisine & Gastronomie', color: 'rose' },
      'tech-ia-visuel': { label: 'Tech, IA & Clins d’œil visuels', color: 'amber' },
    };

    if (targetSlotId && files[0]) {
      const optimized = await optimizeLocalImageFile(files[0]);
      let nextSrc: string | undefined;
      let nextKey: string | undefined;

      if (adminToken) {
        const uploaded = await uploadAdminMediaFile(optimized, 'image', adminToken, files[0].name);
        if (uploaded.ok && uploaded.url) {
          nextSrc = uploaded.url;
        }
      }

      if (!nextSrc) {
        nextKey = `${IDB_MEDIA_PREFIX}photo-${targetSlotId}-${Date.now()}`;
        await saveLocalMediaBlob(nextKey, optimized).catch(() => {});
        nextSrc = trackBlobUrl(URL.createObjectURL(optimized));
      }

      const oldKey = galleryItems.find((item) => item.id === targetSlotId)?.localMediaKey;
      const nextGallery = galleryItems.map((item) => {
        if (item.id !== targetSlotId) return item;
        revokeTrackedBlobUrl(item.src);
        return {
          ...item,
          src: nextSrc!,
          localMediaKey: nextKey,
          caption: nextKey
            ? `Aperçu local optimisé enregistré (${files[0].name})`
            : `Photo hébergée sur le serveur (${files[0].name})`,
        };
      });
      if (oldKey && oldKey !== nextKey) {
        const refs = collectReferencedLocalMediaKeys({ gallery: nextGallery });
        if (!refs.has(oldKey)) {
          deleteLocalMediaBlob(oldKey).catch(() => {});
        }
      }
      setGalleryItems(nextGallery);
      return;
    }

    const stamp = Date.now();
    const optimizedList = await Promise.all(
      files.map((file) => optimizeLocalImageFile(file))
    );
    const newEntries: GalleryPhotoItem[] = await Promise.all(
      files.map(async (file, idx) => {
        const id = `local-${stamp}-${idx}`;
        const blob = optimizedList[idx] || file;

        if (adminToken) {
          const uploaded = await uploadAdminMediaFile(blob, 'image', adminToken, file.name);
          if (uploaded.ok && uploaded.url) {
            return {
              id,
              category,
              categoryLabel: categoryMeta[category].label,
              title: file.name.replace(/\.[^.]+$/, ''),
              caption: 'Photo hébergée sur le serveur de l’atelier',
              src: uploaded.url,
              accentColor: categoryMeta[category].color,
            };
          }
        }

        const localMediaKey = `${IDB_MEDIA_PREFIX}photo-${id}`;
        await saveLocalMediaBlob(localMediaKey, blob).catch(() => {});
        return {
          id,
          category,
          categoryLabel: categoryMeta[category].label,
          title: file.name.replace(/\.[^.]+$/, ''),
          caption: 'Photo locale optimisée enregistrée dans le navigateur',
          src: trackBlobUrl(URL.createObjectURL(blob)),
          localMediaKey,
          accentColor: categoryMeta[category].color,
        };
      })
    );

    setGalleryItems((prev) => [...newEntries, ...prev]);
  };

  return (
    <div id="top" className="relative min-h-screen bg-atelier-sage text-[#142822] flex flex-col">
      {/* Reading progress rail */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none bg-[#163029]/10"
      >
        <div
          className="h-full w-full origin-left bg-gradient-to-r from-[#34D399] via-[#D4A373] to-[#0284C7] transition-transform duration-100"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Subtle pastel mint & sky ambient depth */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="animate-atelier-glow absolute -top-28 right-[8%] w-[30rem] h-[30rem] rounded-full bg-[#7DD3FC]/25 blur-3xl" />
        <div className="animate-atelier-glow absolute bottom-[-8rem] left-[6%] w-[28rem] h-[28rem] rounded-full bg-[#86EFAC]/25 blur-3xl" />
      </div>

      {/* Clean Sticky Top Bar (3 zones on desktop, burger menu on mobile/tablet) */}
      <header className="sticky top-0 z-40 border-b border-[#163029]/12 bg-[#F4FAF6]/94 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 md:h-20 flex items-center justify-between gap-3">
          <a
            href="/"
            aria-label={`Accueil — ${effectiveDossier.fullName}`}
            onClick={(e) => {
              e.preventDefault();
              navigateToPage('accueil');
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0 min-h-[44px] py-1 group"
          >
            <img
              src={BRAND_LOGO_SRC}
              alt={`Logo ${effectiveDossier.fullName}`}
              referrerPolicy="no-referrer"
              decoding="async"
              className="h-12 sm:h-14 md:h-16 w-auto block transition-transform duration-200 group-hover:scale-105"
            />
          </a>

          <nav
            aria-label="Navigation principale par thèmes"
            className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-[12px] xl:text-[13px] font-medium text-[#345448] min-w-0"
          >
            {visibleThemeNavItems.map((item) => {
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={getCleanPathForPage(item.id)}
                  title={`${item.label} — ${item.subtitle}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPage(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center px-0.5 transition-all duration-150 hover:scale-[1.03] ${
                    isActive
                      ? 'text-[#0369A1] font-semibold underline underline-offset-8 decoration-2 decoration-[#0284C7]'
                      : 'hover:text-[#122922] hover:underline underline-offset-8 decoration-[#163029]/30'
                  }`}
                >
                  {item.navLabel}
                </a>
              );
            })}

            {/* Explorer Dropdown (Vues transversales en français clair : Créations, Photos, Idées, Références) */}
            {visibleExploreNavItems.length > 0 && (
              <div ref={exploreMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsExploreMenuOpen((prev) => !prev)}
                  aria-expanded={isExploreMenuOpen}
                  aria-haspopup="menu"
                  className={`whitespace-nowrap shrink-0 min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border transition-all duration-150 ${
                    isExploreSectionActive || isExploreMenuOpen
                      ? 'bg-[#E0F2FE] border-[#0284C7]/45 text-[#0369A1] font-semibold'
                      : 'border-[#163029]/12 bg-[#EAF4EE]/80 text-[#26463B] hover:border-[#0284C7]/40 hover:text-[#122922]'
                  }`}
                >
                  <span>
                    {isExploreSectionActive
                      ? visibleExploreNavItems.find((i) => i.id === activePage)?.navLabel ||
                        'Explorer'
                      : 'Explorer'}
                  </span>
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isExploreMenuOpen ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {isExploreMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Vues transversales"
                    className="absolute right-0 mt-2 w-72 rounded-2xl atelier-card border border-[#163029]/15 bg-[#F7FCF9]/98 backdrop-blur-xl shadow-xl p-2 space-y-1 z-50 animate-kiosk-fade"
                  >
                    <p className="px-2.5 pt-1 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#3D5E52]">
                      Vues transversales
                    </p>
                    {visibleExploreNavItems.map((item) => {
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => navigateToPage(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-[#E0F2FE] text-[#0369A1]'
                              : 'text-[#122922] hover:bg-[#E2EFE6]/80'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-semibold leading-tight">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#3D5E52] truncate mt-0.5">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="font-mono text-xs text-[#0369A1] shrink-0" aria-hidden="true">
                            →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <GlobalSiteSearch
              pages={visiblePageNavItems}
              playlists={playlists}
              galleryItems={galleryItems.filter((g) => !g.hidden)}
              workbookItems={workbookItems.filter((w) => !w.hidden)}
              adminSettings={adminSettings}
              onNavigatePage={navigateToPage}
              onPlayPlaylistTrack={(playlistId, trackId) =>
                handlePlayPlaylistTrack(playlistId, trackId, true)
              }
            />
            {adminSettings.pages.contact?.visible !== false && (
              <button
                type="button"
                onClick={() => navigateToPage('contact')}
                aria-current={activePage === 'contact' ? 'page' : undefined}
                className={`hidden lg:inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-xs xl:text-sm font-semibold rounded-xl active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
                  activePage === 'contact'
                    ? 'bg-[#0369A1] text-white shadow-xs'
                    : 'bg-[#163029] text-[#F4FAF6] hover:bg-[#1E4339]'
                }`}
              >
                {adminSettings.pages.contact?.navLabel || 'Contact'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-burger-menu"
              aria-label={isMobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu des pages'}
              className="lg:hidden inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#163029]/15 bg-[#E6F1EA] text-xs font-semibold text-[#122922] hover:border-[#0284C7]/50 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              {isMobileMenuOpen ? (
                <svg
                  className="w-4 h-4 text-[#0369A1]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4 text-[#122922]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
              <span>{isMobileMenuOpen ? 'Fermer' : 'Menu'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Burger Menu Drawer (2 clear groups: Par grand thème + Vues complètes & atelier) */}
      {isMobileMenuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsMobileMenuOpen(false)}
            className="lg:hidden fixed inset-0 z-30 bg-[#0C1D18]/35 backdrop-blur-xs"
          />
          <nav
            id="mobile-burger-menu"
            aria-label="Menu mobile des pages"
            className="lg:hidden fixed top-16 md:top-20 left-0 right-0 z-40 border-b border-[#163029]/15 bg-[#F4FAF6]/98 backdrop-blur-xl shadow-2xl px-4 py-4 max-h-[calc(100dvh-5rem)] overflow-y-auto animate-kiosk-fade"
          >
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-semibold text-[#1E5643] px-1">
                  Par grand thème
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ...(visiblePageNavItems.some((p) => p.id === 'accueil')
                      ? [visiblePageNavItems.find((p) => p.id === 'accueil')!]
                      : []),
                    ...visibleThemeNavItems,
                  ].map((item) => {
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateToPage(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-h-[52px] w-full text-left px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[#E0F2FE] border-[#0284C7]/50 text-[#0369A1] shadow-xs'
                            : 'atelier-card border-[#163029]/12 text-[#122922] hover:border-[#0284C7]/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#3D5E52] truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        <span className="font-mono text-xs shrink-0 text-[#0369A1]" aria-hidden="true">
                          →
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#163029]/10">
                <p className="font-mono text-[11px] font-semibold text-[#8A562C] px-1">
                  Vues complètes &amp; atelier
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ...visibleExploreNavItems,
                    ...(visiblePageNavItems.some((p) => p.id === 'contact')
                      ? [visiblePageNavItems.find((p) => p.id === 'contact')!]
                      : []),
                  ].map((item) => {
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateToPage(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-h-[52px] w-full text-left px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[#E0F2FE] border-[#0284C7]/50 text-[#0369A1] shadow-xs'
                            : 'atelier-card border-[#163029]/12 text-[#122922] hover:border-[#0284C7]/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#3D5E52] truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        <span className="font-mono text-xs shrink-0 text-[#0369A1]" aria-hidden="true">
                          →
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => navigateToPage('admin')}
                    aria-current={activePage === 'admin' ? 'page' : undefined}
                    className="sm:col-span-2 min-h-[48px] w-full text-left px-4 py-2.5 rounded-2xl atelier-wood border border-[#B47846]/30 text-[#23170E] flex items-center justify-between gap-3"
                  >
                    <span className="font-display text-sm font-semibold">
                      Atelier Admin (textes, créations &amp; audit IA)
                    </span>
                    <span className="font-mono text-xs text-[#8A562C]" aria-hidden="true">
                      →
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </nav>
        </>
      )}

      {/* Subtle top-docked 'Remonter' cue when scrolled down on longer views */}
      {scrollY >= 260 && (
        <div className="fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Remonter en haut de la page"
            className="pointer-events-auto inline-flex items-center gap-1.5 h-7 px-3 rounded-b-xl border border-t-0 border-[#163029]/15 bg-[#F4FAF6]/92 backdrop-blur-md text-[11px] sm:text-xs font-medium text-[#2E4D41] hover:text-[#0369A1] hover:bg-white shadow-sm transition-colors whitespace-nowrap"
          >
            <svg
              className="w-3.5 h-3.5 text-[#0369A1]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m18 15-6-6-6 6" />
            </svg>
            <span>Haut de page</span>
          </button>
        </div>
      )}

      {/* Active Page Content */}
      <main className="relative z-10 flex-1 w-full">
        <AppErrorBoundary resetKey={activePage} onResetHome={() => navigateToPage('accueil')}>
          <PersonalSitePreview
            dossier={effectiveDossier}
            siteConfig={siteConfig}
            onUpdateSiteConfig={setSiteConfig}
            adminSettings={adminSettings}
            onUpdateAdminSettings={setAdminSettings}
            logoSrc={BRAND_LOGO_SRC}
            primaryPhotoSrc={PRIMARY_PHOTO_SRC}
            secondaryPhotoSrc={SECONDARY_PHOTO_SRC}
            galleryItems={galleryItems}
            onChangeGalleryItems={setGalleryItems}
            workbookItems={workbookItems}
            onChangeWorkbookItems={setWorkbookItems}
            mediaTracks={mediaTracks}
            onChangeMediaTracks={handleChangeMediaTracks}
            onPlayMedia={handlePlayMediaTrack}
            playlists={playlists}
            onChangePlaylists={setPlaylists}
            activePlaylistId={activePlaylistId}
            activeTrackId={activeTrackId}
            isMediaPlaying={isMediaPlaying}
            onPlayPlaylistTrack={handlePlayPlaylistTrack}
            onToggleMediaPlay={handleToggleMediaPlay}
            onStepTrack={handleStepTrack}
            onOpenBottomPlayer={handleOpenBottomPlayer}
            onOpenLocalPlaylists={handleOpenLocalPlaylists}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onUpdatePlaylistTags={handleUpdatePlaylistTags}
            onAddTrackToPlaylist={handleAddTrackToPlaylist}
            onAddLocalFilesToPlaylist={handleAddLocalFilesToPlaylist}
            onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
            adminAuthSource={adminAuthSource}
            adminToken={adminToken}
            isAdminUnlocked={isAdminUnlocked}
            onUnlockAdmin={handleUnlockAdmin}
            onClaimAdmin={handleClaimAdmin}
            onLockAdmin={handleLockAdmin}
            onChangeAdminPin={handleChangeAdminPasscode}
            onExportBackupJson={handleExportBackupJson}
            onImportBackupJson={handleImportBackupJson}
            onResetAllStudioData={handleResetAllStudioData}
            serverSyncStatus={serverSyncStatus}
            serverSyncAt={serverSyncAt}
            onSyncServerNow={() => syncSiteStateToServer(true)}
            autoPublishToServer={autoPublishToServer}
            hasPendingServerChanges={hasPendingServerChanges}
            onToggleAutoPublish={() => setAutoPublishToServer((v) => !v)}
            activePage={activePage}
            pages={visiblePageNavItems.length > 0 ? visiblePageNavItems : PAGE_NAV_ITEMS}
            onNavigatePage={navigateToPage}
            onAddGalleryPhoto={handleAddGalleryPhoto}
          />
        </AppErrorBoundary>
      </main>

      <footer className="relative z-10 border-t border-[#163029]/12 bg-[#E3EFE7]/90 pt-8 pb-20 sm:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#345448] text-center sm:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <img
              src={BRAND_LOGO_SRC}
              alt={`Logo ${effectiveDossier.fullName}`}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="h-9 w-auto block shrink-0"
            />
            <span>
              © {new Date().getFullYear()} {effectiveDossier.fullName} ·{' '}
              {adminSettings.ui.footerSignature?.trim() ||
                `${effectiveDossier.publicRole} · ${effectiveDossier.domain}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigateToPage('admin')}
              className="min-h-[44px] sm:min-h-[40px] px-2.5 font-mono text-xs text-[#8A562C] hover:text-[#23170E] hover:underline transition-colors inline-flex items-center"
            >
              Atelier Admin
            </button>
            {adminSettings.pages.contact?.visible !== false && (
              <>
                <span aria-hidden="true" className="text-[#163029]/25">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => navigateToPage('contact')}
                  className="min-h-[44px] sm:min-h-[40px] px-2 font-medium text-[#0369A1] hover:text-[#122922] transition-colors inline-flex items-center"
                >
                  {adminSettings.pages.contact?.navLabel || 'Contact'}
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {/* Persistent Bottom Multimedia Dock (Toutes les playlists locales + Suno) */}
      {adminSettings.ui.showFloatingPlayer && (
        <MultimediaDock
          playlists={playlists}
          activePlaylistId={activePlaylistId}
          activeTrackId={activeTrackId}
          isPlaying={isMediaPlaying}
          playRequestNonce={playRequestNonce}
          isDrawerOpen={isMediaDrawerOpen}
          isMinimized={isMediaMinimized}
          onSelectTrack={(playlistId, trackId, autoPlay = true) =>
            handlePlayPlaylistTrack(playlistId, trackId, autoPlay)
          }
          onTogglePlay={handleToggleMediaPlay}
          onNext={() => handleStepTrack(1)}
          onPrev={() => handleStepTrack(-1)}
          onToggleDrawer={() => setIsMediaDrawerOpen((prev) => !prev)}
          onToggleMinimize={() => {
            setIsMediaDrawerOpen(false);
            setIsMediaMinimized((prev) => !prev);
          }}
          onAddLocalMedia={handleAddLocalMediaFromDock}
          onOpenAlbumPage={() => {
            setIsMediaDrawerOpen(false);
            handleOpenLocalPlaylists();
          }}
        />
      )}
    </div>
  );
}
