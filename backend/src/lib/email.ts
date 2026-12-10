import { getEnv } from '../config/env';

export type EmailDeliveryStatus = 'sent' | 'failed' | 'not_configured';

interface NotificationPayload {
  subject: string;
  html: string;
  replyTo?: string;
}

export async function sendNotificationEmail(
  payload: NotificationPayload
): Promise<EmailDeliveryStatus> {
  const env = getEnv();
  if (!env.RESEND_API_KEY) {
    return 'not_configured';
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.NOTIFICATION_FROM_EMAIL,
        to: [env.NOTIFICATION_TO_EMAIL],
        subject: payload.subject,
        html: payload.html,
        reply_to: payload.replyTo,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return 'failed';
    }
    return 'sent';
  } catch {
    return 'failed';
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
