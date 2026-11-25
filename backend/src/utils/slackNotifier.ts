import { WebClient } from '@slack/web-api';
import { prisma } from '../config/db.js';

export async function notifySlackRateLimitHit(
  userId: string,
  senderEmail: string,
  count: number,
  limit: number
): Promise<void> {
  try {
    const connection = await prisma.slackConnection.findFirst({
      where: { userId },
    });

    if (!connection?.incomingWebhookUrl && !connection?.accessToken) {
      return;
    }

    const message = `*ReachInbox Rate Limit Alert*\n*Sender:* ${senderEmail}\n*Sent this hour:* ${count}/${limit}\nEmails have been rescheduled to the next hour window.`;

    if (connection.incomingWebhookUrl) {
      const response = await fetch(connection.incomingWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message }),
      });
      if (!response.ok) throw new Error(`Slack webhook error: ${response.statusText}`);
    } else if (connection.accessToken && connection.channel) {
      const slack = new WebClient(connection.accessToken);
      await slack.chat.postMessage({
        channel: connection.channel,
        text: message,
      });
    }

    console.log(`Slack rate limit notification sent for: ${senderEmail}`);
  } catch (err) {
    console.error('Slack notification error:', (err as Error).message);
  }
}
