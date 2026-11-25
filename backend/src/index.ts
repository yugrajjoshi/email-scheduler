import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';

import { connectDB } from './config/db.js';
import { connectElasticsearch } from './config/elasticsearch.js';
import { emailQueue } from './config/queue.js';
import { startEmailWorker } from './workers/emailWorker.js';
import { getMailTransporter } from './config/mailer.js';

import authRoutes from './routes/authRoutes.js';
import emailRoutes from './routes/emailRoutes.js';
import slackRoutes from './routes/slackRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// ── Bull-Board queue dashboard ────────────────────────────────────────────────
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [new BullMQAdapter(emailQueue)],
  serverAdapter,
});

app.use('/admin/queues', serverAdapter.getRouter());

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/emails', emailRoutes);
app.use('/api/slack', slackRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// ── Startup ───────────────────────────────────────────────────────────────────
async function bootstrap() {
  await connectDB();
  await connectElasticsearch();
  await getMailTransporter();    // Eagerly init Ethereal (logs the test account)

  startEmailWorker();             // Start BullMQ worker

  app.listen(PORT, () => {
    console.log(`\n ReachInbox Scheduler running on http://localhost:${PORT}`);
    console.log(` BullMQ Dashboard:        http://localhost:${PORT}/admin/queues`);
    console.log(` API:                     http://localhost:${PORT}/api\n`);
  });
}

bootstrap().catch((err) => {
  console.error(' Failed to start server:', err);
  process.exit(1);
});
