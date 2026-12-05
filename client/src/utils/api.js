import axios from 'axios';
import { getTabToken, setTabToken, removeTabToken } from './authStorage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = getTabToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    
    // Handle network errors
    if (!error.response) {
      console.error('Network error:', error.message);
      const isTimeout = error.code === 'ECONNABORTED';
      return Promise.reject(new Error(isTimeout ? 'Request timed out. Please try again.' : 'Network error. Please check your connection.'));
    }

    const isAuthRoute = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh');
    const originalRequest = error.config || {};
    
    // Handle 401 unauthorized with refresh flow
    if (status === 401 && !isAuthRoute && !originalRequest.__isRetry) {
      try {
        originalRequest.__isRetry = true;
        const refreshResponse = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true });
        const newToken = refreshResponse.data?.token;
        if (newToken) {
          setTabToken(newToken);
          api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
          originalRequest.headers = {
            ...originalRequest.headers,
            Authorization: `Bearer ${newToken}`
          };
          return api(originalRequest);
        }
      } catch (refreshError) {
        removeTabToken();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    // Handle 403 forbidden
    if (status === 403) {
      console.error('Access forbidden:', error.response?.data?.message);
    }
    
    // Handle 500 server errors
    if (status >= 500) {
      console.error('Server error:', error.response?.data?.message);
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  requestOTP: (data) => api.post('/auth/request-otp', data),
  verifyOTP: (data) => api.post('/auth/verify-otp', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  logout: () => api.post('/auth/logout'),
  refresh: () => api.post('/auth/refresh')
};

// User API
export const userAPI = {
  getMe: () => api.get('/users/me'),
  updateProfile: (data) => api.patch('/users/profile', data, data instanceof FormData ? {
    headers: { 'Content-Type': 'multipart/form-data' }
  } : undefined),
  changePassword: (data) => api.patch('/users/password', data),
  getAdminDirectory: () => api.get('/users/admin/directory'),
  getOrganizationUsers: () => api.get('/users/organization'),
  createOrganizationUser: (data) => api.post('/users/organization/users', data),
  updateUserRole: (userId, role) => api.patch(`/users/${userId}/role`, { role }),
  updateUserManager: (userId, managerId) => api.patch(`/users/${userId}/manager`, { managerId }),
  deleteUser: (userId) => api.delete(`/users/${userId}`),
  updateUserSalary: (userId, base) => api.patch(`/users/${userId}/salary`, { base })
};

// Task API
export const taskAPI = {
  getTasks: (params) => api.get('/tasks', { params }),
  createTask: (taskData) => api.post('/tasks', taskData),
  updateTask: (taskId, taskData, params) => api.put(`/tasks/${taskId}`, taskData, { params }),
  deleteTask: (taskId, params) => api.delete(`/tasks/${taskId}`, { params }),
  addTimeSession: (taskId, sessionData, params) => api.post(`/tasks/${taskId}/time`, sessionData, { params }),
  getComments: (taskId, params) => api.get(`/tasks/${taskId}/comments`, { params }),
  addComment: (taskId, data, params) => api.post(`/tasks/${taskId}/comments`, data, { params }),
  deleteComment: (taskId, commentId, params) => api.delete(`/tasks/${taskId}/comments/${commentId}`, { params }),
  uploadAttachments: (taskId, formData, params) =>
    api.post(`/tasks/${taskId}/attachments`, formData, {
      params,
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
  deleteAttachment: (taskId, attachmentId, params) =>
    api.delete(`/tasks/${taskId}/attachments/${attachmentId}`, { params })
};

// Analytics API with caching
const analyticsCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const getAnalyticsCacheKey = (scope, params) => `${scope}_${getTabToken() || 'guest'}_${JSON.stringify(params || {})}`;

export const analyticsAPI = {
  getPersonalAnalytics: async () => {
    const cacheKey = getAnalyticsCacheKey('personal');
    const cached = analyticsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data;
    }
    const data = await api.get('/analytics/personal');
    analyticsCache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  },
  getOrganizationAnalytics: async (params) => {
    const cacheKey = getAnalyticsCacheKey('org', params);
    const cached = analyticsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data;
    }
    const data = await api.get('/analytics/organization', { params });
    analyticsCache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  }
};

export const salaryAPI = {
  getTeamSalaries: (params) => api.get('/salary/team', { params }),
  getSalary: (userId, params) => api.get(`/salary/${userId}`, { params }),
  getSalaryTrend: (userId, params) => api.get(`/salary/${userId}/trend`, { params }),
  getRules: () => api.get('/salary/rules'),
  saveRules: (rules) => api.put('/salary/rules', rules)
};

export const attendanceAPI = {
  getDaily: (params) => api.get('/attendance/daily', { params })
};

export const leaveAPI = {
  apply: (data) => api.post('/leave/apply', data),
  update: (leaveId, data) => api.patch(`/leave/${leaveId}`, data),
  delete: (leaveId) => api.delete(`/leave/${leaveId}`),
  requestCancellation: (leaveId, reason) => api.post(`/leave/${leaveId}/cancel-request`, { reason }),
  updateCancellationStatus: (leaveId, status) => api.patch(`/leave/${leaveId}/cancel-request/status`, { status }),
  getMyLeaves: () => api.get('/leave/my'),
  getTeamLeaves: () => api.get('/leave/team'),
  getCalendar: (params) => api.get('/leave/calendar', { params }),
  updateStatus: (leaveId, status) => api.patch(`/leave/${leaveId}/status`, { status })
};

export default api;
