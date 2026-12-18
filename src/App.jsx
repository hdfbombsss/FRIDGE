import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getRecipe, searchRecipes, useMockApi } from './api.js';
import { initialPantry, quickIngredients, normalizeIngredient, unitLabels } from './mockData.js';

const heart = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 4.1-8.8 10-8.8 10S3.2 12.8 3.2 8.7A4.2 4.2 0 0 1 11 6.5l1 1 1-1a4.2 4.2 0 0 1 7.8 2.2Z" /></svg>;
const categoryEmoji = { breakfast: '🍳', pasta: '🍝', salad: '🥗', soup: '🍅', bake: '🥔', dessert: '🥞' };
const categoryBackground = { breakfast: '#f6e8bb', pasta: '#f3d9b7', salad: '#dbe9d2', soup: '#f0d2c2', bake: '#e8dfc7', dessert: '#f6e0ae' };
const categoryNames = { breakfast: 'Завтрак', pasta: 'Паста', salad: 'Салат', soup: 'Суп', bake: 'Запеканка', dessert: 'Десерт', other: 'Домашняя кухня' };
const difficultyNames = { very_easy: 'Очень легко', easy: 'Легко', medium: 'Средне', hard: 'Сложно' };
const idOf = (recipe) => String(recipe.id);
const emojiOf = (recipe) => recipe.emoji || categoryEmoji[String(recipe.category || '').toLowerCase()] || '🍲';
const bgOf = (recipe) => recipe.background || categoryBackground[String(recipe.category || '').toLowerCase()] || '#e9eadf';
const categoryLabel = (recipe) => categoryNames[String(recipe.category || '').toLowerCase()] || recipe.category || 'Домашняя кухня';
const difficultyLabel = (recipe) => difficultyNames[recipe.difficulty] || recipe.difficulty || 'Легко';
const getMatch = (recipe) => recipe.match || { available_ingredient_count: 0, total_ingredient_count: recipe.ingredients?.length || 0, missing_ingredient_count: recipe.missing_ingredients?.length || 0, score: 0, can_cook: false };
const getMissing = (recipe) => recipe.missing_ingredients || (recipe.ingredients || []).filter((item) => !item.available);
const getIngredients = (recipe) => recipe.ingredients || [];
const formatIngredientAmount = (item) => item.amount_text || (item.quantity != null ? [item.quantity, unitLabels[item.unit] || item.unit].filter(Boolean).join(' ') : '');
// Suppress floating-point artifacts in the local demo without rounding real deficits to zero.
const displayDeficit = (quantity) => Number(Number(quantity).toPrecision(12));
const describeMissing = (items) => items.map((item) => `${item.name}${item.missing_quantity != null ? ` (не хватает ${formatIngredientAmount({ quantity: displayDeficit(item.missing_quantity), unit: item.unit })})` : ''}`).join(', ');

function FoodArt({ recipe, large = false }) {
  return <div className={`food-art ${large ? 'large' : ''}`} style={{ '--bg': bgOf(recipe), '--food': recipe.food_color || '#d89550' }}>
    <div className="food-plate"><div className="food-center" /></div><span className="food-emoji">{emojiOf(recipe)}</span>
  </div>;
}

