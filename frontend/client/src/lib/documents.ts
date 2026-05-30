import { getSession } from 'next-auth/react';

/**
 * Converts an encrypted ImageKit URL into a backend proxy URL that will
 * decrypt and serve the document. Non-encrypted or missing URLs are
 * returned as-is.
 */
export function getDocumentUrl(url?: string | null): string | null {
  if (!url) return null;

  // Only process encrypted ImageKit URLs (they have iv= and tag= params)
  if (!url.includes('iv=') || !url.includes('tag=')) return url;

  const base =
    typeof window !== 'undefined'
      ? (process.env.NEXT_PUBLIC_API_ENDPOINT || '/api/backend/')
      : (process.env.BACKEND_URL || 'http://localhost:3000/');

  return `${base}api/upload/document?url=${encodeURIComponent(url)}`;
}

/**
 * Opens an encrypted document in a new tab by fetching it through the
 * backend proxy with the user's JWT token attached.
 */
export async function openDocument(url?: string | null): Promise<void> {
  if (!url) return;

  const proxyUrl = getDocumentUrl(url);
  if (!proxyUrl) return;

  // If the URL is not encrypted, just open it directly
  if (proxyUrl === url) {
    window.open(url, '_blank');
    return;
  }

  try {
    const session = await getSession();
    const token = (session as any)?.accessToken;

    const res = await fetch(proxyUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank');
  } catch (err) {
    console.error('Failed to open document:', err);
    // Fallback: try opening the raw URL
    window.open(url, '_blank');
  }
}
