const TOKEN_KEY = 'ar_admin_jwt';

// In dev, Vite proxies /api -> http://127.0.0.1:8000; in prod, VITE_API_BASE_URL points to backend.
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

export function getAdminToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAdminToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = false
): Promise<T> {
  const headers = new Headers(options.headers);
  if (requireAuth) {
    const token = getAdminToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { detail?: string };
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // Ignore JSON parse errors
    }
    if (res.status === 401 && requireAuth) {
      setAdminToken(null);
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}

export interface CatalogueTarget {
  targetIndex: number;
  targetCode: string;
  experienceId: string;
  aspectRatio: number;
}

export interface CatalogueResponse {
  version: number;
  mindFileUrl: string | null;
  targets: CatalogueTarget[];
}

export interface TargetVideoResponse {
  targetCode: string;
  experienceName: string;
  hasAudio: boolean;
  videoUrl: string;
}

export interface ExperienceItem {
  id: string;
  name: string;
  reference_code: string | null;
  status: 'draft' | 'processing' | 'active' | 'inactive' | 'failed';
  target_code: string | null;
  duplicate_flagged: boolean;
  low_detail_flagged: boolean;
  aspect_ratio: number | null;
  has_audio: boolean | null;
  thumbnail_url: string | null;
  photo_url?: string | null;
  video_url?: string | null;
  duplicate_conflicts?: string[];
  created_at: string;
}

export interface DashboardStats {
  total_photos: number;
  active_experiences: number;
  inactive_experiences: number;
  draft_experiences: number;
  warning_experiences: number;
}
