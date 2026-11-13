import { useId } from 'react';

import { ContentLink } from './SiteContent.jsx';

import '../partners.css';

export default function PartnersSection({ block }) {
  const titleId = useId();
  const partners = block?.items ?? [];

  return (
    <section className="phnx-partners" aria-labelledby={titleId}>
      <div className="phnx-partners-heading">
        <div>
          <p className="phnx-about-eyebrow">
            {block?.eyebrow || 'PHOENIX FORGE / PARTNYORLAR'}
          </p>

          <h2 id={titleId}>
            {block?.title || 'Partnyorlarımız.'}
          </h2>
        </div>
      </div>

      {block?.text && (
        <p className="phnx-partners-note">{block.text}</p>
      )}

      {partners.length > 0 && (
        <ul className="phnx-partners-grid">
          {partners.map((partner, index) => {
            const content = partner.image ? (
              <img
                src={partner.image}
                alt={partner.title}
                loading="lazy"
              />
            ) : (
              <span>{partner.title}</span>
            );

            return (
              <li key={index}>
                {partner.url ? (
                  <ContentLink
                    className="phnx-partner-card"
                    url={partner.url}
                  >
                    {content}
                  </ContentLink>
                ) : (
                  <div className="phnx-partner-card">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}