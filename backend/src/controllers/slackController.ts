import { Request, Response } from 'express';
import { prisma } from '../config/db.js';
import { ApiResponse } from '../types/index.js';

const SLACK_CLIENT_ID = process.env.SLACK_CLIENT_ID!;
const SLACK_CLIENT_SECRET = process.env.SLACK_CLIENT_SECRET!;
const SLACK_REDIRECT_URI = process.env.SLACK_REDIRECT_URI!;

export function slackConnectHandler(req: Request, res: Response) {
  const userId = (req as any).user?.id;
  const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
  const scopes = 'incoming-webhook,chat:write';
  const url = `https://slack.com/oauth/v2/authorize?client_id=${SLACK_CLIENT_ID}&scope=${scopes}&redirect_uri=${encodeURIComponent(SLACK_REDIRECT_URI)}&state=${state}`;
  return res.json({ success: true, data: { url } } as ApiResponse);
}

export async function slackCallbackHandler(req: Request, res: Response) {
  try {
    const { code, state } = req.query as { code: string; state: string };
    const { userId } = JSON.parse(Buffer.from(state, 'base64').toString());

    const response = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: SLACK_CLIENT_ID,
        client_secret: SLACK_CLIENT_SECRET,
        code,
        redirect_uri: SLACK_REDIRECT_URI,
      }),
    });

    const data = await response.json() as any;
    if (!data.ok) throw new Error(data.error);

    // Upsert Slack connection
    await prisma.slackConnection.upsert({
      where: { userId_teamId: { userId, teamId: data.team.id } },
      update: {
        accessToken: data.access_token,
        incomingWebhookUrl: data.incoming_webhook?.url ?? null,
        channel: data.incoming_webhook?.channel ?? null,
        teamName: data.team.name,
        authedUserId: data.authed_user?.id,
      },
      create: {
        userId,
        teamId: data.team.id,
        teamName: data.team.name,
        accessToken: data.access_token,
        incomingWebhookUrl: data.incoming_webhook?.url ?? null,
        channel: data.incoming_webhook?.channel ?? null,
        authedUserId: data.authed_user?.id,
      },
    });

    // Redirect to frontend success page
    res.redirect(`${process.env.FRONTEND_URL}?slack=connected`);
  } catch (err) {
    console.error('slackCallbackHandler error:', err);
    res.redirect(`${process.env.FRONTEND_URL}?slack=error`);
  }
}

export async function slackStatusHandler(req: Request, res: Response) {
  const userId = (req as any).user?.id;
  const connection = await prisma.slackConnection.findFirst({ where: { userId } });
  return res.json({
    success: true,
    data: {
      connected: !!connection,
      teamName: connection?.teamName ?? null,
      channel: connection?.channel ?? null,
    },
  } as ApiResponse);
}

export async function slackDisconnectHandler(req: Request, res: Response) {
  const userId = (req as any).user?.id;
  await prisma.slackConnection.deleteMany({ where: { userId } });
  return res.json({ success: true, message: 'Slack disconnected' } as ApiResponse);
}