function IngredientForm({ pantry, onAdd }) {
  const [value, setValue] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('piece');
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    const query = value.trim().toLocaleLowerCase('ru');
    if (!query) return [];
    return quickIngredients.filter((item) => item.toLocaleLowerCase('ru').includes(query) && !pantry.some((entry) => normalizeIngredient(entry.name) === normalizeIngredient(item))).slice(0, 5);
  }, [value, pantry]);
  const add = (name, quantity = null) => { onAdd(name, false, quantity ?? (amount ? Number(amount) : null), amount ? unit : null); setValue(''); setAmount(''); setOpen(false); };
  return <>
    <form className="ingredient-form" onSubmit={(event) => { event.preventDefault(); if (value.trim()) add(value); }}>
      <span className="input-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5M10.8 7.5v6.6M7.5 10.8h6.6" /></svg></span>
      <input value={value} onChange={(event) => { setValue(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} placeholder="Например, помидоры, сыр, яйца…" aria-label="Добавить продукт" autoComplete="off" />
      <input className="quantity-input" type="number" min="0.01" step="any" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Кол-во" aria-label="Количество, необязательно" />
      <select className="unit-select" value={unit} onChange={(event) => setUnit(event.target.value)} aria-label="Единица измерения"><option value="piece">шт.</option><option value="g">г</option><option value="kg">кг</option><option value="ml">мл</option><option value="l">л</option></select>
      <button className="add-button" type="submit">Добавить <span aria-hidden="true">＋</span></button>
      {open && matches.length > 0 && <div className="suggestions" role="listbox" aria-label="Популярные продукты">{matches.map((item) => <button key={item} className="suggestion" type="button" role="option" onMouseDown={(event) => event.preventDefault()} onClick={() => add(item)}><span>{item}</span><small>Добавить</small></button>)}</div>}
    </form>
    <div className="pantry-bottom"><div className="ingredient-list" aria-live="polite">{pantry.length ? pantry.map((item) => <span className="ingredient-tag" key={item.name}>{item.name}{item.quantity != null && <small>{item.quantity} {unitLabels[item.unit] || item.unit}</small>}<button type="button" aria-label={`Убрать ${item.name}`} onClick={() => onAdd(item.name, true)}>×</button></span>) : <span className="pantry-hint">Список пока пуст — добавьте продукты ниже</span>}</div><div className="pantry-hint"><span>⌘</span> Нажмите на продукт, чтобы добавить</div></div>
  </>;
}

function RecipeCard({ recipe, saved, onToggleSave, onOpen }) {
  const match = getMatch(recipe);
  const missing = getMissing(recipe);
  const ingredients = getIngredients(recipe);
  return <article className="recipe-card" onClick={() => onOpen(recipe)} tabIndex="0" role="button" aria-label={`Открыть рецепт ${recipe.title}`} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(recipe); } }}>
    <div className="recipe-image" style={{ '--bg': bgOf(recipe), '--food': recipe.food_color || '#d89550' }}>
      <span className="image-badge">{match.can_cook ? 'ВСЁ ЕСТЬ' : `${match.available_ingredient_count} ИЗ ${match.total_ingredient_count} ПРОДУКТОВ`}</span>
      <button className={`favorite-button ${saved ? 'active' : ''}`} type="button" aria-label={saved ? 'Убрать из избранного' : 'Добавить в избранное'} onClick={(event) => { event.stopPropagation(); onToggleSave(idOf(recipe)); }}>{heart}</button>
      <FoodArt recipe={recipe} />
    </div>
    <div className="recipe-info"><div className="recipe-title-row"><h3>{recipe.title}</h3>{recipe.rating != null && <span className="rating"><span>★</span> {Number(recipe.rating).toFixed(1)}</span>}</div>
      <p className="recipe-subtitle">{recipe.subtitle || categoryLabel(recipe)}</p>
      <div className="recipe-ingredients">{ingredients.slice(0, 4).map((ingredient) => <span key={ingredient.ingredient_id || ingredient.name} className={`mini-ingredient ${ingredient.available ? 'have' : ''}`}>{ingredient.name}</span>)}{ingredients.length > 4 && <span className="more-ingredients">+ ещё</span>}</div>
      <div className="recipe-card-bottom"><div className="recipe-meta"><span><i className="meta-icon">◷</i>{recipe.prep_time_minutes ?? '—'} мин</span><span><i className="meta-icon">♧</i>{difficultyLabel(recipe)}</span></div><span className={`missing-label ${missing.length === 0 ? 'ready' : ''}`}>{missing.length === 0 ? 'Можно готовить' : `Не хватает: ${missing.length}`}</span></div>
    </div>
  </article>;
}

