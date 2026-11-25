import { Request, Response } from 'express';
import { z } from 'zod';
import { scheduleEmails, getScheduledEmails, getSentEmails, getEmailById } from '../services/schedulerService.js';
import { searchEmails } from '../utils/emailIndexer.js';
import { ApiResponse } from '../types/index.js';

const scheduleSchema = z.object({
  recipients: z.array(z.string().email()).min(1, 'At least one recipient required'),
  senderEmail: z.string().email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  scheduledTime: z.string().datetime(),
  delayMs: z.number().int().min(0).optional(),
  hourlyLimit: z.number().int().min(1).optional(),
});

export async function scheduleEmailHandler(req: Request, res: Response) {
  try {
    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.errors[0]?.message || 'Validation error' } as ApiResponse);
    }

    const userId = (req as any).user?.id;
    const jobs = await scheduleEmails({ ...parsed.data, userId });

    return res.status(201).json({
      success: true,
      message: `${jobs.length} email(s) scheduled`,
      data: jobs,
    } as ApiResponse);
  } catch (err) {
    console.error('scheduleEmailHandler error:', err);
    return res.status(500).json({ success: false, error: 'Internal server error' } as ApiResponse);
  }
}

export async function getScheduledHandler(req: Request, res: Response) {
  try {
    const userId = (req as any).user?.id;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const data = await getScheduledEmails(userId, page, pageSize);
    return res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    console.error('getScheduledHandler error:', err);
    return res.status(500).json({ success: false, error: 'Internal server error' } as ApiResponse);
  }
}

export async function getSentHandler(req: Request, res: Response) {
  try {
    const userId = (req as any).user?.id;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const data = await getSentEmails(userId, page, pageSize);
    return res.json({ success: true, data } as ApiResponse);
  } catch (err) {
    console.error('getSentHandler error:', err);
    return res.status(500).json({ success: false, error: 'Internal server error' } as ApiResponse);
  }
}

export async function getEmailByIdHandler(req: Request, res: Response) {
  try {
    const job = await getEmailById(req.params.id);
    if (!job) return res.status(404).json({ success: false, error: 'Email job not found' } as ApiResponse);
    return res.json({ success: true, data: job } as ApiResponse);
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Internal server error' } as ApiResponse);
  }
}

export async function searchEmailsHandler(req: Request, res: Response) {
  try {
    const query = req.query.q as string;
    if (!query) return res.status(400).json({ success: false, error: 'Query param "q" is required' } as ApiResponse);
    const userId = (req as any).user?.id;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const result = await searchEmails(query, userId, page, pageSize);
    return res.json({ success: true, data: result } as ApiResponse);
  } catch (err) {
    console.error('searchEmailsHandler error:', err);
    return res.status(500).json({ success: false, error: 'Search unavailable' } as ApiResponse);
  }
}
