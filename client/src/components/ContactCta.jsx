import { useId, useState } from 'react';

import '../home-contact.css';

function emptyForm() {
  return {
    name: '',
    email: '',
    phone: '',
    message: '',
    website: '',
  };
}

export default function ContactCta({
  block,
  actions,
}) {
  const id = useId();

  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function change(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function submit(event) {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError('');
    setNotice('');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(form),
      });

      const contentType =
        response.headers.get('content-type');

      if (!contentType?.includes('application/json')) {
        throw new Error(
          'Əlaqə xidməti əlçatan deyil. ' +
          'Instagram-da bizə yaz.',
        );
      }

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body.message || 'Müraciət göndərilmədi.',
        );
      }

      setNotice(body.message);
      setForm(emptyForm());
    } catch (error) {
      setError(
        error.message || 'Müraciət göndərilmədi.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="home-contact"
      aria-label={block.title}
    >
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
          <p className="eyebrow">
            {block.eyebrow}
          </p>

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
          onSubmit={submit}
        >
          <h3>İdeyanı bizə göndər</h3>

          <fieldset disabled={busy}>
            <div className="home-contact-field">
              <label htmlFor={`${id}-name`}>
                Adın
              </label>

              <input
                id={`${id}-name`}
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                value={form.name}
                onChange={(event) => {
                  change('name', event.target.value);
                }}
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-email`}>
                Email
              </label>

              <input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={form.email}
                onChange={(event) => {
                  change('email', event.target.value);
                }}
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-phone`}>
                Telefon{' '}
                <span>(istəyə bağlı)</span>
              </label>

              <input
                id={`${id}-phone`}
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={form.phone}
                onChange={(event) => {
                  change('phone', event.target.value);
                }}
              />
            </div>

            <div className="home-contact-field">
              <label htmlFor={`${id}-message`}>
                İstədiyin dizaynı təsvir et
              </label>

              <textarea
                id={`${id}-message`}
                name="message"
                required
                minLength={10}
                maxLength={4000}
                rows={4}
                value={form.message}
                onChange={(event) => {
                  change('message', event.target.value);
                }}
              />
            </div>

            <div
              className="home-contact-trap"
              aria-hidden="true"
            >
              <label htmlFor={`${id}-website`}>
                Website
              </label>

              <input
                id={`${id}-website`}
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(event) => {
                  change('website', event.target.value);
                }}
              />
            </div>

            <button
              className="site-action site-action--gold"
              type="submit"
            >
              {busy
                ? 'Göndərilir...'
                : 'Müraciət göndər ↗'}
            </button>
          </fieldset>

          <p className="home-contact-privacy">
            Əlaqə məlumatlarından müraciətinə cavab
            vermək üçün istifadə olunur.
          </p>

          {busy && (
            <p
              className="home-contact-status"
              role="status"
            >
              Müraciət göndərilir...
            </p>
          )}

          {notice && (
            <p
              className="home-contact-success"
              role="status"
            >
              {notice}
            </p>
          )}

          {error && (
            <p
              className="home-contact-error"
              role="alert"
            >
              {error}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}