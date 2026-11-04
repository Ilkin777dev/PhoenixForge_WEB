import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import { Link } from 'react-router';

import ContactCta from './ContactCta.jsx';

import '../site-editor.css';
import '../home-about.css';

const SiteContext = createContext(null);

function safeHref(value) {
  if (typeof value !== 'string') return '#';

  if (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\\\') &&
    !/\s/.test(value)
  ) {
    return value;
  }

  try {
    const url = new URL(value);

    if (
      ['https:', 'mailto:', 'tel:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    ) {
      return value;
    }
  } catch {
    return '#';
  }

  return '#';
}

export function ContentLink({
  url,
  children,
  className = '',
}) {
  const href = safeHref(url);

  if (href.startsWith('/')) {
    return (
      <Link className={className} to={href}>
        {children}
      </Link>
    );
  }

  const external = href.startsWith('https:');

  return (
    <a
      className={className}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      {children}
    </a>
  );
}

export function SiteProvider({ children }) {
  const [state, setState] = useState({
    document: null,
    error: '',
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/site', {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Səhifə məlumatları alınmadı.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setState({
            document: result.document,
            error: '',
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            document: null,
            error: error.message,
          });
        }
      }
    }

    load();

    return () => controller.abort();
  }, [attempt]);

  return (
    <SiteContext.Provider
      value={{
        ...state,

        retry() {
          setState({
            document: null,
            error: '',
          });

          setAttempt((previous) => previous + 1);
        },
      }}
    >
      {children}
    </SiteContext.Provider>
  );
}

export function SiteSocials({
  socials,
  renderLabel,
  className = '',
}) {
  const site = useContext(SiteContext);

  const links =
    socials ?? site?.document?.socials ?? [];

  return (
    <>
      {links.map((social, index) => (
        <ContentLink
          key={`${social.label}-${index}`}
          className={className}
          url={social.url}
        >
          {renderLabel
            ? renderLabel(social)
            : `${social.label} ↗`}
        </ContentLink>
      ))}
    </>
  );
}

