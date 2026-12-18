import { test, expect } from '@playwright/test';

test('4.3.6: дробный дефицит отображается без потери точности', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173');
  await page.getByRole('button', { name: /Очистить список/ }).click();
  await page.getByLabel('Добавить продукт').fill('Сыр');
  await page.getByLabel('Количество, необязательно').fill('39.9');
  await page.getByLabel('Единица измерения').selectOption('g');
  await page.locator('.add-button').click();
  await expect(page.locator('.ingredient-tag')).toContainText('39.9');
  await page.locator('.recipe-card').filter({ hasText: 'Омлет с сыром и зеленью' }).click();
  const shortage = page.getByRole('dialog').locator('.modal-missing');
  await expect(shortage).toContainText('Сыр (не хватает');

  const actual = await shortage.innerText();
  console.log(`4.3.6: ожидается 0.1 г; факт: ${actual}`);
  await test.info().attach('Фактический дефицит на карточке рецепта', {
    body: await shortage.screenshot(),
    contentType: 'image/png',
  });

  // До исправления ожидается сбой только проверки точности, а не подготовки сценария.
  test.fail(true, 'Известный дефект подбора: 40 − 39.9 отображается как 0.10000000000000142 г');
  await expect(shortage).toContainText(/Сыр \(не хватает 0[.,]1 г\)/, { timeout: 1000 });
});
