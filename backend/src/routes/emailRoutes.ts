import { Router } from 'express';
import {
  scheduleEmailHandler,
  getScheduledHandler,
  getSentHandler,
  getEmailByIdHandler,
  searchEmailsHandler,
} from '../controllers/schedulerController.js';
import { authMiddleware, optionalAuth } from '../utils/authMiddleware.js';

const router = Router();

// POST /api/emails/schedule — schedule email jobs (supports logged in users and direct API calls)
router.post('/schedule', optionalAuth, scheduleEmailHandler);

// GET /api/emails/scheduled — optional auth (filter by user if logged in)
router.get('/scheduled', optionalAuth, getScheduledHandler);

// GET /api/emails/sent
router.get('/sent', optionalAuth, getSentHandler);

// GET /api/emails/search?q=<query>
router.get('/search', optionalAuth, searchEmailsHandler);

// GET /api/emails/:id
router.get('/:id', optionalAuth, getEmailByIdHandler);

export default router;
