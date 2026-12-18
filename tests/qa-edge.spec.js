import { test, expect } from '@playwright/test';
import { searchMockRecipes } from '../src/mockData.js';

const api = 'http://127.0.0.1:4174';
const omelet = searchMockRecipes([{ name: 'яйца' }]).find(({ id }) => id === 'cheese-omelet');

test('4.3.6: полное совпадение идёт первым и не имеет дефицита', () => {
  const fullPantry = omelet.ingredients.map(({ name }) => ({ name }));
  const [first, ...others] = searchMockRecipes(fullPantry);
  expect(first).toMatchObject({
    id: 'cheese-omelet',
    missing_ingredients: [],
    match: { can_cook: true, missing_ingredient_count: 0 },
  });
  expect(others.some(({ match }) => match.missing_ingredient_count > 0)).toBe(true);
});

for (const status of [404, 500]) {
  test(`4.4.5: ответ ${status} на детали и возврат к выдаче`, async ({ page }) => {
    await page.route('**/api/v1/recipes/search', route => route.fulfill({
      json: { items: [{ ...omelet, steps: [] }] },
    }));
    await page.route('**/api/v1/recipes/cheese-omelet', route => route.fulfill({
      status,
      json: { error: { message: 'Тестовая ошибка' } },
    }));
    await page.goto(api);
    const card = page.locator('.recipe-card');
    await card.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Не удалось загрузить шаги приготовления.')).toBeVisible();
    await expect(dialog.getByText('Шаги недоступны.')).toBeVisible();
    await expect(dialog.getByRole('heading', { name: omelet.title })).toBeVisible();
    await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(card).toBeVisible();
  });
}

test('4.2.6 / 4.4.5: при неполных деталях остаются состав и порядок шагов', async ({ page }) => {
  await page.route('**/api/v1/recipes/search', route => route.fulfill({
    json: { items: [{ ...omelet, steps: [] }] },
  }));
  await page.route('**/api/v1/recipes/cheese-omelet', route => route.fulfill({
    json: { recipe: { id: omelet.id, steps: [
      { step_number: 1, instruction: 'Проверочный шаг один' },
      { step_number: 2, instruction: 'Проверочный шаг два' },
    ] } },
  }));
  await page.goto(api);
  await page.locator('.recipe-card').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('ol li')).toHaveText(['Проверочный шаг один', 'Проверочный шаг два']);
  await expect(dialog.locator('ul li')).toHaveCount(omelet.ingredients.length);
  await expect(dialog.locator('ul li').filter({ hasText: 'Сыр' })).toContainText('40 г');
  await expect(dialog.locator('.modal-missing')).toContainText('Сыр');
});
