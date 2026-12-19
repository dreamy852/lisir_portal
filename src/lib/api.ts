// In-memory Bearer token for local development preview only (never persisted to localStorage)
let adminBearerToken: string | null = null;

export function setAdminBearerToken(token: string | null) {
  adminBearerToken = token;
}

export function getAdminBearerToken(): string | null {
  return adminBearerToken;
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (adminBearerToken && url.startsWith('/api/admin')) {
    headers.set('Authorization', `Bearer ${adminBearerToken}`);
  }

  const resp = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const text = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {message: text};
  }

  if (!resp.ok) {
    const err = new Error(String(json.message || json.error || `HTTP ${resp.status}`)) as Error & {
      status?: number;
      code?: string;
      data?: Record<string, unknown>;
    };
    err.status = resp.status;
    err.code = String(json.error || '');
    err.data = json;
    throw err;
  }

  return json as T;
}

export async function fetchAdminReceiptBlob(receiptId: string, download = false): Promise<Blob> {
  const headers = new Headers();
  if (adminBearerToken) {
    headers.set('Authorization', `Bearer ${adminBearerToken}`);
  }
  const resp = await fetch(`/api/admin/receipts/${receiptId}/file${download ? '?download=1' : ''}`, {
    headers,
    credentials: 'same-origin',
  });
  if (!resp.ok) {
    throw new Error('Failed to load private receipt');
  }
  return resp.blob();
}
