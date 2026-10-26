import { useEffect, useState } from 'react';

import {
  Link,
  useParams,
  useSearchParams,
} from 'react-router';

import ModelCustomizer from '../components/ModelCustomizer.jsx';

function useApi(url) {
  const [attempt, setAttempt] = useState(0);

  const [state, setState] = useState({
    url: '',
    attempt: -1,
    status: 'loading',
    data: null,
    error: '',
  });

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setState({
        url,
        attempt,
        status: 'loading',
        data: null,
        error: '',
      });

      try {
        const response = await fetch(url, {
          signal: controller.signal,
        });

        const contentType =
          response.headers.get('content-type');

        if (!contentType?.includes('application/json')) {
          throw new Error(
            'API cavabı alınmadı. Backend-in işlədiyini yoxla.',
          );
        }

        const body = await response.json();

        if (!response.ok) {
          const error = new Error(
            body.message || 'Məlumat alınmadı.',
          );

          error.status = response.status;

          throw error;
        }

        if (controller.signal.aborted) {
          return;
        }

        setState({
          url,
          attempt,
          status: 'success',
          data: body,
          error: '',
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setState({
          url,
          attempt,
          status:
            error.status === 404
              ? 'not-found'
              : 'error',
          data: null,
          error: error.message,
        });
      }
    }

    load();

    return () => controller.abort();
  }, [url, attempt]);

  const current =
    state.url === url && state.attempt === attempt
      ? state
      : {
          status: 'loading',
          data: null,
          error: '',
        };

  return {
    ...current,

    retry() {
      setAttempt((previous) => previous + 1);
    },
  };
}

function formatPrice(price, currency = 'AZN') {
  if (price === null || price === undefined) {
    return 'Qiymət sorğu əsasında';
  }

  const numericPrice = Number(price);

  if (!Number.isFinite(numericPrice)) {
    return 'Qiymət sorğu əsasında';
  }

  return new Intl.NumberFormat('az-AZ', {
    style: 'currency',
    currency,
  }).format(numericPrice);
}

function ProductImage({ src, name, className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (
    typeof src !== 'string' ||
    !src ||
    failedSrc === src
  ) {
    return (
      <div className={`product-placeholder ${className}`}>
        <span>PHNX / DESIGN CONCEPT</span>

        <strong>{name}</strong>

        <small>Şəkil əlavə edilməyib</small>
      </div>
    );
  }

  return (
    <img
      className={`product-image ${className}`}
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailedSrc(src)}
    />
  );
}

function ProductCard({ product }) {
  return (
    <Link
      className="product-card"
      to={`/catalog/${product.slug}`}
    >
      <div className="product-card-media">
        <ProductImage
          src={product.cover_image}
          name={product.name}
        />

        {product.is_demo && (
          <span className="product-image-label">
            NÜMUNƏ KONSEPT
          </span>
        )}
      </div>

      <div className="product-card-content">
        <p className="product-card-category">
          PHOENIX FORGE / CUSTOM DESIGN
        </p>

        <h2>{product.name}</h2>

        <p className="product-card-description">
          {product.short_description}
        </p>

        <div className="product-card-footer">
          <span>
            {formatPrice(
              product.price,
              product.currency,
            )}
          </span>

          <span className="product-card-arrow" aria-hidden="true">
            ↗
          </span>
        </div>
      </div>
    </Link>
  );
}

function RequestState({ resource }) {
  if (resource.status === 'loading') {
    return (
      <div className="content-state" role="status">
        Məhsullar yüklənir...
      </div>
    );
  }

  return (
    <div className="content-state" role="alert">
      <h2>
        {resource.status === 'not-found'
          ? 'Məhsul tapılmadı'
          : 'Məlumatı yükləmək olmadı'}
      </h2>

      <p>{resource.error}</p>

      <div className="action-row">
        {resource.status !== 'not-found' && (
          <button
            type="button"
            className="site-action site-action--gold"
            onClick={resource.retry}
          >
            Yenidən yoxla
          </button>
        )}

        <Link
          className="site-action site-action--outline"
          to="/catalog"
        >
          Kataloqa keç
        </Link>
      </div>
    </div>
  );
}

