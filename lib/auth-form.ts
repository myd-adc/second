export const MIN_PASSWORD = 6; // the auth server's minimum (supabase/config.toml)
const MAX_PASSWORD_BYTES = 72; // bcrypt
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Credentials = { ok: true; email: string; password: string } | { ok: false; message: string };

export function parseCredentials(form: FormData): Credentials {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!EMAIL_SHAPE.test(email)) return { ok: false, message: "Перевір email" };
  if (password.length < MIN_PASSWORD)
    return { ok: false, message: `Пароль має бути не коротший за ${MIN_PASSWORD} символів` };
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return { ok: false, message: "Пароль задовгий" };
  return { ok: true, email, password };
}

/** Text for a Supabase auth error code. */
export function authErrorText(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "Невірна пошта або пароль";
    case "user_already_exists":
    case "email_exists":
      return "Ця пошта вже зареєстрована. Увійди з паролем.";
    case "weak_password":
      return "Пароль занадто простий, придумай інший";
    case "email_address_invalid":
      return "Перевір email";
    case "over_request_rate_limit":
      return "Забагато спроб. Зачекай кілька хвилин.";
    default:
      return "Не вдалося. Спробуй ще раз трохи пізніше.";
  }
}
