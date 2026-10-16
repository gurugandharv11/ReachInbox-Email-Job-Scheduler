import axios from 'axios';
import { Email, EmailStats, SearchResult, Sender, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('reachinbox_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const api = {
  // Auth
  async loginWithGoogle(credential: string) {
    const res = await apiClient.post('/api/auth/google', { credential });
    return res.data;
  },

  async loginWithEmail(email: string, password: string) {
    const res = await apiClient.post('/api/auth/login', { email, password });
    return res.data;
  },

  async loginWithDemo() {
    const res = await apiClient.post('/api/auth/demo');
    return res.data;
  },

  async getMe(): Promise<User> {
    const res = await apiClient.get('/api/auth/me');
    return res.data;
  },

  // Emails
  async getScheduledEmails(): Promise<{ count: number; emails: Email[] }> {
    const res = await apiClient.get('/api/emails/scheduled');
    return res.data;
  },

  async getSentEmails(): Promise<{ count: number; emails: Email[] }> {
    const res = await apiClient.get('/api/emails/sent');
    return res.data;
  },

  async searchEmails(query: string, status?: string): Promise<SearchResult> {
    const res = await apiClient.get('/api/emails/search', {
      params: { q: query, status },
    });
    return res.data;
  },

  async scheduleEmails(data: {
    senderEmail?: string;
    recipients: string[];
    subject: string;
    body: string;
    startTime?: string;
    delayBetweenEmailsSeconds?: number;
    hourlyLimit?: number;
    file?: File;
  }) {
    if (data.file) {
      const formData = new FormData();
      formData.append('file', data.file);
      formData.append('subject', data.subject);
      formData.append('body', data.body);
      if (data.senderEmail) formData.append('senderEmail', data.senderEmail);
      if (data.startTime) formData.append('startTime', data.startTime);
      if (data.delayBetweenEmailsSeconds)
        formData.append('delayBetweenEmailsSeconds', String(data.delayBetweenEmailsSeconds));
      if (data.hourlyLimit) formData.append('hourlyLimit', String(data.hourlyLimit));
      data.recipients.forEach((r) => formData.append('recipients', r));

      const res = await apiClient.post('/api/emails/schedule', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } else {
      const res = await apiClient.post('/api/emails/schedule', data);
      return res.data;
    }
  },

  async parseCsv(file: File): Promise<{ count: number; emails: string[] }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/api/emails/parse-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async getStats(): Promise<EmailStats> {
    const res = await apiClient.get('/api/emails/stats');
    return res.data;
  },

  async getSenders(): Promise<{ senders: Sender[] }> {
    const res = await apiClient.get('/api/emails/senders');
    return res.data;
  },

  // Slack
  async startSlackOAuth(): Promise<{ url: string }> {
    const res = await apiClient.get('/api/slack/oauth/start');
    return res.data;
  },

  async connectSlackWebhook(webhookUrl: string, channel?: string) {
    const res = await apiClient.post('/api/slack/connect-webhook', { webhookUrl, channel });
    return res.data;
  },

  async connectSlack(webhookUrl: string, channel?: string) {
    return this.connectSlackWebhook(webhookUrl, channel);
  },

  async disconnectSlack() {
    const res = await apiClient.post('/api/slack/disconnect');
    return res.data;
  },

  async testSlack(webhookUrl?: string) {
    const res = await apiClient.post('/api/slack/test', { webhookUrl });
    return res.data;
  },

  async getSlackStatus() {
    const res = await apiClient.get('/api/slack/status');
    return res.data;
  },
};
