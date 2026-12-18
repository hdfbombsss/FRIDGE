import json
from importlib.resources import files

import psycopg
from psycopg.rows import dict_row


def connect(database_url):
    if not database_url:
        raise psycopg.OperationalError("DATABASE_URL is required")
    return psycopg.connect(database_url, row_factory=dict_row, connect_timeout=3)


def seed_catalog(database_url):
    package = files("fridge")
    data = json.loads(package.joinpath("data", "catalog.json").read_text(encoding="utf-8"))
    with connect(database_url) as connection, connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(59042117)")
        cursor.execute("CREATE TABLE IF NOT EXISTS fridge_migration (version integer PRIMARY KEY)")
        for version, filename in ((1, "001_catalog.sql"), (2, "002_api_v1.sql")):
            if not cursor.execute(
                "SELECT 1 FROM fridge_migration WHERE version = %s", (version,)
            ).fetchone():
                migration = package.joinpath("migrations", filename).read_text(encoding="utf-8")
                cursor.execute(migration)
                cursor.execute("INSERT INTO fridge_migration (version) VALUES (%s)", (version,))

        cursor.executemany(
            """INSERT INTO ingredient (id, name, unit) VALUES (%s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, unit = EXCLUDED.unit""",
            data["ingredients"],
        )
        cursor.executemany(
            """INSERT INTO ingredient_alias (alias, ingredient_id) VALUES (%s, %s)
               ON CONFLICT (alias) DO UPDATE SET ingredient_id = EXCLUDED.ingredient_id""",
            data["aliases"].items(),
        )
        for recipe in data["recipes"]:
            cursor.execute(
                """INSERT INTO recipe
                     (id, title, description, steps, category, prep_time_minutes, difficulty, portions)
                   VALUES (%(id)s, %(title)s, %(description)s, %(steps)s,
                           %(category)s, %(prep_time_minutes)s, %(difficulty)s, %(portions)s)
                   ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title,
                     description = EXCLUDED.description, steps = EXCLUDED.steps,
                     category = EXCLUDED.category, prep_time_minutes = EXCLUDED.prep_time_minutes,
                     difficulty = EXCLUDED.difficulty, portions = EXCLUDED.portions""",
                recipe,
            )
            cursor.execute("DELETE FROM recipe_ingredient WHERE recipe_id = %s", (recipe["id"],))
            cursor.executemany(
                """INSERT INTO recipe_ingredient (recipe_id, ingredient_id, quantity, position)
                   VALUES (%s, %s, %s, %s)""",
                [
                    (recipe["id"], ingredient_id, quantity, position)
                    for position, (ingredient_id, quantity) in enumerate(
                        recipe["ingredients"], start=1
                    )
                ],
            )
    return len(data["recipes"])


def read_ingredients(connection):
    return connection.execute("SELECT id, name, unit FROM ingredient ORDER BY name, id").fetchall()


def read_aliases(connection):
    rows = connection.execute("SELECT alias, ingredient_id FROM ingredient_alias").fetchall()
    return {row["alias"]: row["ingredient_id"] for row in rows}


def read_recipes(connection, recipe_id=None):
    rows = connection.execute(
        """SELECT r.id, r.title, r.description, r.steps, r.category, r.prep_time_minutes,
                  r.difficulty, r.portions, i.id AS ingredient_id,
                  i.name, i.unit, ri.quantity
           FROM recipe AS r
           JOIN recipe_ingredient AS ri ON ri.recipe_id = r.id
           JOIN ingredient AS i ON i.id = ri.ingredient_id
           WHERE (%s::text IS NULL OR r.id = %s)
           ORDER BY r.id, ri.position""",
        (recipe_id, recipe_id),
    )
    recipes = {}
    for row in rows:
        recipe = recipes.setdefault(
            row["id"],
            {
                "id": row["id"],
                "title": row["title"],
                "description": row["description"],
                "steps": row["steps"],
                "category": row["category"],
                "prep_time_minutes": row["prep_time_minutes"],
                "difficulty": row["difficulty"],
                "portions": row["portions"],
                "ingredients": [],
            },
        )
        recipe["ingredients"].append(
            {
                "id": row["ingredient_id"],
                "name": row["name"],
                "unit": row["unit"],
                "quantity": row["quantity"],
            }
        )
    return list(recipes.values())
