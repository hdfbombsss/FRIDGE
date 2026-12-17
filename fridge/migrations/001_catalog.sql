CREATE TABLE ingredient (
    id text PRIMARY KEY,
    name text NOT NULL,
    unit text NOT NULL CHECK (unit IN ('g', 'ml', 'pcs'))
);

CREATE TABLE recipe (
    id text PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    steps text[] NOT NULL CHECK (cardinality(steps) > 0)
);

CREATE TABLE recipe_ingredient (
    recipe_id text NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
    ingredient_id text NOT NULL REFERENCES ingredient (id),
    quantity numeric(12, 3) NOT NULL CHECK (quantity > 0),
    position integer NOT NULL CHECK (position > 0),
    PRIMARY KEY (recipe_id, ingredient_id),
    UNIQUE (recipe_id, position)
);
