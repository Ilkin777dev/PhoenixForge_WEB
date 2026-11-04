import { useEffect, useState } from 'react';
import { Link } from 'react-router';

const emptyForm = () => ({
  title: '',
  description: '',
  images: [],
  is_published: false,
  sort_order: 0,
});

async function api(
  path,
  { method = 'GET', body, signal } = {},
) {
  const headers = {};
  const multipart = body instanceof FormData;

  if (method !== 'GET') {
    const response = await fetch('/api/admin/csrf', {
      credentials: 'same-origin',
      cache: 'no-store',
    });

    const csrf = await response.json();

    if (!response.ok) {
      throw Object.assign(
        new Error(csrf.message || 'Sessiyanı yenilə.'),
        { status: response.status },
      );
    }

    headers['X-CSRF-Token'] = csrf.csrfToken;
  }

  if (body !== undefined && !multipart) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`/api/admin${path}`, {
    method,
    headers,
    signal,
    credentials: 'same-origin',
    cache: 'no-store',

    body: body === undefined
      ? undefined
      : multipart
        ? body
        : JSON.stringify(body),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('API cavabı düzgün deyil.');
  }

  if (!response.ok) {
    throw Object.assign(
      new Error(
        result.message || 'Sorğu yerinə yetirilmədi.',
      ),
      { status: response.status },
    );
  }

  return result;
}

