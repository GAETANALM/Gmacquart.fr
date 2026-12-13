import { MediaTrack, SiteContentConfig, WorkbookFamily, WorkbookItem } from '../types';
import cabinetPhiloEtabliUrl from '../assets/images/cabinet_philo_etabli_1796489939235.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import atelierCouture3dUrl from '../assets/images/atelier_couture_3d_1796385554931.webp';
import atelierPcZombisUrl from '../assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import cerveauAssistantUrl from '../assets/images/cerveau_cybernetique_assistant_1796238336723.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import caricaturePolyvalentUrl from '../assets/images/caricature_polyvalent_android_1796238940645.webp';

export const WORKBOOK_FAMILY_META: { id: 'all' | WorkbookFamily; label: string }[] = [
  { id: 'all', label: 'Toutes les créations' },
  { id: 'intellectuel', label: 'Intellectuel & Philosophie' },
  {
    id: 'bricolage-couture-modelisme-jardin',
    label: 'Bricolage, Couture, Modélisme & Jardinage',
  },
  { id: 'informatique-tech-ia', label: 'Informatique, Tech & IA' },
  { id: 'visites-monuments-nature', label: 'Visites, Monuments & Nature' },
  { id: 'cuisine-gastronomie', label: 'Cuisine & Gastronomie' },
  { id: 'audio-visuel', label: 'Création média' },
];

export const INITIAL_SITE_CONFIG: SiteContentConfig = {
  fullName: 'G. M.',
  publicRole: 'Curieux, bricoleur & faiseur de zombis',
  location: 'Bretagne (entre Rennes et Saint-Malo)',
  headline: 'Polyvalent par nature, adepte du système D et faiseur de zombis',
  subheadline:
    'Ici, pas de CV ni rien à vendre : juste un atelier numérique pour raconter qui je suis, pourquoi je refuse de rester enfermé dans une seule case et comment je redonne vie au bois, aux fils comme aux vieux PC — tout en prenant le temps de cuisiner et de philosopher à feu doux.',
  whoIAm:
    'Mon trait principal ? La polyvalence — ou, dit plus honnêtement, une incapacité chronique à rester concentré sur un seul sujet quand il y a autant de choses passionnantes à démonter, comprendre et assembler.\n\nJe passe volontiers du bois à la couture, d’un terminal Linux à un chantier de pose, ou d’un train miniature à un drone. Ce qui m’amuse par-dessus tout, c’est de « faire des zombis » : récupérer un vieux PC que tout le monde croyait bon pour l’autopsie, lui greffer un système libre léger et le voir revenir hanter le réseau avec une deuxième vie parfaitement digne.',
  whatMotivatesMe:
    'Je crois au bon sens du réemploi, à la culture open source et à la sobriété budgétaire : pas besoin d’une machine de guerre neuve quand un peu d’ingéniosité, de réflexion et de système D suffisent. J’aime savoir comment les choses fonctionnent sous le capot et garder les pieds autant dans le réel que dans les idées.',
  bench: {
    craftingNow:
      'Finitions du module HO 120×60 cm, patronage Seamly2D et modélisation de pièces utiles sous FreeCAD.',
    cookingNow:
      'Truites farcies aux herbes du jardin sur braise et pain maison au four.',
    readingNow:
      'Philosophie pratique en autodidacte, histoire des techniques et essais critiques.',
  },
};

