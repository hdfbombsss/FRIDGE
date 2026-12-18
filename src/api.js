import { searchMockRecipes, recipes } from './mockData.js';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
export const useMockApi = import.meta.env.VITE_USE_MOCK_API !== 'false';

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...options.headers },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message || `Ошибка сервера (${response.status})`;
    throw new Error(message);
  }
  return payload;
}

export async function searchRecipes(ingredients, signal) {
  if (useMockApi) {
    const items = searchMockRecipes(ingredients);
    return { items, meta: { total: items.length } };
  }
  const data = await request('/recipes/search', {
    method: 'POST',
    signal,
    body: JSON.stringify({ ingredients: ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })), include_missing: true, limit: 30 }),
  });
  return data;
}

export async function getRecipe(id, signal) {
  if (useMockApi) return recipes.find((recipe) => recipe.id === id) || null;
  const data = await request(`/recipes/${encodeURIComponent(id)}`, { signal });
  return data.recipe;
}
