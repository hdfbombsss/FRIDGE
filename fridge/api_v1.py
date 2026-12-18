import os
from collections import defaultdict
from decimal import Decimal
from fractions import Fraction

import psycopg
from flask import Blueprint, current_app, request
from werkzeug.exceptions import BadRequest, RequestEntityTooLarge, UnsupportedMediaType

from .catalog import connect, read_aliases, read_recipes
from .matching import UNIT_FACTORS, InvalidPantry, decimal_text

api = Blueprint("catalog_v1", __name__, url_prefix="/api/v1")
UNITS = {**UNIT_FACTORS, "piece": ("pcs", 1), "шт.": ("pcs", 1)}
DISPLAY_UNIT = {"pcs": "piece"}
UNIT_LABELS = {"pcs": "шт.", "g": "г", "ml": "мл"}


def normalize_name(name):
    return " ".join(name.casefold().replace("ё", "е").split())


def error(code, message, status, field=None):
    data = {"code": code, "message": message}
    if field is not None:
        data["details"] = [{"field": field, "message": message}]
    return {"error": data}, status


def parse_search(payload):
    if not isinstance(payload, dict) or payload.keys() - {"ingredients", "include_missing", "limit"}:
        raise InvalidPantry("body", "Ожидается объект с полем ingredients.")
    items = payload.get("ingredients")
    if not isinstance(items, list) or len(items) > 100:
        raise InvalidPantry("ingredients", "Ожидается список не более чем из 100 продуктов.")
    include_missing, limit = payload.get("include_missing", True), payload.get("limit", 30)
    if type(include_missing) is not bool:
        raise InvalidPantry("include_missing", "Ожидается true или false.")
    if type(limit) is not int or not 1 <= limit <= 100:
        raise InvalidPantry("limit", "Укажите целое число от 1 до 100.")

    parsed = []
    for index, item in enumerate(items):
        path = f"ingredients[{index}]"
        if not isinstance(item, dict) or item.keys() - {"name", "quantity", "unit"}:
            raise InvalidPantry(path, "Ожидаются название, количество и единица.")
        raw_name = item.get("name")
        if not isinstance(raw_name, str) or not 1 <= len(raw_name) <= 120:
            raise InvalidPantry(f"{path}.name", "Укажите название от 1 до 120 символов.")
        name = normalize_name(raw_name)
        if not name:
            raise InvalidPantry(f"{path}.name", "Укажите непустое название.")
        quantity, unit = item.get("quantity"), item.get("unit")
        if quantity is None:
            if unit is not None:
                raise InvalidPantry(f"{path}.unit", "Для количества null оставьте единицу пустой.")
        else:
            if type(quantity) not in (int, float):
                raise InvalidPantry(f"{path}.quantity", "Укажите положительное число.")
            quantity = Decimal(str(quantity))
            if not quantity.is_finite() or not 0 < quantity <= 999999999:
                raise InvalidPantry(f"{path}.quantity", "Количество вне допустимого диапазона.")
            if not isinstance(unit, str) or not unit.strip() or len(unit) > 24:
                raise InvalidPantry(f"{path}.unit", "Укажите единицу измерения.")
            unit = unit.strip().casefold()
        parsed.append((name, quantity, unit))
    return parsed, include_missing, limit


def aggregate_pantry(items, aliases):
    amounts = defaultdict(list)
    for name, quantity, unit in items:
        ingredient_id = aliases.get(name)
        if ingredient_id is not None:
            base, factor = UNITS.get(unit, (unit, 1))
            amount = None if quantity is None else quantity * factor
            amounts[ingredient_id].append((amount, base))
    return amounts


def ingredient_response(item):
    unit, quantity = item["unit"], item["quantity"]
    return {
        "ingredient_id": item["id"],
        "name": item["name"],
        "quantity": float(quantity),
        "unit": DISPLAY_UNIT.get(unit, unit),
        "amount_text": f"{decimal_text(quantity)} {UNIT_LABELS.get(unit, unit)}",
    }


def recipe_response(recipe):
    return {
        "id": recipe["id"],
        "title": recipe["title"],
        "description": recipe["description"],
        "category": recipe["category"],
        "prep_time_minutes": recipe["prep_time_minutes"],
        "difficulty": recipe["difficulty"],
        "portions": recipe["portions"],
        "image_url": None,
        "rating": None,
        "ingredients": [ingredient_response(item) for item in recipe["ingredients"]],
    }


