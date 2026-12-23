import { expect, test } from "@playwright/test";
import { login } from "./helpers/login";

const WEDNESDAY = 2; // 0 = Monday

/** Nearest Wednesday on/after today, computed in Kyiv time (UTC-midnight arithmetic, DST-safe). */
function nearestWednesdayKyiv(now = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(now); // YYYY-MM-DD
  const d = new Date(`${today}T00:00:00Z`);
  const weekday = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() + ((WEDNESDAY - weekday + 7) % 7));
  return d.toISOString().slice(0, 10);
}

function kyivDaysAgo(n: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

test("log in, create a store, mark a delivery, undo it from the home page and the journal", async ({ page }) => {
  const name = `Тест Секонд ${Date.now()}`;
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");

  await page.goto("/stores/new");
  await page.getByLabel("Назва", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Додати графік" }).click();
  await page.getByLabel("Як часто").selectOption("every_n_weeks");
  await page.getByLabel(/Раз на скільки тижнів/).fill("2");
  await page.getByLabel("Дата будь-якого завозу").fill(nearestWednesdayKyiv());
  await expect(page.getByText(/^Наступні завози.*ср /)).toBeVisible();
  await page.getByRole("button", { name: "Зберегти" }).click();

  await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}$/);
  const storeUrl = page.url();
  try {
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(page.getByText(/кожні 2 тижні/i)).toBeVisible();
    // hours were left unknown: nothing is invented
    await expect(page.getByText("Години на сьогодні невідомі")).toBeVisible();

    // a double tap must not create a second entry
    const entries = page.locator("ul.journal li");
    await page.getByRole("button", { name: "Завіз був" }).dblclick();
    await expect(page.getByText("Твоя відмітка: завіз був")).toBeVisible();
    await expect(entries).toHaveCount(1);
    await expect(entries.first()).toContainText("Завіз був");
    await expect(entries.first()).toContainText("ти");
    await expect(page.getByText("Завіз сьогодні підтвердили")).toBeVisible();

    // the home screen shows the confirmed delivery and can undo the mark in one tap
    await page.goto("/");
    const row = page.locator(".rows > li").filter({ hasText: name });
    await expect(row).toContainText("завіз підтвердили");
    const head = row.getByRole("button").first();
    if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
    await row.getByRole("button", { name: "Скасувати" }).click();
    await expect(row.getByText("завіз підтвердили")).toHaveCount(0);

    // «Усі» still lists the store
    await page.goto("/?day=all");
    await expect(page.getByText(name).first()).toBeVisible();

    // an entry for another date, with a note, is undone from the journal in two steps
    await page.goto(storeUrl);
    await expect(page.getByText("Ще немає відміток")).toBeVisible();
    await page.getByRole("button", { name: "Інша дата або нотатка" }).click();
    await page.getByLabel("Дата").fill(kyivDaysAgo(1));
    await page.getByLabel(/^Нотатка/).fill("багато взуття");
    await page.getByRole("button", { name: "Завозу не було" }).click();
    await expect(entries.first()).toContainText("багато взуття");
    await entries.first().getByRole("button", { name: /Скасувати відмітку/ }).click();
    await page.getByRole("button", { name: "Точно скасувати?" }).click();
    await expect(entries).toHaveCount(0);
  } finally {
    // clean up through the UI so the suite is re-runnable against the same DB
    await page.goto(`${storeUrl}/edit`);
    await page.getByRole("button", { name: "Видалити магазин" }).click();
    await page.getByRole("button", { name: "Точно видалити?" }).click();
    await expect(page).toHaveURL(/\/stores$/);
  }
});

test("«Завозу не було» moves the forecast to the next date", async ({ page }) => {
  const name = `Тест Не було ${Date.now()}`;
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");
  await page.goto("/stores/new");
  await page.getByLabel("Назва", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Додати графік" }).click();
  for (const day of ["Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота", "Неділя"]) {
    await page.getByRole("button", { name: day, exact: true }).click();
  }
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}$/);
  const storeUrl = page.url();
  try {
    await expect(page.getByText("Завіз сьогодні", { exact: true }).last()).toBeVisible();
    await page.goto("/");
    const row = page.locator(".rows > li").filter({ hasText: name });
    const head = row.getByRole("button").first();
    if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
    await row.getByRole("button", { name: "Завозу не було" }).click();
    await expect(row).toContainText("наступний завіз");
    await expect(row).toContainText("завтра");
  } finally {
    await page.goto(`${storeUrl}/edit`);
    await page.getByRole("button", { name: "Видалити магазин" }).click();
    await page.getByRole("button", { name: "Точно видалити?" }).click();
    await expect(page).toHaveURL(/\/stores$/);
  }
});

test("hours: one tap for the week, another for the day off, own time for one day", async ({ page }) => {
  const name = `Тест Години ${Date.now()}`;
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");
  await page.goto("/stores/new");
  await page.getByLabel("Назва", { exact: true }).fill(name);
  await page.getByRole("button", { name: "10–19" }).click();
  await page.getByRole("button", { name: /^Неділя/ }).click();
  await page.getByRole("button", { name: "Вихідний", exact: true }).click();
  await page.getByRole("button", { name: /^Субота/ }).click();
  await page.getByLabel("Закриття").fill("16:30");
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}$/);
  const storeUrl = page.url();
  try {
    await page.goto(`${storeUrl}/edit`);
    await expect(page.getByRole("button", { name: "Понеділок, 10:00–19:00" })).toBeVisible();
    await expect(page.getByRole("button", { name: "П’ятниця, 10:00–19:00" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Субота, 10:00–16:30" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Неділя, вихідний" })).toBeVisible();
    // nothing is chosen, so a stray tap cannot change saved hours
    await expect(page.getByRole("button", { name: "10–18" })).toBeDisabled();
  } finally {
    await page.goto(`${storeUrl}/edit`);
    await page.getByRole("button", { name: "Видалити магазин" }).click();
    await page.getByRole("button", { name: "Точно видалити?" }).click();
    await expect(page).toHaveURL(/\/stores$/);
  }
});
