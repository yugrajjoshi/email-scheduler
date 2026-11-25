import axios from 'axios';
import { EmailJobRecord, PaginatedResponse, ScheduleEmailPayload, SlackStatus, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach Bearer token if present
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const api = {
  // Auth
  register: async (name: string, email: string, password: string): Promise<{ token: string; user: User }> => {
    const res = await apiClient.post('/auth/register', { name, email, password });
    return res.data.data;
  },
  login: async (email: string, password: string): Promise<{ token: string; user: User }> => {
    const res = await apiClient.post('/auth/login', { email, password });
    return res.data.data;
  },
  googleLogin: async (credential: string): Promise<{ token: string; user: User }> => {
    const res = await apiClient.post('/auth/google', { token: credential });
    return res.data.data;
  },
  demoLogin: async (email?: string, name?: string): Promise<{ token: string; user: User }> => {
    const res = await apiClient.post('/auth/demo', { email, name });
    return res.data.data;
  },
  getMe: async (): Promise<User> => {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },

  // Emails
  scheduleEmail: async (payload: ScheduleEmailPayload): Promise<EmailJobRecord[]> => {
    const res = await apiClient.post('/emails/schedule', payload);
    return res.data.data;
  },
  getScheduledEmails: async (page = 1, pageSize = 50): Promise<PaginatedResponse<EmailJobRecord>> => {
    const res = await apiClient.get('/emails/scheduled', { params: { page, pageSize } });
    return res.data.data;
  },
  getSentEmails: async (page = 1, pageSize = 50): Promise<PaginatedResponse<EmailJobRecord>> => {
    const res = await apiClient.get('/emails/sent', { params: { page, pageSize } });
    return res.data.data;
  },
  searchEmails: async (query: string, page = 1, pageSize = 50): Promise<{ hits: EmailJobRecord[]; total: number }> => {
    const res = await apiClient.get('/emails/search', { params: { q: query, page, pageSize } });
    return res.data.data;
  },

  // Slack
  getSlackConnectUrl: async (): Promise<string> => {
    const res = await apiClient.get('/slack/connect');
    return res.data.data.url;
  },
  getSlackStatus: async (): Promise<SlackStatus> => {
    const res = await apiClient.get('/slack/status');
    return res.data.data;
  },
  disconnectSlack: async (): Promise<void> => {
    await apiClient.delete('/slack/disconnect');
  },
};
