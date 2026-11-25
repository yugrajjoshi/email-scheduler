import IORedis from 'ioredis';

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false,
};

// Shared Redis connection for BullMQ
export const redisConnection = new IORedis(redisConfig);

// Separate client for custom rate-limit counters
export const redisClient = new IORedis(redisConfig);

redisConnection.on('connect', () => console.log('✅ Redis (BullMQ) connected'));
redisConnection.on('error', (err) => console.error('❌ Redis (BullMQ) error:', err));

redisClient.on('connect', () => console.log('✅ Redis (client) connected'));
redisClient.on('error', (err) => console.error('❌ Redis (client) error:', err));
