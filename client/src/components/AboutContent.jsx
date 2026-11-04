import { ContentLink } from './SiteContent.jsx';
import PartnersSection from './PartnersSection.jsx';

import '../about-page.css';

const paragraphs = (text) =>
  (text || '').split(/\n\s*\n/).filter(Boolean);

function Buttons({ block }) {
  const buttons = [
    ['buttonText', 'buttonUrl'],
    ['secondText', 'secondUrl'],
    ['thirdText', 'thirdUrl'],
  ];

  return (
    <div className="phnx-about-actions">
      {buttons.map(([textKey, urlKey], index) =>
        block[textKey] && block[urlKey] ? (
          <ContentLink
            key={textKey}
            className={
              `site-action site-action--${
                index === 0 ? 'gold' : 'outline'
              }`
            }
            url={block[urlKey]}
          >
            {block[textKey]}
          </ContentLink>
        ) : null,
      )}
    </div>
  );
}

function Heading({ block }) {
  return (
    <div className="phnx-about-section-heading">
      <p className="phnx-about-eyebrow">
        {block.eyebrow}
      </p>

      <h2>{block.title}</h2>
    </div>
  );
}

function Photo({ block, hero = false }) {
  if (!block.image) return null;

  return (
    <figure
      className={
        hero
          ? 'phnx-about-hero-photo'
          : 'phnx-about-detail-photo'
      }
    >
      <img
        src={block.image}
        alt={block.imageAlt || ''}
        loading={hero ? 'eager' : 'lazy'}
      />

      {block.caption && (
        <figcaption>{block.caption}</figcaption>
      )}
    </figure>
  );
}

function Section({ block, editing }) {
  const items = block.items || [];

  if (block.id === 'about-hero') {
    return (
      <section className="phnx-about-hero">
        <div className="phnx-about-hero-copy">
          <p className="phnx-about-eyebrow">
            {block.eyebrow}
          </p>

          <h1>
            {block.title.split('\n').map((line, index) => (
              <span
                key={index}
                className={
                  index % 2
                    ? 'phnx-about-title-accent'
                    : 'phnx-about-title-line'
                }
              >
                {line}
              </span>
            ))}
          </h1>

          {paragraphs(block.text).map((text, index) => (
            <p
              key={index}
              className={index === 0 ? 'phnx-about-lead' : ''}
            >
              {text}
            </p>
          ))}

          <Buttons block={block} />

          {Boolean(block.tags?.length) && (
            <div className="phnx-about-tags">
              {block.tags.map((tag, index) => (
                <span key={index}>{tag}</span>
              ))}
            </div>
          )}
        </div>

        <Photo block={block} hero />
      </section>
    );
  }

  if (block.id === 'about-partners') {
    return (
      <PartnersSection
        block={block}
        editing={editing}
      />
    );
  }

  if (block.id === 'about-process') {
    return (
      <section className="phnx-about-process">
        <Photo block={block} />

        <div className="phnx-about-process-copy">
          <p className="phnx-about-eyebrow">
            {block.eyebrow}
          </p>

          <h2>{block.title}</h2>

          {paragraphs(block.text).map((text, index) => (
            <p key={index}>{text}</p>
          ))}

          <ol className="phnx-about-steps">
            {items.map((item, index) => (
              <li key={index}>
                <span>
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  if (block.id === 'about-cta') {
    return (
      <section className="phnx-about-cta">
        <div>
          <p className="phnx-about-eyebrow">
            {block.eyebrow}
          </p>

          <h2>{block.title}</h2>
          <p>{block.text}</p>
        </div>

        <Buttons block={block} />
      </section>
    );
  }

  return (
    <section className="phnx-about-section">
      <Heading block={block} />

      {block.id === 'about-directions' ? (
        <div className="phnx-about-directions">
          {items.map((item, index) => (
            <article key={index}>
              <span className="phnx-about-number">
                {String(index + 1).padStart(2, '0')}
              </span>

              <h3>{item.title}</h3>
              <p>{item.text}</p>

              {item.url && (
                <ContentLink url={item.url}>
                  {block.buttonText || 'Bölməyə bax ↗'}
                </ContentLink>
              )}
            </article>
          ))}
        </div>
      ) : block.id === 'about-advantages' ? (
        <div className="phnx-about-advantages">
          {items.map((item, index) => (
            <article key={index}>
              <span className="phnx-about-number">
                {String(index + 1).padStart(2, '0')}
              </span>

              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="phnx-about-story">
          {paragraphs(block.text).map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
      )}
    </section>
  );
}

export default function AboutContent({
  document,
  editing = false,
  selectedId,
  onSelect,
}) {
  return (
    <div className="phnx-about-page phnx-about-managed">
      {!editing && (
        <nav
          className="phnx-about-breadcrumbs"
          aria-label="Səhifə yolu"
        >
          <ContentLink url="/">Ana səhifə</ContentLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Haqqımızda</span>
        </nav>
      )}

      {document.blocks.map((block) => {
        if (!editing && !block.visible) return null;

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
                    onSelect?.(block.id);
                  }
                : undefined
            }
          >
            {editing && (
              <div className="editor-block-label">
                {block.title || block.id}
                {!block.visible && ' / GİZLİ'}
              </div>
            )}

            <Section block={block} editing={editing} />
          </div>
        );
      })}
    </div>
  );
}