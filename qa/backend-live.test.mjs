import assert from 'node:assert/strict';
import { test } from 'node:test';
import { performance } from 'node:perf_hooks';

const base = new URL(process.env.FRIDGE_QA_BASE_URL || 'http://127.0.0.1:8000');
assert.ok(['http:', 'https:'].includes(base.protocol) && base.pathname === '/' &&
  !base.username && !base.password && !base.search && !base.hash, 'Укажите только origin, без пути и секретов');
const soupId = 'potato-carrot-soup';
const pantry = [
  { id: 'potato', quantity: '0.2', unit: 'kg' },
  { id: 'potato', quantity: '100', unit: 'g' },
  { id: 'carrot', quantity: '100', unit: 'g' },
  { id: 'onion', quantity: '60', unit: 'g' },
  { id: 'oil', quantity: '10', unit: 'ml' },
  { id: 'salt', quantity: '3', unit: 'g' },
];
const firstTimeoutMs = Number(process.env.FRIDGE_QA_FIRST_TIMEOUT_MS || 90000);
assert.ok(Number.isInteger(firstTimeoutMs) && firstTimeoutMs > 0 && firstTimeoutMs <= 120000);

async function call(t, path, { ingredients, timeout = 10000, html = false } = {}) {
  const startedAt = new Date().toISOString();
  const started = performance.now();
  let response;
  try {
    response = await fetch(new URL(path, base), {
      method: ingredients === undefined ? 'GET' : 'POST',
      headers: ingredients === undefined ? {} : { 'Content-Type': 'application/json' },
      body: ingredients === undefined ? undefined : JSON.stringify({ ingredients }),
      signal: AbortSignal.timeout(timeout),
    });
    const text = await response.text();
    t.diagnostic(`${startedAt} ${path}: HTTP ${response.status}, ${Math.round(performance.now() - started)} ms`);
    return { status: response.status, media: response.headers.get('content-type'), body: html ? text : JSON.parse(text) };
  } catch (error) {
    t.diagnostic(`${startedAt} ${path}: ${error.name}, ${Math.round(performance.now() - started)} ms${response ? ` (HTTP ${response.status})` : ''}`);
    throw error;
  }
}

await test('2.2.4: первый наблюдаемый запрос, страница стенда и здоровье PostgreSQL', async t => {
  const checkHealth = async (timeout) => {
    const { status, body } = await call(t, '/healthz', { timeout });
    assert.equal(status, 200);
    assert.deepEqual(body, { status: 'ok' });
  };
  try {
    await checkHealth(firstTimeoutMs);
  } catch (firstError) {
    t.diagnostic('Первый запрос не прошёл. Выполняется одна повторная проверка.');
    try {
      await checkHealth();
      t.diagnostic('Повторная проверка прошла; первый сбой остаётся в результате.');
    } catch (retryError) {
      t.diagnostic(`Повторная проверка тоже не прошла: ${retryError.message}`);
    }
    throw firstError;
  }
  const page = await call(t, '/', { html: true });
  assert.equal(page.status, 200);
  assert.match(page.media, /text\/html/);
  assert.match(page.body, /<html\b/i);
});

await test('4.2.6 / 4.4.5: каталог и детали содержат состав и шаги; неизвестный рецепт даёт 404', async t => {
  const catalog = await call(t, '/api/recipes');
  assert.equal(catalog.status, 200);
  assert.ok(catalog.body.recipes.length > 0);
  assert.equal(new Set(catalog.body.recipes.map(recipe => recipe.id)).size, catalog.body.recipes.length);
  for (const recipe of catalog.body.recipes) {
    assert.ok(recipe.id && recipe.title && recipe.ingredients.length && recipe.steps.length);
  }
  const summary = catalog.body.recipes.find(recipe => recipe.id === soupId);
  assert.ok(summary, 'Эталонный рецепт должен быть загружен из тестового каталога');
  const detail = await call(t, `/api/recipes/${soupId}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.id, soupId);
  assert.deepEqual(detail.body.steps, summary.steps);
  assert.deepEqual(detail.body.ingredients, summary.ingredients);
  assert.equal(detail.body.steps.length, 3);
  assert.ok(detail.body.steps.every(step => typeof step === 'string' && step.trim()));
  const unknown = await call(t, '/api/recipes/qa-recipe-not-in-catalog');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error.code, 'not_found');
});

await test('4.3.6 / 4.3.7 / 4.4.6: дубли, перевод кг, точный дефицит, порядок и карточка', async t => {
  const search = async ingredients => {
    const response = await call(t, '/api/search', { ingredients });
    assert.equal(response.status, 200);
    return response.body.recipes;
  };
  const partial = await search(pantry);
  assert.equal(partial[0].id, soupId);
  assert.equal(partial[0].matched_count, 5);
  assert.equal(partial[0].missing_count, 1);
  assert.deepEqual(partial[0].missing_ingredients, [
    { id: 'carrot', name: 'Морковь', quantity: '20', unit: 'g', status: 'insufficient' },
  ]);
  assert.deepEqual(await search(pantry.toReversed()), partial);
  const keys = partial.map(({ missing_count, matched_count, id }) => [missing_count, -matched_count, id]);
  assert.deepEqual(keys, keys.toSorted((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)));
  const matches = await call(t, `/api/recipes/${soupId}/match`, { ingredients: pantry });
  assert.equal(matches.status, 200);
  assert.deepEqual(matches.body, partial[0]);
  const full = await search(pantry.map(item => item.id === 'carrot' ? { ...item, quantity: '120' } : item));
  assert.equal(full[0].id, soupId);
  assert.equal(full[0].match, 'can_cook');
  assert.deepEqual(full[0].missing_ingredients, []);
  const none = await search([{ id: 'qa-ingredient-not-in-catalog' }]);
  assert.deepEqual(none, []);
});

await test('4.1.5 / 4.3.6: Flask отклоняет пустой список, отрицательное количество и неподходящую единицу', async t => {
  for (const ingredients of [
    [],
    [{ id: 'potato', quantity: '-1', unit: 'g' }],
    [{ id: 'potato', quantity: '2', unit: 'ml' }],
  ]) {
    const result = await call(t, '/api/search', { ingredients });
    assert.equal(result.status, 400);
    assert.equal(result.body.error.code, 'invalid_ingredients');
    assert.ok(result.body.error.field);
  }
});
