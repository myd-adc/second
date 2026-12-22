import { expect, test } from "@playwright/test";
import { login } from "./helpers/login";

test("without an account every page leads to /login and REST shows no stores", async ({ page }) => {
  for (const path of ["/", "/stores", "/stores/new"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  await expect(page.getByRole("heading", { name: "Вхід" })).toBeVisible();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const res = await page.request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/stores?select=id`, { headers: { apikey: key } });
  expect(await res.json()).toEqual([]);
});

test("register, land on the map with the shared stores, then sign in from another browser", async ({ page, browser }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto("/login");
  await page.getByRole("button", { name: /Зареєструватися/ }).click();
  await expect(page.getByRole("heading", { name: "Реєстрація" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("пароль-друга");
  await page.getByRole("button", { name: "Зареєструватися", exact: true }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/login"); // already signed in
  await expect(page).toHaveURL("/");
  await page.goto("/stores");
  await expect(page.getByText("Секонд Центр")).toBeVisible();

  const other = await browser.newContext();
  try {
    await login(await other.newPage(), email, "пароль-друга");
  } finally {
    await other.close();
  }
});

test("wrong password and a taken email say so and keep what was typed", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("test@example.com");
  await page.getByLabel("Пароль", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Увійти", exact: true }).click();
  await expect(page.locator(".error-text")).toHaveText("Невірна пошта або пароль");
  await expect(page.getByLabel("Email")).toHaveValue("test@example.com");

  await page.getByRole("button", { name: /Зареєструватися/ }).click();
  await page.getByRole("button", { name: "Зареєструватися", exact: true }).click();
  await expect(page.locator(".error-text")).toHaveText("Ця пошта вже зареєстрована. Увійди з паролем.");
  await expect(page.getByLabel("Email")).toHaveValue("test@example.com");
});
