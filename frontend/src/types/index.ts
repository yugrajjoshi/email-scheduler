export interface User {
  id: string;
  email: string;
  name?: string;
  picture?: string;
}

export type EmailStatus = 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'DELAYED';

export interface EmailJobRecord {
  id: string;
  recipient: string;
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: string;
  sentTime?: string;
  status: EmailStatus;
  delayMs: number;
  hourlyLimit: number;
  bullJobId?: string;
  etherealPreviewUrl?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ScheduleEmailPayload {
  recipients: string[];
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: string; // ISO string
  delayMs?: number;
  hourlyLimit?: number;
}

export interface SlackStatus {
  connected: boolean;
  teamName: string | null;
  channel: string | null;
}
