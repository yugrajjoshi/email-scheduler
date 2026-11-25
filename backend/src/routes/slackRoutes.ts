import { Router } from 'express';
import {
  slackConnectHandler,
  slackCallbackHandler,
  slackStatusHandler,
  slackDisconnectHandler,
} from '../controllers/slackController.js';
import { authMiddleware } from '../utils/authMiddleware.js';

const router = Router();

// GET  /api/slack/connect  — returns Slack OAuth URL
router.get('/connect', authMiddleware, slackConnectHandler);

// GET  /api/slack/callback — Slack redirects here after OAuth
router.get('/callback', slackCallbackHandler);

// GET  /api/slack/status   — check if user has Slack connected
router.get('/status', authMiddleware, slackStatusHandler);

// DELETE /api/slack/disconnect
router.delete('/disconnect', authMiddleware, slackDisconnectHandler);

export default router;
