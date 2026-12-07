const TOKEN_KEY = 'biolink_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...options, headers });
  const isJson = res.headers
    .get('content-type')
    ?.includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    const message =
      (data && (data.error as string)) ||
      `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

// --- Types ---
export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  theme: string;
  profileViews: number;
  createdAt: string;
}

export interface Link {
  id: string;
  title: string;
  url: string;
  icon: string;
  position: number;
  clicks: number;
  active: boolean;
  createdAt: string;
}

export interface PublicProfile {
  user: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string | null;
    theme: string;
  };
  links: { id: string; title: string; url: string; icon: string }[];
}

export interface Analytics {
  totals: {
    profileViews: number;
    totalClicks: number;
    totalLinks: number;
    activeLinks: number;
    clicks7d: number;
    ctr: number;
  };
  clicksByDay: { date: string; clicks: number }[];
  topLinks: { title: string; clicks: number; icon: string }[];
  referrers: { referrer: string; count: number }[];
}

// --- Auth ---
export const api = {
  register: (body: {
    username: string;
    email: string;
    password: string;
    displayName: string;
  }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: () => request<{ user: User }>('/auth/me'),

  updateProfile: (body: {
    displayName?: string;
    bio?: string;
    avatarUrl?: string | null;
    theme?: string;
  }) =>
    request<{ user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  // --- Links ---
  listLinks: () => request<{ links: Link[] }>('/links'),

  analytics: () => request<Analytics>('/links/analytics'),

  createLink: (body: { title: string; url: string; icon?: string }) =>
    request<{ link: Link }>('/links', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateLink: (
    id: string,
    body: { title?: string; url?: string; icon?: string; active?: boolean }
  ) =>
    request<{ link: Link }>(`/links/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteLink: (id: string) =>
    request<{ deleted: string }>(`/links/${id}`, { method: 'DELETE' }),

  reorderLinks: (order: string[]) =>
    request<{ links: Link[] }>('/links/reorder', {
      method: 'PUT',
      body: JSON.stringify({ order }),
    }),

  // --- Public ---
  publicProfile: (username: string) =>
    request<PublicProfile>(`/u/${username}`),

  trackView: (username: string) =>
    fetch(`/api/track/view/${username}`, { method: 'POST' }),

  trackClick: (linkId: string) =>
    fetch(`/api/track/click/${linkId}`, { method: 'POST' }),

  qrUrl: (username: string) => `/api/qr/${username}`,
};
