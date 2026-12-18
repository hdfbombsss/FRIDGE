import re
from decimal import Decimal

UNIT_FACTORS = {
    "g": ("g", 1),
    "kg": ("g", 1000),
    "ml": ("ml", 1),
    "l": ("ml", 1000),
    "pcs": ("pcs", 1),
}
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
QUANTITY = re.compile(r"[0-9]{1,9}(?:\.[0-9]{1,3})?")


class InvalidPantry(ValueError):
    def __init__(self, field, message):
        super().__init__(message)
        self.field = field


def parse_pantry(payload):
    if not isinstance(payload, dict) or set(payload) != {"ingredients"}:
        raise InvalidPantry("ingredients", "Ожидается объект со списком ingredients.")
    items = payload["ingredients"]
    if not isinstance(items, list) or not 1 <= len(items) <= 100:
        raise InvalidPantry("ingredients", "Укажите от 1 до 100 продуктов.")

    pantry = {}
    for index, item in enumerate(items):
        path = f"ingredients[{index}]"
        if not isinstance(item, dict) or set(item) - {"id", "quantity", "unit"}:
            raise InvalidPantry(path, "Ожидаются id и необязательная пара quantity, unit.")
        ingredient_id = item.get("id")
        if (
            not isinstance(ingredient_id, str)
            or len(ingredient_id) > 64
            or not SLUG.fullmatch(ingredient_id)
        ):
            raise InvalidPantry(
                f"{path}.id", "Укажите идентификатор продукта из латинских букв, цифр и дефисов."
            )

        quantity, unit = item.get("quantity"), item.get("unit")
        if quantity is None and unit is None:
            pantry.setdefault(ingredient_id, (None, None))
            continue
        if (
            not isinstance(quantity, str)
            or not QUANTITY.fullmatch(quantity)
            or Decimal(quantity) <= 0
        ):
            raise InvalidPantry(
                f"{path}.quantity",
                "Укажите положительное число строкой, до трёх знаков после точки.",
            )
        if not isinstance(unit, str) or unit not in UNIT_FACTORS:
            raise InvalidPantry(f"{path}.unit", "Допустимые единицы: g, kg, ml, l, pcs.")

        base_unit, factor = UNIT_FACTORS[unit]
        previous_quantity, previous_unit = pantry.get(ingredient_id, (None, None))
        if previous_unit is not None and previous_unit != base_unit:
            raise InvalidPantry(
                f"{path}.unit", "Для одного продукта используйте совместимые единицы."
            )
        amount = Decimal(quantity) * factor
        pantry[ingredient_id] = (amount + (previous_quantity or Decimal(0)), base_unit)
    return pantry


def validate_units(pantry, units):
    for ingredient_id, (_, unit) in pantry.items():
        if unit is not None and ingredient_id in units and units[ingredient_id] != unit:
            raise InvalidPantry(
                "ingredients", f"Несовместимая единица для продукта {ingredient_id}."
            )


def decimal_text(value):
    return format(value.normalize(), "f")


def public_recipe(recipe):
    return {
        **recipe,
        "ingredients": [
            {**ingredient, "quantity": decimal_text(ingredient["quantity"])}
            for ingredient in recipe["ingredients"]
        ],
    }


def match_recipe(recipe, pantry):
    missing = []
    matched_count = 0
    for ingredient in recipe["ingredients"]:
        ingredient_id = ingredient["id"]
        if ingredient_id in pantry:
            matched_count += 1
            available, _ = pantry[ingredient_id]
            if available is None or available >= ingredient["quantity"]:
                continue
            status = "insufficient"
        else:
            available = Decimal(0)
            status = "absent"
        missing.append(
            {
                **ingredient,
                "quantity": decimal_text(ingredient["quantity"] - available),
                "status": status,
            }
        )

    return {
        **public_recipe(recipe),
        "match": "can_cook" if not missing else "missing_ingredients",
        "matched_count": matched_count,
        "missing_count": len(missing),
        "missing_ingredients": missing,
    }


def rank_recipes(recipes, pantry):
    results = [match_recipe(recipe, pantry) for recipe in recipes]
    return sorted(
        (recipe for recipe in results if recipe["matched_count"]),
        key=lambda recipe: (recipe["missing_count"], -recipe["matched_count"], recipe["id"]),
    )
