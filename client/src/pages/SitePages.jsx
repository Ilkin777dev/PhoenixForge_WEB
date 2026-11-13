import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import ModelCustomizer from '../components/ModelCustomizer.jsx';
import { useCategories, categoryPath } from '../components/CatalogContext.jsx';
import { SiteSocials } from '../components/SiteContent.jsx';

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
      setState({ url, attempt, status: 'loading', data: null, error: '' });

      try {
        const response = await fetch(url, { signal: controller.signal });
        const contentType = response.headers.get('content-type');

        if (!contentType?.includes('application/json')) {
          throw new Error('API cavabı alınmadı. Backend-in işlədiyini yoxla.');
        }

        const body = await response.json();

        if (!response.ok) {
          const error = new Error(body.message || 'Məlumat alınmadı.');
          error.status = response.status;
          throw error;
        }

        if (controller.signal.aborted) return;
        setState({ url, attempt, status: 'success', data: body, error: '' });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          url,
          attempt,
          status: error.status === 404 ? 'not-found' : 'error',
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
      : { status: 'loading', data: null, error: '' };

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

  if (typeof src !== 'string' || !src || failedSrc === src) {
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
    <Link className="product-card" to={`/catalog/${product.slug}`}>
      <div className="product-card-media">
        <ProductImage src={product.cover_image} name={product.name} />
        {product.is_demo && (
          <span className="product-image-label">NÜMUNƏ KONSEPT</span>
        )}
      </div>
      <div className="product-card-content">
        <p className="product-card-category">
          {product.category_name || 'PHOENIX FORGE / CUSTOM DESIGN'}
        </p>
        <h2>{product.name}</h2>
        <p className="product-card-description">{product.short_description}</p>
        <div className="product-card-footer">
          <span>{formatPrice(product.price, product.currency)}</span>
          <span className="product-card-arrow" aria-hidden="true">↗</span>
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
        <Link className="site-action site-action--outline" to="/catalog">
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
          <p className="eyebrow">PHNX / LATEST COLLECTION</p>
          <h2 className="section-title">
            Yeni görünüşlər.
            <br />
            Fərqli xarakterlər.
          </h2>
        </div>
        <Link className="site-action site-action--outline" to="/catalog">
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
          <Link className="site-action site-action--gold" to="/studio">
            3D studiyanı aç ↗
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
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
          <p className="eyebrow">PHOENIX FORGE / CUSTOM AIRSOFT</p>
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
            <Link className="site-action site-action--gold" to="/catalog">
              Kataloqa bax ↗
            </Link>
            <Link className="site-action site-action--outline" to="/studio">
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
        <p className="eyebrow">PHOENIX FORGE / OUR APPROACH</p>
        <h2 className="section-title">Görünüşü sən müəyyən et.</h2>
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
            <h2 className="section-title">İdeyadan fərdi görünüşə.</h2>
          </div>
          <Link className="text-link" to="/studio">Studiyanı aç ↗</Link>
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
          <h2 className="section-title">Öz ideyan var?</h2>
          <p>Rəngləri və istədiyin görünüşü bizimlə paylaş.</p>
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
  const { categorySlug } = useParams();
  const categoryResource = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawPage = searchParams.get('page') || '1';
  const requested = /^[1-9]\d*$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(requested) && requested <= 100000 ? requested : 1;
  const query = new URLSearchParams({ page: String(page), limit: '12' });
  if (categorySlug) query.set('category', categorySlug);
  const resource = useApi(`/api/products?${query}`);
  const selected = categoryResource.categories.find(category => category.slug === categorySlug);
  const path = selected ? categoryPath(categoryResource.categories, selected.id) : [];
  const children = categoryResource.categories.filter(category => category.parent_id === (selected?.id ?? null));
  const products = resource.data?.data ?? [];
  const pagination = resource.data?.pagination;
  const changePage = next => setSearchParams({ page: String(next) });

  return (
    <section className="site-page">
      <nav className="catalog-breadcrumbs" aria-label="Səhifə yolu">
        <Link to="/">Ana səhifə</Link><span>/</span>
        {categorySlug ? <Link to="/catalog">Kataloq</Link> : <span aria-current="page">Kataloq</span>}
        {path.map((category, index) => (
          <span className="breadcrumb-item" key={category.id}>
            <span>/</span>
            {index === path.length - 1
              ? <span aria-current="page">{category.name}</span>
              : <Link to={`/catalog/category/${category.slug}`}>{category.name}</Link>}
          </span>
        ))}
      </nav>
      <div className="page-intro">
        <p className="eyebrow">PHNX / COLLECTION</p>
        <h1>{selected?.name || resource.data?.category?.name || (categorySlug ? 'Kataloq bölməsi.' : 'Kataloq.')}</h1>
        <p>Fərdi dizaynları, xarici tüninq və məhsulları kəşf et.</p>
      </div>

      {categoryResource.loading ? (
        <p role="status">Kateqoriyalar yüklənir...</p>
      ) : categoryResource.error ? (
        <div className="content-state" role="alert">
          <p>{categoryResource.error}</p>
          <button className="site-action site-action--outline" onClick={categoryResource.reload}>
            Yenidən yoxla
          </button>
        </div>
      ) : (!categorySlug || selected) && children.length > 0 && (
        <div className="catalog-category-grid">
          {children.map((category, index) => (
            <Link className="catalog-category-card" key={category.id} to={`/catalog/category/${category.slug}`}>
              <span className="eyebrow">PHNX / {String(index + 1).padStart(2, '0')}</span>
              <h2>{category.name}</h2>
              <span>Bölməni aç ↗</span>
            </Link>
          ))}
        </div>
      )}

      {resource.status !== 'success' ? <RequestState resource={resource} /> : (
        <>
          <div className="catalog-toolbar">
            <span>{pagination.total} məhsul</span>
            <Link className="text-link" to="/studio">Öz dizaynını yarat ↗</Link>
          </div>
          {products.length === 0 ? (
            <div className="content-state">
              <h2>Bu bölmədə hələ məhsul yoxdur.</h2>
              {page > 1 && (
                <button className="site-action site-action--gold" onClick={() => changePage(1)}>
                  Birinci səhifəyə qayıt
                </button>
              )}
            </div>
          ) : (
            <div className="product-grid">
              {products.map(product => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
          {(pagination.totalPages > 1 || page > 1) && (
            <nav className="catalog-pagination" aria-label="Kataloq səhifələri">
              <button className="site-action site-action--outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>
                ← Əvvəlki
              </button>
              <span>Səhifə {page} / {Math.max(1, pagination.totalPages)}</span>
              <button className="site-action site-action--outline" disabled={page >= pagination.totalPages} onClick={() => changePage(page + 1)}>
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
  const resource = useApi(`/api/products/${encodeURIComponent(slug)}`);
  const [selectedImage, setSelectedImage] = useState(null);
  const photoDialogRef = useRef(null);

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
    ...(Array.isArray(product.gallery) ? product.gallery : []),
  ].filter(
    (image, index, list) =>
      typeof image === 'string' &&
      image.length > 0 &&
      list.indexOf(image) === index,
  );

  const currentImage =
    selectedImage?.slug === slug ? selectedImage.src : images[0];

  return (
    <section className="site-page">
      <nav className="catalog-breadcrumbs" aria-label="Səhifə yolu">
        <Link to="/catalog">Kataloq</Link>
        {(product.category_path || []).map(category => (
          <span className="breadcrumb-item" key={category.id}>
            <span>/</span>
            <Link to={`/catalog/category/${category.slug}`}>{category.name}</Link>
          </span>
        ))}
        <span>/</span><span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-detail">
        <div>
          {currentImage ? (
            <>
              <button
                type="button"
                className="product-zoom-trigger"
                aria-label="Şəkli böyüt"
                aria-haspopup="dialog"
                onClick={() => photoDialogRef.current?.showModal()}
              >
                <ProductImage
                  src={currentImage}
                  name={product.name}
                  className="product-main-image"
                />
              </button>

              <dialog
                key={currentImage}
                ref={photoDialogRef}
                className="product-photo-dialog"
                aria-label={`${product.name} — böyüdülmüş şəkil`}
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    event.currentTarget.close();
                  }
                }}
              >
                <button
                  type="button"
                  className="product-photo-close"
                  aria-label="Bağla"
                  onClick={() => photoDialogRef.current?.close()}
                >
                  ×
                </button>
                <img src={currentImage} alt={product.name} />
              </dialog>
            </>
          ) : (
            <ProductImage name={product.name} className="product-main-image" />
          )}

          {images.length > 1 && (
            <div className="product-thumbnails">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={image}
                  aria-label={`Şəkil ${index + 1}`}
                  aria-pressed={currentImage === image}
                  onClick={() => setSelectedImage({ slug, src: image })}
                >
                  <ProductImage src={image} name={`${product.name} — ${index + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-detail-copy">
          <p className="eyebrow">
            {product.category_name || 'PHOENIX FORGE / CUSTOM DESIGN'}
          </p>
          {product.is_demo && <span className="demo-label">NÜMUNƏ KONSEPT</span>}
          <h1>{product.name}</h1>
          <p className="product-lead">{product.short_description}</p>
          <p className="product-detail-price">{formatPrice(product.price, product.currency)}</p>
          <div className="product-description">{product.description}</div>
          <div className="product-detail-actions">
            <a
              className="site-action site-action--gold"
              href="https://www.instagram.com/phnx.forge/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Bu dizayn barədə yaz ↗
            </a>
            <Link className="site-action site-action--outline" to="/studio">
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
          <p className="eyebrow">PHNX / INTERACTIVE DESIGN STUDIO</p>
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
          <span className="edition-label">GEISSELE MK1 / DESIGN STUDIO</span>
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
        <Link className="site-action site-action--gold" to="/">
          Ana səhifəyə qayıt
        </Link>
      </div>
    </section>
  );
}

export function AboutPage() {
  return (
    <section className="site-page information-page">
      <p className="eyebrow">PHOENIX FORGE / HAQQIMIZDA</p>
      <h1>Görünüşü sən müəyyən et.</h1>
      <p>PHOENIX FORGE fərdi dizayn və görünüş üzərində işləyən brenddir. Airsoft, elektronika və idman əşyaları üçün rəng və naxış ideyalarını kəşf et.</p>
      <div className="journey-grid">
        <article><h2>PAINTJOB</h2><p>Mono, Combo və Camo. Sənin üslubuna uyğun rənglər və fərdi görünüş.</p></article>
        <article><h2>EXTERNAL TUNING</h2><p>CQB, Field və Recon istiqamətləri üzrə xarici tüninq seçimləri.</p></article>
        <article><h2>SHOP</h2><p>Airsoft, poster və 3D çap məhsulları.</p></article>
      </div>
      <p>İşin tətbiq imkanı, detalları və yekun qiyməti brendlə ayrıca razılaşdırılır.</p>
      <div className="action-row">
        <Link className="site-action site-action--gold" to="/catalog">Kataloqa bax ↗</Link>
        <Link className="site-action site-action--outline" to="/studio">Öz dizaynını yarat</Link>
      </div>
    </section>
  );
}

export function ContactPage() {
  return (
    <section className="site-page information-page">
      <p className="eyebrow">PHOENIX FORGE / ƏLAQƏ</p>
      <h1>İdeyanı bizimlə paylaş.</h1>
      <p>Bəyəndiyin məhsulun adını və ya istədiyin dizaynın təsvirini göndər. Tətbiq imkanını, müddəti və qiyməti birlikdə dəqiqləşdirək.</p>
      <div className="contact-links"><SiteSocials /></div>
      <div className="action-row">
        <Link className="site-action site-action--outline" to="/catalog">Kataloqa qayıt</Link>
      </div>
    </section>
  );
}