function RecipeModal({ recipe, pantry, onClose }) {
  const [details, setDetails] = useState(recipe);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    setDetails(recipe); setError('');
    if (!recipe || useMockApi) return undefined;
    const controller = new AbortController();
    getRecipe(idOf(recipe), controller.signal).then((result) => { if (result) { const availability = new Map((recipe.ingredients || []).map((item) => [item.ingredient_id || item.name, item.available])); setDetails({ ...recipe, ...result, ingredients: (result.ingredients || recipe.ingredients || []).map((item) => ({ ...item, available: availability.get(item.ingredient_id || item.name) ?? item.available })) }); } }).catch((reason) => { if (reason.name !== 'AbortError') setError('Не удалось загрузить шаги приготовления.'); });
    return () => controller.abort();
  }, [recipe]);
  useEffect(() => {
    if (!recipe) return undefined;
    const dialog = dialogRef.current;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => Array.from(dialog?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || []);
    (getFocusable()[0] || dialog)?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (!focusable.length) {
          event.preventDefault();
          dialog?.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!dialog?.contains(document.activeElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previousFocusRef.current?.focus?.();
    };
  }, [recipe]);
  if (!recipe) return null;
  const missing = getMissing(recipe);
  const ingredients = getIngredients(details);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section ref={dialogRef} tabIndex={-1} className="recipe-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={onClose} type="button" aria-label="Закрыть">×</button><div className="modal-visual" style={{ '--bg': bgOf(recipe), '--food': recipe.food_color || '#d89550' }}><span className="modal-category">{categoryLabel(recipe)}</span><FoodArt recipe={recipe} large /></div><div className="modal-content"><div className="modal-meta"><span>◷ {recipe.prep_time_minutes ?? '—'} минут</span>{recipe.rating != null && <span>★ {Number(recipe.rating).toFixed(1)}</span>}<span>{difficultyLabel(recipe)}</span></div><h2 id="modal-title">{recipe.title}</h2><p className="modal-description">{recipe.description || 'Домашний рецепт из привычных продуктов.'}</p><div className="modal-columns"><div><h3>Ингредиенты</h3><ul>{ingredients.map((item) => <li key={item.ingredient_id || item.name}>{item.name}{formatIngredientAmount(item) && ` — ${formatIngredientAmount(item)}`}{item.available && <span className="ingredient-ok"> ✓</span>}</li>)}</ul></div><div><h3>Как приготовить</h3>{details.steps?.length ? <ol>{details.steps.map((step, index) => <li key={index}>{typeof step === 'string' ? step : step.instruction}</li>)}</ol> : <p className="modal-loading">{error ? 'Шаги недоступны.' : 'Загружаем шаги…'}</p>}</div></div><div className={`modal-missing ${missing.length === 0 ? 'ready' : ''}`}>{missing.length === 0 ? 'У вас есть всё необходимое — можно готовить!' : `Не хватает: ${describeMissing(missing)}.`}</div>{error && <p className="api-error compact">{error}</p>}</div></section></div>;
}

