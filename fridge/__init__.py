import os
from pathlib import Path

import click
import psycopg
from flask import Flask, request, send_from_directory
from werkzeug.exceptions import NotFound

from .api_v1 import allowed_origins, api
from .catalog import connect, read_ingredients, read_recipes, seed_catalog
from .matching import (
    InvalidPantry,
    match_recipe,
    parse_pantry,
    public_recipe,
    rank_recipes,
    validate_units,
)


def create_app():
    frontend = Path(__file__).resolve().parent.parent / "dist"
    app = Flask(__name__, static_folder=str(frontend / "assets"), static_url_path="/assets")
    app.config.from_mapping(
        DATABASE_URL=os.environ.get("DATABASE_URL"),
        MAX_CONTENT_LENGTH=64 * 1024,
        API_ALLOWED_ORIGINS=allowed_origins(),
    )

    app.register_blueprint(api)

    @app.get("/")
    def index():
        return send_from_directory(frontend, "index.html")

    def database():
        return connect(app.config["DATABASE_URL"])

    def recipe_by_id(connection, recipe_id):
        result = read_recipes(connection, recipe_id)
        if not result:
            raise NotFound()
        return result[0]

    def request_pantry():
        return parse_pantry(request.get_json(silent=True))

    def check_units(connection, pantry):
        validate_units(pantry, {item["id"]: item["unit"] for item in read_ingredients(connection)})

    @app.get("/healthz")
    def health():
        with database() as connection:
            if not connection.execute("SELECT 1 FROM recipe_ingredient LIMIT 1").fetchone():
                return {"status": "unavailable"}, 503
        return {"status": "ok"}

    @app.get("/api/ingredients")
    def ingredients():
        with database() as connection:
            return {"ingredients": read_ingredients(connection)}

    @app.get("/api/recipes")
    def recipes():
        with database() as connection:
            return {"recipes": [public_recipe(recipe) for recipe in read_recipes(connection)]}

    @app.get("/api/recipes/<recipe_id>")
    def recipe_detail(recipe_id):
        with database() as connection:
            return public_recipe(recipe_by_id(connection, recipe_id))

    @app.post("/api/search")
    def search():
        pantry = request_pantry()
        with database() as connection:
            check_units(connection, pantry)
            return {"recipes": rank_recipes(read_recipes(connection), pantry)}

    @app.post("/api/recipes/<recipe_id>/match")
    def recipe_match(recipe_id):
        pantry = request_pantry()
        with database() as connection:
            check_units(connection, pantry)
            return match_recipe(recipe_by_id(connection, recipe_id), pantry)

    @app.cli.command("seed")
    def seed():
        """Create the catalog schema and import the checked-in demo recipes."""
        if not app.config["DATABASE_URL"]:
            raise click.ClickException("Укажите DATABASE_URL.")
        click.echo(f"Загружено рецептов: {seed_catalog(app.config['DATABASE_URL'])}")

    @app.errorhandler(InvalidPantry)
    def invalid_pantry(error):
        return {
            "error": {"code": "invalid_ingredients", "field": error.field, "message": str(error)}
        }, 400

    @app.errorhandler(404)
    def not_found(error):
        if request.path.startswith("/api/"):
            return {"error": {"code": "not_found", "message": "Ресурс не найден."}}, 404
        return error

    @app.errorhandler(413)
    def too_large(_error):
        return {"error": {"code": "request_too_large", "message": "Запрос превышает 64 КБ."}}, 413

    @app.errorhandler(psycopg.Error)
    def database_error(error):
        app.logger.error("Catalog database unavailable (%s)", type(error).__name__)
        return {
            "error": {"code": "catalog_unavailable", "message": "Каталог временно недоступен."}
        }, 503

    return app
