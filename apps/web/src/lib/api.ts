export class SessionExpiredError extends Error {
  constructor() { super('Sua sessão expirou. Entre novamente para continuar.'); }
}

export async function responseMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente novamente.';
  if ([502, 503, 504].includes(response.status)) return 'Serviço temporariamente indisponível. Tente novamente.';
  const text = await response.text();
  try {
    const data = JSON.parse(text);
    if (Array.isArray(data)) return data.join(' ');
    if (data.errors) return Object.values(data.errors).flat().join(' ');
    return data.message ?? data.error ?? data.title ?? fallback;
  } catch {
    return text && !text.includes('<') ? text : fallback;
  }
}

let refreshing: Promise<Response> | null = null;

async function refreshSession(): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('prevention-finance-session', async () => {
      // Outra aba pode ter renovado os cookies enquanto esta aguardava o bloqueio.
      const current = await fetch('/api/auth/profile', { cache: 'no-store' });
      if (current.status !== 401) return current;
      return fetch('/api/auth/refresh', { method: 'POST' });
    });
  }
  // Navegadores sem Web Locks usam a tolerância concorrente da Auth API.
  return fetch('/api/auth/refresh', { method: 'POST' });
}

// Uma renovação por vez evita rotacionar o mesmo refresh token em cargas paralelas.
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(path, { ...init, cache: 'no-store' });
  if (response.status !== 401) return response;
  if (!refreshing) {
    refreshing = refreshSession().finally(() => { refreshing = null; });
  }
  const refresh = await refreshing;
  if (!refresh.ok) {
    if (refresh.status === 401) throw new SessionExpiredError();
    throw new Error('Não foi possível renovar a sessão. Tente novamente.');
  }
  const retry = await fetch(path, { ...init, cache: 'no-store' });
  if (retry.status === 401) throw new SessionExpiredError();
  return retry;
}
