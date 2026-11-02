import { useId } from 'react';
import '../home-contact.css';

export default function ContactCta({ block, actions }) {
  const id = useId();

  return (
    <section className="home-contact" aria-label={block.title}>
      {block.image && (
        <img
          className="home-contact-image"
          src={block.image}
          alt=""
          loading="lazy"
        />
      )}

      <div className="home-contact-layout">
        <div className="home-contact-copy">
          <p className="eyebrow">{block.eyebrow}</p>

          <h2 className="home-contact-title builder-text">
            {block.title}
          </h2>

          <p className="home-contact-description builder-text">
            {block.text}
          </p>

          {actions}
        </div>

        <form
          className="home-contact-form"
          onSubmit={(event) => event.preventDefault()}
        >
          <h3>İdeyanı bizə göndər</h3>

          <p
            className="home-contact-status"
            role="note"
            style={{ margin: '0 0 20px' }}
          >
            Əlaqə forması tezliklə aktiv olacaq. Hazırda Instagram
            vasitəsilə bizə yaza bilərsən.
          </p>

          <fieldset disabled>
            <div className="home-contact-field">
              <label htmlFor={`${id}-name`}>Adın</label>

              <input
                id={`${id}-name`}
                name="name"
                autoComplete="name"
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-email`}>Email</label>

              <input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-phone`}>
                Telefon <span>(istəyə bağlı)</span>
              </label>

              <input
                id={`${id}-phone`}
                name="phone"
                type="tel"
                autoComplete="tel"
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-message`}>
                İstədiyin dizaynı təsvir et
              </label>

              <textarea
                id={`${id}-message`}
                name="message"
                rows={4}
              />
            </div>

            <button
              className="site-action site-action--gold"
              type="button"
              disabled
            >
              Forma tezliklə aktiv olacaq
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}