export interface EmailJobData {
  jobId: string;           // DB record UUID — used for idempotency
  recipient: string;
  senderEmail: string;
  subject: string;
  body: string;
  userId?: string;
  delayMs: number;         // Minimum delay between sends (ms)
  hourlyLimit: number;     // Max emails per hour per sender
}

export interface ScheduleEmailInput {
  recipients: string[];
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: string;   // ISO8601
  delayMs?: number;
  hourlyLimit?: number;
  userId?: string;
}

export interface EmailJobRecord {
  id: string;
  recipient: string;
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: string;
  sentTime?: string;
  status: 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'DELAYED';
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

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