export default function App() {
  const [pantry, setPantry] = useState(() => initialPantry.map((name) => ({ name, quantity: null, unit: null })));
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('match');
  const [saved, setSaved] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem('fridge-saved') || '[]').map(String)); } catch { return new Set(); } });
  const [showSaved, setShowSaved] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    searchRecipes(pantry, controller.signal)
      .then((data) => setRecipes(data.items || []))
      .catch((reason) => { if (reason.name !== 'AbortError') setError(reason.message || 'Не удалось получить рецепты.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pantry]);

  const notify = (message) => { setToast(message); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2100); };
  const addIngredient = (value, remove = false, quantity = null, unit = null) => {
    const name = value.trim().replace(/^./u, (letter) => letter.toLocaleUpperCase('ru'));
    if (remove) { setPantry((current) => current.filter((item) => item.name !== value)); return; }
    if (!name) return;
    if (pantry.some((item) => normalizeIngredient(item.name) === normalizeIngredient(name))) { notify(`${name} уже в списке`); return; }
    setPantry((current) => [...current, { name, quantity, unit }]); notify(`${name} добавлен`);
  };
  const toggleSaved = (id) => { const next = new Set(saved); if (next.has(id)) next.delete(id); else next.add(id); setSaved(next); try { localStorage.setItem('fridge-saved', JSON.stringify([...next])); } catch { /* Favorites remain available for this session. */ } notify(next.has(id) ? 'Сохранили в избранное' : 'Убрали из избранного'); };
  const readyCount = recipes.filter((recipe) => getMatch(recipe).can_cook).length;
  let visibleRecipes = recipes.filter((recipe) => !showSaved || saved.has(idOf(recipe)));
  if (filter === 'ready') visibleRecipes = visibleRecipes.filter((recipe) => getMatch(recipe).can_cook);
  if (filter === 'missing') visibleRecipes = visibleRecipes.filter((recipe) => getMatch(recipe).missing_ingredient_count > 0 && getMatch(recipe).missing_ingredient_count <= 2);
  visibleRecipes = [...visibleRecipes].sort((a, b) => sort === 'time' ? (a.prep_time_minutes || 999) - (b.prep_time_minutes || 999) : sort === 'missing' ? getMatch(a).missing_ingredient_count - getMatch(b).missing_ingredient_count || getMatch(b).score - getMatch(a).score : getMatch(b).score - getMatch(a).score || getMatch(a).missing_ingredient_count - getMatch(b).missing_ingredient_count);
  const selectFilter = (value) => { setFilter(value); setShowSaved(false); };
  const clearPantry = () => { setPantry([]); notify('Список продуктов очищен'); };

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top" aria-label="FRIDGE — главная"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M10 5.5h12a2.5 2.5 0 0 1 2.5 2.5v17a2.5 2.5 0 0 1-2.5 2.5H10A2.5 2.5 0 0 1 7.5 25V8A2.5 2.5 0 0 1 10 5.5Z"/><path d="M8 15.5h16M11.5 10v2m0 7v3"/></svg></span><span className="brand-name">fridge<span>.</span></span></a><nav className="top-nav" aria-label="Основная навигация"><a className="nav-link active" href="#recipes">Рецепты</a><a className="nav-link" href="#how-it-works">Как это работает</a></nav><button className="saved-button" type="button" aria-pressed={showSaved} onClick={() => { setShowSaved((value) => !value); setFilter('all'); document.querySelector('#recipes')?.scrollIntoView({ behavior: 'smooth' }); }}>{heart}<span>Избранное</span><span className="saved-count">{saved.size}</span></button></header>
    <main id="top">
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/>ВКУСНОЕ РЯДОМ</div><h1>Что приготовим<br/>из того, <em>что есть?</em></h1><p className="hero-description">Добавьте продукты из холодильника — подберём простые рецепты и подскажем, чего не хватает.</p><div className="hero-note"><span className="note-icon">✳</span><span>Меньше лишних покупок,<br className="mobile-break"/> больше вкусных ужинов</span></div></div><div className="hero-art" aria-hidden="true"><div className="art-sun"/><div className="art-label">СЕГОДНЯ<br/><strong>что-то вкусное</strong></div><div className="plate"><div className="plate-inner"><div className="food-leaf leaf-a"/><div className="food-leaf leaf-b"/><div className="food-leaf leaf-c"/><div className="food-tomato tomato-a"/><div className="food-tomato tomato-b"/><div className="food-pasta pasta-a"/><div className="food-pasta pasta-b"/><div className="food-crumb crumb-a"/><div className="food-crumb crumb-b"/><div className="food-crumb crumb-c"/></div></div><div className="art-spark spark-one">✳</div><div className="art-spark spark-two">✳</div><div className="art-caption">готовим из того,<br/>что уже есть</div></div></section>
      <section className="pantry-section" aria-labelledby="pantry-title"><div className="section-heading"><div><div className="section-kicker">ВАША КУХНЯ</div><h2 id="pantry-title">Что есть под рукой?</h2></div><button className="text-button" type="button" onClick={clearPantry}>Очистить список <span aria-hidden="true">↗</span></button></div><IngredientForm pantry={pantry} onAdd={addIngredient}/><div className="quick-add"><span className="quick-label">ЧАСТО ДОБАВЛЯЮТ</span><div className="quick-items">{quickIngredients.map((item) => <button key={item} type="button" className="quick-item" onClick={() => addIngredient(item)}>+ {item}</button>)}</div></div></section>
      <section className="results-section" id="recipes" aria-labelledby="results-title"><div className="results-top"><div><div className="section-kicker">ПОДБОРКА ДЛЯ ВАС</div><h2 id="results-title">Можно приготовить <span className="result-count">{visibleRecipes.length}</span></h2></div><label className="sort-control"><span>Сначала</span><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Сортировка рецептов"><option value="match">больше совпадений</option><option value="time">быстрее</option><option value="missing">меньше недостающих</option></select><span className="select-chevron">⌄</span></label></div>
        <div className="filter-row" role="group" aria-label="Фильтр рецептов"><button className={`filter-chip ${filter === 'all' && !showSaved ? 'selected' : ''}`} type="button" onClick={() => selectFilter('all')}>Все рецепты <span>{recipes.length}</span></button><button className={`filter-chip ${filter === 'ready' ? 'selected' : ''}`} type="button" onClick={() => selectFilter('ready')}><span className="filter-check">✓</span> Всё уже есть <span>{readyCount}</span></button><button className={`filter-chip ${filter === 'missing' ? 'selected' : ''}`} type="button" onClick={() => selectFilter('missing')}>Не хватает пары продуктов</button><div className="filter-spacer"/><span className="match-legend"><i/> ваши продукты</span></div>
        {error && <div className="api-error"><strong>Не удалось загрузить рецепты.</strong> {error} <button type="button" onClick={() => setPantry((items) => [...items])}>Повторить</button></div>}
        {loading && <div className="loading-state"><span className="loading-dot"/> Ищем рецепты по вашему списку…</div>}
        {!loading && !error && visibleRecipes.length > 0 && <div className="recipe-grid">{visibleRecipes.map((recipe) => <RecipeCard key={idOf(recipe)} recipe={recipe} saved={saved.has(idOf(recipe))} onToggleSave={toggleSaved} onOpen={setSelectedRecipe}/>)}</div>}
        {!loading && !error && visibleRecipes.length === 0 && <div className="empty-state"><div className="empty-illustration">🥬</div><h3>Пока ничего не нашлось</h3><p>Попробуйте добавить другие продукты или убрать часть из списка.</p><button className="primary-button" type="button" onClick={() => { setShowSaved(false); selectFilter('all'); }}>Показать все рецепты</button></div>}
      </section>
      <section className="how-section" id="how-it-works"><div className="how-title"><div className="section-kicker">ПРОСТО, КАК РАЗ-ДВА</div><h2>От холодильника<br/>до «очень вкусно»</h2></div><div className="how-steps"><article><span className="step-number">01</span><div className="step-icon">＋</div><h3>Добавьте продукты</h3><p>Укажите, что уже есть на кухне. Количество — по желанию.</p></article><article><span className="step-number">02</span><div className="step-icon">⌕</div><h3>Выберите рецепт</h3><p>Сначала покажем то, что можно приготовить прямо сейчас.</p></article><article><span className="step-number">03</span><div className="step-icon">♡</div><h3>Готовьте с удовольствием</h3><p>Посмотрите шаги и список того, чего не хватает.</p></article></div></section>
    </main>
    <footer className="footer"><a className="brand footer-brand" href="#top"><span className="brand-mark"><svg viewBox="0 0 32 32"><path d="M10 5.5h12a2.5 2.5 0 0 1 2.5 2.5v17a2.5 2.5 0 0 1-2.5 2.5H10A2.5 2.5 0 0 1 7.5 25V8A2.5 2.5 0 0 1 10 5.5Z"/><path d="M8 15.5h16M11.5 10v2m0 7v3"/></svg></span><span className="brand-name">fridge<span>.</span></span></a><span>Находите вкусное в привычном</span><span className="footer-right">Сделано с аппетитом <b>✳</b></span></footer>
    {selectedRecipe && <RecipeModal key={idOf(selectedRecipe)} recipe={selectedRecipe} pantry={pantry} onClose={() => setSelectedRecipe(null)}/>}
    {toast && <div className="toast show" role="status" aria-live="polite">{toast}</div>}
    {useMockApi && <div className="demo-indicator" title="Локальные демонстрационные рецепты">DEMO DATA</div>}
  </div>;
}
