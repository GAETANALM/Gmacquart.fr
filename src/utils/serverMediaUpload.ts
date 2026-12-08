export type ServerUploadKind = 'image' | 'audio' | 'video' | 'model3d';

export interface ServerUploadResult {
  ok: boolean;
  url?: string;
  error?: string;
}

const MIME_TO_IMAGE_EXT: Record<string, string> = {
  'image/webp': '.webp',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
};

export const normalizeUploadFileName = (
  blob: Blob,
  kind: ServerUploadKind,
  rawName?: string
): string => {
  const cleanName = (rawName || `media-${Date.now()}`).replace(/[/\\]/g, '_');
  if (kind === 'image') {
    const mimeExt = MIME_TO_IMAGE_EXT[blob.type.toLowerCase()];
    if (mimeExt) {
      const base = cleanName.replace(/\.[^.]+$/, '');
      return `${base}${mimeExt}`;
    }
  }
  return cleanName;
};

export async function uploadAdminMediaFile(
  file: Blob,
  kind: ServerUploadKind,
  adminToken: string,
  fileName?: string
): Promise<ServerUploadResult> {
  if (!adminToken) {
    return { ok: false, error: 'Authentification requise.' };
  }
  const normalizedName = normalizeUploadFileName(file, kind, fileName);
  try {
    const res = await fetch('/api/admin/uploads', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upload-kind': kind,
        'x-file-name': encodeURIComponent(normalizedName),
      },
      body: file,
    });
    const data = (await res.json()) as { ok?: boolean; url?: string; error?: string };
    if (!res.ok || !data.url) {
      return { ok: false, error: data.error || 'Envoi sur le serveur impossible.' };
    }
    return { ok: true, url: data.url };
  } catch {
    return { ok: false, error: 'Serveur inaccessible pour héberger ce fichier.' };
  }
}
