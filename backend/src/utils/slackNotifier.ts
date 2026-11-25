import { WebClient } from '@slack/web-api';
import { prisma } from '../config/db.js';

/**
 * Sends a Slack notification to the user's connected workspace when
 * their sender's hourly email limit is hit.
 */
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
      // Slack not connected — silently skip, no crash
      return;
    }

    const message = `🚨 *ReachInbox Rate Limit Hit*\n*Sender:* ${senderEmail}\n*Sent this hour:* ${count}/${limit}\nEmails have been rescheduled to the next hour window.`;

    if (connection.incomingWebhookUrl) {
      // Use incoming webhook (simpler, no bot scope needed)
      const response = await fetch(connection.incomingWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message }),
      });
      if (!response.ok) throw new Error(`Slack webhook failed: ${response.statusText}`);
    } else if (connection.accessToken && connection.channel) {
      // Use Bot token + chat.postMessage
      const slack = new WebClient(connection.accessToken);
      await slack.chat.postMessage({
        channel: connection.channel,
        text: message,
      });
    }

    console.log(`📣 Slack rate-limit notification sent for sender: ${senderEmail}`);
  } catch (err) {
    // Never crash the worker due to a Slack notification failure
    console.error('⚠️  Slack notification failed (non-fatal):', (err as Error).message);
  }
}
