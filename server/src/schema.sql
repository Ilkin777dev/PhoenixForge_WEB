BEGIN;

CREATE TABLE IF NOT EXISTS products (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    slug VARCHAR(160) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,

    category VARCHAR(80) NOT NULL DEFAULT 'custom-design',

    short_description VARCHAR(350) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',

    price NUMERIC(12, 2),
    currency VARCHAR(3) NOT NULL DEFAULT 'AZN',

    cover_image TEXT,
    gallery JSONB NOT NULL DEFAULT '[]'::jsonb,

    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT products_price_nonnegative
        CHECK (price IS NULL OR price >= 0),

    CONSTRAINT products_gallery_array
        CHECK (jsonb_typeof(gallery) = 'array'),

    CONSTRAINT products_slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE INDEX IF NOT EXISTS products_published_created_idx
    ON products (created_at DESC, id DESC)
    WHERE is_published = TRUE;

CREATE OR REPLACE FUNCTION set_product_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS products_updated_at ON products;

CREATE TRIGGER products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION set_product_updated_at();

COMMIT;