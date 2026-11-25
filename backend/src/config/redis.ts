import IORedis from 'ioredis';

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

export const redisConnection = new IORedis(redisConfig);
export const redisClient = new IORedis(redisConfig);

redisConnection.on('connect', () => console.log('Redis BullMQ connected'));
redisConnection.on('error', (err) => console.error('Redis BullMQ error:', err));

redisClient.on('connect', () => console.log('Redis client connected'));
redisClient.on('error', (err) => console.error('Redis client error:', err));
