ALTER TABLE recipe ADD COLUMN category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('breakfast', 'pasta', 'salad', 'soup', 'bake', 'dessert', 'other'));
ALTER TABLE recipe ADD COLUMN prep_time_minutes integer CHECK (prep_time_minutes >= 0);
ALTER TABLE recipe ADD COLUMN difficulty text NOT NULL DEFAULT 'easy'
    CHECK (difficulty IN ('very_easy', 'easy', 'medium', 'hard'));
ALTER TABLE recipe ADD COLUMN portions integer CHECK (portions > 0);

CREATE TABLE ingredient_alias (
    alias text PRIMARY KEY,
    ingredient_id text NOT NULL REFERENCES ingredient(id) ON DELETE CASCADE
);
