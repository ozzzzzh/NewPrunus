export function appOrigin() {
  const configured = (process.env.APP_ORIGIN ?? '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  return 'http://127.0.0.1:4173';
}

export function emailDeliveryConfigured() {
  return Boolean(
    (process.env.RESEND_API_KEY ?? '').trim() && (process.env.MAIL_FROM ?? '').trim(),
  );
}

export function requireEmailVerification() {
  return (
    (process.env.REQUIRE_EMAIL_VERIFICATION ?? '').trim().toLowerCase() === '1' &&
    emailDeliveryConfigured()
  );
}

/**
 * Send a transactional email through Resend when configured. Without a mail
 * provider the message (including any action link) is written to the server
 * log so operators can still complete verification/reset flows.
 */
export async function sendEmail({ to, subject, text, html }) {
  if (!emailDeliveryConfigured()) {
    console.log(`[email:dev] to=${to} subject=${JSON.stringify(subject)}\n${text}`);
    return { delivered: false };
  }
  const from = (process.env.MAIL_FROM ?? '').trim();
  const endpoint = (process.env.RESEND_API_URL ?? 'https://api.resend.com/emails').trim();
  const replyTo = (process.env.MAIL_REPLY_TO ?? '').trim();
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        subject,
        text,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });
  } catch (error) {
    console.warn(`[email] provider unreachable: ${error?.message ?? error}`);
    return { delivered: false, error: 'unreachable' };
  }
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    console.warn(`[email] provider error HTTP ${response.status}: ${body.slice(0, 200)}`);
    return { delivered: false, error: `http_${response.status}` };
  }
  return { delivered: true };
}

export async function sendVerificationEmail({ to, token }) {
  const link = `${appOrigin()}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Verify your Skilltrail email',
    text: `Confirm your email to activate verification: ${link}\n\nIf you did not create this account, ignore this message.`,
    html: `<p>Confirm your email: <a href="${link}">${link}</a></p>`,
  });
}

export async function sendPasswordResetEmail({ to, token }) {
  const link = `${appOrigin()}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Reset your Skilltrail password',
    text: `Reset your password (valid for 1 hour): ${link}\n\nIf you did not request this, ignore this message.`,
    html: `<p>Reset your password (valid for 1 hour): <a href="${link}">${link}</a></p>`,
  });
}
