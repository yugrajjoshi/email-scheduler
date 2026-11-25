import { prisma } from '../config/db.js';
import { emailQueue } from '../config/queue.js';
import { indexEmail } from '../utils/emailIndexer.js';
import { ScheduleEmailInput, PaginatedResponse, EmailJobRecord } from '../types/index.js';
import { EmailStatus } from '@prisma/client';

/**
 * Schedule one email per recipient, using BullMQ delayed jobs.
 * Each job is keyed by its DB UUID for full idempotency.
 */
export async function scheduleEmails(input: ScheduleEmailInput): Promise<EmailJobRecord[]> {
  const {
    recipients,
    senderEmail,
    subject,
    body,
    scheduledTime,
    delayMs = parseInt(process.env.MIN_EMAIL_DELAY_MS || '2000'),
    hourlyLimit = parseInt(process.env.MAX_EMAILS_PER_HOUR || '200'),
    userId,
  } = input;

  const scheduledAt = new Date(scheduledTime);
  const now = new Date();
  const baseDelay = Math.max(0, scheduledAt.getTime() - now.getTime());

  const records: EmailJobRecord[] = [];

  for (let i = 0; i < recipients.length; i++) {
    const recipient = recipients[i].trim().toLowerCase();
    if (!recipient) continue;

    // ── Create DB record first (idempotency anchor) ────────────────────────
    const job = await prisma.emailJob.create({
      data: {
        recipient,
        senderEmail,
        subject,
        body,
        scheduledTime: scheduledAt,
        status: 'SCHEDULED',
        delayMs,
        hourlyLimit,
        userId: userId ?? null,
      },
    });

    // Stagger jobs: add i * delayMs offset so they don't all fire simultaneously
    const jobDelay = baseDelay + i * delayMs;

    // ── Enqueue BullMQ delayed job (jobId = DB UUID for idempotency) ───────
    const bullJob = await emailQueue.add(
      'send-email',
      {
        jobId: job.id,
        recipient,
        senderEmail,
        subject,
        body,
        userId,
        delayMs,
        hourlyLimit,
      },
      {
        delay: jobDelay,
        jobId: `email-${job.id}`, // Unique BullMQ job ID prevents duplicates on restart
      }
    );

    // Update DB with BullMQ job ID
    await prisma.emailJob.update({
      where: { id: job.id },
      data: { bullJobId: bullJob.id },
    });

    const record = { ...job, bullJobId: bullJob.id } as unknown as EmailJobRecord;

    // ── Index in Elasticsearch (non-blocking) ─────────────────────────────
    indexEmail({
      ...record,
      scheduledTime: job.scheduledTime.toISOString(),
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    }).catch(() => {});

    records.push(record);
  }

  return records;
}

export async function getScheduledEmails(
  userId?: string,
  page = 1,
  pageSize = 20
): Promise<PaginatedResponse<EmailJobRecord>> {
  const where = {
    status: { in: [EmailStatus.SCHEDULED, EmailStatus.PROCESSING, EmailStatus.DELAYED] },
    ...(userId ? { userId } : {}),
  };

  const [data, total] = await Promise.all([
    prisma.emailJob.findMany({
      where,
      orderBy: { scheduledTime: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.emailJob.count({ where }),
  ]);

  return {
    data: data as unknown as EmailJobRecord[],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getSentEmails(
  userId?: string,
  page = 1,
  pageSize = 20
): Promise<PaginatedResponse<EmailJobRecord>> {
  const where = {
    status: { in: [EmailStatus.SENT, EmailStatus.FAILED] },
    ...(userId ? { userId } : {}),
  };

  const [data, total] = await Promise.all([
    prisma.emailJob.findMany({
      where,
      orderBy: { sentTime: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.emailJob.count({ where }),
  ]);

  return {
    data: data as unknown as EmailJobRecord[],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getEmailById(id: string): Promise<EmailJobRecord | null> {
  const job = await prisma.emailJob.findUnique({ where: { id } });
  return job as unknown as EmailJobRecord | null;
}
