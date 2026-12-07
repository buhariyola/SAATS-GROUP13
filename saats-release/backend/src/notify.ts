import nodemailer from 'nodemailer';
import { query } from './db';

const FROM = process.env.SMTP_FROM ?? 'SAATS <no-reply@saats.local>';
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

/** In-app notification plus optional email. Email failures never break the request. */
export async function notify(userId: number, message: string, email?: string | null) {
  await query('INSERT INTO notifications (user_id, message) VALUES ($1, $2)', [userId, message]);
  if (transport && email) {
    transport
      .sendMail({ from: FROM, to: email, subject: 'SAATS notification', text: message })
      .catch((err) => console.error('Email failed:', err.message));
  }
}

export async function sendMail(to: string, subject: string, text: string) {
  if (!transport) {
    console.log(`[mail disabled] to=${to} subject=${subject}\n${text}`);
    return;
  }
  await transport.sendMail({ from: FROM, to, subject, text });
}