export default function CompletedWorksAdminPage() {
  const [works, setWorks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [unauthorized, setUnauthorized] = useState(false);

  function report(requestError) {
    setError(requestError.message);

    if (requestError.status === 401) {
      setUnauthorized(true);
    }
  }

  async function load() {
    const result = await api('/completed-works');
    setWorks(result.data);
  }

  useEffect(() => {
    const controller = new AbortController();

    api('/completed-works', {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setWorks(result.data);
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          report(requestError);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  function reset() {
    setEditingId(null);
    setForm(emptyForm());
  }

  function change(patch) {
    setForm((previous) => ({
      ...previous,
      ...patch,
    }));
  }

  async function upload(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';

    if (!files.length) return;

    setError('');
    setMessage('');

    if (files.length + form.images.length > 10) {
      setError('Maksimum 10 şəkil əlavə et.');
      return;
    }

    if (
      files.some((file) =>
        file.size > 2 * 1024 * 1024 ||
        ![
          'image/jpeg',
          'image/png',
          'image/webp',
        ].includes(file.type),
      )
    ) {
      setError(
        'Hər şəkil JPG, PNG və ya WebP, ' +
        'maksimum 2 MB olmalıdır.',
      );
      return;
    }

    setBusy(true);

    try {
      for (const file of files) {
        const data = new FormData();
        data.append('image', file);

        const result = await api('/uploads', {
          method: 'POST',
          body: data,
        });

        setForm((previous) => ({
          ...previous,
          images: [...previous.images, result.url],
        }));
      }

      setMessage(
        'Şəkillər yükləndi. İşi yadda saxla.',
      );
    } catch (requestError) {
      report(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();

    setError('');
    setMessage('');

    if (!form.title.trim() || !form.images.length) {
      setError('Ad və ən azı bir şəkil əlavə et.');
      return;
    }

    setBusy(true);

    try {
      const path = editingId === null
        ? '/completed-works'
        : `/completed-works/${editingId}`;

      await api(path, {
        method: editingId === null ? 'POST' : 'PUT',
        body: form,
      });

      reset();

      setMessage(
        'İş saxlanıldı. Dərc edilmiş işlər saytda görünür.',
      );

      await load();
    } catch (requestError) {
      report(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function remove(work) {
    if (!window.confirm(`“${work.title}” silinsin?`)) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await api(`/completed-works/${work.id}`, {
        method: 'DELETE',
      });

      if (editingId === work.id) {
        reset();
      }

      setMessage('İş silindi.');
      await load();
    } catch (requestError) {
      report(requestError);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="admin-shell">
        <p role="status">İşlər yüklənir...</p>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="admin-shell">
        <p role="alert">
          Administrator girişi tələb olunur.
        </p>

        <Link to="/admin">Girişə keç ↗</Link>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header>
        <p className="eyebrow">PHNX / PORTFOLİO</p>

        <h1>Təhvil verilmiş işlər</h1>

        <Link
          to="/completed-works"
          target="_blank"
          rel="noopener noreferrer"
        >
          Səhifəyə bax ↗
        </Link>
      </header>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="admin-notice" role="status">
          {message}
        </p>
      )}

      <form
        className="admin-card"
        onSubmit={save}
        style={{ marginTop: 24 }}
      >
        <fieldset
          disabled={busy}
          style={{
            border: 0,
            padding: 0,
            minWidth: 0,
          }}
        >
          <h2>
            {editingId === null
              ? 'Yeni iş'
              : 'İşi redaktə et'}
          </h2>

          <label className="editor-field">
            <span>İşin adı</span>

            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(event) =>
                change({ title: event.target.value })
              }
            />
          </label>

          <label className="editor-field">
            <span>Təsvir</span>

            <textarea
              rows={5}
              maxLength={2000}
              value={form.description}
              onChange={(event) =>
                change({ description: event.target.value })
              }
            />
          </label>

          <label className="editor-field">
            <span>
              Sıralama — kiçik rəqəm əvvəl göstərilir
            </span>

            <input
              type="number"
              required
              min="0"
              max="10000"
              step="1"
              value={form.sort_order}
              onChange={(event) =>
                change({
                  sort_order: event.target.value === ''
                    ? ''
                    : Number(event.target.value),
                })
              }
            />
          </label>

          <label
            style={{
              display: 'block',
              margin: '20px 0',
            }}
          >
            <input
              type="checkbox"
              checked={form.is_published}
              onChange={(event) =>
                change({
                  is_published: event.target.checked,
                })
              }
            />
            {' '}Saytda dərc et
          </label>

          <label className="editor-field">
            <span>
              Fotolar — maksimum 10, hər biri 2 MB
            </span>

            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={upload}
              disabled={busy || form.images.length >= 10}
            />
          </label>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              margin: '20px 0',
            }}
          >
            {form.images.map((image, index) => (
              <div
                key={image}
                style={{ width: 160 }}
              >
                <img
                  src={image}
                  alt={`Foto ${index + 1}`}
                  style={{
                    width: 160,
                    height: 110,
                    objectFit: 'contain',
                    background: '#0c0d0a',
                  }}
                />

                <p>
                  {index === 0
                    ? 'Əsas foto'
                    : `Foto ${index + 1}`}
                </p>

                <button
                  type="button"
                  disabled={index === 0}
                  aria-label="Fotonu əvvələ çək"
                  onClick={() =>
                    setForm((previous) => {
                      const images = [...previous.images];

                      [images[index - 1], images[index]] = [
                        images[index],
                        images[index - 1],
                      ];

                      return { ...previous, images };
                    })
                  }
                >
                  ←
                </button>

                {' '}

                <button
                  type="button"
                  onClick={() =>
                    change({
                      images: form.images.filter(
                        (_, i) => i !== index,
                      ),
                    })
                  }
                >
                  Sil
                </button>
              </div>
            ))}
          </div>

          <div className="action-row">
            <button
              type="submit"
              className="site-action site-action--gold"
            >
              {busy ? 'Gözlə...' : 'Yadda saxla'}
            </button>

            <button
              type="button"
              className="site-action site-action--outline"
              onClick={reset}
            >
              Yeni iş / Təmizlə
            </button>
          </div>
        </fieldset>
      </form>

      <section style={{ marginTop: 32 }}>
        <h2>
          Əlavə edilmiş işlər ({works.length})
        </h2>

        {!works.length && (
          <p>Hələ iş əlavə edilməyib.</p>
        )}

        {works.map((work) => (
          <article
            key={work.id}
            className="admin-card"
            style={{ marginTop: 16 }}
          >
            <img
              src={work.images[0]}
              alt=""
              style={{
                width: 180,
                maxWidth: '100%',
                height: 120,
                objectFit: 'contain',
              }}
            />

            <h3>{work.title}</h3>

            <p>
              {work.is_published
                ? 'Dərc edilib'
                : 'Qaralama'}
              {' · '}
              Sıralama: {work.sort_order}
            </p>

            <div className="action-row">
              <button
                type="button"
                disabled={busy}
                className="site-action site-action--outline"
                onClick={() => {
                  setEditingId(work.id);

                  setForm({
                    title: work.title,
                    description: work.description,
                    images: [...work.images],
                    is_published: work.is_published,
                    sort_order: work.sort_order,
                  });

                  setError('');
                  setMessage('');

                  window.scrollTo({
                    top: 0,
                    behavior: 'smooth',
                  });
                }}
              >
                Redaktə et
              </button>

              <button
                type="button"
                disabled={busy}
                className="site-action site-action--outline"
                onClick={() => remove(work)}
              >
                Sil
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}