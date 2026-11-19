import nodemailer from "nodemailer";

const host = process.env.SMTP_HOST ?? "127.0.0.1";
const port = Number(process.env.SMTP_PORT ?? 1025);
const from = process.env.MAIL_FROM ?? "noreply@php-ex.local";

/** В dev письма уходят в локальный mailpit, наружу не попадают. */
const transporter = nodemailer.createTransport({
  host,
  port,
  secure: false,
  auth: host === "mailpit" ? { user: "mailpit", pass: "mailpit" } : undefined,
});

export async function sendPasswordReset(email: string, token: string): Promise<void> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const link = `${base}/auth/reset?token=${encodeURIComponent(token)}`;
  await transporter.sendMail({
    from,
    to: email,
    subject: "Восстановление пароля PHP-EX",
    text: `Чтобы задать новый пароль, откройте ссылку: ${link}\nСсылка действует 1 час и одноразовая.`,
  });
}
