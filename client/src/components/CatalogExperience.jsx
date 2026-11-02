import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router';

import {
  categoryPath,
  useCategories,
} from './CatalogContext.jsx';

import { SiteSocials } from './SiteContent.jsx';

function categoryUrl(category) {
  return `/catalog/category/${encodeURIComponent(category.slug)}`;
}

function useProducts(url) {
  const [attempt, setAttempt] = useState(0);

  const [state, setState] = useState({
    url: '',
    attempt: -1,
    loading: true,
    data: null,
    error: '',
  });

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setState({
        url,
        attempt,
        loading: true,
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
            'Məhsul API-si əlçatan deyil.',
          );
        }

        const body = await response.json();

        if (!response.ok) {
          throw new Error(
            body.message || 'Məhsullar yüklənmədi.',
          );
        }

        if (!controller.signal.aborted) {
          setState({
            url,
            attempt,
            loading: false,
            data: body,
            error: '',
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            url,
            attempt,
            loading: false,
            data: null,
            error: error.message,
          });
        }
      }
    }

    load();

    return () => controller.abort();
  }, [url, attempt]);

  const current =
    state.url === url && state.attempt === attempt
      ? state
      : {
          loading: true,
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
  if (
    price === null ||
    price === undefined ||
    !Number.isFinite(Number(price))
  ) {
    return 'Qiymət sorğu əsasında';
  }

  return new Intl.NumberFormat('az-AZ', {
    style: 'currency',
    currency,
  }).format(Number(price));
}

function ProductCard({ product }) {
  const [failedImage, setFailedImage] = useState(null);

  const showImage =
    Boolean(product.cover_image) &&
    failedImage !== product.cover_image;

  return (
    <Link
      className="phnx-product-card"
      to={`/catalog/${encodeURIComponent(product.slug)}`}
    >
      <div className="phnx-product-media">
        {showImage ? (
          <img
            src={product.cover_image}
            alt={product.name}
            loading="lazy"
            onError={() => {
              setFailedImage(product.cover_image);
            }}
          />
        ) : (
          <div className="phnx-product-placeholder">
            <span>PHOENIX FORGE</span>
            <strong>{product.name}</strong>
            <small>Şəkil əlavə edilməyib</small>
          </div>
        )}

        {product.is_demo && (
          <span className="phnx-product-badge">
            NÜMUNƏ KONSEPT
          </span>
        )}
      </div>

      <div className="phnx-product-copy">
        <p className="phnx-product-category">
          {product.category_name || 'PHOENIX FORGE'}
        </p>

        <h2>{product.name}</h2>

        <p className="phnx-product-description">
          {product.short_description}
        </p>

        <div className="phnx-product-footer">
          <span>
            {formatPrice(
              product.price,
              product.currency,
            )}
          </span>

          <span aria-hidden="true">↗</span>
        </div>
      </div>
    </Link>
  );
}

