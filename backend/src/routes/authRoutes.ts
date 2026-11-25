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

// POST /api/auth/register — manual email/password signup
router.post('/register', registerHandler);

// POST /api/auth/login — manual email/password login
router.post('/login', loginHandler);

// POST /api/auth/google — exchange Google ID token for JWT
router.post('/google', googleAuthHandler);

// POST /api/auth/demo — 1-click demo/guest login
router.post('/demo', demoAuthHandler);

// GET /api/auth/me — get current user info
router.get('/me', authMiddleware, getMeHandler);

export default router;
