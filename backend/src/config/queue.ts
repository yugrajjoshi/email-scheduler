import { Queue } from 'bullmq';
import { redisConnection } from './redis.js';

export const EMAIL_QUEUE_NAME = 'email-jobs';

// Single shared queue instance
export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: { count: 500 },   // Keep last 500 completed jobs
    removeOnFail:     { count: 500 },   // Keep last 500 failed jobs
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
});

emailQueue.on('error', (err) => console.error('❌ Email queue error:', err));

console.log(`✅ BullMQ queue "${EMAIL_QUEUE_NAME}" initialised`);
