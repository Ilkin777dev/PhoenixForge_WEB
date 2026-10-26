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


CREATE TABLE IF NOT EXISTS admins (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    name VARCHAR(120) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admins_email_lowercase
        CHECK (email = LOWER(email))
);


CREATE TABLE IF NOT EXISTS admin_sessions (
    sid VARCHAR NOT NULL PRIMARY KEY,
    sess JSON NOT NULL,
    expire TIMESTAMP(6) NOT NULL
);

CREATE INDEX IF NOT EXISTS admin_sessions_expire_idx
    ON admin_sessions (expire);


CREATE TABLE IF NOT EXISTS site_content (
    id INTEGER PRIMARY KEY CHECK (id = 1),

    draft JSONB NOT NULL,
    published JSONB NOT NULL,

    revision INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS site_publications (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    document JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


WITH defaults AS (
    SELECT '{
        "visible": true,
        "eyebrow": "",
        "title": "",
        "text": "",
        "image": "",
        "buttonText": "",
        "buttonUrl": "",
        "secondText": "",
        "secondUrl": "",
        "limit": 6,
        "items": []
    }'::jsonb AS value
),
initial_document AS (
    SELECT jsonb_build_object(
        'socials',
        jsonb_build_array(
            jsonb_build_object(
                'label', 'Instagram',
                'url', 'https://www.instagram.com/phnx.forge/'
            )
        ),

        'blocks',
        jsonb_build_array(
            defaults.value || '{
                "id": "hero",
                "type": "hero",
                "eyebrow": "PHOENIX FORGE / CUSTOM AIRSOFT",
                "title": "Adi deyil.\nÖzünəməxsus.",
                "text": "Airsoft üçün fərdi görünüş. Rənglər, naxışlar və sənin xarakterini ifadə edən detallar.",
                "image": "/brand/hero-woodland.png",
                "buttonText": "Kataloqa bax ↗",
                "buttonUrl": "/catalog",
                "secondText": "Öz dizaynını yarat",
                "secondUrl": "/studio"
            }'::jsonb,

            defaults.value || '{
                "id": "collection",
                "type": "products",
                "eyebrow": "PHNX / LATEST COLLECTION",
                "title": "Yeni görünüşlər.\nFərqli xarakterlər.",
                "text": "Kataloqa son əlavə olunan dizaynları kəşf et.",
                "buttonText": "Bütün məhsullar ↗",
                "buttonUrl": "/catalog"
            }'::jsonb,

            defaults.value || '{
                "id": "about",
                "type": "text",
                "eyebrow": "PHOENIX FORGE / OUR APPROACH",
                "title": "Görünüşü sən müəyyən et.",
                "text": "Hazır dizayn konseptlərini kəşf et və ya 3D studiyada öz rəng palitranı yarat. Fərdi işin detalları və qiyməti brendlə ayrıca razılaşdırılır."
            }'::jsonb,

            defaults.value || '{
                "id": "process",
                "type": "steps",
                "eyebrow": "NECƏ İŞLƏYİR?",
                "title": "İdeyadan fərdi görünüşə.",
                "items": [
                    {
                        "title": "İlhamını seç",
                        "text": "Kataloqdakı dizaynları nəzərdən keçir."
                    },
                    {
                        "title": "3D-də sına",
                        "text": "Kamuflyajın üç rəngini seç və modeli fırlat."
                    },
                    {
                        "title": "Detalları razılaşdır",
                        "text": "Tətbiq imkanını və qiyməti brendlə müzakirə et."
                    }
                ]
            }'::jsonb,

            defaults.value || '{
                "id": "contact",
                "type": "banner",
                "eyebrow": "PHNX / LET’S CREATE",
                "title": "Öz ideyan var?",
                "text": "Rəngləri və istədiyin görünüşü bizimlə paylaş.",
                "buttonText": "Instagram-da yaz ↗",
                "buttonUrl": "https://www.instagram.com/phnx.forge/"
            }'::jsonb
        )
    ) AS document
    FROM defaults
)
INSERT INTO site_content (
    id,
    draft,
    published
)
SELECT
    1,
    document,
    document
FROM initial_document
ON CONFLICT (id) DO NOTHING;


INSERT INTO site_publications (document)
SELECT published
FROM site_content
WHERE id = 1
  AND NOT EXISTS (
      SELECT 1 FROM site_publications
  );