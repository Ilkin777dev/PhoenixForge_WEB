import express from 'express';
import multer from 'multer';
import sharp from 'sharp';

import { randomUUID } from 'node:crypto';
import { mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { pool } from './db.js';

const router = express.Router();

export const mediaRouter = express.Router();

const uploadDirectory = fileURLToPath(
  new URL('../uploads/', import.meta.url),
);

await mkdir(uploadDirectory, { recursive: true });

const fileNamePattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

const mediaPathPattern =
  /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function readId(value) {
  if (
    !/^[1-9]\d*$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) > 2147483647
  ) {
    fail('Məhsul identifikatoru düzgün deyil.');
  }

  return Number(value);
}

function readText(value, label, maxLength, required = false) {
  if (typeof value !== 'string') {
    fail(`${label}: mətn daxil edilməlidir.`);
  }

  const text = value.trim();

  if (
    text.length > maxLength ||
    (required && text.length === 0)
  ) {
    fail(`${label}: uzunluğu yoxla.`);
  }

  return text;
}

async function validateProduct(body) {
  if (!body || typeof body !== 'object') {
    fail('Məhsul məlumatları düzgün deyil.');
  }

  const name = readText(body.name, 'Ad', 160, true);
  const slug = readText(body.slug, 'Slug', 160, true);

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    fail('Slug üçün kiçik latın hərfləri, rəqəm və tire istifadə et.');
  }

  const category = readText(
    body.category,
    'Kateqoriya',
    80,
    true,
  );

  const shortDescription = readText(
    body.short_description,
    'Qısa təsvir',
    350,
  );

  const description = readText(
    body.description,
    'Ətraflı təsvir',
    10000,
  );

  let price = null;

  if (body.price !== null && body.price !== '') {
    const value = String(body.price);

    if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) {
      fail('Qiyməti düzgün daxil et. Məsələn: 150.00');
    }

    price = value;
  }

  const currency = body.currency;

  if (!['AZN', 'USD', 'EUR'].includes(currency)) {
    fail('Valyuta düzgün deyil.');
  }

  for (const field of [
    'is_published',
    'is_featured',
    'is_demo',
  ]) {
    if (typeof body[field] !== 'boolean') {
      fail(`${field}: dəyəri düzgün deyil.`);
    }
  }

  const coverImage = body.cover_image || null;

  if (
    coverImage !== null &&
    (
      typeof coverImage !== 'string' ||
      !mediaPathPattern.test(coverImage)
    )
  ) {
    fail('Örtük şəklini yükləmə düyməsi ilə əlavə et.');
  }

  if (
    !Array.isArray(body.gallery) ||
    body.gallery.length > 10 ||
    body.gallery.some(
      (image) =>
        typeof image !== 'string' ||
        !mediaPathPattern.test(image),
    )
  ) {
    fail('Qalereyada maksimum 10 yüklənmiş şəkil ola bilər.');
  }

  const gallery = [...new Set(body.gallery)];

  const imagePaths = [
    ...new Set([coverImage, ...gallery].filter(Boolean)),
  ];

  for (const imagePath of imagePaths) {
    try {
      await access(
        path.join(
          uploadDirectory,
          path.basename(imagePath),
        ),
      );
    } catch {
      fail('Şəkillərdən biri tapılmadı. Yenidən yüklə.');
    }
  }

  return {
    name,
    slug,
    category,
    shortDescription,
    description,
    price,
    currency,
    coverImage,
    gallery,
    isPublished: body.is_published,
    isFeatured: body.is_featured,
    isDemo: body.is_demo,
  };
}

function productValues(product) {
  return [
    product.name,
    product.slug,
    product.category,
    product.shortDescription,
    product.description,
    product.price,
    product.currency,
    product.coverImage,
    JSON.stringify(product.gallery),
    product.isPublished,
    product.isFeatured,
    product.isDemo,
  ];
}

