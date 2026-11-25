import { Worker, Job } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { getMailTransporter, getPreviewUrl } from '../config/mailer.js';
import { prisma } from '../config/db.js';
import { emailQueue, EMAIL_QUEUE_NAME } from '../config/queue.js';
import { checkAndIncrementRateLimit, msUntilNextHour } from '../utils/rateLimiter.js';
import { notifySlackRateLimitHit } from '../utils/slackNotifier.js';
import { updateEmailIndex } from '../utils/emailIndexer.js';
import { EmailJobData } from '../types/index.js';

const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || '5');
const MIN_EMAIL_DELAY_MS = parseInt(process.env.MIN_EMAIL_DELAY_MS || '2000');

export function startEmailWorker() {
  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>) => {
      const { jobId, recipient, senderEmail, subject, body, userId, hourlyLimit, delayMs } = job.data;

      // Validate record exists and has not already been sent
      const dbRecord = await prisma.emailJob.findUnique({ where: { id: jobId } });
      if (!dbRecord) {
        console.warn(`Job ${jobId} not found in database, skipping`);
        return;
      }
      if (dbRecord.status === 'SENT') {
        console.warn(`Job ${jobId} already sent, skipping`);
        return;
      }

      // Check atomic hourly rate limit
      const { allowed, count, limit } = await checkAndIncrementRateLimit(senderEmail, hourlyLimit);

      if (!allowed) {
        const delay = msUntilNextHour();
        console.log(`Rate limit reached for ${senderEmail} (${count}/${limit}), rescheduling in ${Math.round(delay / 1000)}s`);

        if (userId) {
          await notifySlackRateLimitHit(userId, senderEmail, count, limit);
        }

        // Reschedule job for next hour window
        await emailQueue.add('send-email', job.data, { delay, priority: job.opts.priority });

        await prisma.emailJob.update({
          where: { id: jobId },
          data: { status: 'DELAYED' },
        });

        await updateEmailIndex(jobId, { status: 'DELAYED' });
        return;
      }

      await prisma.emailJob.update({
        where: { id: jobId },
        data: { status: 'PROCESSING', bullJobId: job.id },
      });

      // Throttle send rate
      const effectiveDelay = Math.max(delayMs ?? MIN_EMAIL_DELAY_MS, MIN_EMAIL_DELAY_MS);
      await new Promise((resolve) => setTimeout(resolve, effectiveDelay));

      const transporter = await getMailTransporter();
      const info = await transporter.sendMail({
        from: senderEmail,
        to: recipient,
        subject,
        html: body,
      });

      const previewUrl = getPreviewUrl(info);
      const sentTime = new Date();

      await prisma.emailJob.update({
        where: { id: jobId },
        data: {
          status: 'SENT',
          sentTime,
          etherealMessageId: info.messageId,
          etherealPreviewUrl: previewUrl || null,
        },
      });

      await updateEmailIndex(jobId, {
        status: 'SENT',
        sentTime: sentTime.toISOString(),
      });

      console.log(`Email sent to ${recipient}${previewUrl ? ` | Preview: ${previewUrl}` : ''}`);
    },
    {
      connection: redisConnection,
      concurrency: CONCURRENCY,
    }
  );

  worker.on('failed', async (job, err) => {
    if (!job) return;
    const { jobId } = job.data as EmailJobData;
    console.error(`Job ${jobId} failed:`, err.message);
    await prisma.emailJob.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        errorMessage: err.message,
        retryCount: { increment: 1 },
      },
    }).catch(() => {});
    await updateEmailIndex(jobId, { status: 'FAILED' });
  });

  worker.on('error', (err) => console.error('Worker error:', err));
  console.log(`Email worker started (concurrency=${CONCURRENCY}, minDelay=${MIN_EMAIL_DELAY_MS}ms)`);
  return worker;
}
