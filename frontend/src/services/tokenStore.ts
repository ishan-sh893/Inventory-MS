const STORAGE_KEY = 'app_access_token';

let _token: string | null = null;

// Initialize from localStorage (if present)
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) _token = saved;
} catch (e) {
  // ignore storage errors (e.g., private mode)
}

export function getToken() {
  return _token;
}

export function setToken(token: string | null) {
  _token = token;
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // ignore storage errors
  }
}

export function clearToken() {
  _token = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // ignore
  }
}

export default {
  getToken,
  setToken,
  clearToken,
};
