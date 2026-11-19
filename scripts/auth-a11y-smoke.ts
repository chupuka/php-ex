import { config } from "dotenv";

config({ path: ".env" });
const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const failures: string[] = [];
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(label);
}

async function html(path: string, cookie?: string) {
  const response = await fetch(`${base}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
  return response.text();
}

async function main() {
  // Формы: labels + aria-describedby + autocomplete.
  const login = await html("/auth/login");
  check("форма входа: label для email и пароля", /<label[^>]*for="email"/.test(login) && /<label[^>]*for="password"/.test(login));
  check("форма входа: autocomplete current-password", /autocomplete="current-password"/i.test(login));
  check("форма входа: aria-invalid по умолчанию false", login.includes('aria-invalid="false"'));

  const register = await html("/auth/register");
  check("форма регистрации: label ника", /<label[^>]*for="nick"/.test(register));
  check("форма регистрации: autocomplete new-password", /autocomplete="new-password"/i.test(register));
  check("GitHub скрыт без ключей (нет кнопки в SSR)", !register.includes("Войти через GitHub"));

  const forgot = await html("/auth/forgot");
  check("форма восстановления: label email", /<label[^>]*for="email"/.test(forgot));
  check("язык документа lang=ru", forgot.includes('<html lang="ru"'));

  // Модалка: нативный dialog и aria-labelledby (focus-trap и Esc даёт браузер).
  const task = await html("/tasks/20");
  check("гостевая модалка: нативный <dialog>", task.includes("<dialog") && task.includes("auth-dialog"));
  check("гостевая модалка: aria-labelledby", /aria-labelledby="guest-dialog-title"/.test(task));
  check("гостевая модалка: кнопки Создать/Войти/Позже", ["Создать аккаунт", "Войти", "Позже"].every((text) => task.includes(text)));
  // Native dialog散 focus trap: нет ручного role/aria-modal/tabindex-ловушки.
  check("без ручного role=dialog/aria-modal", !/role="dialog"|aria-modal/.test(task));
  check("нет эмодзи в формах", !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(login + register + forgot + task));

  console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nAuth a11y smoke passed (11/11)");
  if (failures.length) process.exitCode = 1;
}
void main();
