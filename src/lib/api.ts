// In-memory JWT session token storage (never persisted in localStorage/sessionStorage)
let adminBearerToken: string | null = null;
let customerBearerToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminBearerToken = token;
}
export function getAdminToken(): string | null {
  return adminBearerToken;
}

export function setCustomerToken(token: string | null): void {
  customerBearerToken = token;
}
export function getCustomerToken(): string | null {
  return customerBearerToken;
}

export async function apiRequest<T = any>(
  url: string,
  options: {
    method?: string;
    body?: any;
    authKind?: 'admin' | 'customer' | 'none';
  } = {}
): Promise<T> {
  const { method = 'GET', body, authKind = 'none' } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authKind === 'admin' && adminBearerToken) {
    headers['Authorization'] = `Bearer ${adminBearerToken}`;
  } else if (authKind === 'customer' && customerBearerToken) {
    headers['Authorization'] = `Bearer ${customerBearerToken}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}
