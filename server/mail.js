import nodemailer from 'nodemailer';

let transport=null;
const env=(k, d='') => (process.env[k]||d).trim();
export const appUrl=() => env('APP_URL', 'http://localhost:5173').replace(/\/$/, '');

const sender=() => {
  const from=env('MAIL_FROM', 'DSA Expedition <no-reply@example.com>');
  const m=/^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1]||undefined, email: m[2] } : { email: from };
};

export async function sendMail({ to, subject, text, html }) {
  if (env('BREVO_API_KEY')) {
    const r=await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'api-key': env('BREVO_API_KEY'),
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        sender: sender(),
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html||undefined,
      }),
    });
    if (!r.ok) throw new Error(`Email failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
    return;
  }
  if (!env('SMTP_HOST')) {
    console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
    return;
  }
  const port=+env('SMTP_PORT', '587');
  transport||=nodemailer.createTransport({
    host: env('SMTP_HOST'),
    port,
    secure: port===465,
    auth: env('SMTP_USER') ? { user: env('SMTP_USER'), pass: env('SMTP_PASS') } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transport.sendMail({
    from: env('MAIL_FROM', 'DSA Expedition <no-reply@example.com>'),
    to,
    subject,
    text,
    html,
  });
}

export const actionEmail=(heading, body, label, url) => ({
  text: `${heading}\n\n${body}\n\n${label}: ${url}\n\nIf you didn't ask for this, you can ignore this email.`,
  html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#222">
    <h2 style="margin:0 0 12px">${heading}</h2><p style="line-height:1.5">${body}</p>
    <p style="margin:24px 0"><a href="${url}" style="background:#e0b765;color:#1c2130;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${label}</a></p>
    <p style="font-size:12px;color:#777">If the button doesn't work, open this link: ${url}<br>If you didn't ask for this, you can ignore this email.</p></div>`,
});
