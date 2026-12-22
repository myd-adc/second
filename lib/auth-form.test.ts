import { describe, expect, it } from "vitest";
import { authErrorText, parseCredentials } from "./auth-form";

const form = (email: string, password: string) => {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  return f;
};

describe("parseCredentials", () => {
  it("trims the email and keeps the password as typed", () => {
    expect(parseCredentials(form("  a@b.co ", " pass word "))).toEqual({ ok: true, email: "a@b.co", password: " pass word " });
  });
  it("rejects a bad email", () => {
    expect(parseCredentials(form("abc", "123456"))).toEqual({ ok: false, message: "Перевір email" });
  });
  it("rejects a missing field", () => {
    expect(parseCredentials(new FormData()).ok).toBe(false);
  });
  it("rejects a short password", () => {
    expect(parseCredentials(form("a@b.co", "12345"))).toEqual({ ok: false, message: "Пароль має бути не коротший за 6 символів" });
  });
  it("counts the 72 limit in bytes, as the auth server does", () => {
    expect(parseCredentials(form("a@b.co", "a".repeat(72))).ok).toBe(true);
    expect(parseCredentials(form("a@b.co", "ї".repeat(37)))).toEqual({ ok: false, message: "Пароль задовгий" });
  });
});

describe("authErrorText", () => {
  it.each([
    ["invalid_credentials", "Невірна пошта або пароль"],
    ["user_already_exists", "Ця пошта вже зареєстрована. Увійди з паролем."],
    ["email_exists", "Ця пошта вже зареєстрована. Увійди з паролем."],
    ["weak_password", "Пароль занадто простий, придумай інший"],
    ["email_address_invalid", "Перевір email"],
    ["over_request_rate_limit", "Забагато спроб. Зачекай кілька хвилин."],
  ])("%s", (code, text) => expect(authErrorText(code)).toBe(text));
  it("falls back for anything else", () => {
    expect(authErrorText(undefined)).toBe("Не вдалося. Спробуй ще раз трохи пізніше.");
  });
});
