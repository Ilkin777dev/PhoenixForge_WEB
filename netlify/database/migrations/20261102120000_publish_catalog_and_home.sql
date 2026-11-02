DO $migration$
DECLARE
  seed RECORD;
  parent_key INTEGER;
  current_page RECORD;
  source_doc JSONB;
  block_doc JSONB;
  result_blocks JSONB;
  next_draft JSONB;
  next_published JSONB;
  inserted_about BOOLEAN;
  found_contact BOOLEAN;
  document_number INTEGER;

  about_doc JSONB := jsonb_build_object(
    'id', 'about',
    'type', 'text',
    'visible', TRUE,
    'eyebrow', 'PHOENIX FORGE / CUSTOM DESIGN',
    'title', 'Haqqımızda.',
    'text', 'PHOENIX FORGE — fərdi dizayn və görünüş üzərində işləyən brenddir. Airsoft avadanlıqları, elektronika və idman əşyaları üçün rəng, naxış və xarakterini ifadə edən detallar yaradırıq. Hazır işlərimizi kəşf et və ya öz ideyanı bizimlə paylaş.',
    'image', '/brand/about-background.jpg',
    'buttonText', 'Haqqımızda daha ətraflı ↗',
    'buttonUrl', '/about',
    'secondText', '',
    'secondUrl', '',
    'limit', 6,
    'items', '[]'::jsonb
  );

  contact_doc JSONB := jsonb_build_object(
    'id', 'contact',
    'type', 'banner',
    'visible', TRUE,
    'eyebrow', 'PHNX / LET’S CREATE',
    'title', 'Fərdi dizayn istəyirsən?',
    'text', 'İdeyanı birlikdə həyata keçirək. İstədiyin görünüşü, rəngləri və detalları Instagram-da bizimlə paylaş. Əlaqə forması tezliklə aktiv olacaq.',
    'image', '/brand/contact-background.jpg',
    'buttonText', 'Instagram-da yaz ↗',
    'buttonUrl', 'https://www.instagram.com/phnx.forge/',
    'secondText', '',
    'secondUrl', '',
    'limit', 6,
    'items', '[]'::jsonb
  );

