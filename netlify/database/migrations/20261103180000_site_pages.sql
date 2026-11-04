CREATE TABLE IF NOT EXISTS site_pages (
  slug VARCHAR(40) PRIMARY KEY
    CHECK (
      slug IN (
        'about',
        'contact',
        'catalog',
        'completed-works',
        'studio'
      )
    ),

  draft JSONB NOT NULL,
  published JSONB,
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_page_publications (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  page_slug VARCHAR(40) NOT NULL
    REFERENCES site_pages(slug)
    ON DELETE RESTRICT,

  document JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS site_page_publications_page_idx
  ON site_page_publications(page_slug, id DESC);

INSERT INTO site_pages(slug, draft)
SELECT
  slug,
  jsonb_build_object(
    'socials', '[]'::jsonb,
    'blocks', jsonb_build_array(
      jsonb_build_object(
        'id', 'intro',
        'type', 'text',
        'visible', true,
        'eyebrow', 'PHOENIX FORGE',
        'title', title,
        'text', '',
        'image', '',
        'buttonText', '',
        'buttonUrl', '',
        'secondText', '',
        'secondUrl', '',
        'limit', 6,
        'items', '[]'::jsonb
      )
    )
  )
FROM (
  VALUES
    ('about', 'Haqqımızda'),
    ('contact', 'Əlaqə'),
    ('catalog', 'Kataloq'),
    ('completed-works', 'Təhvil verilmiş işlər'),
    ('studio', '3D studiya')
) AS p(slug, title)
ON CONFLICT(slug) DO NOTHING;