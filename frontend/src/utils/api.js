import axios from 'axios'
import toast from 'react-hot-toast'

// Create axios instance with default configuration
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle common errors
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    // Handle common error scenarios
    if (error.response) {
      const { status, data } = error.response
      
      switch (status) {
        case 401:
          // Unauthorized - token expired or invalid
          localStorage.removeItem('token')
          window.location.href = '/login'
          toast.error('Session expired. Please login again.')
          break
        case 403:
          // Forbidden - insufficient permissions
          toast.error('You do not have permission to perform this action.')
          break
        case 404:
          // Not found
          toast.error('The requested resource was not found.')
          break
        case 429:
          // Too many requests
          toast.error('Too many requests. Please try again later.')
          break
        case 500:
          // Server error
          toast.error('Server error. Please try again later.')
          break
        default:
          // Other errors
          const message = data?.message || 'An error occurred'
          toast.error(message)
      }
    } else if (error.request) {
      // Network error
      toast.error('Network error. Please check your connection.')
    } else {
      // Other errors
      toast.error('An unexpected error occurred.')
    }
    
    return Promise.reject(error)
  }
)

// API service functions
export const apiService = {
  // Auth endpoints
  auth: {
    login: (credentials) => api.post('/auth/login', credentials),
    adminLogin: (credentials) => api.post('/auth/admin-login', credentials),
    register: (userData) => api.post('/auth/register', userData),
    getProfile: () => api.get('/auth/me'),
    updateProfile: (userData) => api.put('/auth/profile', userData),
    changePassword: (passwordData) => api.post('/auth/change-password', passwordData),
    logout: () => api.post('/auth/logout'),
    refreshToken: () => api.post('/auth/refresh'),
  },

  // Subjects endpoints
  subjects: {
    getAll: (params) => api.get('/subjects', { params }),
    getById: (id) => api.get(`/subjects/${id}`),
    create: (data) => api.post('/subjects', data),
    update: (id, data) => api.put(`/subjects/${id}`, data),
    delete: (id) => api.delete(`/subjects/${id}`),
    addTopic: (id, data) => api.post(`/subjects/${id}/topics`, data),
    updateTopic: (id, topicId, data) => api.put(`/subjects/${id}/topics/${topicId}`, data),
    deleteTopic: (id, topicId) => api.delete(`/subjects/${id}/topics/${topicId}`),
    addGoal: (id, data) => api.post(`/subjects/${id}/goals`, data),
    updateGoal: (id, goalId, data) => api.put(`/subjects/${id}/goals/${goalId}`, data),
    getStats: () => api.get('/subjects/stats/overview'),
  },

  // Tasks endpoints
  tasks: {
    getAll: (params) => api.get('/tasks', { params }),
    getById: (id) => api.get(`/tasks/${id}`),
    create: (data) => api.post('/tasks', data),
    update: (id, data) => api.put(`/tasks/${id}`, data),
    delete: (id) => api.delete(`/tasks/${id}`),
    addSubtask: (id, data) => api.post(`/tasks/${id}/subtasks`, data),
    updateSubtask: (id, subtaskId, data) => api.put(`/tasks/${id}/subtasks/${subtaskId}`, data),
    deleteSubtask: (id, subtaskId) => api.delete(`/tasks/${id}/subtasks/${subtaskId}`),
    addPomodoro: (id, data) => api.post(`/tasks/${id}/pomodoro`, data),
    getStats: () => api.get('/tasks/stats/overview'),
  },

  // Schedules endpoints
  schedules: {
    getAll: (params) => api.get('/schedules', { params }),
    getById: (id) => api.get(`/schedules/${id}`),
    create: (data) => api.post('/schedules', data),
    update: (id, data) => api.put(`/schedules/${id}`, data),
    delete: (id) => api.delete(`/schedules/${id}`),
    complete: (id, data) => api.post(`/schedules/${id}/complete`, data),
    getCalendar: (year, month) => api.get(`/schedules/calendar/${year}/${month}`),
    checkConflicts: (params) => api.get('/schedules/conflicts/check', { params }),
    getStats: () => api.get('/schedules/stats/overview'),
  },

  // Reminders endpoints
  reminders: {
    getAll: (params) => api.get('/reminders', { params }),
    getById: (id) => api.get(`/reminders/${id}`),
    create: (data) => api.post('/reminders', data),
    update: (id, data) => api.put(`/reminders/${id}`, data),
    delete: (id) => api.delete(`/reminders/${id}`),
    acknowledge: (id, data) => api.post(`/reminders/${id}/acknowledge`, data),
    dismiss: (id, data) => api.post(`/reminders/${id}/dismiss`, data),
    snooze: (id, data) => api.post(`/reminders/${id}/snooze`, data),
    cancel: (id) => api.post(`/reminders/${id}/cancel`),
    getDue: () => api.get('/reminders/due/check'),
    send: (id, data) => api.post(`/reminders/${id}/send`, data),
    getStats: () => api.get('/reminders/stats/overview'),
  },

  // Progress endpoints
  progress: {
    getAll: (params) => api.get('/progress', { params }),
    getById: (id) => api.get(`/progress/${id}`),
    create: (data) => api.post('/progress', data),
    update: (id, data) => api.put(`/progress/${id}`, data),
    delete: (id) => api.delete(`/progress/${id}`),
    getAnalytics: (params) => api.get('/progress/analytics/overview', { params }),
    getTrends: (params) => api.get('/progress/analytics/trends', { params }),
    getSubjectAnalytics: (params) => api.get('/progress/analytics/subjects', { params }),
  },

  // AI endpoints
  ai: {
    generateStudyPlan: (data) => api.post('/ai/study-plan', data),
    getPerformanceAnalysis: (data) => api.post('/ai/performance-analysis', data),
    getStudySuggestions: (data) => api.post('/ai/study-suggestions', data),
    chat: (data) => api.post('/ai/chat', data),
    optimizeSchedule: (data) => api.post('/ai/optimize-schedule', data),
  },

  // Users endpoints (for mentors and admins)
  users: {
    getAll: (params) => api.get('/users', { params }),
    getById: (id) => api.get(`/users/${id}`),
    update: (id, data) => api.put(`/users/${id}`, data),
    delete: (id) => api.delete(`/users/${id}`),
    deactivate: (id) => api.post(`/users/${id}/deactivate`),
    activate: (id) => api.post(`/users/${id}/activate`),
    getStats: () => api.get('/users/stats/overview'),
    getPerformance: (id) => api.get(`/users/${id}/performance`),
  },

  // Admin endpoints
  admin: {
    getDashboard: () => api.get('/admin/dashboard'),
    getUsers: (params) => api.get('/admin/users', { params }),
    getContent: () => api.get('/admin/content'),
    getAnalytics: (params) => api.get('/admin/analytics', { params }),
    sendNotification: (data) => api.post('/admin/notifications', data),
    getSystemHealth: () => api.get('/admin/system/health'),
  },
}

export default api
