import { Router } from 'express';
import {
  slackConnectHandler,
  slackCallbackHandler,
  slackStatusHandler,
  slackDisconnectHandler,
} from '../controllers/slackController.js';
import { optionalAuth } from '../utils/authMiddleware.js';

const router = Router();

router.get('/connect', optionalAuth, slackConnectHandler);
router.get('/callback', slackCallbackHandler);
router.get('/status', optionalAuth, slackStatusHandler);
router.post('/disconnect', optionalAuth, slackDisconnectHandler);
router.delete('/disconnect', optionalAuth, slackDisconnectHandler);

export default router;
