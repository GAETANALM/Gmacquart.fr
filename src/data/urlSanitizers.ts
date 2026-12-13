export const sanitizeExternalUrl = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return undefined;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
};

export const sanitizeImageSrc = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(javascript|vbscript):/i.test(trimmed)) return undefined;
  if (/^blob:/i.test(trimmed)) return trimmed;
  if (/^\/[^/]/.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
};

export const sanitizeEmbedUrl = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtube.com' || host === 'www.youtube.com') {
      if (parsed.pathname.startsWith('/embed/')) {
        return `https://www.youtube-nocookie.com${parsed.pathname}${parsed.search}`;
      }
      return undefined;
    }
    if (host === 'youtube-nocookie.com' || host === 'www.youtube-nocookie.com') {
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.toString();
      }
      return undefined;
    }
    if (host === 'suno.com' || host === 'embed.suno.com') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
};

export const sanitizeMailtoHref = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^mailto:/i, '');
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleaned)) {
    return undefined;
  }
  return `mailto:${cleaned}`;
};