// Фотографии каталога доступны посетителям без входа.
mediaRouter.get('/:filename', (req, res, next) => {
  const { filename } = req.params;

  if (!fileNamePattern.test(filename)) {
    return res.status(404).json({
      message: 'Şəkil tapılmadı.',
    });
  }

  res.set('X-Content-Type-Options', 'nosniff');

  res.sendFile(
    filename,
    {
      root: uploadDirectory,
      dotfiles: 'deny',
      maxAge: '1d',
    },
    (error) => {
      if (!error) {
        return;
      }

      if (res.headersSent) {
        return next(error);
      }

      if (error.status === 404) {
        return res.status(404).json({
          message: 'Şəkil tapılmadı.',
        });
      }

      next(error);
    },
  );
});

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 1,
  },

  fileFilter(req, file, callback) {
    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowed.includes(file.mimetype)) {
      const error = new Error(
        'Yalnız JPG, PNG və WebP qəbul edilir.',
      );

      error.status = 400;

      return callback(error);
    }

    callback(null, true);
  },
});

router.post(
  '/uploads',
  upload.single('image'),
  async (req, res) => {
    if (!req.file) {
      fail('Şəkil seçilməyib.');
    }

    let output;

    try {
      const image = sharp(req.file.buffer, {
        limitInputPixels: 25000000,
        animated: false,
      });

      const metadata = await image.metadata();

      if (!['jpeg', 'png', 'webp'].includes(metadata.format)) {
        fail('Şəkil formatı dəstəklənmir.');
      }

      output = await image
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      fail(
        'Şəkil oxunmadı. JPG, PNG və ya WebP seç; ' +
        'ölçü maksimum 25 meqapiksel olmalıdır.',
      );
    }

    const filename = `${randomUUID()}.webp`;

    // UUID формирует сервер, исходное имя файла не используется.
    const { writeFile } = await import('node:fs/promises');

    await writeFile(
      path.join(uploadDirectory, filename),
      output,
      { flag: 'wx' },
    );

    res.status(201).json({
      url: `/api/media/${filename}`,
    });
  },
);

router.get('/products', async (req, res) => {
  const result = await pool.query(`
    SELECT
      id, name, slug, category,
      short_description, description,
      price, currency, cover_image, gallery,
      is_published, is_featured, is_demo,
      created_at, updated_at
    FROM products
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  `);

  const countResult = await pool.query(`
    SELECT
      COUNT(*)::integer AS total,
      COUNT(*) FILTER (
        WHERE is_published = TRUE
      )::integer AS published
    FROM products
  `);

  res.json({
    data: result.rows,
    summary: countResult.rows[0],
  });
});

router.post('/products', async (req, res) => {
  const product = await validateProduct(req.body);

  const result = await pool.query(
    `
      INSERT INTO products (
        name, slug, category,
        short_description, description,
        price, currency, cover_image, gallery,
        is_published, is_featured, is_demo
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9::jsonb, $10, $11, $12
      )
      RETURNING id, slug
    `,
    productValues(product),
  );

  res.status(201).json({
    data: result.rows[0],
    message: 'Məhsul əlavə edildi.',
  });
});

router.put('/products/:id', async (req, res) => {
  const id = readId(req.params.id);
  const product = await validateProduct(req.body);

  const result = await pool.query(
    `
      UPDATE products
      SET
        name = $1,
        slug = $2,
        category = $3,
        short_description = $4,
        description = $5,
        price = $6,
        currency = $7,
        cover_image = $8,
        gallery = $9::jsonb,
        is_published = $10,
        is_featured = $11,
        is_demo = $12
      WHERE id = $13
      RETURNING id, slug
    `,
    [...productValues(product), id],
  );

  if (result.rows.length === 0) {
    fail('Məhsul tapılmadı.', 404);
  }

  res.json({
    data: result.rows[0],
    message: 'Məhsul yeniləndi.',
  });
});

router.delete('/products/:id', async (req, res) => {
  const id = readId(req.params.id);

  const result = await pool.query(
    'DELETE FROM products WHERE id = $1 RETURNING id',
    [id],
  );

  if (result.rows.length === 0) {
    fail('Məhsul tapılmadı.', 404);
  }

  res.json({
    message: 'Məhsul silindi.',
  });
});

router.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Şəklin ölçüsü maksimum 8 MB olmalıdır.'
          : 'Bir sorğuda yalnız bir şəkil yüklə.',
    });
  }

  if (error.code === '23505') {
    return res.status(409).json({
      message: 'Bu slug artıq istifadə olunur. Başqasını seç.',
    });
  }

  if ([400, 404].includes(error.status)) {
    return res.status(error.status).json({
      message: error.message,
    });
  }

  next(error);
});

export default router;