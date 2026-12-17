export const initialPantry = ['Помидоры', 'Сыр', 'Яйца', 'Картофель'];

export const quickIngredients = ['Яйца', 'Помидоры', 'Сыр', 'Картофель', 'Курица', 'Лук', 'Банан', 'Молоко'];
export const unitLabels = { piece: 'шт.', g: 'г', kg: 'кг', ml: 'мл', l: 'л', tbsp: 'ст. л.', tsp: 'ч. л.', clove: 'зубч.', handful: 'горсть', leaf: 'листьев' };
const unitConversions = { piece: ['count', 1], g: ['mass', 1], kg: ['mass', 1000], ml: ['volume', 1], l: ['volume', 1000] };

export const recipes = [
  { id: 'pasta-tomato', title: 'Паста с томатами и базиликом', description: 'Сочная паста с чесночными томатами — простой ужин, который особенно хорош из спелых сезонных помидоров.', prep_time_minutes: 20, difficulty: 'Легко', rating: 4.9, category: 'ПАСТА', emoji: '🍝', background: '#f3d9b7', food_color: '#e4774a', portions: 2, ingredients: [['Паста','200 г'],['Помидоры','3 шт.'],['Чеснок','2 зубчика'],['Базилик','несколько листьев'],['Оливковое масло','2 ст. л.']], steps: ['Отварите пасту в подсоленной воде до состояния al dente. Оставьте немного воды от варки.','Нарежьте помидоры, измельчите чеснок и обжарьте их на оливковом масле 5–7 минут.','Добавьте пасту, немного воды от варки и перемешайте. Подавайте с базиликом.'] },
  { id: 'cheese-omelet', title: 'Омлет с сыром и зеленью', description: 'Нежный омлет с тянущимся сыром — быстрый и сытный вариант для уютного утра.', prep_time_minutes: 12, difficulty: 'Очень легко', rating: 4.8, category: 'ЗАВТРАК', emoji: '🍳', background: '#f6e8bb', food_color: '#e4b948', portions: 1, ingredients: [['Яйца','3 шт.'],['Сыр','40 г'],['Молоко','2 ст. л.'],['Зелень','по вкусу'],['Сливочное масло','10 г']], steps: ['Взбейте яйца с молоком, солью и перцем. Сыр натрите, зелень мелко нарежьте.','Растопите масло на сковороде и вылейте яичную смесь. Готовьте на слабом огне.','Когда омлет почти схватится, добавьте сыр и зелень. Сложите пополам и подавайте.'] },
  { id: 'chicken-salad', title: 'Тёплый салат с курицей', description: 'Свежие овощи, тёплая курица и лёгкая йогуртовая заправка — всё, что нужно для хорошего обеда.', prep_time_minutes: 25, difficulty: 'Легко', rating: 4.9, category: 'САЛАТ', emoji: '🥗', background: '#dbe9d2', food_color: '#7e9f63', portions: 2, ingredients: [['Куриное филе','200 г'],['Огурец','1 шт.'],['Помидоры','2 шт.'],['Листья салата','горсть'],['Йогурт','2 ст. л.']], steps: ['Нарежьте курицу небольшими кусочками, приправьте и обжарьте до золотистой корочки.','Огурец и помидоры нарежьте, листья салата порвите руками.','Смешайте йогурт с щепоткой соли. Выложите овощи и курицу, полейте соусом.'] },
  { id: 'tomato-soup', title: 'Томатный суп с гренками', description: 'Густой домашний суп с ароматом чеснока и хрустящими гренками. Отлично подходит для прохладного вечера.', prep_time_minutes: 30, difficulty: 'Легко', rating: 4.7, category: 'СУП', emoji: '🍅', background: '#f0d2c2', food_color: '#d76543', portions: 3, ingredients: [['Помидоры','5 шт.'],['Лук','1 шт.'],['Чеснок','1 зубчик'],['Бульон','400 мл'],['Хлеб','2 ломтика']], steps: ['Мелко нарежьте лук и чеснок, обжарьте в кастрюле до мягкости.','Добавьте нарезанные помидоры и бульон. Варите 15 минут, затем измельчите блендером.','Подсушите хлеб на сковороде или в тостере. Подавайте суп с гренками.'] },
  { id: 'potato-bake', title: 'Картофельная запеканка', description: 'Сытная запеканка с золотистой сырной корочкой — простое блюдо из продуктов, которые часто уже есть дома.', prep_time_minutes: 45, difficulty: 'Средне', rating: 4.8, category: 'ЗАПЕКАНКА', emoji: '🥔', background: '#e8dfc7', food_color: '#bd985b', portions: 4, ingredients: [['Картофель','5 шт.'],['Сыр','100 г'],['Сметана','3 ст. л.'],['Лук','1 шт.'],['Молоко','100 мл']], steps: ['Нарежьте картофель тонкими кружочками, лук — полукольцами. Натрите сыр.','Выложите картофель и лук слоями в форму. Смешайте молоко со сметаной и залейте.','Посыпьте сыром и запекайте при 190 °C около 35 минут до румяной корочки.'] },
  { id: 'banana-pancakes', title: 'Банановые панкейки', description: 'Мягкие, чуть сладкие панкейки без лишнего сахара. Подавайте с мёдом, йогуртом или ягодами.', prep_time_minutes: 18, difficulty: 'Легко', rating: 4.9, category: 'ЗАВТРАК', emoji: '🥞', background: '#f6e0ae', food_color: '#dda942', portions: 2, ingredients: [['Банан','1 шт.'],['Яйца','2 шт.'],['Мука','100 г'],['Молоко','100 мл'],['Разрыхлитель','½ ч. л.']], steps: ['Разомните банан вилкой, добавьте яйца и молоко. Перемешайте до однородности.','Постепенно вмешайте муку и разрыхлитель. Дайте тесту постоять 5 минут.','Жарьте небольшие панкейки на сухой сковороде по 1–2 минуты с каждой стороны.'] },
];