export const INITIAL_WORKBOOK_ITEMS: WorkbookItem[] = [
  {
    id: 'wb-carnets-philo-etabli',
    family: 'intellectuel',
    familyLabel: 'Intellectuel & Philosophie',
    title: 'Carnets de philosophie buissonnière & biais critiques',
    summary:
      'Notes personnelles reliant les gestes d’atelier (réparer plutôt que jeter) à Épicure, Montaigne et au paradoxe du bateau de Thésée.',
    story:
      'Écrire quelques lignes honnêtes après un blocage informatique ou un moment au potager permet de garder la tête froide et de clarifier ce qui vaut vraiment la peine d’être fabriqué.',
    materials: ['Carnet papier relié', 'Plume', 'Lectures de sciences humaines'],
    steps: [
      'Noter une situation concrète rencontrée à l’atelier ou au travail.',
      'Identifier l’idée philosophique ou le biais cognitif en jeu.',
      'Synthétiser en quelques phrases accessibles sans jargon académique.',
    ],
    status: 'en-cours',
    yearLabel: '2025–2026',
    imageSrc: cabinetPhiloEtabliUrl,
    imageAlt: 'Carnet ouvert et boussole sur un établi en bois',
    featured: true,
    tone: 'sage',
  },
  {
    id: 'wb-reseau-ho-modulaire',
    family: 'bricolage-couture-modelisme-jardin',
    familyLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Module ferroviaire HO 120×60 cm & verrière imprimée en 3D',
    summary:
      'Réseau démontable sur châssis bois avec caténaires maison, dépôt en briques, signaux 3MF et halle vitrée modélisée en CAO.',
    story:
      'Partir de planches de bois, concevoir les bâtiments et portiques sous FreeCAD, imprimer en filament puis patiner l’ensemble pour voir rouler TGV Atlantique et rames Corail.',
    materials: ['Contreplaqué et tasseaux', 'FreeCAD + impression 3D', 'Flocage, ballast et patine'],
    steps: [
      'Menuiserie du châssis démontable 120×60 cm et pose du relief.',
      'Pose de la voie, alimentation électrique repérée et aiguillages lents.',
      'Modélisation 3D de la verrière, peinture des briques et mise en herbe.',
    ],
    status: 'en-cours',
    yearLabel: '2023–2026',
    imageSrc: atelierTrainsHoUrl,
    imageAlt: 'Réseau ferroviaire miniature HO sur plateau bois',
    featured: true,
    tone: 'wood',
  },
  {
    id: 'wb-couture-seamly2d',
    family: 'bricolage-couture-modelisme-jardin',
    familyLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Tabliers & housses d’atelier sous Seamly2D',
    summary:
      'Tracé paramétrique des patrons sous Seamly2D et assemblage solide sur machine à coudre mécanique tout métal.',
    story:
      'Utiliser la rigueur du dessin paramétrique libre pour ajuster poches à outils et renforts avant de passer au tissu épais.',
    materials: ['Seamly2D / SeamlyMe', 'Toile de coton épaisse', 'Machine à coudre mécanique'],
    steps: [
      'Prise de mesures et formules paramétriques dans Seamly2D.',
      'Découpe des gabarits papier et report sur toile.',
      'Assemblage, surpiqûres doubles et œillets renforcés.',
    ],
    status: 'termine',
    yearLabel: '2024',
    imageSrc: atelierCouture3dUrl,
    imageAlt: 'Atelier réunissant couture mécanique et pièces 3D',
    featured: false,
    tone: 'wood',
  },
  {
    id: 'wb-carre-aromatiques-jardin',
    family: 'bricolage-couture-modelisme-jardin',
    familyLabel: 'Bricolage, Couture, Modélisme & Jardinage',
    title: 'Carré d’herbes aromatiques & récoltes du potager',
    summary:
      'Persil plat, basilic, ciboulette, romarin et légumes de saison à deux pas des fourneaux, suivis de séchage doux.',
    story:
      'Un petit carré bien exposé suffit pour parfumer presque toute l’année les plats mijotés et préparer des réserves déshydratées pour l’hiver.',
    materials: ['Carré bois en pleine terre', 'Compost maison', 'Déshydrateur'],
    steps: [
      'Préparation de la terre, semis et repiquage au printemps.',
      'Arrosage ciblé et coupes régulières pour stimuler la pousse.',
      'Utilisation fraîche en cuisine ou séchage doux du romarin.',
    ],
    status: 'en-cours',
    yearLabel: 'Saisons 2024–2026',
    imageSrc: '/assets/aistudio/IMG_20240727_150106_7295c934.webp',
    imageAlt: 'Carré d’herbes aromatiques en pleine pousse',
    featured: false,
    tone: 'sage',
  },
  {
    id: 'wb-pc-zombis-debian',
    family: 'informatique-tech-ia',
    familyLabel: 'Informatique, Tech & IA',
    title: 'Sauvetage de PC « zombis » sous Debian Linux',
    summary:
      'Remise en service d’ordinateurs destinés à la benne grâce à un nettoyage matériel complet, un SSD d’occasion et un système libre léger.',
    story:
      'Quand une machine réputée trop lente retrouve une seconde jeunesse silencieuse et utile pour du stockage, de la bureautique ou de petits conteneurs.',
    materials: ['Tours et portables de récupération', 'Debian GNU/Linux', 'Docker & scripts shell'],
    steps: [
      'Diagnostic matériel, dépoussiérage, pâte thermique et ajout de RAM/SSD.',
      'Installation minimale Debian sans surcouche inutile.',
      'Automatisation des sauvegardes locales et supervision simple.',
    ],
    status: 'en-cours',
    yearLabel: 'Continu',
    imageSrc: atelierPcZombisUrl,
    imageAlt: 'Tour PC ouverte sous Debian sur établi en bois',
    featured: true,
    tone: 'sage',
  },
  {
    id: 'wb-cerveau-secondaire-poche',
    family: 'informatique-tech-ia',
    familyLabel: 'Informatique, Tech & IA',
    title: 'Un cerveau secondaire de poche & IA locale',
    summary:
      'Base de notes Markdown personnelle épaulée par des modèles locaux sur petite configuration pour retrouver plans, commandes et idées hors ligne.',
    story:
      'Tester concrètement ce qu’un modèle local sait faire sur un matériel modeste, sans dépendance cloud ni abonnement.',
    materials: ['Fichiers Markdown portables', 'Ollama / modèles quantifiés', 'Scripts de tri'],
    steps: [
      'Structuration des notes par thèmes et dates.',
      'Indexation locale rapide par mots-clés.',
      'Synthèses ponctuelles hors ligne sur machine dédiée.',
    ],
    status: 'en-cours',
    yearLabel: '2025–2026',
    imageSrc: cerveauAssistantUrl,
    imageAlt: 'Illustration d’un cerveau secondaire portable d’atelier',
    featured: true,
    tone: 'sky',
  },
  {
    id: 'wb-patrimoine-saisons-bretagne',
    family: 'visites-monuments-nature',
    familyLabel: 'Visites, Monuments & Nature',
    title: 'Côte d’Émeraude, manoirs & saisons vues du ciel',
    summary:
      'Suivi photographique et par drone entre Saint-Malo, le Fort la Latte et les jardins bretons du printemps à l’automne.',
    story:
      'Prendre le temps d’attendre la bonne lumière de marée basse ou de fin d’été pour capturer pierre ancienne et végétation sans recadrage.',
    materials: ['Drone compact', 'Boîtier photo', 'Darktable pour le développement'],
    steps: [
      'Repérage météo, hauteur du soleil et réglementation de vol.',
      'Prises de vue brutes et panoramas sur place.',
      'Développement colorimétrique naturel.',
    ],
    status: 'en-cours',
    yearLabel: '2024–2026',
    imageSrc: '/assets/aistudio/IMG_20261030_092432_2_5d103486.webp',
    imageAlt: 'Remparts de Saint-Malo et phare du Môle vus en lumière dorée',
    featured: true,
    tone: 'sky',
  },
  {
    id: 'wb-potee-feu-doux-cocotte',
    family: 'cuisine-gastronomie',
    familyLabel: 'Cuisine & Gastronomie',
    title: 'Cocotte en fonte, pains maison & truites sur la braise',
    summary:
      'Cuisine patiente à feu doux ou au feu de bois, entre pains croustillants, bocaux anti-gaspi et poissons farcis aux herbes du jardin.',
    story:
      'Prendre le temps de goûter, rectifier sans stress et partager simplement autour de la table.',
    materials: ['Cocotte en fonte', 'Gril de plein air', 'Herbes fraîches du carré aromatique'],
    steps: [
      'Cueillette des herbes et préparation des légumes sans chichis.',
      'Cuisson lente à couvert ou braise retombée pour respecter la texture.',
      'Mise en bocaux des surplus pour éviter tout gaspillage.',
    ],
    status: 'en-cours',
    yearLabel: 'Toute l’année',
    imageSrc: cuisinePhiloUrl,
    imageAlt: 'Cocotte en fonte et herbes aromatiques sur table en bois',
    featured: true,
    tone: 'wood',
  },
  {
    id: 'wb-caricatures-illustrations-atelier',
    family: 'audio-visuel',
    familyLabel: 'Création média',
    title: 'Illustrations d’atelier & musiques Suno',
    summary:
      'Galerie de clins d’œil graphiques sur la polyvalence et chansons composées autour des thèmes du site.',
    story:
      'Mettre en scène avec autodérision le côté « couteau suisse » de l’atelier tout en expérimentant le son et l’image.',
    materials: ['Suno Studio', 'Retouche photo GIMP / Darktable', 'Lecteur audio maison'],
    steps: [
      'Écriture du thème ou de l’idée de scène.',
      'Composition sonore ou génération et retouche de visuels.',
      'Publication dans la médiathèque interactive.',
    ],
    status: 'en-cours',
    yearLabel: '2025–2026',
    imageSrc: caricaturePolyvalentUrl,
    imageAlt: 'Caricature illustrée du bricoleur polyvalent',
    featured: false,
    tone: 'sky',
  },
  {
    id: 'wb-3d-jeux-photo-video',
    family: 'audio-visuel',
    familyLabel: 'Création média',
    title: 'Visionneuse 3D interactive, montages vidéo & expérimentations ludiques',
    summary:
      'Consultation directe de fichiers .3mf / .stl / .glb dans le navigateur et petits montages vidéo des projets.',
    story:
      'Offrir un espace où l’on peut tourner autour d’une pièce modélisée comme si on la tenait dans la main à l’établi.',
    materials: ['FreeCAD / Blender', 'Three.js WebGL', 'Kdenlive'],
    steps: [
      'Modélisation et export propre au format 3MF.',
      'Mise en scène sous éclairage studio neutre dans le lecteur 3D.',
      'Association avec les photos et notes de fabrication.',
    ],
    status: 'termine',
    yearLabel: '2026',
    imageSrc: creationMediaStudioUrl,
    imageAlt: 'Espace de création média et modélisation 3D',
    featured: true,
    tone: 'sky',
  },
];

export const INITIAL_MEDIA_TRACKS: MediaTrack[] = [];
