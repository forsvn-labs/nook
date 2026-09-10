interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
}

// Override via MAIL_FROM env (set when the sending domain is verified in Resend).
// Default is Resend's test sender — works without domain verification but only
// delivers to the email address that owns the Resend account.
const DEFAULT_FROM = 'Nook <onboarding@resend.dev>';

export async function sendEmail({ to, subject, html, text }: SendArgs): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM ?? DEFAULT_FROM;

  if (!apiKey) {
    console.warn(
      `[mail] RESEND_API_KEY not set — email not sent. To: ${to} · Subject: ${subject}`,
    );
    console.warn(`[mail] Preview text:\n${text}`);
    return;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`[mail] Resend ${res.status} for ${to}: ${body}`);
    throw new Error(`Resend send failed (${res.status}): ${body}`);
  }
}
