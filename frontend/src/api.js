/**
 * База URL API.
 * - VITE_DOCKER=true (образ web): относительные пути → nginx проксирует на API (тот же origin :8080).
 * - Иначе: VITE_API_URL или localhost:3000 / hostname:3000 на loopback.
 */
function getApiBase() {
  if (import.meta.env.VITE_DOCKER === 'true') {
    return '';
  }

  const raw = import.meta.env.VITE_API_URL;
  const trimmed = raw != null && String(raw).trim() !== '' ? String(raw).replace(/\/$/, '') : '';

  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return `${protocol}//${hostname}:3000`;
    }
    if (trimmed) return trimmed;
    return `${protocol}//${hostname}:3000`;
  }

  return trimmed || 'http://localhost:3000';
}

export const TOKEN_KEY = 'tasks-jwt';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export async function parseJsonOrEmpty(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

function buildUrl(path) {
  const apiBase = getApiBase();
  if (!path.startsWith('/')) {
    return `${apiBase}/${path}`;
  }
  return apiBase ? `${apiBase}${path}` : path;
}

/**
 * @param {string} path - например "/tasks" или "/auth/login"
 * @param {RequestInit} [options]
 */
export async function apiFetch(path, options = {}) {
  const token = getToken();
  /** @type {Record<string, string>} */
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(buildUrl(path), { ...options, headers });

  if (res.status === 401 && token && !path.startsWith('/auth/')) {
    clearToken();
    window.location.assign('/login');
  }

  return res;
}