function HomeProducts() {
  const resource = useApi('/api/products?page=1&limit=6');

  const products = resource.data?.data ?? [];

  return (
    <section className="home-products">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            PHNX / LATEST COLLECTION
          </p>

          <h2 className="section-title">
            Yeni görünüşlər.
            <br />
            Fərqli xarakterlər.
          </h2>
        </div>

        <Link
          className="site-action site-action--outline"
          to="/catalog"
        >
          Bütün məhsullar ↗
        </Link>
      </div>

      <p className="section-description">
        Kataloqa son əlavə olunan dizaynları kəşf et.
        Öz üslubuna uyğun görünüşü seç.
      </p>

      {resource.status !== 'success' ? (
        <RequestState resource={resource} />
      ) : products.length === 0 ? (
        <div className="content-state">
          <h3>Kolleksiya hazırlanır.</h3>

          <p>
            Yeni dizaynlar tezliklə burada görünəcək.
            Bu vaxt 3D studiyada öz rənglərini sına.
          </p>

          <Link
            className="site-action site-action--gold"
            to="/studio"
          >
            3D studiyanı aç ↗
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <section className="home-hero">
        <div className="home-hero-content">
          <p className="eyebrow">
            PHOENIX FORGE / CUSTOM AIRSOFT
          </p>

          <h1>
            Adi deyil.
            <br />
            <span>Özünəməxsus.</span>
          </h1>

          <p className="hero-description">
            Airsoft üçün fərdi görünüş.
            Rənglər, naxışlar və sənin xarakterini
            ifadə edən detallar.
          </p>

          <div className="action-row">
            <Link
              className="site-action site-action--gold"
              to="/catalog"
            >
              Kataloqa bax ↗
            </Link>

            <Link
              className="site-action site-action--outline"
              to="/studio"
            >
              Öz dizaynını yarat
            </Link>
          </div>
        </div>

        <div className="hero-caption">
          <span>WOODLAND SIGNAL</span>
          <small>DİZAYN · RƏNG · DETAL</small>
        </div>
      </section>

      <div className="brand-strip">
        <span>FƏRDİ DİZAYN</span>
        <span>ÜÇRƏNGLİ KAMUFLYAJ</span>
        <span>İNTERAKTİV 3D STUDİYA</span>
      </div>

      <HomeProducts />

      <section className="home-introduction">
        <p className="eyebrow">
          PHOENIX FORGE / OUR APPROACH
        </p>

        <h2 className="section-title">
          Görünüşü sən müəyyən et.
        </h2>

        <p>
          Hazır dizayn konseptlərini kəşf et və ya
          3D studiyada öz rəng palitranı yarat.
          Fərdi işin detalları və qiyməti brendlə
          ayrıca razılaşdırılır.
        </p>
      </section>

      <section className="journey-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">NECƏ İŞLƏYİR?</p>

            <h2 className="section-title">
              İdeyadan fərdi görünüşə.
            </h2>
          </div>

          <Link className="text-link" to="/studio">
            Studiyanı aç ↗
          </Link>
        </div>

        <div className="journey-grid">
          <article>
            <span className="step-number">01</span>

            <h3>İlhamını seç</h3>

            <p>
              Kataloqdakı dizaynları nəzərdən keçir,
              uyğun rəng və üslubu müəyyən et.
            </p>
          </article>

          <article>
            <span className="step-number">02</span>

            <h3>3D-də sına</h3>

            <p>
              Modeli fırlat, kamuflyajın üç rəngini
              seç və nəticəyə müxtəlif bucaqlardan bax.
            </p>
          </article>

          <article>
            <span className="step-number">03</span>

            <h3>Detalları razılaşdır</h3>

            <p>
              İstədiyin dizaynı brendlə müzakirə et.
              Tətbiq imkanı və qiymət ayrıca təsdiqlənir.
            </p>
          </article>
        </div>
      </section>

      <section className="contact-banner">
        <div>
          <p className="eyebrow">PHNX / LET’S CREATE</p>

          <h2 className="section-title">
            Öz ideyan var?
          </h2>

          <p>
            Rəngləri və istədiyin görünüşü bizimlə paylaş.
          </p>
        </div>

        <a
          className="site-action site-action--gold"
          href="https://www.instagram.com/phnx.forge/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Instagram-da yaz ↗
        </a>
      </section>
    </>
  );
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPage = searchParams.get('page') || '1';

  const requestedPage = /^[1-9]\d*$/.test(rawPage)
    ? Number(rawPage)
    : 1;

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage <= 100000
      ? requestedPage
      : 1;

  const resource = useApi(
    `/api/products?page=${page}&limit=12`,
  );

  const products = resource.data?.data ?? [];
  const pagination = resource.data?.pagination;

  function changePage(nextPage) {
    setSearchParams({
      page: String(nextPage),
    });
  }

  return (
    <section className="site-page">
      <div className="page-intro">
        <p className="eyebrow">PHNX / COLLECTION</p>

        <h1>
          Dizayn <span>kataloqu.</span>
        </h1>

        <p>
          Hazır konseptləri kəşf et.
          Öz görünüşün üçün ilham tap.
        </p>
      </div>

      {resource.status !== 'success' ? (
        <RequestState resource={resource} />
      ) : (
        <>
          <div className="catalog-toolbar">
            <span>{pagination.total} məhsul</span>

            <Link className="text-link" to="/studio">
              Öz dizaynını yarat ↗
            </Link>
          </div>

          {products.length === 0 ? (
            <div className="content-state">
              <h2>Bu səhifədə məhsul yoxdur.</h2>

              {page > 1 && (
                <button
                  type="button"
                  className="site-action site-action--gold"
                  onClick={() => changePage(1)}
                >
                  Birinci səhifəyə qayıt
                </button>
              )}
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                />
              ))}
            </div>
          )}

          {(pagination.totalPages > 1 || page > 1) && (
            <nav
              className="catalog-pagination"
              aria-label="Kataloq səhifələri"
            >
              <button
                type="button"
                disabled={page <= 1}
                className="site-action site-action--outline"
                onClick={() => changePage(page - 1)}
              >
                ← Əvvəlki
              </button>

              <span>
                Səhifə {page}
                {pagination.totalPages > 0 &&
                  ` / ${pagination.totalPages}`}
              </span>

              <button
                type="button"
                disabled={page >= pagination.totalPages}
                className="site-action site-action--outline"
                onClick={() => changePage(page + 1)}
              >
                Növbəti →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export function ProductPage() {
  const { slug } = useParams();

  const resource = useApi(
    `/api/products/${encodeURIComponent(slug)}`,
  );

  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    setSelectedImage(null);
  }, [slug]);

  if (resource.status !== 'success') {
    return (
      <section className="site-page">
        <RequestState resource={resource} />
      </section>
    );
  }

  const product = resource.data.data;

  const images = [
    product.cover_image,
    ...(Array.isArray(product.gallery)
      ? product.gallery
      : []),
  ].filter(
    (image, index, list) =>
      typeof image === 'string' &&
      image.length > 0 &&
      list.indexOf(image) === index,
  );

  const currentImage =
    selectedImage?.slug === slug
      ? selectedImage.src
      : images[0];

  return (
    <section className="site-page">
      <Link className="text-link" to="/catalog">
        ← Kataloqa qayıt
      </Link>

      <div className="product-detail">
        <div>
          <ProductImage
            src={currentImage}
            name={product.name}
            className="product-main-image"
          />

          {images.length > 1 && (
            <div className="product-thumbnails">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={image}
                  aria-label={`Şəkil ${index + 1}`}
                  aria-pressed={currentImage === image}
                  onClick={() => {
                    setSelectedImage({
                      slug,
                      src: image,
                    });
                  }}
                >
                  <ProductImage
                    src={image}
                    name={`${product.name} — ${index + 1}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-detail-copy">
          <p className="eyebrow">
            PHOENIX FORGE / CUSTOM DESIGN
          </p>

          {product.is_demo && (
            <span className="demo-label">
              NÜMUNƏ KONSEPT
            </span>
          )}

          <h1>{product.name}</h1>

          <p className="product-lead">
            {product.short_description}
          </p>

          <p className="product-detail-price">
            {formatPrice(product.price, product.currency)}
          </p>

          <div className="product-description">
            {product.description}
          </div>

          <div className="product-detail-actions">
            <a
              className="site-action site-action--gold"
              href="https://www.instagram.com/phnx.forge/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Bu dizayn barədə yaz ↗
            </a>

            <Link
              className="site-action site-action--outline"
              to="/studio"
            >
              3D studiyanı aç
            </Link>
          </div>

          <p className="product-disclaimer">
            Müraciətdə məhsulun adını qeyd et:
            {' '}
            <strong>{product.name}</strong>.
            Konkret replikaya uyğunluq, işin həcmi və
            yekun qiymət brendlə razılaşdırılır.
          </p>
        </div>
      </div>
    </section>
  );
}

export function StudioPage() {
  return (
    <>
      <section className="studio-intro">
        <div>
          <p className="eyebrow">
            PHNX / INTERACTIVE DESIGN STUDIO
          </p>

          <h1>
            Sənin rəngin.
            <br />
            <span>Sənin xarakterin.</span>
          </h1>
        </div>

        <div className="studio-intro-copy">
          <p>
            Üç rəng seç.
            <br />
            Öz kamuflyajını yarat.
          </p>

          <span className="edition-label">
            GEISSELE MK1 / DESIGN STUDIO
          </span>
        </div>
      </section>

      <ModelCustomizer />

      <section className="studio-explanation">
        <p className="eyebrow">DİZAYN · RƏNG · DETAL</p>

        <h2>Hər detalda sənin seçimin.</h2>

        <p>
          3D görünüş eskizin ilkin təqdimatıdır.
          Ekrandakı rənglər real örtükdən fərqlənə bilər.
          Naxışın tətbiqi və replikaya uyğunluğu
          brendlə ayrıca razılaşdırılır.
        </p>
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <section className="site-page">
      <div className="content-state">
        <p className="eyebrow">404 / PHNX</p>

        <h1>Səhifə tapılmadı.</h1>

        <p>Bu ünvanda səhifə mövcud deyil.</p>

        <Link
          className="site-action site-action--gold"
          to="/"
        >
          Ana səhifəyə qayıt
        </Link>
      </div>
    </section>
  );
}