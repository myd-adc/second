import { expect, type Page } from "@playwright/test";

/** Signs in as the seeded user (supabase/seed.sql). */
export async function login(page: Page, email: string, password = "test-password"): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Увійти", exact: true }).click();
  await expect(page).toHaveURL("/");
}
