export type TipoMaterialLink = "pdf" | "gdrive" | "youtube" | "link";

export interface InfoLinkMaterial {
  tipo: TipoMaterialLink;
  urlOriginal: string;
  urlVisualizacao: string;
  urlDownloadDireto: string | null;
}

export function extrairIdGoogleDrive(url: string): string | null {
  const matchPath = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath) return matchPath[1];

  const matchQuery = url.match(/drive\.google\.com\/(?:open|uc)\?.*?id=([a-zA-Z0-9_-]+)/);
  if (matchQuery) return matchQuery[1];

  return null;
}

export function extrairIdYouTube(url: string): string | null {
  const matchWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  return matchWatch ? matchWatch[1] : null;
}

export function analisarLinkMaterial(urlBruta: string): InfoLinkMaterial {
  const url = (urlBruta || "").trim();

  const driveId = extrairIdGoogleDrive(url);
  if (driveId) {
    return {
      tipo: "gdrive",
      urlOriginal: url,
      urlVisualizacao: `https://drive.google.com/file/d/${driveId}/preview`,
      urlDownloadDireto: `https://drive.google.com/uc?export=download&id=${driveId}`,
    };
  }

  const youtubeId = extrairIdYouTube(url);
  if (youtubeId) {
    return {
      tipo: "youtube",
      urlOriginal: url,
      urlVisualizacao: `https://www.youtube.com/embed/${youtubeId}`,
      urlDownloadDireto: null,
    };
  }

  if (url.toLowerCase().includes(".pdf")) {
    return {
      tipo: "pdf",
      urlOriginal: url,
      urlVisualizacao: url,
      urlDownloadDireto: url,
    };
  }

  return {
    tipo: "link",
    urlOriginal: url,
    urlVisualizacao: url,
    urlDownloadDireto: url,
  };
}