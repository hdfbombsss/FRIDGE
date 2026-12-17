import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const fixture = JSON.parse(readFileSync(new URL("../../tests/fixtures/pantry.json", import.meta.url), "utf8"));
const names = { potato: "Картофель", carrot: "Морковь", onion: "Лук", oil: "Растительное масло", salt: "Соль" };

test("React sends the reference pantry to Flask and renders the postgres result", async ({ page }) => {
  await page.goto("/");
  for (const ingredient of fixture.ingredients) {
    const name = names[ingredient.id];
    await page.getByRole("checkbox", { name, exact: true }).check();
    await page.getByRole("textbox", { name: new RegExp(`^Количество — ${name} `) }).fill(ingredient.quantity);
  }
  const search = page.waitForResponse((response) =>
    response.url().endsWith("/api/search") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Подобрать рецепты" }).click();
  const response = await search;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON().ingredients).toEqual(expect.arrayContaining(fixture.ingredients));
  expect(response.request().postDataJSON().ingredients).toHaveLength(fixture.ingredients.length);

  const soup = page.getByRole("button", { name: "Картофельный суп с морковью" });
  await expect(soup).toBeVisible();
  await soup.click();
  const detail = page.getByRole("article");
  await expect(detail.getByText("Морковь · 20 г", { exact: true })).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Приготовление" })).toBeVisible();
  await expect(detail.getByText(/Варите около 20 минут/)).toBeVisible();
});
