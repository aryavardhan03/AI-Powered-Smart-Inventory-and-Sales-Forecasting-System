import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('si_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  try {
    const dsId = localStorage.getItem('strata_active_dataset_id');
    if (dsId) {
      config.headers['X-Dataset-Id'] = dsId;
    }
  } catch {}
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      sessionStorage.removeItem('si_token');
      sessionStorage.removeItem('si_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;