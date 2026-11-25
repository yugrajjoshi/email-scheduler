import { Router } from 'express';
import { googleAuthHandler, demoAuthHandler, getMeHandler } from '../controllers/authController.js';
import { authMiddleware } from '../utils/authMiddleware.js';

const router = Router();

// POST /api/auth/google — exchange Google ID token for JWT
router.post('/google', googleAuthHandler);

// POST /api/auth/demo — 1-click demo/guest login
router.post('/demo', demoAuthHandler);

// GET /api/auth/me — get current user info
router.get('/me', authMiddleware, getMeHandler);

export default router;
