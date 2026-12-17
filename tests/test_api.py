import json
import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo

from fridge import create_app
from fridge.catalog import seed_catalog

PANTRY = json.loads(
    (Path(__file__).parent / "fixtures" / "pantry.json").read_text(encoding="utf-8")
)


@pytest.fixture(scope="module")
def client():
    database_url = os.environ.get("FRIDGE_TEST_DATABASE_URL")
    if not database_url:
        pytest.fail("Set FRIDGE_TEST_DATABASE_URL to run the PostgreSQL integration tests.")
    schema = f"test_fridge_{uuid4().hex}"
    with psycopg.connect(database_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema)))
        isolated_url = make_conninfo(database_url, options=f"-c search_path={schema}")
        try:
            assert seed_catalog(isolated_url) == 10
            assert seed_catalog(isolated_url) == 10
            app = create_app()
            app.config.update(TESTING=True, DATABASE_URL=isolated_url)
            yield app.test_client()
        finally:
            admin.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(schema)))


def test_catalog_is_loaded_without_duplicates(client):
    assert client.get("/healthz").json == {"status": "ok"}
    recipes = client.get("/api/recipes").json["recipes"]
    assert len({recipe["id"] for recipe in recipes}) == len(recipes) == 10
    for recipe in recipes:
        assert recipe["title"] and recipe["description"] and len(recipe["steps"]) >= 2
        assert all(isinstance(item["quantity"], str) for item in recipe["ingredients"])
    assert client.get("/api/recipes/apple-oatmeal").json["ingredients"][-1]["quantity"] == "0.5"


def test_rank_and_show_partial_match_from_postgres(client):
    response = client.post("/api/search", json=PANTRY)
    assert response.status_code == 200
    recipes = response.json["recipes"]
    assert recipes == sorted(
        recipes,
        key=lambda recipe: (recipe["missing_count"], -recipe["matched_count"], recipe["id"]),
    )
    soup = recipes[0]
    assert soup["id"] == "potato-carrot-soup"
    assert soup["match"] == "missing_ingredients"
    assert soup["missing_count"] == 1
    assert soup["missing_ingredients"] == [
        {
            "id": "carrot",
            "name": "Морковь",
            "quantity": "20",
            "unit": "g",
            "status": "insufficient",
        }
    ]
    assert soup["steps"]
    assert client.post("/api/recipes/potato-carrot-soup/match", json=PANTRY).json == soup


def test_full_matches_first_and_unmatched_recipes_omitted(client):
    pantry = {
        "ingredients": [
            {"id": "potato", "quantity": "0.35", "unit": "kg"},
            {"id": "carrot"},
            {"id": "onion"},
            {"id": "oil"},
            {"id": "salt"},
        ]
    }
    recipes = client.post("/api/search", json=pantry).json["recipes"]
    assert recipes[0]["match"] == "can_cook"
    assert recipes[0]["missing_ingredients"] == []
    assert "yogurt-apple-banana" not in {recipe["id"] for recipe in recipes}
    assert client.post("/api/search", json={"ingredients": [{"id": "avocado"}]}).json == {
        "recipes": []
    }


def test_errors_have_stable_json(client):
    invalid = client.post("/api/search", json={"ingredients": []})
    assert invalid.status_code == 400
    assert invalid.json["error"]["field"] == "ingredients"
    wrong_unit = client.post(
        "/api/search", json={"ingredients": [{"id": "milk", "quantity": "50", "unit": "g"}]}
    )
    assert wrong_unit.status_code == 400
    assert wrong_unit.json["error"]["code"] == "invalid_ingredients"
    absent = client.get("/api/recipes/unknown")
    assert absent.status_code == 404
    assert absent.json["error"]["code"] == "not_found"


def test_app_maps_database_failure_to_503():
    app = create_app()
    app.config.update(TESTING=True, DATABASE_URL="")
    response = app.test_client().get("/api/recipes")
    assert response.status_code == 503
    assert response.json["error"]["code"] == "catalog_unavailable"
