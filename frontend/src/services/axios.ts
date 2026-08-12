import axios, { type InternalAxiosRequestConfig } from 'axios';
import { getToken, setToken, clearToken } from './tokenStore';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const instance = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // ensure cookies (refresh token) are sent
});

instance.interceptors.request.use((config) => {
  const token = getToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // NOTE: storeId scoping is handled server-side based on req.user.role.
  // Do NOT auto-inject storeId here — it would filter out all products that
  // have storeId=null (the majority of existing data), causing empty list pages.

  return config;
});


instance.interceptors.response.use(
  (res) => res,
  async (err) => {
    const cfg = err.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!cfg) return Promise.reject(err);

    const url = typeof cfg.url === 'string' ? cfg.url : '';
    if (url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh')) {
      return Promise.reject(err);
    }

    if (err.response?.status !== 401) {
      return Promise.reject(err);
    }

    // Prevent multiple simultaneous refresh requests
    let isRefreshing = (instance as any)._isRefreshing as boolean | undefined;
    let failedQueue = (instance as any)._failedQueue as Array<any> | undefined;
    if (!failedQueue) failedQueue = (instance as any)._failedQueue = [];
    const processQueue = (error: any, token: string | null = null) => {
      failedQueue!.forEach((prom: any) => {
        if (error) {
          prom.reject(error);
        } else {
          if (prom.config && token) {
            prom.config.headers = prom.config.headers || {};
            prom.config.headers.Authorization = `Bearer ${token}`;
            prom.resolve(instance(prom.config));
          } else {
            prom.resolve(instance(prom.config));
          }
        }
      });
      (instance as any)._failedQueue = [];
    };

    if (cfg._retry) {
      // Already retried once; reject to avoid infinite loop
      return Promise.reject(err);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue!.push({ resolve, reject, config: cfg });
      });
    }

    // mark retry and set refreshing flag
    cfg._retry = true;
    (instance as any)._isRefreshing = true;

    try {
      const { data } = await axios.post<{ token: string }>(`${API_BASE}/auth/refresh`, {}, { withCredentials: true });
      setToken(data.token);
      // Process queued requests
      processQueue(null, data.token);
      // update current request and retry
      cfg.headers = cfg.headers || {};
      cfg.headers.Authorization = `Bearer ${data.token}`;
      return instance(cfg);
    } catch (refreshErr) {
      processQueue(refreshErr, null);
      clearToken();
      if (typeof window !== 'undefined') window.location.href = '/login';
      return Promise.reject(refreshErr);
    } finally {
      (instance as any)._isRefreshing = false;
    }
  },
);

export default instance;