const aliases = { яйцо: 'яйца', томат: 'помидоры', томаты: 'помидоры', помидор: 'помидоры', картошка: 'картофель', курица: 'куриное филе', бананы: 'банан', огурцы: 'огурец', луковица: 'лук' };
export const normalizeIngredient = (value) => {
  const normalized = String(value).trim().replace(/\s+/gu, ' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');
  return aliases[normalized] || normalized;
};

export function searchMockRecipes(ingredientNames = []) {
  const pantry = (Array.isArray(ingredientNames) ? ingredientNames : [])
    .filter((ingredient) => String(ingredient?.name ?? '').trim())
    .map(({ name, quantity, unit }) => ({ name: normalizeIngredient(name), quantity, unit }));
  if (pantry.length === 0) return [];
  return recipes.map((recipe) => {
    const ingredients = recipe.ingredients.map(([name, amount]) => {
      const parsed = amount.match(/^(\d+(?:[.,]\d+)?|½|¼|¾)\s*(.*)$/u);
      const numeric = parsed ? ({ '½': 0.5, '¼': 0.25, '¾': 0.75 }[parsed[1]] ?? Number(parsed[1].replace(',', '.'))) : null;
      const rawUnit = parsed?.[2]?.trim().toLocaleLowerCase('ru');
      const unit = ({ 'шт.': 'piece', шт: 'piece', г: 'g', кг: 'kg', мл: 'ml', л: 'l', 'ст. л.': 'tbsp', 'ч. л.': 'tsp', зубчик: 'clove', зубчика: 'clove', листьев: 'leaf', листа: 'leaf', горсть: 'handful' })[rawUnit] || null;
      const stock = pantry.find((item) => item.name === normalizeIngredient(name));
      let available = Boolean(stock);
      let userQuantity = null;
      let missingQuantity = null;
      let quantityStatus = stock ? 'not_provided' : 'missing';
      if (stock && stock.quantity != null) {
        const recipeUnit = unitConversions[unit];
        const pantryUnit = unitConversions[stock.unit];
        if (numeric != null && recipeUnit && pantryUnit && recipeUnit[0] === pantryUnit[0]) {
          userQuantity = stock.quantity * pantryUnit[1] / recipeUnit[1];
          missingQuantity = Math.max(0, numeric - userQuantity);
          available = missingQuantity === 0;
          quantityStatus = available ? 'sufficient' : 'insufficient';
        } else {
          quantityStatus = 'unknown';
        }
      }
      return { ingredient_id: normalizeIngredient(name).replaceAll(' ', '-'), name, quantity: numeric, unit, amount_text: amount, available, user_quantity: userQuantity, missing_quantity: missingQuantity, quantity_status: quantityStatus };
    });
    const missing = ingredients.filter((ingredient) => !ingredient.available);
    const availableCount = ingredients.length - missing.length;
    return {
      ...recipe,
      ingredients,
      missing_ingredients: missing,
      match: {
        available_ingredient_count: availableCount,
        total_ingredient_count: ingredients.length,
        missing_ingredient_count: missing.length,
        score: ingredients.length ? availableCount / ingredients.length : 0,
        can_cook: missing.length === 0,
      },
    };
  }).sort((a, b) => a.match.missing_ingredient_count - b.match.missing_ingredient_count || b.match.score - a.match.score || a.title.localeCompare(b.title, 'ru'));
}
