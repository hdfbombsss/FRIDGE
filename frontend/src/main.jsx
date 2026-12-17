import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { listIngredients, matchRecipe, searchRecipes } from "./api.js";
import "./style.css";

const units = { g: "г", ml: "мл", pcs: "шт." };
const amount = ({ quantity, unit }) => `${quantity.replace(".", ",")} ${units[unit]}`;

function Recipe({ recipe }) {
  return (
    <>
      <h3>{recipe.title}</h3>
      <p>{recipe.description}</p>
      <h4>Состав</h4>
      <ul>{recipe.ingredients.map((item) => <li key={item.id}>{item.name} · {amount(item)}</li>)}</ul>
      {recipe.missing_count > 0 && (
        <>
          <h4>Не хватает</h4>
          <ul>{recipe.missing_ingredients.map((item) => <li key={item.id}>{item.name} · {amount(item)}</li>)}</ul>
        </>
      )}
      <h4>Приготовление</h4>
      <ol>{recipe.steps.map((step) => <li key={step}>{step}</li>)}</ol>
    </>
  );
}

function App() {
  const [catalog, setCatalog] = useState([]);
  const [selected, setSelected] = useState({});
  const [search, setSearch] = useState(null);
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const resultsHeading = useRef(null);
  const detail = useRef(null);

  useEffect(() => {
    const request = new AbortController();
    listIngredients(request.signal)
      .then(setCatalog)
      .catch((failure) => {
        if (!request.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, []);

  useEffect(() => {
    if (recipe) detail.current?.focus();
    else if (search) resultsHeading.current?.focus();
  }, [recipe, search]);

  function toggle(id) {
    const next = { ...selected };
    if (Object.hasOwn(next, id)) delete next[id];
    else next[id] = "";
    setSelected(next);
  }

  async function submit(event) {
    event.preventDefault();
    const pantry = catalog.filter(({ id }) => Object.hasOwn(selected, id)).map(({ id, unit }) => {
      const quantity = selected[id].trim().replace(",", ".");
      return quantity ? { id, quantity, unit } : { id };
    });
    setLoading(true);
    setError("");
    setRecipe(null);
    setSearch(null);
    try {
      setSearch({ pantry, recipes: await searchRecipes(pantry) });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  async function open(id) {
    setLoading(true);
    setError("");
    setRecipe(null);
    try {
      setRecipe(await matchRecipe(id, search.pantry));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Что приготовить?</h1>
      <form onSubmit={submit}>
        <fieldset disabled={loading}>
          <legend>Продукты, которые есть дома</legend>
          <p>Количество можно оставить пустым.</p>
          <div className="ingredient-grid">
            {catalog.map(({ id, name, unit }) => (
              <div className="ingredient" key={id}>
                <label>
                  <input type="checkbox" checked={Object.hasOwn(selected, id)} onChange={() => toggle(id)} />
                  {name}
                </label>
                {Object.hasOwn(selected, id) && (
                  <input
                    className="quantity"
                    aria-label={`Количество — ${name} (${units[unit]})`}
                    placeholder={units[unit]}
                    inputMode="decimal"
                    maxLength={13}
                    value={selected[id]}
                    onChange={(event) => setSelected({ ...selected, [id]: event.target.value })}
                  />
                )}
              </div>
            ))}
          </div>
          <button type="submit" disabled={!Object.keys(selected).length}>Подобрать рецепты</button>
        </fieldset>
      </form>
      {loading && <p role="status">Загрузка…</p>}
      {error && <p role="alert">{error}</p>}
      {search && (
        <section>
          <h2 ref={resultsHeading} tabIndex={-1}>Подборка рецептов</h2>
          {search.recipes.length ? (
            <ul className="results">
              {search.recipes.map((item) => (
                <li key={item.id}>
                  <button type="button" disabled={loading} onClick={() => open(item.id)}>{item.title}</button>
                  <span>{item.missing_count ? `Не хватает продуктов: ${item.missing_count}` : "Можно приготовить"}</span>
                </li>
              ))}
            </ul>
          ) : <p>Подходящих рецептов нет.</p>}
        </section>
      )}
      {recipe && <article tabIndex={-1} ref={detail}><Recipe recipe={recipe} /></article>}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
