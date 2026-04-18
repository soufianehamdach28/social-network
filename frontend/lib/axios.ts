import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api', // Updated to point to NestJS default 8000
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    // Unwrap NestJS TransformInterceptor response format
    if (response.data && response.data.data) {
      response.data = response.data.data;
    }
    return response;
  },
  (error) => {
    // Optionally handle token refresh or redirects here on 401 Unauthorized
    if (error.response?.status === 401) {
      console.log('Unauthorized - clear session if needed');
    }
    return Promise.reject(error);
  }
);

export default api;
