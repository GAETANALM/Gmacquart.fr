import { GalleryPhotoItem } from '../types';
import { IDB_MEDIA_PREFIX } from '../utils/localMediaStorage';
import atelierCouture3dUrl from '../assets/images/atelier_couture_3d_1796385554931.webp';
import atelierMultimediaDroneUrl from '../assets/images/atelier_multimedia_drone_1796466111694.webp';
import atelierPcZombisUrl from '../assets/images/atelier_pc_zombis_linux_1796385553558.webp';
import atelierTrainsHoUrl from '../assets/images/atelier_trains_ho_bois_1796385554087.webp';
import cabinetPhiloEtabliUrl from '../assets/images/cabinet_philo_etabli_1796489939235.webp';
import caricaturePolyvalentUrl from '../assets/images/caricature_polyvalent_android_1796238940645.webp';
import caricatureTerrainUrl from '../assets/images/caricature_terrain_vivante_1796238944491.webp';
import cerveauAssistantUrl from '../assets/images/cerveau_cybernetique_assistant_1796238336723.webp';
import couteauSuisseUrl from '../assets/images/couteau_suisse_polyvalent_1796237195632.webp';
import creationMediaStudioUrl from '../assets/images/creation_media_studio_1796494108882.webp';
import cuisinePhiloUrl from '../assets/images/cuisine_gastronomie_philo_1796472245845.webp';
import espritCritiqueBoussoleUrl from '../assets/images/esprit_critique_boussole_1796489939578.webp';
import logoGmUrl from '../assets/images/logo_gm.webp';
import parcoursAccueilUrl from '../assets/images/parcours_accueil_transmission_1796492808984.webp';
import parcoursJardinUrl from '../assets/images/parcours_jardin_entretien_1796492809205.webp';
import theseePcPhiloUrl from '../assets/images/thesee_bateau_pc_philo_1796466111501.webp';
import tourZombieUrl from '../assets/images/tour_zombie_composants_linux_1796238337850.webp';

export type SiteLibraryImageSource = 'photo' | 'illustration' | 'local';

export interface SiteLibraryImageItem {
  id: string;
  src: string;
  title: string;
  categoryLabel: string;
  source: SiteLibraryImageSource;
  localMediaKey?: string;
}

const STUDIO_ILLUSTRATIONS: SiteLibraryImageItem[] = [
  {
    id: 'illu-cabinet-philo',
    src: cabinetPhiloEtabliUrl,
    title: 'Carnet de philosophie sur l’établi',
    categoryLabel: 'Illustration · Intellectuel',
    source: 'illustration',
  },
  {
    id: 'illu-esprit-critique',
    src: espritCritiqueBoussoleUrl,
    title: 'Boussole & esprit critique',
    categoryLabel: 'Illustration · Intellectuel',
    source: 'illustration',
  },
  {
    id: 'illu-thesee',
    src: theseePcPhiloUrl,
    title: 'Le bateau de Thésée & vieux PC',
    categoryLabel: 'Illustration · Philosophie pratique',
    source: 'illustration',
  },
  {
    id: 'illu-atelier-trains',
    src: atelierTrainsHoUrl,
    title: 'Atelier trains HO & menuiserie',
    categoryLabel: 'Illustration · Atelier',
    source: 'illustration',
  },
  {
    id: 'illu-couture-3d',
    src: atelierCouture3dUrl,
    title: 'Couture mécanique & impression 3D',
    categoryLabel: 'Illustration · Atelier',
    source: 'illustration',
  },
  {
    id: 'illu-pc-zombis',
    src: atelierPcZombisUrl,
    title: 'Atelier PC zombis sous Linux',
    categoryLabel: 'Illustration · Tech & IA',
    source: 'illustration',
  },
  {
    id: 'illu-tour-zombie',
    src: tourZombieUrl,
    title: 'Tour PC zombi & composants libres',
    categoryLabel: 'Illustration · Tech & IA',
    source: 'illustration',
  },
  {
    id: 'illu-cerveau-assistant',
    src: cerveauAssistantUrl,
    title: 'Cerveau secondaire de poche',
    categoryLabel: 'Illustration · Tech & IA',
    source: 'illustration',
  },
  {
    id: 'illu-drone',
    src: atelierMultimediaDroneUrl,
    title: 'Drone & prises de vue Bretagne',
    categoryLabel: 'Illustration · Visites & Nature',
    source: 'illustration',
  },
  {
    id: 'illu-cuisine',
    src: cuisinePhiloUrl,
    title: 'Cocotte, herbes & carnet de cuisine',
    categoryLabel: 'Illustration · Cuisine',
    source: 'illustration',
  },
  {
    id: 'illu-media-studio',
    src: creationMediaStudioUrl,
    title: 'Bureau création média & 3D',
    categoryLabel: 'Illustration · Création média',
    source: 'illustration',
  },
  {
    id: 'illu-parcours-accueil',
    src: parcoursAccueilUrl,
    title: 'Parcours : accueil & transmission',
    categoryLabel: 'Illustration · Parcours',
    source: 'illustration',
  },
  {
    id: 'illu-parcours-jardin',
    src: parcoursJardinUrl,
    title: 'Parcours : jardin & terrain',
    categoryLabel: 'Illustration · Parcours',
    source: 'illustration',
  },
  {
    id: 'illu-caricature-polyvalent',
    src: caricaturePolyvalentUrl,
    title: 'Caricature couteau suisse d’atelier',
    categoryLabel: 'Illustration · Clin d’œil',
    source: 'illustration',
  },
  {
    id: 'illu-caricature-terrain',
    src: caricatureTerrainUrl,
    title: 'Caricature chantier & terrain',
    categoryLabel: 'Illustration · Clin d’œil',
    source: 'illustration',
  },
  {
    id: 'illu-couteau-suisse',
    src: couteauSuisseUrl,
    title: 'Polyvalence et système D',
    categoryLabel: 'Illustration · Identité',
    source: 'illustration',
  },
  {
    id: 'illu-logo-gm',
    src: logoGmUrl,
    title: 'Emblème G. M. Atelier',
    categoryLabel: 'Illustration · Logo',
    source: 'illustration',
  },
];

export const buildSiteImageLibrary = (
  galleryItems: GalleryPhotoItem[] = []
): SiteLibraryImageItem[] => {
  const seenSrc = new Set<string>();
  const out: SiteLibraryImageItem[] = [];

  for (const photo of galleryItems) {
    if (!photo.src || photo.hidden) continue;
    if (seenSrc.has(photo.src)) continue;
    seenSrc.add(photo.src);
    const isLocal = Boolean(
      photo.localMediaKey ||
        photo.src.startsWith('blob:') ||
        photo.src.startsWith(IDB_MEDIA_PREFIX) ||
        photo.src.startsWith('/uploads/')
    );
    out.push({
      id: `lib-${photo.id}`,
      src: photo.src,
      title: photo.title,
      categoryLabel: photo.categoryLabel,
      source: isLocal ? 'local' : 'photo',
      localMediaKey: photo.localMediaKey,
    });
  }

  for (const illu of STUDIO_ILLUSTRATIONS) {
    if (seenSrc.has(illu.src)) continue;
    seenSrc.add(illu.src);
    out.push(illu);
  }

  return out;
};
