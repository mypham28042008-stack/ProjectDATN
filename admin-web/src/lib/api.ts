import axios from 'axios';

const defaultApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return String(envUrl).replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:3000/api`;
  }
  return 'http://localhost:3000/api';
};

export const API_URL = defaultApiUrl();
export const API_KEY = import.meta.env.VITE_API_KEY || 'demo_tenant_key_a_2026';

export const getToken = () => localStorage.getItem('admin_token') || '';
export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem('admin_user') || 'null');
  } catch {
    return null;
  }
};

export const setSession = (token: string, user: Record<string, unknown>) => {
  localStorage.setItem('admin_token', token);
  localStorage.setItem('admin_user', JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_user');
};

export const getWsUrl = () => {
  const base = API_URL.replace(/^http/, 'ws').replace(/\/api$/, '');
  return `${base}?token=${encodeURIComponent(getToken())}`;
};

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  config.headers['x-api-key'] = API_KEY;
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401 && window.location.pathname !== '/login') {
      clearSession();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);
