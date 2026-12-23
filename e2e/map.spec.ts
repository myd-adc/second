import { expect, test } from "@playwright/test";
import { login } from "./helpers/login";

test("pick a store's place by clicking the map, see it on the store page and when editing", async ({ page }) => {
  const name = `Тест Карта ${Date.now()}`;
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");

  await page.goto("/stores/new");
  await page.getByLabel("Назва", { exact: true }).fill(name);
  const map = page.locator(".leaflet-container");
  await expect(map).toBeVisible();
  await expect(page.getByText("Магазин тут")).toHaveCount(0);
  await map.click({ position: { x: 900, y: 450 } });
  await expect(page.getByText("Магазин тут")).toBeVisible();
  await page.getByRole("button", { name: "Зберегти" }).click();

  await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}$/);
  const storeUrl = page.url();
  try {
    await expect(page.getByTestId("stores-map").locator(".pin-selected")).toBeVisible();
    await expect(page.getByRole("link", { name: "Маршрут" })).toHaveAttribute(
      "href",
      /destination=-?\d+(\.\d+)?,-?\d+(\.\d+)?$/,
    );

    // the place is prefilled when editing, and can be removed
    await page.goto(`${storeUrl}/edit`);
    await expect(page.getByText("Магазин тут")).toBeVisible();
    await page.getByRole("button", { name: "Прибрати мітку" }).click();
    await expect(page.getByText("Магазин тут")).toHaveCount(0);
    await page.getByRole("button", { name: "Зберегти" }).click();
    await expect(page).toHaveURL(storeUrl);
    await expect(page.getByRole("link", { name: "Маршрут" })).toHaveCount(0);
  } finally {
    await page.goto(`${storeUrl}/edit`);
    await page.getByRole("button", { name: "Видалити магазин" }).click();
    await page.getByRole("button", { name: "Точно видалити?" }).click();
    await expect(page).toHaveURL(/\/stores$/);
  }
});

test("holding a place on the stores map opens the form with the pin there; a tap moves it", async ({ page }) => {
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");
  await expect(page.locator(".leaflet-tile").first()).toBeAttached();
  await page.getByTestId("stores-map").click({ button: "right", position: { x: 900, y: 450 } });
  await expect(page).toHaveURL(/\/stores\/new\?at=/);
  await expect(page.getByText("Магазин тут")).toBeVisible();
  await page.getByText("Ввести координати").click();
  const coords = page.getByLabel("Широта, довгота");
  const before = await coords.inputValue();
  await page.getByTestId("picker-map").click({ position: { x: 800, y: 250 } });
  await expect(coords).not.toHaveValue(before);
  await page.getByRole("button", { name: "Повернути" }).click();
  await expect(coords).toHaveValue(before);
});

test.describe("stores map", () => {
  test.use({ geolocation: { latitude: 49.8397, longitude: 24.0297 }, permissions: ["geolocation"] });

  test("«Я зараз тут» puts the pin of a new store where I stand", async ({ page }) => {
    await login(page, "test@example.com");
    await expect(page).toHaveURL("/");
    await page.goto("/stores/new");
    await expect(page.locator(".pin-me")).toHaveCount(1);
    await page.getByRole("button", { name: "Я зараз тут" }).click();
    await expect(page.getByText("Магазин тут")).toBeVisible();
    await page.getByText("Ввести координати").click();
    await expect(page.getByLabel("Широта, довгота")).toHaveValue("49.8397, 24.0297");
  });

  test("shows pins, a card for the chosen one, and where I am", async ({ page }) => {
    const name = `Тест Мітка ${Date.now()}`;
    await login(page, "test@example.com");
    await expect(page).toHaveURL("/");

    await page.goto("/stores/new");
    await page.getByLabel("Назва", { exact: true }).fill(name);
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await page.locator(".leaflet-container").click({ position: { x: 650, y: 350 } });
    await expect(page.getByText("Магазин тут")).toBeVisible();
    await page.getByRole("button", { name: "Зберегти" }).click();
    await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}$/);
    const storeUrl = page.url();
    try {
      // wide screen: list and map together; a pin opens its row
      await page.goto("/");
      await expect(page.getByTestId("stores-map")).toBeVisible();
      const pin = page.getByTestId("stores-map").getByRole("button", { name: new RegExp(name) });
      await expect(pin).toBeVisible();
      // permission already granted: the blue «I am here» dot appears without a tap
      await expect(page.locator(".pin-me")).toHaveCount(1);
      await page.getByRole("button", { name: "Де я" }).click();
      await expect(page.getByText("Ти далеко від магазинів")).toHaveCount(0);

      // phone: list or map, switched by the floating button; a pin opens a card with the marks
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.getByTestId("stores-map")).toBeHidden();
      await page.getByRole("button", { name: "Карта" }).click();
      await expect(page).toHaveURL(/\?view=map$/);
      await page.getByTestId("stores-map").getByRole("button", { name: new RegExp(name) }).click();
      await expect(page.getByLabel("Обраний магазин")).toContainText(name);
      await page.getByRole("button", { name: "Список" }).click();
      await expect(page).toHaveURL("/");
    } finally {
      await page.goto(`${storeUrl}/edit`);
      await page.getByRole("button", { name: "Видалити магазин" }).click();
      await page.getByRole("button", { name: "Точно видалити?" }).click();
      await expect(page).toHaveURL(/\/stores$/);
    }
  });
});

test("Enter in the address field searches instead of saving", async ({ page }) => {
  await login(page, "test@example.com");
  await expect(page).toHaveURL("/");
  await page.goto("/stores/new");
  await page.getByLabel("Назва", { exact: true }).fill("Не має зберегтися");
  await page.getByLabel("Адреса").fill("ab"); // too short: answers without calling the geocoder
  await page.getByLabel("Адреса").press("Enter");
  await expect(page.getByText("Введи хоча б 3 символи адреси")).toBeVisible();
  await expect(page).toHaveURL(/\/stores\/new$/);
});
