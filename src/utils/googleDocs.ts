export type GoogleWorkspaceDocType =
  | 'Google Doc'
  | 'Google Slides'
  | 'Google Sheet'
  | 'Google Drawing'
  | 'Google Drive File';

export interface ParsedGoogleDocLink {
  canonicalUrl: string;
  previewUrl: string;
  openUrl: string;
  docTypeLabel: GoogleWorkspaceDocType;
}

export function parseGoogleDocLink(rawInput: string): ParsedGoogleDocLink | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const withProtocol = /^(docs|drive)\.google\.com\//i.test(trimmed)
    ? `https://${trimmed}`
    : trimmed;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname;

  if (host === 'docs.google.com') {
    const pubDocMatch = path.match(/^\/document\/(?:u\/\d+\/)?d\/e\/([a-zA-Z0-9_-]+)/);
    if (pubDocMatch) {
      const canonical = `https://docs.google.com/document/d/e/${pubDocMatch[1]}/pub?embedded=true`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/document/d/e/${pubDocMatch[1]}/pub`,
        docTypeLabel: 'Google Doc',
      };
    }

    const docMatch = path.match(/^\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    if (docMatch) {
      const canonical = `https://docs.google.com/document/d/${docMatch[1]}/preview`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/document/d/${docMatch[1]}/view`,
        docTypeLabel: 'Google Doc',
      };
    }

    const pubSlidesMatch = path.match(/^\/presentation\/(?:u\/\d+\/)?d\/e\/([a-zA-Z0-9_-]+)/);
    if (pubSlidesMatch) {
      const canonical = `https://docs.google.com/presentation/d/e/${pubSlidesMatch[1]}/embed?start=false&loop=false&delayms=3000`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/presentation/d/e/${pubSlidesMatch[1]}/pub`,
        docTypeLabel: 'Google Slides',
      };
    }

    const slidesMatch = path.match(/^\/presentation\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    if (slidesMatch) {
      const canonical = `https://docs.google.com/presentation/d/${slidesMatch[1]}/embed?start=false&loop=false&delayms=3000`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/presentation/d/${slidesMatch[1]}/present`,
        docTypeLabel: 'Google Slides',
      };
    }

    const pubSheetMatch = path.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/e\/([a-zA-Z0-9_-]+)/);
    if (pubSheetMatch) {
      const canonical = `https://docs.google.com/spreadsheets/d/e/${pubSheetMatch[1]}/pubhtml?widget=true&headers=false`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/spreadsheets/d/e/${pubSheetMatch[1]}/pubhtml`,
        docTypeLabel: 'Google Sheet',
      };
    }

    const sheetMatch = path.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    if (sheetMatch) {
      const canonical = `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/preview`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/view`,
        docTypeLabel: 'Google Sheet',
      };
    }

    const drawingMatch = path.match(/^\/drawings\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    if (drawingMatch) {
      const canonical = `https://docs.google.com/drawings/d/${drawingMatch[1]}/preview`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://docs.google.com/drawings/d/${drawingMatch[1]}/view`,
        docTypeLabel: 'Google Drawing',
      };
    }

    return null;
  }

  if (host === 'drive.google.com') {
    const fileMatch = path.match(/^\/file\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) {
      const canonical = `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://drive.google.com/file/d/${fileMatch[1]}/view`,
        docTypeLabel: 'Google Drive File',
      };
    }

    const queryId = url.searchParams.get('id');
    if (queryId && /^[a-zA-Z0-9_-]+$/.test(queryId)) {
      const canonical = `https://drive.google.com/file/d/${queryId}/preview`;
      if (canonical.length > 500) return null;
      return {
        canonicalUrl: canonical,
        previewUrl: canonical,
        openUrl: `https://drive.google.com/file/d/${queryId}/view`,
        docTypeLabel: 'Google Drive File',
      };
    }

    return null;
  }

  return null;
}
