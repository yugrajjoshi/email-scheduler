import { Router } from 'express';
import {
  googleAuthHandler,
  demoAuthHandler,
  registerHandler,
  loginHandler,
  getMeHandler,
} from '../controllers/authController.js';
import { authMiddleware } from '../utils/authMiddleware.js';

const router = Router();

router.post('/register', registerHandler);
router.post('/login', loginHandler);
router.post('/google', googleAuthHandler);
router.post('/demo', demoAuthHandler);
router.get('/me', authMiddleware, getMeHandler);

export default router;
