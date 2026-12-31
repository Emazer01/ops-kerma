const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export interface ApiActivityState {
  busy: boolean;
  uploading: boolean;
  downloading: boolean;
  count: number;
}

type ApiActivityListener = (state: ApiActivityState) => void;

const activityListeners = new Set<ApiActivityListener>();
let activeMutations = 0;
let activeUploads = 0;
let activeDownloads = 0;
let masterMutationHandler: ((endpoint: string) => void) | null = null;

export function registerMasterMutationHandler(fn: (endpoint: string) => void) {
  masterMutationHandler = fn;
}

function getActivityState(): ApiActivityState {
  const count = activeMutations + activeDownloads;
  return {
    busy: count > 0,
    uploading: activeUploads > 0,
    downloading: activeDownloads > 0,
    count,
  };
}

function emitActivityState() {
  const snapshot = getActivityState();
  activityListeners.forEach((listener) => listener(snapshot));
}

export function subscribeApiActivity(listener: ApiActivityListener): () => void {
  activityListeners.add(listener);
  listener(getActivityState());
  return () => {
    activityListeners.delete(listener);
  };
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(status: number, message: string, code?: string, data?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function getStoredTokens() {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem('kerma_access_token'),
    refreshToken: localStorage.getItem('kerma_refresh_token'),
  };
}

export function setStoredTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('kerma_access_token', accessToken);
  if (refreshToken) localStorage.setItem('kerma_refresh_token', refreshToken);
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('kerma_access_token');
  localStorage.removeItem('kerma_refresh_token');
}

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.data?.accessToken) {
      setStoredTokens(json.data.accessToken, json.data.refreshToken);
      return json.data.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isUpload = rest.body instanceof FormData;
  const trackMutation = method !== 'GET' && method !== 'HEAD';

  if (trackMutation) {
    activeMutations += 1;
    if (isUpload) activeUploads += 1;
    emitActivityState();
  }

  try {
    const { accessToken } = getStoredTokens();

    const buildHeaders = (token: string | null) => {
      const h = new Headers(headers || {});
      if (!h.has('Content-Type') && !(rest.body instanceof FormData)) {
        h.set('Content-Type', 'application/json');
      }
      if (!skipAuth && token) {
        h.set('Authorization', `Bearer ${token}`);
      }
      return h;
    };

    let res = await fetch(`${API_BASE}${endpoint}`, {
      ...rest,
      headers: buildHeaders(accessToken),
    });

    if (res.status === 401 && !skipAuth) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        res = await fetch(`${API_BASE}${endpoint}`, {
          ...rest,
          headers: buildHeaders(newToken),
        });
      } else {
        clearStoredTokens();
      }
    }

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      let errBody: Record<string, unknown> = {};
      if (contentType.includes('application/json')) {
        errBody = await res.json().catch(() => ({}));
      }
      throw new ApiError(
        res.status,
        (errBody.message as string) || `Permintaan gagal (${res.status})`,
        errBody.code as string | undefined,
        errBody
      );
    }

    if (trackMutation && endpoint.startsWith('/master/')) {
      masterMutationHandler?.(endpoint);
    }

    if (contentType.includes('application/json')) {
      return res.json() as Promise<T>;
    }
    return res as unknown as T;
  } finally {
    if (trackMutation) {
      activeMutations = Math.max(0, activeMutations - 1);
      if (isUpload) activeUploads = Math.max(0, activeUploads - 1);
      emitActivityState();
    }
  }
}

export async function fetchAuthorizedBlob(endpoint: string): Promise<{ blob: Blob; contentType: string; fileName?: string }> {
  activeDownloads += 1;
  emitActivityState();
  try {
    const { accessToken } = getStoredTokens();
    let res = await fetch(`${API_BASE}${endpoint}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (res.status === 401) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        res = await fetch(`${API_BASE}${endpoint}`, {
          headers: { Authorization: `Bearer ${newToken}` },
        });
      } else {
        clearStoredTokens();
      }
    }
    if (!res.ok) {
      const errContentType = res.headers.get('content-type') || '';
      let errBody: Record<string, unknown> = {};
      if (errContentType.includes('application/json')) {
        errBody = await res.json().catch(() => ({}));
      }
      throw new ApiError(
        res.status,
        (errBody.message as string) || 'Gagal mengunduh berkas dari server.',
        errBody.code as string | undefined,
        errBody
      );
    }
    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const disp = res.headers.get('content-disposition') || '';
    const match = disp.match(/filename\*=UTF-8''([^;]+)|filename="([^"]+)"/i);
    const fileName = match ? decodeURIComponent(match[1] || match[2]) : undefined;
    const blob = await res.blob();
    return { blob, contentType, fileName };
  } finally {
    activeDownloads = Math.max(0, activeDownloads - 1);
    emitActivityState();
  }
}

export async function downloadAuthorizedFile(endpoint: string, fallbackName = 'dokumen') {
  const { blob, fileName } = await fetchAuthorizedBlob(endpoint);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

interface PresignUploadItem {
  storageKey: string;
  uploadUrl: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
}

/**
 * Uploads files directly to S3-compatible storage (e.g., GCS) via presigned PUT URLs
 * to bypass Vercel's 4.5 MB serverless request body limit, then commits metadata.
 * Falls back transparently to multipart FormData upload when backend uses local storage.
 */
export async function uploadFilesDirect<T = unknown>(params: {
  folder: 'activity-docs' | 'report-docs' | 'documentation' | 'archive-docs';
  files: File[];
  commitEndpoint: string;
  fallbackEndpoint: string;
  metadata?: Record<string, unknown>;
}): Promise<T> {
  const { folder, files, commitEndpoint, fallbackEndpoint, metadata = {} } = params;

  const presignRes = await apiFetch<{
    success: boolean;
    data: { driver: 's3' | 'local'; items: PresignUploadItem[] };
  }>('/files/presign-upload', {
    method: 'POST',
    body: JSON.stringify({
      folder,
      files: files.map((f) => ({
        originalName: f.name,
        mimeType: f.type || 'application/octet-stream',
        fileSize: f.size,
      })),
    }),
  });

  if (presignRes.data.driver !== 's3') {
    const fd = new FormData();
    for (const [k, v] of Object.entries(metadata)) {
      if (v !== undefined && v !== null && String(v).length > 0) {
        fd.append(k, String(v));
      }
    }
    files.forEach((f) => fd.append('files', f));
    return apiFetch<T>(fallbackEndpoint, { method: 'POST', body: fd });
  }

  activeMutations += 1;
  activeUploads += 1;
  emitActivityState();
  try {
    const uploadedMeta: Array<{
      storageKey: string;
      originalName: string;
      mimeType: string;
      fileSize: number;
    }> = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const item = presignRes.data.items[i];
      const putRes = await fetch(item.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': item.mimeType,
        },
        body: file,
      });
      if (!putRes.ok) {
        throw new ApiError(
          putRes.status,
          `Gagal mengunggah "${file.name}" langsung ke penyimpanan cloud (${putRes.status}).`
        );
      }
      uploadedMeta.push({
        storageKey: item.storageKey,
        originalName: item.originalName,
        mimeType: item.mimeType,
        fileSize: item.fileSize,
      });
    }

    return await apiFetch<T>(commitEndpoint, {
      method: 'POST',
      body: JSON.stringify({ ...metadata, files: uploadedMeta }),
    });
  } finally {
    activeMutations = Math.max(0, activeMutations - 1);
    activeUploads = Math.max(0, activeUploads - 1);
    emitActivityState();
  }
}
