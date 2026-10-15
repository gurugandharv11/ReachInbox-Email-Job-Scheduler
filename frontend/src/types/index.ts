export interface User {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
  slackConnected?: boolean;
  slackChannel?: string;
}

export interface Sender {
  id: string;
  email: string;
  name: string;
  isDefault: boolean;
}

export interface Email {
  id: string;
  userId?: string;
  senderEmail: string;
  recipient: string;
  subject: string;
  body: string;
  status: 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED';
  scheduledAt: string;
  sentAt?: string | null;
  delayMs: number;
  hourlyLimit: number;
  attempts: number;
  errorMessage?: string | null;
  etherealPreviewUrl?: string | null;
  createdAt: string;
}

export interface EmailStats {
  scheduled: number;
  sent: number;
  failed: number;
  total: number;
}

export interface SearchResult {
  source: 'elasticsearch' | 'database';
  total: number;
  page: number;
  pageSize: number;
  emails: Email[];
}
