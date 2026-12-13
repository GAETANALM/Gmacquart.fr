import { GalleryPhotoItem, PersonalDossier } from '../types';
import logoGmUrl from '../assets/images/logo_gm.webp';
import atelierPcZombisUrl from '../assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import atelierMultimediaDroneUrl from '../assets/images/atelier_multimedia_drone_1796466111694.webp';
import couteauSuisseUrl from '../assets/images/couteau_suisse_polyvalent_1796237195632.webp';
import tourZombieUrl from '../assets/images/tour_zombie_composants_linux_1796238337850.webp';
import cerveauAssistantUrl from '../assets/images/cerveau_cybernetique_assistant_1796238336723.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import cabinetPhiloEtabliUrl from '../assets/images/cabinet_philo_etabli_1796489939235.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';

export const PRIMARY_PHOTO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-02_at_18.17.18_2d68689c.webp';
export const SECONDARY_PHOTO_SRC = couteauSuisseUrl;
export const BRAND_LOGO_SRC = logoGmUrl;

export const PERSONAL_DOSSIER: PersonalDossier = {
  fullName: 'G. M.',
  publicRole: 'Curieux, bricoleur & faiseur de zombis',
  domain: 'gmacquart.fr',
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

export const LEGACY_SYNTH_IDS = new Set([
  'media-breton-mist',
  'media-atelier-vinyl',
  'media-train-pulse',
  'media-hearth-acoustic',
]);

export const normalizeAssetUrl = (url?: string): string | undefined => {
  if (!url) return url;
  if (url.startsWith('/assets/aistudio/')) {
    return url.replace(/\.(jpe?g|png)$/i, '.webp');
  }
  return url;
};

export const readStoredJson = <T,>(key: string, fallback: T): T => {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