BEGIN
  CREATE TABLE IF NOT EXISTS catalog_categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    parent_id INTEGER
      REFERENCES catalog_categories(id)
      ON DELETE RESTRICT,

    name VARCHAR(80) NOT NULL
      CHECK (length(trim(name)) > 0),

    slug VARCHAR(160) NOT NULL UNIQUE
      CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

    sort_order INTEGER NOT NULL DEFAULT 0
      CHECK (sort_order BETWEEN 0 AND 10000),

    CHECK (parent_id IS DISTINCT FROM id)
  );

  CREATE INDEX IF NOT EXISTS catalog_categories_parent_idx
    ON catalog_categories(parent_id, sort_order, id);

  ALTER TABLE products
    ADD COLUMN IF NOT EXISTS category_id INTEGER
      REFERENCES catalog_categories(id)
      ON DELETE RESTRICT;

  CREATE INDEX IF NOT EXISTS products_category_idx
    ON products(category_id);

  FOR seed IN
    SELECT *
    FROM (
      VALUES
        (NULL::text, 'PAINTJOB', 'paintjob', 10),
        (NULL::text, 'EXTERNAL TUNING', 'external-tuning', 20),
        (NULL::text, 'SHOP', 'shop', 30),

        ('paintjob', 'Ov və Airsoft', 'paintjob-ov-airsoft', 10),
        ('paintjob', 'Elektronika', 'paintjob-elektronika', 20),
        ('paintjob', 'İdman', 'paintjob-idman', 30),

        ('external-tuning', 'CQB', 'tuning-cqb', 10),
        ('external-tuning', 'Field', 'tuning-field', 20),
        ('external-tuning', 'Recon', 'tuning-recon', 30),

        ('shop', 'Airsoft', 'shop-airsoft', 10),
        ('shop', 'Poster', 'shop-poster', 20),
        ('shop', '3D çap', 'shop-3d-cap', 30),

        ('paintjob-ov-airsoft', 'Mono', 'paintjob-mono', 10),
        ('paintjob-ov-airsoft', 'Combo', 'paintjob-combo', 20),
        ('paintjob-ov-airsoft', 'Camo', 'paintjob-camo', 30),

        ('paintjob-elektronika', 'Notebook', 'paintjob-notebook', 10),
        ('paintjob-elektronika', 'Planşet', 'paintjob-planset', 20),
        (
          'paintjob-elektronika',
          'Oyun konsolları',
          'paintjob-oyun-konsollari',
          30
        ),

        ('paintjob-idman', 'Moto', 'paintjob-moto', 10),
        ('paintjob-idman', 'Velo', 'paintjob-velo', 20),
        ('paintjob-idman', 'Skateboard', 'paintjob-skateboard', 30)
    ) AS categories(parent_slug, name, slug, sort_order)
  LOOP
    parent_key := NULL;

    IF seed.parent_slug IS NOT NULL THEN
      SELECT c.id
      INTO parent_key
      FROM catalog_categories c
      WHERE c.slug = seed.parent_slug;

      IF parent_key IS NULL THEN
        RAISE EXCEPTION
          'Parent category missing: %',
          seed.parent_slug;
      END IF;
    END IF;

    INSERT INTO catalog_categories (
      parent_id,
      name,
      slug,
      sort_order
    )
    VALUES (
      parent_key,
      seed.name,
      seed.slug,
      seed.sort_order
    )
    ON CONFLICT (slug) DO NOTHING;
  END LOOP;

  SELECT draft, published
  INTO current_page
  FROM site_content
  WHERE id = 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'site_content row 1 is missing';
  END IF;

  FOR document_number IN 1..2 LOOP
    source_doc := CASE
      WHEN document_number = 1 THEN current_page.draft
      ELSE current_page.published
    END;

    IF jsonb_typeof(source_doc->'blocks') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Invalid home document';
    END IF;

    result_blocks := '[]'::jsonb;
    inserted_about := FALSE;
    found_contact := FALSE;

    FOR block_doc IN
      SELECT value
      FROM jsonb_array_elements(source_doc->'blocks')
    LOOP
      IF block_doc->>'id' IN ('about', 'process') THEN
        IF (
          block_doc->>'id' = 'about'
          AND block_doc->>'type' IS DISTINCT FROM 'text'
        ) OR (
          block_doc->>'id' = 'process'
          AND block_doc->>'type' IS DISTINCT FROM 'steps'
        ) THEN
          RAISE EXCEPTION 'Unexpected about/process block type';
        END IF;

        IF NOT inserted_about THEN
          result_blocks :=
            result_blocks || jsonb_build_array(about_doc);

          inserted_about := TRUE;
        END IF;

      ELSIF block_doc->>'id' = 'contact' THEN
        IF block_doc->>'type' IS DISTINCT FROM 'banner' THEN
          RAISE EXCEPTION 'Unexpected contact block type';
        END IF;

        result_blocks :=
          result_blocks || jsonb_build_array(block_doc || contact_doc);

        found_contact := TRUE;

      ELSE
        result_blocks :=
          result_blocks || jsonb_build_array(block_doc);
      END IF;
    END LOOP;

    IF NOT inserted_about OR NOT found_contact THEN
      RAISE EXCEPTION
        'Expected about/process/contact blocks were not found';
    END IF;

    IF document_number = 1 THEN
      next_draft := jsonb_set(
        source_doc,
        '{blocks}',
        result_blocks
      );
    ELSE
      next_published := jsonb_set(
        source_doc,
        '{blocks}',
        result_blocks
      );
    END IF;
  END LOOP;

  IF next_draft IS DISTINCT FROM current_page.draft
    OR next_published IS DISTINCT FROM current_page.published
  THEN
    INSERT INTO site_publications(document)
    VALUES (current_page.published);

    UPDATE site_content
    SET
      draft = next_draft,
      published = next_published,
      revision = revision + 1,
      updated_at = NOW()
    WHERE id = 1;

    INSERT INTO site_publications(document)
    VALUES (next_published);
  END IF;
END;
$migration$;