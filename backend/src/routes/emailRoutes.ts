import { Router } from 'express';
import {
  scheduleEmailHandler,
  getScheduledHandler,
  getSentHandler,
  getEmailByIdHandler,
} from '../controllers/schedulerController.js';
import { optionalAuth } from '../utils/authMiddleware.js';

const router = Router();

router.post('/schedule', optionalAuth, scheduleEmailHandler);
router.get('/scheduled', optionalAuth, getScheduledHandler);
router.get('/sent', optionalAuth, getSentHandler);
router.get('/:id', optionalAuth, getEmailByIdHandler);

export default router;