export function CatalogNavigation() {
  const {
    categories,
    loading,
    error,
    reload,
  } = useCategories();

  const menuRef = useRef(null);

  const { pathname } = useLocation();

  const sorted = [...categories].sort(
    (first, second) =>
      first.sort_order - second.sort_order ||
      first.id - second.id,
  );

  function childrenOf(parentId) {
    return sorted.filter(
      (category) => category.parent_id === parentId,
    );
  }

  function closeMenu() {
    if (menuRef.current) {
      menuRef.current.open = false;
    }
  }

  useEffect(() => {
    closeMenu();
  }, [pathname]);

  useEffect(() => {
    function handlePointer(event) {
      if (!menuRef.current?.contains(event.target)) {
        closeMenu();
      }
    }

    function handleKeyboard(event) {
      if (event.key === 'Escape') {
        closeMenu();
      }
    }

    document.addEventListener(
      'pointerdown',
      handlePointer,
    );

    document.addEventListener(
      'keydown',
      handleKeyboard,
    );

    return () => {
      document.removeEventListener(
        'pointerdown',
        handlePointer,
      );

      document.removeEventListener(
        'keydown',
        handleKeyboard,
      );
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia(
      '(min-width: 901px)',
    );

    function updateGroups() {
      menuRef.current
        ?.querySelectorAll('.phnx-menu-group')
        .forEach((group) => {
          group.open = media.matches;
        });
    }

    updateGroups();

    media.addEventListener('change', updateGroups);

    return () => {
      media.removeEventListener(
        'change',
        updateGroups,
      );
    };
  }, [categories]);

  return (
    <details
      className="phnx-catalog-menu"
      ref={menuRef}
    >
      <summary
        className={
          pathname.startsWith('/catalog')
            ? 'active'
            : ''
        }
      >
        Kataloq
        <span aria-hidden="true">⌄</span>
      </summary>

      <div className="phnx-mega-menu">
        <div className="phnx-mega-heading">
          <div>
            <p>PHOENIX FORGE</p>
            <strong>Öz istiqamətini seç.</strong>
          </div>

          <Link
            to="/catalog"
            onClick={closeMenu}
          >
            Bütün kataloq ↗
          </Link>
        </div>

        {loading ? (
          <p role="status">
            Kateqoriyalar yüklənir...
          </p>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>

            <button
              type="button"
              className="phnx-text-button"
              onClick={reload}
            >
              Yenidən yoxla
            </button>
          </div>
        ) : (
          <div className="phnx-mega-columns">
            {childrenOf(null).map((root) => (
              <section key={root.id}>
                <Link
                  className="phnx-menu-root"
                  to={categoryUrl(root)}
                  onClick={closeMenu}
                >
                  {root.name}
                  <span aria-hidden="true">↗</span>
                </Link>

                {childrenOf(root.id).map((child) => {
                  const grandchildren =
                    childrenOf(child.id);

                  if (grandchildren.length === 0) {
                    return (
                      <Link
                        key={child.id}
                        className="phnx-menu-simple"
                        to={categoryUrl(child)}
                        onClick={closeMenu}
                      >
                        {child.name}
                      </Link>
                    );
                  }

                  return (
                    <details
                      className="phnx-menu-group"
                      key={child.id}
                    >
                      <summary>{child.name}</summary>

                      <div>
                        <Link
                          to={categoryUrl(child)}
                          onClick={closeMenu}
                        >
                          Hamısına bax ↗
                        </Link>

                        {grandchildren.map((leaf) => (
                          <Link
                            key={leaf.id}
                            to={categoryUrl(leaf)}
                            onClick={closeMenu}
                          >
                            {leaf.name}
                          </Link>
                        ))}
                      </div>
                    </details>
                  );
                })}
              </section>
            ))}
          </div>
        )}

        <Link
          className="phnx-mega-studio"
          to="/studio"
          onClick={closeMenu}
        >
          <span>Rəngləri özün seç.</span>
          <strong>3D studiyanı aç ↗</strong>
        </Link>
      </div>
    </details>
  );
}

export function CatalogPage() {
  const { categorySlug } = useParams();

  const {
    categories,
    loading: categoriesLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useCategories();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const rawPage = searchParams.get('page') || '1';

  const requestedPage = /^[1-9]\d*$/.test(rawPage)
    ? Number(rawPage)
    : 1;

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage <= 100000
      ? requestedPage
      : 1;

  const query = new URLSearchParams({
    page: String(page),
    limit: '12',
  });

  if (categorySlug) {
    query.set('category', categorySlug);
  }

  const resource = useProducts(
    `/api/products?${query.toString()}`,
  );

  const selectedCategory = categories.find(
    (category) => category.slug === categorySlug,
  );

  const path = selectedCategory
    ? categoryPath(categories, selectedCategory.id)
    : [];

  const children = categories
    .filter(
      (category) =>
        category.parent_id ===
        (selectedCategory?.id ?? null),
    )
    .sort(
      (first, second) =>
        first.sort_order - second.sort_order ||
        first.id - second.id,
    );

  const products = resource.data?.data ?? [];
  const pagination = resource.data?.pagination;

  const categoryMissing =
    Boolean(categorySlug) &&
    !categoriesLoading &&
    !categoriesError &&
    !selectedCategory;

  function changePage(nextPage) {
    setSearchParams({
      page: String(nextPage),
    });
  }

  const title =
    selectedCategory?.name ||
    resource.data?.category?.name ||
    'Kataloq.';

  return (
    <section className="phnx-catalog-page">
      <nav
        className="phnx-breadcrumbs"
        aria-label="Səhifə yolu"
      >
        <Link to="/">Ana səhifə</Link>
        <span aria-hidden="true">/</span>

        {categorySlug ? (
          <Link to="/catalog">Kataloq</Link>
        ) : (
          <span aria-current="page">Kataloq</span>
        )}

        {path.map((category, index) => (
          <span
            className="phnx-breadcrumb-item"
            key={category.id}
          >
            <span aria-hidden="true">/</span>

            {index === path.length - 1 ? (
              <span aria-current="page">
                {category.name}
              </span>
            ) : (
              <Link to={categoryUrl(category)}>
                {category.name}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <header className="phnx-catalog-intro">
        <p className="phnx-eyebrow">
          PHOENIX FORGE / COLLECTION
        </p>

        <h1>{title}</h1>

        <p className="phnx-intro-description">
          Fərdi dizayn, xarici tüninq və
          xarakterini ifadə edən məhsullar.
        </p>
      </header>

      {categoriesLoading ? (
        <p
          className="phnx-state"
          role="status"
        >
          Kateqoriyalar yüklənir...
        </p>
      ) : categoriesError ? (
        <div
          className="phnx-state"
          role="alert"
        >
          <p>{categoriesError}</p>

          <button
            type="button"
            className="site-action site-action--outline"
            onClick={reloadCategories}
          >
            Yenidən yoxla
          </button>
        </div>
      ) : categoryMissing ? (
        <div className="phnx-state">
          <h2>Kateqoriya tapılmadı.</h2>

          <Link
            className="site-action site-action--outline"
            to="/catalog"
          >
            Kataloqa qayıt
          </Link>
        </div>
      ) : (
        children.length > 0 && (
          <div className="phnx-category-grid">
            {children.map((category, index) => {
              const subcategories = categories
                .filter(
                  (item) =>
                    item.parent_id === category.id,
                )
                .sort(
                  (first, second) =>
                    first.sort_order -
                      second.sort_order ||
                    first.id - second.id,
                );

              return (
                <Link
                  key={category.id}
                  className="phnx-category-card"
                  to={categoryUrl(category)}
                >
                  <div className="phnx-category-top">
                    <span>
                      {String(index + 1).padStart(
                        2,
                        '0',
                      )}
                    </span>

                    <span aria-hidden="true">↗</span>
                  </div>

                  <div>
                    <h2>{category.name}</h2>

                    {subcategories.length > 0 && (
                      <p>
                        {subcategories
                          .map((item) => item.name)
                          .join(' / ')}
                      </p>
                    )}
                  </div>

                  <span className="phnx-category-action">
                    Bölməni kəşf et
                  </span>
                </Link>
              );
            })}
          </div>
        )
      )}

      {!categoryMissing && (
        <>
          <div className="phnx-catalog-toolbar">
            <div>
              <span className="phnx-eyebrow">
                {categorySlug
                  ? 'SEÇİLMİŞ BÖLMƏ'
                  : 'BÜTÜN MƏHSULLAR'}
              </span>

              {!resource.loading &&
                !resource.error && (
                  <p>{pagination?.total ?? 0} məhsul</p>
                )}
            </div>

            <Link
              className="phnx-studio-link"
              to="/studio"
            >
              Öz dizaynını yarat ↗
            </Link>
          </div>

          {resource.loading ? (
            <div
              className="phnx-state"
              role="status"
            >
              Məhsullar yüklənir...
            </div>
          ) : resource.error ? (
            <div
              className="phnx-state"
              role="alert"
            >
              <p>{resource.error}</p>

              <button
                type="button"
                className="site-action site-action--outline"
                onClick={resource.retry}
              >
                Yenidən yoxla
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="phnx-state">
              <p className="phnx-eyebrow">
                PHNX / COMING SOON
              </p>

              <h2>
                Bu bölmədə hələ məhsul yoxdur.
              </h2>

              <p>
                Yeni işlər əlavə olunduqca burada
                görünəcək.
              </p>

              {page > 1 && (
                <button
                  type="button"
                  className="site-action site-action--outline"
                  onClick={() => changePage(1)}
                >
                  Birinci səhifəyə qayıt
                </button>
              )}
            </div>
          ) : (
            <div className="phnx-products-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                />
              ))}
            </div>
          )}

          {pagination &&
            (pagination.totalPages > 1 ||
              page > 1) && (
              <nav
                className="phnx-pagination"
                aria-label="Kataloq səhifələri"
              >
                <button
                  type="button"
                  className="site-action site-action--outline"
                  disabled={page <= 1}
                  onClick={() =>
                    changePage(page - 1)
                  }
                >
                  ← Əvvəlki
                </button>

                <span>
                  {page} /{' '}
                  {Math.max(
                    1,
                    pagination.totalPages,
                  )}
                </span>

                <button
                  type="button"
                  className="site-action site-action--outline"
                  disabled={
                    page >= pagination.totalPages
                  }
                  onClick={() =>
                    changePage(page + 1)
                  }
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

export function AboutPage() {
  return (
    <section className="phnx-information-page">
      <p className="phnx-eyebrow">
        PHOENIX FORGE / HAQQIMIZDA
      </p>

      <h1>
        Görünüşü
        <br />
        sən müəyyən et.
      </h1>

      <p className="phnx-information-lead">
        Airsoft, elektronika və idman əşyaları
        üçün fərdi görünüş. Rəng, naxış və
        xarakterini ifadə edən detallar.
      </p>

      <div className="phnx-about-grid">
        <article>
          <span>01 / PAINTJOB</span>
          <h2>Fərdi rənglər.</h2>
          <p>
            Mono, Combo və Camo istiqamətləri.
            İstədiyin üsluba uyğun dizayn
            konseptlərini kəşf et.
          </p>
        </article>

        <article>
          <span>02 / EXTERNAL TUNING</span>
          <h2>Yeni görünüş.</h2>
          <p>
            CQB, Field və Recon istiqamətləri
            üzrə xarici tüninq seçimləri.
          </p>
        </article>

        <article>
          <span>03 / SHOP</span>
          <h2>Seçilmiş məhsullar.</h2>
          <p>
            Airsoft məhsulları, posterlər və
            3D çap seçimləri bir kataloqda.
          </p>
        </article>
      </div>

      <div className="action-row">
        <Link
          className="site-action site-action--gold"
          to="/catalog"
        >
          Kataloqa bax ↗
        </Link>

        <Link
          className="site-action site-action--outline"
          to="/contact"
        >
          Bizimlə əlaqə saxla
        </Link>
      </div>
    </section>
  );
}

export function ContactPage() {
  return (
    <section className="phnx-information-page">
      <p className="phnx-eyebrow">
        PHOENIX FORGE / ƏLAQƏ
      </p>

      <h1>
        İdeyanı
        <br />
        bizimlə paylaş.
      </h1>

      <p className="phnx-information-lead">
        Bəyəndiyin məhsulun adını və ya
        istədiyin görünüşün təsvirini göndər.
        Detalları, tətbiq imkanını və qiyməti
        birlikdə dəqiqləşdirək.
      </p>

      <div className="phnx-contact-card">
        <p className="phnx-eyebrow">
          SOSİAL ŞƏBƏKƏLƏR
        </p>

        <div className="phnx-contact-socials">
          <SiteSocials />
        </div>
      </div>

      <Link
        className="site-action site-action--outline"
        to="/catalog"
      >
        Kataloqa qayıt ↗
      </Link>
    </section>
  );
}