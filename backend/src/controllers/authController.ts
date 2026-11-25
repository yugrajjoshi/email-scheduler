import { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { ApiResponse } from '../types/index.js';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-prod';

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

    return res.json({
      success: true,
      data: {
        token: jwtToken,
        user: { id: user.id, email: user.email, name: user.name, picture: user.picture },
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

    const user = await prisma.user.upsert({
      where: { email },
      update: { name },
      create: {
        email,
        name,
        picture: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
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
  const user = (req as any).user;
  return res.json({ success: true, data: user } as ApiResponse);
}
