CREATE TABLE IF NOT EXISTS completed_works (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  title VARCHAR(160) NOT NULL
    CHECK (length(trim(title)) > 0),

  description TEXT NOT NULL DEFAULT ''
    CHECK (length(description) <= 2000),

  images JSONB NOT NULL CHECK (
    jsonb_typeof(images) = 'array'
    AND jsonb_array_length(images) BETWEEN 1 AND 10
  ),

  is_published BOOLEAN NOT NULL DEFAULT FALSE,

  sort_order INTEGER NOT NULL DEFAULT 0
    CHECK (sort_order BETWEEN 0 AND 10000),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS completed_works_order_idx
  ON completed_works(is_published, sort_order, id DESC);