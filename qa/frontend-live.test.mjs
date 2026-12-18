import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium, devices, expect } from '@playwright/test';

const origin = new URL(process.env.FRIDGE_QA_BASE_URL || 'http://127.0.0.1:5000');
const launch = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  : {};

for (const [name, profile] of [
  ['desktop', devices['Desktop Chrome']],
  ['mobile', devices['iPhone 13']],
]) {
  test(`FRIDGE with PostgreSQL: ${name}`, { timeout: 45000 }, async () => {
    const browser = await chromium.launch(launch);
    try {
      const page = await browser.newPage(profile);
      const failures = [];
      page.on('pageerror', error => failures.push(error.message));
      assert.equal((await page.goto(origin.href)).status(), 200);
      await expect(page.getByRole('heading', { name: /Что приготовим/ })).toBeVisible();
      await expect(page.getByText('DEMO DATA', { exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: /Очистить список/ }).click();
      await expect(page.getByText('Пока ничего не нашлось')).toBeVisible();

      const add = async (label, amount) => {
        await page.getByLabel('Добавить продукт').fill(label);
        if (amount) {
          await page.getByLabel('Количество, необязательно').fill(amount);
          await page.getByLabel('Единица измерения').selectOption('g');
        }
        await page.locator('.add-button').click();
      };
      for (const ingredient of ['Картофель', 'Лук', 'Растительное масло', 'Соль']) {
        await add(ingredient);
      }
      const search = page.waitForResponse(response => {
        const url = new URL(response.url());
        if (url.origin !== origin.origin || url.pathname !== '/api/v1/recipes/search') return false;
        return response.request().postDataJSON().ingredients.some(item =>
          item.name === 'Морковь' && item.quantity === 100 && item.unit === 'g');
      });
      await add('Морковь', '100');
      const result = await search;
      assert.equal(result.status(), 200);
      const soup = (await result.json()).items.find(recipe => recipe.id === 'potato-carrot-soup');
      assert.deepEqual(soup?.missing_ingredients.map(item => [item.name, item.missing_quantity]),
        [['Морковь', 20]]);

      const detail = page.waitForResponse(response =>
        response.url() === new URL('/api/v1/recipes/potato-carrot-soup', origin).href);
      await page.getByRole('button', { name: 'Открыть рецепт Картофельный суп с морковью' }).click();
      assert.equal((await detail).status(), 200);
      const dialog = page.getByRole('dialog');
      await expect(dialog.locator('.modal-missing')).toContainText('Морковь (не хватает 20 г)');
      await expect(dialog.locator('ol li')).toHaveCount(3);
      await expect(dialog.getByRole('button', { name: 'Закрыть' })).toBeFocused();
      await dialog.getByRole('button', { name: 'Закрыть' }).click();
      await expect(dialog).toHaveCount(0);
      assert.deepEqual(failures, []);
    } finally {
      await browser.close();
    }
  });
}
