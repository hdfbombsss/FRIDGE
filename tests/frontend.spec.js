import { test, expect } from '@playwright/test';
import { recipes, searchMockRecipes, normalizeIngredient } from '../src/mockData.js';
const demo = 'http://127.0.0.1:4173';
const api = 'http://127.0.0.1:4174';

test('4.1.5: ввод, алиас-дубль, удаление и очистка', async ({ page }) => {
  await page.goto(demo);
  await expect(page.locator('.recipe-card')).toHaveCount(6);
  await page.getByRole('button', { name: /Очистить список/ }).click();
  await page.getByLabel('Добавить продукт').fill('Картошка');
  await page.locator('.add-button').click();
  await page.getByLabel('Добавить продукт').fill('картофель');
  await page.locator('.add-button').click();
  await expect(page.locator('.ingredient-tag')).toHaveCount(1);
  await page.getByRole('button', { name: 'Убрать Картошка', exact: true }).click();
  await expect(page.locator('.ingredient-tag')).toHaveCount(0);
});

test('4.1.5: пустой ввод и отрицательное количество', async ({ page }) => {
  await page.goto(demo);
  await page.getByRole('button', { name: /Очистить список/ }).click();
  await page.getByLabel('Добавить продукт').fill('   ');
  await page.locator('.add-button').click();
  await expect(page.locator('.ingredient-tag')).toHaveCount(0);
  await page.getByLabel('Добавить продукт').fill('Рис');
  await page.getByLabel('Количество, необязательно').fill('-1');
  await page.locator('.add-button').click();
  await expect(page.locator('.ingredient-tag')).toHaveCount(0);
});

test('4.3.6: количество, конверсия и несовместимые единицы', () => {
  expect(normalizeIngredient(' КАРТОШКА ')).toBe('картофель');
  const cheese = searchMockRecipes([{ name: 'сыр', quantity: 0.02, unit: 'kg' }])
    .find(r => r.id === 'cheese-omelet').ingredients.find(i => i.name === 'Сыр');
  expect(cheese.available).toBe(false);
  expect(cheese.missing_quantity).toBe(20);
  expect(cheese.quantity_status).toBe('insufficient');
  const unknown = searchMockRecipes([{ name: 'сыр', quantity: 1, unit: 'piece' }])
    .find(r => r.id === 'cheese-omelet').ingredients.find(i => i.name === 'Сыр');
  expect(unknown.quantity_status).toBe('unknown');
});

test('4.3.6: нормализация внутренних пробелов по контракту', () => {
  expect(normalizeIngredient(' Куриное   филе ')).toBe('куриное филе');
});
test('4.3.6: пустой запрос по контракту', () => {
  expect(searchMockRecipes([])).toEqual([]);
});
test('4.2.6 / 4.3.7: данные, дефицит и ранжирование', () => {
  expect(new Set(recipes.map(r => r.id)).size).toBe(recipes.length);
  for (const recipe of recipes) {
    expect(recipe.title).toBeTruthy();
    expect(recipe.steps.length).toBeGreaterThan(0);
    expect(recipe.ingredients.length).toBeGreaterThan(0);
  }
  const input = [{ name: 'яйца', quantity: 2, unit: 'piece' }];
  const output = searchMockRecipes(input);
  expect(searchMockRecipes(input)).toEqual(output);
  for (const [index, recipe] of output.entries()) {
    expect(recipe.missing_ingredients).toEqual(recipe.ingredients.filter(i => !i.available));
    expect(recipe.match.can_cook).toBe(recipe.missing_ingredients.length === 0);
    if (index) expect(recipe.match.missing_ingredient_count).toBeGreaterThanOrEqual(output[index - 1].match.missing_ingredient_count);
  }
});
test('4.4.5: состав, шаги, закрытие и адаптивность', async ({ page }) => {
  await page.goto(demo);
  await page.locator('.recipe-card').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('ol li')).toHaveCount(3);
  await expect(dialog.locator('.modal-missing')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('3.2.2 / 4.4.5: фокус внутри диалога', async ({ page }) => {
  await page.goto(demo);
  await page.locator('.recipe-card').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
});
test('4.4.5: сохранение избранного', async ({ page }) => {
  await page.goto(demo);
  await page.getByRole('button', { name: 'Добавить в избранное', exact: true }).first().click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Убрать из избранного', exact: true })).toHaveCount(1);
});
test('4.3.5: ошибка API, повтор и отсутствие результатов', async ({ page }) => {
  let failing = true;
  await page.route('**/api/v1/recipes/search', route => route.fulfill({
    status: failing ? 500 : 200, contentType: 'application/json',
    body: JSON.stringify(failing ? { error: { message: 'Тестовая ошибка' } } : { items: [] }),
  }));
  await page.goto(api);
  await expect(page.locator('.api-error')).toContainText('Тестовая ошибка');
  failing = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByText('Пока ничего не нашлось')).toBeVisible();
});
test('4.1.5 / 4.4.5: контракт запроса и детальные шаги API', async ({ page }) => {
  const item = searchMockRecipes([{ name: 'яйца' }]).find(r => r.id === 'cheese-omelet');
  const requests = [];
  await page.route('**/api/v1/recipes/search', route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { items: [item] } });
  });
  await page.route('**/api/v1/recipes/cheese-omelet', route => route.fulfill({
    json: { recipe: { ...item, steps: [{ step_number: 1, instruction: 'Проверочный шаг API' }] } },
  }));
  await page.goto(api);
  await page.getByLabel('Добавить продукт').fill('Рис');
  await page.getByLabel('Количество, необязательно').fill('0.5');
  await page.getByLabel('Единица измерения').selectOption('kg');
  await page.locator('.add-button').click();
  await expect.poll(() => requests.at(-1)?.ingredients.at(-1)).toEqual({ name: 'Рис', quantity: 0.5, unit: 'kg' });
  await page.locator('.recipe-card').click();
  await expect(page.getByText('Проверочный шаг API')).toBeVisible();
  await expect(page.locator('.ingredient-ok')).toHaveCount(1);
});
test('4.2.6: необязательные поля оформления', async ({ page }) => {
  const item = searchMockRecipes([{ name: 'яйца' }])[0];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/api/v1/recipes/search', route => route.fulfill({
    json: { items: [{ ...item, rating: null, image_url: null, emoji: null, background: null }] },
  }));
  await page.goto(api);
  await expect(page.locator('.recipe-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});
