import { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { ApiResponse } from '../types/index.js';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-prod';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/auth/register — manual email/password account creation
export async function registerHandler(req: Request, res: Response) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.errors[0]?.message || 'Validation error' } as ApiResponse);
    }

    const { name, password } = parsed.data;
    const email = parsed.data.email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser && existingUser.password) {
      return res.status(400).json({ success: false, error: 'An account with this email already exists. Please log in.' } as ApiResponse);
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const picture = existingUser?.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;

    // If account was previously created via Google without a password, link the password
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        name,
        password: hashedPassword,
        picture,
      },
      create: {
        email,
        name,
        password: hashedPassword,
        picture,
      },
    });

    const jwtToken = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        token: jwtToken,
        user: { id: user.id, email: user.email, name: user.name, picture: user.picture },
      },
    } as ApiResponse);
  } catch (err) {
    console.error('registerHandler error:', err);
    return res.status(500).json({ success: false, error: 'Registration failed' } as ApiResponse);
  }
}

// POST /api/auth/login — manual email/password login
export async function loginHandler(req: Request, res: Response) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.errors[0]?.message || 'Validation error' } as ApiResponse);
    }

    const email = parsed.data.email.trim().toLowerCase();
    const { password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ success: false, error: 'No account found with this email. Please sign up.' } as ApiResponse);
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        error: 'This account was created with Google. Please use "Sign in with Google" or set a password by signing up.',
      } as ApiResponse);
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ success: false, error: 'Incorrect password. Please try again.' } as ApiResponse);
    }

    const jwtToken = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userPicture = user.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name || user.email)}`;

    return res.json({
      success: true,
      data: {
        token: jwtToken,
        user: { id: user.id, email: user.email, name: user.name, picture: userPicture },
      },
    } as ApiResponse);
  } catch (err) {
    console.error('loginHandler error:', err);
    return res.status(500).json({ success: false, error: 'Login failed' } as ApiResponse);
  }
}

export async function googleAuthHandler(req: Request, res: Response) {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, error: 'Google token required' } as ApiResponse);

    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload?.email) return res.status(401).json({ success: false, error: 'Invalid Google token' } as ApiResponse);

    // Upsert user
    const user = await prisma.user.upsert({
      where: { email: payload.email },
      update: {
        name: payload.name,
        picture: payload.picture,
        googleId: payload.sub,
      },
      create: {
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        googleId: payload.sub,
      },
    });

    // Sign JWT
    const jwtToken = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userPicture = user.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name || user.email)}`;

    return res.json({
      success: true,
      data: {
        token: jwtToken,
        user: { id: user.id, email: user.email, name: user.name, picture: userPicture },
      },
    } as ApiResponse);
  } catch (err) {
    console.error('googleAuthHandler error:', err);
    return res.status(500).json({ success: false, error: 'Auth failed' } as ApiResponse);
  }
}

export async function demoAuthHandler(req: Request, res: Response) {
  try {
    const email = req.body?.email || 'demo.user@reachinbox.ai';
    const name = req.body?.name || 'ReachInbox Demo User';
    const picture = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, picture },
      create: {
        email,
        name,
        picture,
      },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, email: user.email, name: user.name, picture: user.picture },
      },
    } as ApiResponse);
  } catch (err) {
    console.error('demoAuthHandler error:', err);
    return res.status(500).json({ success: false, error: 'Demo auth failed' } as ApiResponse);
  }
}

export async function getMeHandler(req: Request, res: Response) {
  try {
    const authUser = (req as any).user;
    if (!authUser?.id) {
      return res.status(401).json({ success: false, error: 'Unauthorized' } as ApiResponse);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: {
        id: true,
        email: true,
        name: true,
        picture: true,
      },
    });

    if (!dbUser) {
      return res.status(404).json({ success: false, error: 'User not found' } as ApiResponse);
    }

    const picture = dbUser.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(dbUser.name || dbUser.email)}`;

    return res.json({
      success: true,
      data: {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        picture,
      },
    } as ApiResponse);
  } catch (err) {
    console.error('getMeHandler error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch user profile' } as ApiResponse);
  }
}
