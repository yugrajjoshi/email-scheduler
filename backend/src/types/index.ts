export interface EmailJobData {
  jobId: string;
  recipient: string;
  senderEmail: string;
  subject: string;
  body: string;
  userId?: string;
  delayMs: number;
  hourlyLimit: number;
}

export interface ScheduleEmailInput {
  recipients: string[];
  senderEmail: string;
  subject: string;
  body: string;
  scheduledTime: string;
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
