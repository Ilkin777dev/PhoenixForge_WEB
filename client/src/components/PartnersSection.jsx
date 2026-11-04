import { useId, useState } from 'react';

import { ContentLink } from './SiteContent.jsx';

import '../partners.css';

export default function PartnersSection({
  block,
  editing = false,
}) {
  const [paused, setPaused] = useState(false);
  const titleId = useId();

  const partners = block?.items || [];

  const items = partners.length
    ? partners
    : Array.from({ length: 6 }, (_, index) => ({
        title: `LOQO ${String(index + 1).padStart(2, '0')}`,
        image: '',
        url: '',
      }));

  return (
    <section
      className="phnx-partners"
      aria-labelledby={titleId}
      data-paused={paused || editing}
    >
      <div className="phnx-partners-heading">
        <div>
          <p className="phnx-about-eyebrow">
            {block?.eyebrow || 'PHNX / PARTNYORLAR'}
          </p>

          <h2 id={titleId}>
            {block?.title || 'Partnyorlarımız.'}
          </h2>
        </div>

        {!editing && (
          <button
            type="button"
            className="phnx-partners-toggle"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
          >
            {paused
              ? 'Hərəkəti davam etdir'
              : 'Hərəkəti dayandır'}
          </button>
        )}
      </div>

      {block?.text && (
        <p className="phnx-partners-note">
          {block.text}
        </p>
      )}

      <div
        className="phnx-partners-window"
        tabIndex={editing ? -1 : 0}
        role="region"
        aria-label="Partnyor loqoları"
      >
        <div className="phnx-partners-track">
          {[false, true].map((duplicate) => (
            <ul
              className="phnx-partners-group"
              key={String(duplicate)}
              aria-hidden={duplicate ? true : undefined}
              inert={duplicate || editing ? true : undefined}
            >
              {items.map((item, index) => {
                const content = item.image ? (
                  <img
                    src={item.image}
                    alt={duplicate ? '' : item.title}
                    loading="lazy"
                  />
                ) : (
                  <span>{item.title}</span>
                );

                return (
                  <li key={index}>
                    {item.url && !duplicate && !editing ? (
                      <ContentLink
                        className="phnx-partner-card"
                        url={item.url}
                      >
                        {content}
                      </ContentLink>
                    ) : (
                      <div className="phnx-partner-card">
                        {content}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}