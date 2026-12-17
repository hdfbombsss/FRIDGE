async function request(path, ingredients, signal) {
  const options = ingredients === undefined
    ? { signal }
    : {
        signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients }),
      };
  const response = await fetch(path, options);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error?.message ?? "Сервис временно недоступен.");
  }
  return payload;
}

export async function listIngredients(signal) {
  return (await request("/api/ingredients", undefined, signal)).ingredients;
}

export async function searchRecipes(ingredients) {
  return (await request("/api/search", ingredients)).recipes;
}

export function matchRecipe(id, ingredients) {
  return request(`/api/recipes/${encodeURIComponent(id)}/match`, ingredients);
}