function ProductsBlock({ limit }) {
  const [state, setState] = useState({
    products: [],
    loading: true,
    error: '',
  });

  useEffect(() => {
    const controller = new AbortController();

    setState({
      products: [],
      loading: true,
      error: '',
    });

    async function load() {
      try {
        const response = await fetch(
          `/api/products?page=1&limit=${limit}`,
          {
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error('Məhsullar yüklənmədi.');
        }

        const result = await response.json();

        if (!controller.signal.aborted) {
          setState({
            products: result.data,
            loading: false,
            error: '',
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            products: [],
            loading: false,
            error: error.message,
          });
        }
      }
    }

    load();

    return () => controller.abort();
  }, [limit]);

  if (state.loading) {
    return (
      <p role="status">
        Məhsullar yüklənir...
      </p>
    );
  }

  if (state.error) {
    return <p role="alert">{state.error}</p>;
  }

  if (!state.products.length) {
    return <p>Hələ dərc edilmiş məhsul yoxdur.</p>;
  }

  return (
    <div className="product-grid">
      {state.products.map((product) => (
        <Link
          className="product-card"
          key={product.id}
          to={`/catalog/${product.slug}`}
        >
          <div className="product-card-media">
            {product.cover_image ? (
              <img
                className="product-image"
                src={product.cover_image}
                alt={product.name}
                loading="lazy"
              />
            ) : (
              <div className="product-placeholder">
                <span>PHNX / DESIGN CONCEPT</span>

                <strong>{product.name}</strong>

                <small>Şəkil əlavə edilməyib</small>
              </div>
            )}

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
                {product.price === null
                  ? 'Qiymət sorğu əsasında'
                  : new Intl.NumberFormat('az-AZ', {
                      style: 'currency',
                      currency: product.currency,
                    }).format(Number(product.price))}
              </span>

              <span aria-hidden="true">↗</span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Buttons({ block }) {
  return (
    <div className="action-row builder-buttons">
      {block.buttonText && block.buttonUrl && (
        <ContentLink
          className="site-action site-action--gold"
          url={block.buttonUrl}
        >
          {block.buttonText}
        </ContentLink>
      )}

      {block.secondText && block.secondUrl && (
        <ContentLink
          className="site-action site-action--outline"
          url={block.secondUrl}
        >
          {block.secondText}
        </ContentLink>
      )}
    </div>
  );
}

function AboutBlock({ block }) {
  return (
    <section
      className="home-about"
      aria-label={block.title || 'Haqqımızda'}
    >
      {block.image && (
        <img
          className="home-about-image"
          src={block.image}
          alt=""
          loading="lazy"
        />
      )}

      <div className="home-about-content">
        <p className="eyebrow">
          {block.eyebrow}
        </p>

        <h2 className="home-about-title builder-text">
          {block.title}
        </h2>

        <p className="home-about-description builder-text">
          {block.text}
        </p>

        <Buttons block={block} />
      </div>
    </section>
  );
}

function BlockContent({ block }) {
  if (
    block.type === 'banner' &&
    block.id === 'contact'
  ) {
    return (
      <ContactCta
        block={block}
        actions={<Buttons block={block} />}
      />
    );
  }

  if (
    block.type === 'text' &&
    block.id === 'about'
  ) {
    return <AboutBlock block={block} />;
  }

  if (block.type === 'hero') {
    return (
      <section className="builder-hero">
        {block.image && (
          <img
            className="builder-hero-image"
            src={block.image}
            alt=""
          />
        )}

        <div className="builder-hero-shade" />

        <div className="builder-hero-content">
          <p className="eyebrow">
            {block.eyebrow}
          </p>

          <h1>
            {block.title.split('\n').map((line, index) => (
              <span key={index}>
                {line}
              </span>
            ))}
          </h1>

          <p className="hero-description">
            {block.text}
          </p>

          <Buttons block={block} />
        </div>
      </section>
    );
  }

  return (
    <section
      className={
        block.type === 'banner'
          ? 'builder-section builder-banner'
          : 'builder-section'
      }
    >
      <div className="builder-heading">
        <p className="eyebrow">
          {block.eyebrow}
        </p>

        <h2 className="section-title builder-text">
          {block.title}
        </h2>

        {block.text && (
          <p className="section-description builder-text">
            {block.text}
          </p>
        )}

        <Buttons block={block} />
      </div>

      {block.type === 'text' && block.image && (
        <img
          className="builder-content-image"
          src={block.image}
          alt={block.title}
          loading="lazy"
        />
      )}

      {block.type === 'products' && (
        <ProductsBlock limit={block.limit} />
      )}

      {block.type === 'steps' && (
        <div className="journey-grid">
          {block.items.map((item, index) => (
            <article key={index}>
              <span className="step-number">
                {String(index + 1).padStart(2, '0')}
              </span>

              <h3>{item.title}</h3>

              <p>{item.text}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function SiteRenderer({
  document,
  editing = false,
  selectedId,
  onSelect,
}) {
  return (
    <>
      {document.blocks.map((block) => {
        if (!editing && !block.visible) {
          return null;
        }

        return (
          <div
            key={block.id}
            className={
              editing
                ? `editor-block ${
                    selectedId === block.id
                      ? 'editor-block--selected'
                      : ''
                  } ${
                    !block.visible
                      ? 'editor-block--hidden'
                      : ''
                  }`
                : ''
            }
            onClickCapture={
              editing
                ? (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onSelect(block.id);
                  }
                : undefined
            }
          >
            {editing && (
              <div className="editor-block-label">
                {block.type}
                {!block.visible && ' / GİZLİ'}
              </div>
            )}

            <BlockContent block={block} />
          </div>
        );
      })}
    </>
  );
}

export function ManagedHomePage() {
  const site = useContext(SiteContext);

  if (site.error) {
    return (
      <section className="content-state">
        <p role="alert">{site.error}</p>

        <button
          type="button"
          className="site-action site-action--gold"
          onClick={site.retry}
        >
          Yenidən yoxla
        </button>
      </section>
    );
  }

  if (!site.document) {
    return (
      <div
        className="content-state"
        role="status"
      >
        Səhifə yüklənir...
      </div>
    );
  }

  return <SiteRenderer document={site.document} />;
}