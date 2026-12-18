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


def test_v1_empty_request_and_invalid_input(client):
    assert client.post("/api/v1/recipes/search", json={"ingredients": []}).json == {
        "items": [], "meta": {"total": 0, "limit": 30}
    }
    bad = client.post("/api/v1/recipes/search", data="{", content_type="application/json")
    assert bad.status_code == 400
    assert bad.json["error"]["code"] == "BAD_REQUEST"
    for ingredient in (
        {"name": "  "},
        {"name": "Яйца", "quantity": 2},
        {"name": "Яйца", "quantity": True, "unit": "piece"},
    ):
        invalid = client.post("/api/v1/recipes/search", json={"ingredients": [ingredient]})
        assert invalid.status_code == 422
        assert invalid.json["error"]["details"]


def test_v1_matches_via_aliases_and_sums_quantities(client):
    query = {
        "ingredients": [
            {"name": "  КАРТОШКА ", "quantity": 0.3, "unit": "kg"},
            {"name": "Морковка", "quantity": 0.05, "unit": "kg"},
            {"name": "морковь", "quantity": 50, "unit": "g"},
            {"name": "лук"},
            {"name": "Растительное    масло"},
            {"name": "Соль"},
        ],
        "limit": 3,
    }
    response = client.post("/api/v1/recipes/search", json=query)
    assert response.status_code == 200
    assert response.json == client.post("/api/v1/recipes/search", json=query).json
    assert response.json["meta"]["limit"] == 3
    assert len(response.json["items"]) <= 3
    items = response.json["items"]
    assert items == sorted(items, key=lambda recipe: (
        recipe["match"]["missing_ingredient_count"], -recipe["match"]["score"], recipe["id"]
    ))
    soup = next(item for item in items if item["id"] == "potato-carrot-soup")
    assert soup["match"]["can_cook"] is False
    assert soup["match"]["score"] == 0.8
    carrot, = soup["missing_ingredients"]
    assert carrot["quantity"] == 120
    assert carrot["user_quantity"] == 100
    assert carrot["missing_quantity"] == 20
    assert carrot["quantity_status"] == "insufficient"

    query["include_missing"] = False
    assert client.post("/api/v1/recipes/search", json=query).json["items"] == []
    query["ingredients"][2]["quantity"] = 70
    first = client.post("/api/v1/recipes/search", json=query).json["items"][0]
    assert first["match"]["can_cook"] is True


def test_v1_unknown_units_not_converted_and_contract_detail(client):
    response = client.post("/api/v1/recipes/search", json={
        "ingredients": [{"name": "яйца", "quantity": 2, "unit": "piece"},
                        {"name": "молоко", "quantity": 2, "unit": "tbsp"}]
    })
    omelette = next(item for item in response.json["items"] if item["id"] == "cheese-omelette")
    eggs = next(item for item in omelette["ingredients"] if item["ingredient_id"] == "egg")
    milk = next(item for item in omelette["ingredients"] if item["ingredient_id"] == "milk")
    assert eggs["quantity_status"] == "sufficient" and eggs["unit"] == "piece"
    assert milk["quantity_status"] == "unknown" and milk["missing_quantity"] is None
    detail = client.get("/api/v1/recipes/cheese-omelette").json["recipe"]
    assert detail["category"] == "breakfast" and detail["portions"] == 1
    assert detail["steps"][0]["step_number"] == 1
    assert detail["steps"][0]["instruction"]
    assert client.get("/api/v1/recipes/absent").status_code == 404


def test_v1_health_cors_and_database_failure(client):
    assert client.get("/api/v1/health").json == {"status": "ok", "database": "ok"}
    origin = "http://localhost:5173"
    response = client.options("/api/v1/recipes/search", headers={
        "Origin": origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    })
    assert response.headers["Access-Control-Allow-Origin"] == origin
    assert "POST" in response.headers["Access-Control-Allow-Methods"]
    denied = client.get("/api/v1/health", headers={"Origin": "https://other.example"})
    assert "Access-Control-Allow-Origin" not in denied.headers

    app = create_app()
    app.config.update(TESTING=True, DATABASE_URL="")
    assert app.test_client().get("/api/v1/health").status_code == 503
    error = app.test_client().get("/api/v1/recipes/anything")
    assert error.status_code == 500 and error.json["error"]["code"] == "INTERNAL_ERROR"


def test_v1_unmatched_recipes_remain_excluded(client):
    query = {"ingredients": [{"name": "гречка"}]}
    results = client.post("/api/v1/recipes/search", json=query).json["items"]
    assert [item["id"] for item in results] == ["buckwheat-carrot"]
