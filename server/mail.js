import nodemailer from 'nodemailer';

let transport=null;
const env=(k, d='') => (process.env[k]||d).trim();
export const appUrl=() => env('APP_URL', 'http://localhost:5173').replace(/\/$/, '');

export async function sendMail({ to, subject, text, html }) {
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