def compare_ingredient(item, amounts):
    result = ingredient_response(item)
    comparable = [amount for amount, unit in amounts if amount is not None and unit == item["unit"]]
    amount = sum(comparable, Decimal(0)) if comparable else None
    deficit = None
    if not amounts:
        status = "missing"
    elif amount is not None and amount >= item["quantity"]:
        status = "sufficient"
    elif any(value is None for value, _ in amounts):
        status = "not_provided"
    elif any(unit != item["unit"] for _, unit in amounts):
        status = "unknown"
    else:
        status = "insufficient"
        deficit = item["quantity"] - amount
    return {
        **result,
        "available": status not in {"missing", "insufficient"},
        "user_quantity": float(amount) if amount is not None else None,
        "missing_quantity": float(deficit) if deficit is not None else None,
        "quantity_status": status,
    }


def ranked_recipes(recipes, pantry, include_missing):
    results = []
    for recipe in recipes:
        if not any(item["id"] in pantry for item in recipe["ingredients"]):
            continue
        matched = [compare_ingredient(item, pantry.get(item["id"], ())) for item in recipe["ingredients"]]
        missing = [item for item in matched if not item["available"]]
        if missing and not include_missing:
            continue
        count, total = len(matched) - len(missing), len(matched)
        ratio = Fraction(count, total)
        result = recipe_response(recipe)
        result.update(
            ingredients=matched,
            missing_ingredients=missing,
            match={
                "available_ingredient_count": count,
                "total_ingredient_count": total,
                "missing_ingredient_count": len(missing),
                "score": float(ratio),
                "can_cook": not missing,
            },
        )
        results.append(((len(missing), -ratio, result["id"]), result))
    return [result for _, result in sorted(results, key=lambda pair: pair[0])]


@api.after_request
def cors(response):
    origin = request.headers.get("Origin")
    response.vary.add("Origin")
    if origin and origin in current_app.config["API_ALLOWED_ORIGINS"]:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Accept"
    return response


@api.get("/health")
def health():
    with connect(current_app.config["DATABASE_URL"]) as connection:
        connection.execute("SELECT 1").fetchone()
    return {"status": "ok", "database": "ok"}


@api.post("/recipes/search")
def search():
    try:
        payload = request.get_json()
    except (BadRequest, UnsupportedMediaType):
        return error("BAD_REQUEST", "Ожидается корректное тело JSON.", 400)
    if not isinstance(payload, dict):
        return error("BAD_REQUEST", "Ожидается объект JSON.", 400)
    items, include_missing, limit = parse_search(payload)
    if not items:
        return {"items": [], "meta": {"total": 0, "limit": limit}}
    with connect(current_app.config["DATABASE_URL"]) as connection:
        pantry = aggregate_pantry(items, read_aliases(connection))
        result = ranked_recipes(read_recipes(connection), pantry, include_missing)
    return {"items": result[:limit], "meta": {"total": len(result), "limit": limit}}


@api.get("/recipes/<recipe_id>")
def recipe_detail(recipe_id):
    with connect(current_app.config["DATABASE_URL"]) as connection:
        recipes = read_recipes(connection, recipe_id)
    if not recipes:
        return error("NOT_FOUND", "Рецепт не найден.", 404)
    recipe = recipes[0]
    return {"recipe": {
        **recipe_response(recipe),
        "steps": [
            {"step_number": index, "instruction": instruction}
            for index, instruction in enumerate(recipe["steps"], start=1)
        ],
    }}


@api.errorhandler(InvalidPantry)
def invalid_pantry(exc):
    return error("VALIDATION_ERROR", str(exc), 422, exc.field)


@api.errorhandler(RequestEntityTooLarge)
def too_large(_exc):
    return error("REQUEST_TOO_LARGE", "Запрос превышает 64 КБ.", 413)


@api.errorhandler(psycopg.Error)
def database_error(exc):
    current_app.logger.error("Catalog database unavailable (%s)", type(exc).__name__)
    if request.endpoint == "catalog_v1.health":
        return error("SERVICE_UNAVAILABLE", "База данных временно недоступна.", 503)
    return error("INTERNAL_ERROR", "Каталог временно недоступен.", 500)


def allowed_origins():
    return frozenset(
        item.strip().rstrip("/")
        for item in os.getenv(
            "API_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if item.strip()
    )
