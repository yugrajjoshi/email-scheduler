import { Queue } from 'bullmq';
import { redisConnection } from './redis.js';

export const EMAIL_QUEUE_NAME = 'email-jobs';

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: { count: 500 },
    removeOnFail:     { count: 500 },
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
});

emailQueue.on('error', (err) => console.error('Email queue error:', err));
console.log(`Queue "${EMAIL_QUEUE_NAME}" initialized`);
