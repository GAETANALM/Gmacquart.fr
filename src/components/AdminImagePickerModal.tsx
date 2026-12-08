import React, { useEffect, useMemo, useState } from 'react';
import { GalleryPhotoItem } from '../types';
import { sanitizeExternalUrl } from '../data/adminBackofficeStore';
import { normalizeSearchText } from '../data/playlistLibrary';
import {
  SiteLibraryImageItem,
  SiteLibraryImageSource,
  buildSiteImageLibrary,
} from '../data/siteImageLibrary';
import {
  IDB_MEDIA_PREFIX,
  optimizeLocalImageFile,
  saveLocalMediaBlob,
} from '../utils/localMediaStorage';
import { uploadAdminMediaFile } from '../utils/serverMediaUpload';

export interface SelectedImageResult {
  imageSrc?: string;
  localMediaKey?: string;
  label?: string;
}

export interface AdminImagePickerModalProps {
  isOpen: boolean;
  title: string;
  currentImageSrc?: string;
  currentLocalMediaKey?: string;
  galleryItems: GalleryPhotoItem[];
  adminToken?: string | null;
  onClose: () => void;
  onSelect: (result: SelectedImageResult) => void;
}

type LibraryTab = 'all' | SiteLibraryImageSource;

export const AdminImagePickerModal: React.FC<AdminImagePickerModalProps> = ({
  isOpen,
  title,
  currentImageSrc,
  currentLocalMediaKey,
  galleryItems,
  adminToken,
  onClose,
  onSelect,
}) => {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<LibraryTab>('all');
  const [manualUrl, setManualUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const allImages = useMemo(() => buildSiteImageLibrary(galleryItems), [galleryItems]);

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setUrlError('');
    setUploadError('');
    setManualUrl(
      currentImageSrc &&
        !currentImageSrc.startsWith('blob:') &&
        !currentImageSrc.startsWith(IDB_MEDIA_PREFIX)
        ? currentImageSrc
        : ''
    );
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, currentImageSrc, onClose]);

  const counts = useMemo(
    () => ({
      all: allImages.length,
      photo: allImages.filter((i) => i.source === 'photo').length,
      illustration: allImages.filter((i) => i.source === 'illustration').length,
      local: allImages.filter((i) => i.source === 'local').length,
    }),
    [allImages]
  );

  const filteredImages = useMemo(() => {
    const q = normalizeSearchText(search);
    return allImages.filter((img) => {
      if (activeTab !== 'all' && img.source !== activeTab) return false;
      if (!q) return true;
      return normalizeSearchText(`${img.title} ${img.categoryLabel}`).includes(q);
    });
  }, [allImages, activeTab, search]);

  if (!isOpen) return null;

  const handleLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Sélectionnez uniquement un fichier image (WebP, PNG, JPG…).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Image trop volumineuse (15 Mo maximum).');
      return;
    }

    setUploadError('');
    setIsUploading(true);
    try {
      const optimizedBlob = await optimizeLocalImageFile(file);
      const label = file.name.replace(/\.[^.]+$/, '');

      if (adminToken) {
        const uploaded = await uploadAdminMediaFile(optimizedBlob, 'image', adminToken, file.name);
        if (uploaded.ok && uploaded.url) {
          onSelect({
            imageSrc: uploaded.url,
            localMediaKey: undefined,
            label,
          });
          onClose();
          return;
        }
      }

      const localMediaKey = `${IDB_MEDIA_PREFIX}img-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      const saved = await saveLocalMediaBlob(localMediaKey, optimizedBlob);
      const blobUrl = URL.createObjectURL(optimizedBlob);
      onSelect({
        imageSrc: blobUrl,
        localMediaKey: saved ? localMediaKey : undefined,
        label,
      });
      onClose();
    } catch {
      setUploadError('Impossible d’enregistrer cette image dans le navigateur.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyManualUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualUrl.trim();
    if (!trimmed) {
      onSelect({ imageSrc: undefined, localMediaKey: undefined });
      onClose();
      return;
    }
    const clean = sanitizeExternalUrl(trimmed);
    if (!clean) {
      setUrlError('Lien invalide : utilisez https://..., http://... ou un chemin /assets/...');
      return;
    }
    onSelect({ imageSrc: clean, localMediaKey: undefined });
    onClose();
  };

  const isSelectedItem = (item: SiteLibraryImageItem) =>
    Boolean(
      (currentLocalMediaKey && item.localMediaKey === currentLocalMediaKey) ||
        (currentImageSrc && item.src === currentImageSrc)
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1D18]/75 backdrop-blur-xs p-3 sm:p-6 flex items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] bg-[#FCFDFC] border border-[#163029]/20 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#163029]/12 flex items-center justify-between gap-3 bg-[#F4FAF6]">
          <div className="min-w-0">
            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#11241E] truncate">
              {title}
            </h3>
            <p className="text-xs text-[#3D5E52]">
              Sélectionnez une image du site, importez un fichier local ou collez un lien optionnel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la bibliothèque d’images"
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#163029]/18 text-xs font-semibold text-[#11241E] hover:bg-[#E2EFE6] whitespace-nowrap shrink-0"
          >
            Fermer ✕
          </button>
        </div>

        {/* Controls Bar: Tabs, Search, Local Upload */}
        <div className="px-5 py-3 border-b border-[#163029]/10 space-y-3 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              role="group"
              aria-label="Filtrer la bibliothèque par source"
              className="flex flex-wrap items-center gap-1 p-1 bg-[#E6F1EA] rounded-xl"
            >
              {(
                [
                  { id: 'all', label: `Toutes (${counts.all})` },
                  { id: 'photo', label: `Photos du site (${counts.photo})` },
                  { id: 'illustration', label: `Illustrations Atelier (${counts.illustration})` },
                  ...(counts.local > 0
                    ? [{ id: 'local' as const, label: `Importées (${counts.local})` }]
                    : []),
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    activeTab === tab.id
                      ? 'bg-white text-[#11241E] shadow-xs'
                      : 'text-[#2F4E42] hover:text-[#11241E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0369A1] text-white text-xs font-semibold hover:bg-[#0284C7] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors">
                <span>{isUploading ? 'Import…' : '+ Importer depuis l’appareil'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploading}
                  onChange={handleLocalFileChange}
                  className="sr-only"
                />
              </label>
              {currentImageSrc && (
                <button
                  type="button"
                  onClick={() => {
                    onSelect({ imageSrc: undefined, localMediaKey: undefined });
                    onClose();
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2]/70 text-xs font-semibold text-[#9F1239] hover:bg-[#FFF1F2] whitespace-nowrap"
                >
                  Retirer l’image
                </button>
              )}
            </div>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre ou thème (ex : train, Saint-Malo, cocotte, linux, philo…)"
            className="w-full min-h-[40px] px-3.5 py-2 bg-[#F7FCF9] text-xs sm:text-sm text-[#11241E] border border-[#163029]/18 rounded-xl focus:outline-none focus:border-[#0369A1]"
          />

          {uploadError && (
            <p role="alert" className="text-xs font-semibold text-[#9F1239]">
              {uploadError}
            </p>
          )}
        </div>

        {/* Visual Image Grid */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#F7FCF9]">
          {filteredImages.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredImages.map((item) => {
                const selected = isSelectedItem(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect({
                        imageSrc: item.src,
                        localMediaKey: item.localMediaKey,
                        label: item.title,
                      });
                      onClose();
                    }}
                    className={`group text-left rounded-xl border p-2 bg-white transition-all flex flex-col gap-2 min-w-0 ${
                      selected
                        ? 'border-[#0369A1] ring-2 ring-[#0369A1]/30'
                        : 'border-[#163029]/12 hover:border-[#0369A1]/60'
                    }`}
                  >
                    <div className="w-full h-28 rounded-lg overflow-hidden bg-[#EEF5F0] flex items-center justify-center p-1 relative">
                      <img
                        src={item.src}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-auto h-auto max-w-full max-h-full object-contain rounded group-hover:scale-[1.03] transition-transform duration-150 block"
                      />
                    </div>
                    <div className="min-w-0 space-y-0.5 px-0.5">
                      <p className="text-xs font-semibold text-[#11241E] truncate">
                        {selected ? `✓ ${item.title}` : item.title}
                      </p>
                      <p className="text-[11px] text-[#3D5E52] truncate">
                        {item.categoryLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#11241E]">
                Aucune image ne correspond à cette recherche.
              </p>
              <p className="text-xs text-[#3D5E52]">
                Essayez un autre mot-clé, changez d’onglet ou importez une photo depuis votre appareil.
              </p>
            </div>
          )}
        </div>

        {/* Optional URL Fallback Footer */}
        <form
          onSubmit={handleApplyManualUrl}
          className="px-5 py-3 border-t border-[#163029]/12 bg-white flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <label
            htmlFor="picker-optional-url"
            className="text-xs font-semibold text-[#2F4E42] whitespace-nowrap shrink-0"
          >
            Lien externe (optionnel)
          </label>
          <input
            id="picker-optional-url"
            type="text"
            value={manualUrl}
            onChange={(e) => {
              setManualUrl(e.target.value);
              if (urlError) setUrlError('');
            }}
            placeholder="https://... ou /assets/..."
            className="flex-1 min-h-[38px] px-3 py-1.5 bg-[#FCFDFC] text-xs text-[#11241E] border border-[#163029]/18 rounded-xl"
          />
          <button
            type="submit"
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#163029] text-[#F4FAF6] text-xs font-semibold hover:bg-[#1E4339] whitespace-nowrap shrink-0"
          >
            Utiliser ce lien
          </button>
          {urlError && (
            <p role="alert" className="text-xs font-semibold text-[#9F1239] sm:ml-2">
              {urlError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
