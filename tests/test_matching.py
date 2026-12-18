from decimal import Decimal

import pytest

from fridge.matching import InvalidPantry, parse_pantry


def test_duplicate_units_are_normalized_and_added():
    pantry = parse_pantry(
        {
            "ingredients": [
                {"id": "milk", "quantity": "0.15", "unit": "l"},
                {"id": "milk", "quantity": "50", "unit": "ml"},
                {"id": "milk"},
                {"id": "egg"},
            ]
        }
    )
    assert pantry == {"milk": (Decimal(200), "ml"), "egg": (None, None)}


@pytest.mark.parametrize("quantity", [1, True, "0", "-1", "1e2", "0.0001", "1234567890", "NaN"])
def test_invalid_quantity(quantity):
    with pytest.raises(InvalidPantry, match="положительное число"):
        parse_pantry({"ingredients": [{"id": "milk", "quantity": quantity, "unit": "ml"}]})


def test_incompatible_duplicate_units():
    with pytest.raises(InvalidPantry, match="совместимые единицы"):
        parse_pantry(
            {
                "ingredients": [
                    {"id": "milk", "quantity": "50", "unit": "ml"},
                    {"id": "milk", "quantity": "10", "unit": "g"},
                ]
            }
        )
