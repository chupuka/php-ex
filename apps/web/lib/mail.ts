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
  try {
    await transporter.sendMail({
      from,
      to: email,
      subject: "Восстановление пароля PHP-EX",
      text: `Чтобы задать новый пароль, откройте ссылку: ${link}\nСсылка действует 1 час и одноразовая.`,
    });
  } catch (error) {
    // В dev без запущенного SMTP (mailpit) не ломаем флоу: пишем ссылку в лог сервера.
    console.warn(`[mail] SMTP недоступен (${host}:${port}), ссылка сброса для ${email}: ${link}`, error instanceof Error ? error.message : error);
  }
}
