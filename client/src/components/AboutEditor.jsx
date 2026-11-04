import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import AboutContent from './AboutContent.jsx';

import {
  aboutDefault,
  isAboutPlaceholder,
} from '../../../shared/about-defaults.mjs';

const labels = {
  'about-hero': 'İlk ekran',
  'about-story': 'Yanaşmamız',
  'about-directions': 'İstiqamətlər',
  'about-advantages': 'Üstünlüklər',
  'about-process': 'İş prosesi',
  'about-partners': 'Partnyorlar',
  'about-cta': 'Əlaqə çağırışı',
};

async function parse(response) {
  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error('API cavabı düzgün deyil.');
  }

  if (!response.ok) {
    throw Object.assign(
      new Error(data.message || 'Sorğu alınmadı.'),
      { status: response.status },
    );
  }

  return data;
}

async function api(
  path,
  { method = 'GET', body, signal } = {},
) {
  const headers = {};

  if (method !== 'GET') {
    const csrf = await parse(
      await fetch('/api/admin/csrf', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal,
      }),
    );

    headers['X-CSRF-Token'] = csrf.csrfToken;
  }

  const multipart = body instanceof FormData;

  if (body !== undefined && !multipart) {
    headers['Content-Type'] = 'application/json';
  }

  const query = path.startsWith('/site')
    ? '?page=about'
    : '';

  return parse(
    await fetch(`/api/admin${path}${query}`, {
      method,
      headers,
      signal,
      credentials: 'same-origin',
      cache: 'no-store',
      body:
        body === undefined
          ? undefined
          : multipart
            ? body
            : JSON.stringify(body),
    }),
  );
}

function Field({
  label,
  value = '',
  onChange,
  multiline = false,
  maxLength = 200,
}) {
  return (
    <label className="editor-field">
      <span>{label}</span>

      {multiline ? (
        <textarea
          rows={4}
          value={value}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          value={value}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  );
}

export default function AboutEditor({
  pageSelector,
  onDirtyChange,
  onBusyChange,
}) {
  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState([]);

  const [selectedId, setSelectedId] = useState('about-hero');

  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  const lock = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;

    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange(false);
      onBusyChange(false);
    };
  }, [onDirtyChange, onBusyChange]);

  function accept(result) {
    const initial = isAboutPlaceholder(
      result.draft,
      result.revision,
    );

    const document = initial
      ? structuredClone(aboutDefault)
      : result.draft;

    setDraft(document);
    setRevision(result.revision);
    setHistory(result.history || []);
    setDirty(initial);

    setSelectedId((previous) => {
      if (
        previous === '__history' ||
        document.blocks.some((block) => block.id === previous)
      ) {
        return previous;
      }

      return document.blocks[0]?.id;
    });

    return initial;
  }

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);

    api('/site', { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;

        const initial = accept(result);

        setMessage(
          initial
            ? 'Mövcud səhifənin bütün bölmələri hazırdır. Qaralamanı saxla, sonra dərc et.'
            : '',
        );

        setError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [attempt]);

  function change(updater) {
    if (lock.current) return;

    setDraft(updater);
    setDirty(true);
    setError('');
    setMessage('');
  }

  function patch(values) {
    change((previous) => ({
      ...previous,
      blocks: previous.blocks.map((block) =>
        block.id === selectedId
          ? { ...block, ...values }
          : block,
      ),
    }));
  }

  function move(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= draft.blocks.length) return;

    change((previous) => {
      const blocks = [...previous.blocks];

      [blocks[index], blocks[target]] = [
        blocks[target],
        blocks[index],
      ];

      return { ...previous, blocks };
    });
  }

  async function run(action, success) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const result = await action();

      if (active.current) {
        accept(result);
        setMessage(success);
      }
    } catch (error) {
      if (active.current) {
        setError(error.message);
      }
    } finally {
      lock.current = false;

      if (active.current) {
        setBusy(false);
      }
    }
  }

  async function upload(event, itemIndex = null) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file || lock.current) return;

    if (
      file.size > 2 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    ) {
      setError('JPG, PNG və ya WebP seç. Maksimum: 2 MB.');
      return;
    }

    const id = selectedId;

    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const body = new FormData();
      body.append('image', file);

      const result = await api('/uploads', {
        method: 'POST',
        body,
      });

      if (typeof result.url !== 'string') {
        throw new Error('Şəkil ünvanı alınmadı.');
      }

      if (active.current) {
        setDraft((previous) => ({
          ...previous,
          blocks: previous.blocks.map((block) => {
            if (block.id !== id) return block;

            if (itemIndex === null) {
              return { ...block, image: result.url };
            }

            return {
              ...block,
              items: block.items.map((item, index) =>
                index === itemIndex
                  ? { ...item, image: result.url }
                  : item,
              ),
            };
          }),
        }));

        setDirty(true);
        setMessage('Şəkil yükləndi. Qaralamanı saxla.');
      }
    } catch (error) {
      if (active.current) {
        setError(error.message);
      }
    } finally {
      lock.current = false;

      if (active.current) {
        setBusy(false);
      }
    }
  }

  function reload() {
    if (lock.current) return;

    if (
      dirty &&
      !window.confirm(
        'Saxlanmamış dəyişikliklər itəcək. Yeniləyək?',
      )
    ) {
      return;
    }

    setAttempt((value) => value + 1);
  }

  const block = draft?.blocks.find(
    (item) => item.id === selectedId,
  );

  const itemSection =
    block &&
    [
      'about-directions',
      'about-advantages',
      'about-process',
      'about-partners',
    ].includes(block.id);

  const partnerSection = block?.id === 'about-partners';

  function patchItem(index, values) {
    patch({
      items: block.items.map((item, i) =>
        i === index ? { ...item, ...values } : item,
      ),
    });
  }

  function moveItem(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= block.items.length) return;

    const items = [...block.items];

    [items[index], items[target]] = [
      items[target],
      items[index],
    ];

    patch({ items });
  }

  return (
    <div className="editor-shell">
      <header className="editor-toolbar">
        <div>
          <p className="editor-kicker">SƏHİFƏ REDAKTORU</p>
          <h1>Haqqımızda</h1>

          <span
            className={`editor-status ${dirty ? 'is-dirty' : ''}`}
            role="status"
          >
            {busy
              ? 'Sorğu göndərilir...'
              : dirty
                ? 'Saxlanmamış dəyişikliklər'
                : `Qaralama saxlanılıb · v${revision}`}
          </span>
        </div>

        <div className="action-row">
          <a
            className="site-action site-action--outline"
            href="/about"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sayta bax ↗
          </a>

          <button
            type="button"
            className="site-action site-action--outline"
            disabled={busy || loading}
            onClick={reload}
          >
            Yenilə
          </button>

          <button
            type="button"
            className="site-action site-action--outline"
            disabled={busy || loading || !draft || !dirty}
            onClick={() =>
              run(
                () =>
                  api('/site/draft', {
                    method: 'PUT',
                    body: {
                      expectedRevision: revision,
                      document: draft,
                    },
                  }),
                'Qaralama saxlanıldı. İndi dərc edə bilərsən.',
              )
            }
          >
            Qaralamanı saxla
          </button>

          <button
            type="button"
            className="site-action site-action--gold"
            disabled={busy || loading || !draft || dirty}
            onClick={() => {
              if (
                window.confirm(
                  'Haqqımızda səhifəsi dərc edilsin?',
                )
              ) {
                run(
                  () =>
                    api('/site/publish', {
                      method: 'POST',
                      body: { expectedRevision: revision },
                    }),
                  'Haqqımızda dərc edildi. Açıq səhifəni yenilə.',
                );
              }
            }}
          >
            Dərc et
          </button>
        </div>
      </header>

      {pageSelector}

      {error && (
        <p className="editor-alert is-error" role="alert">
          {error}{' '}
          <Link to="/admin">Administrator girişi ↗</Link>
        </p>
      )}

      {message && (
        <p className="editor-alert" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <p role="status">Redaktor yüklənir...</p>
      ) : !draft ? (
        <button
          type="button"
          className="site-action site-action--outline"
          onClick={reload}
        >
          Yenidən yoxla
        </button>
      ) : (
        <div className="editor-workspace">
          <aside className="editor-sidebar editor-panel">
            <fieldset disabled={busy}>
              <p className="editor-kicker">STRUKTUR</p>
              <h2>Bölmələr</h2>

              {draft.blocks.map((item, index) => (
                <div className="editor-block-row" key={item.id}>
                  <button
                    type="button"
                    className={
                      `editor-list-button ${
                        selectedId === item.id ? 'is-selected' : ''
                      }`
                    }
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span>
                      {String(index + 1).padStart(2, '0')}
                      {' · '}
                      {labels[item.id] || item.id}
                    </span>

                    <strong>{item.title}</strong>

                    <small>
                      {item.visible ? 'Görünür' : 'Gizli'}
                    </small>
                  </button>

                  <div className="editor-order">
                    <button
                      type="button"
                      aria-label="Yuxarı köçür"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </button>

                    <button
                      type="button"
                      aria-label="Aşağı köçür"
                      disabled={index === draft.blocks.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </button>
                  </div>
                </div>
              ))}

              <hr />

              <button
                type="button"
                className="editor-list-button"
                onClick={() => setSelectedId('__history')}
              >
                Nəşr tarixçəsi
              </button>
            </fieldset>
          </aside>

          <section
            className="editor-preview"
            aria-label="Haqqımızda — ön baxış"
          >
            <div className="editor-preview-top">
              <strong>Ön baxış</strong>
              <span>Redaktə etmək üçün bölməyə bas</span>
            </div>

            <div
              className="editor-preview-canvas"
              inert={busy ? true : undefined}
            >
              <div className="site-shell">
                <AboutContent
                  document={draft}
                  editing
                  selectedId={selectedId}
                  onSelect={(id) => {
                    if (!lock.current) {
                      setSelectedId(id);
                    }
                  }}
                />
              </div>
            </div>
          </section>

          <aside className="editor-inspector editor-panel">
            <fieldset disabled={busy}>
              {block && (
                <>
                  <h2>{labels[block.id] || 'Bölmə'}</h2>

                  <label className="editor-check">
                    <input
                      type="checkbox"
                      checked={block.visible}
                      onChange={(event) =>
                        patch({ visible: event.target.checked })
                      }
                    />
                    Saytda göstər
                  </label>

                  <Field
                    label="Üst başlıq"
                    value={block.eyebrow}
                    maxLength={150}
                    onChange={(eyebrow) => patch({ eyebrow })}
                  />

                  <Field
                    label="Başlıq"
                    value={block.title}
                    multiline
                    onChange={(title) => patch({ title })}
                  />

                  <Field
                    label={
                      block.id === 'about-hero'
                        ? 'Mətn — abzasları boş sətirlə ayır'
                        : 'Mətn'
                    }
                    value={block.text}
                    multiline
                    maxLength={2000}
                    onChange={(text) => patch({ text })}
                  />

                  {['about-hero', 'about-process'].includes(
                    block.id,
                  ) && (
                    <>
                      <label className="editor-field">
                        <span>Şəkil · maksimum 2 MB</span>

                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(event) => upload(event)}
                        />
                      </label>

                      {block.image && (
                        <>
                          <img
                            className="editor-image-thumb"
                            src={block.image}
                            alt="Seçilmiş şəkil"
                          />

                          <button
                            type="button"
                            className="editor-small-button"
                            onClick={() => patch({ image: '' })}
                          >
                            Şəkli çıxar
                          </button>
                        </>
                      )}

                      <Field
                        label="Şəklin alternativ mətni"
                        value={block.imageAlt}
                        maxLength={200}
                        onChange={(imageAlt) => patch({ imageAlt })}
                      />

                      <Field
                        label="Şəklin alt yazısı"
                        value={block.caption}
                        maxLength={150}
                        onChange={(caption) => patch({ caption })}
                      />
                    </>
                  )}

                  {block.id === 'about-hero' && (
                    <Field
                      label="Etiketlər — hər biri yeni sətirdə, maksimum 6"
                      value={(block.tags || []).join('\n')}
                      multiline
                      maxLength={400}
                      onChange={(value) =>
                        patch({
                          tags: value.split('\n').slice(0, 6),
                        })
                      }
                    />
                  )}

                  {itemSection && (
                    <>
                      <h3>
                        {partnerSection
                          ? 'Partnyorlar'
                          : 'Kartlar / addımlar'}
                      </h3>

                      {block.items.map((item, index) => (
                        <div
                          className="editor-social-item"
                          key={index}
                        >
                          <Field
                            label={
                              partnerSection
                                ? `Partnyor ${index + 1} — ad`
                                : `Kart ${index + 1} — başlıq`
                            }
                            value={item.title}
                            maxLength={120}
                            onChange={(title) =>
                              patchItem(index, { title })
                            }
                          />

                          {!partnerSection && (
                            <Field
                              label="Təsvir"
                              value={item.text}
                              multiline
                              maxLength={600}
                              onChange={(text) =>
                                patchItem(index, { text })
                              }
                            />
                          )}

                          {[
                            'about-directions',
                            'about-partners',
                          ].includes(block.id) && (
                            <Field
                              label="Keçid — /catalog/... və ya https://..."
                              value={item.url}
                              maxLength={1000}
                              onChange={(url) =>
                                patchItem(index, { url })
                              }
                            />
                          )}

                          {partnerSection && (
                            <>
                              <label className="editor-field">
                                <span>Loqo · maksimum 2 MB</span>

                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(event) =>
                                    upload(event, index)
                                  }
                                />
                              </label>

                              {item.image && (
                                <>
                                  <img
                                    className="editor-image-thumb"
                                    src={item.image}
                                    alt={item.title}
                                  />

                                  <button
                                    type="button"
                                    className="editor-small-button"
                                    onClick={() =>
                                      patchItem(index, { image: '' })
                                    }
                                  >
                                    Loqonu çıxar
                                  </button>
                                </>
                              )}
                            </>
                          )}

                          <div className="editor-order">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveItem(index, -1)}
                            >
                              ↑
                            </button>

                            <button
                              type="button"
                              disabled={
                                index === block.items.length - 1
                              }
                              onClick={() => moveItem(index, 1)}
                            >
                              ↓
                            </button>
                          </div>

                          <button
                            type="button"
                            className="editor-small-button is-danger"
                            onClick={() => {
                              if (
                                window.confirm(
                                  'Bu element silinsin?',
                                )
                              ) {
                                patch({
                                  items: block.items.filter(
                                    (_, i) => i !== index,
                                  ),
                                });
                              }
                            }}
                          >
                            {partnerSection
                              ? 'Partnyoru sil'
                              : 'Kartı sil'}
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        className="editor-small-button"
                        disabled={block.items.length >= 6}
                        onClick={() =>
                          patch({
                            items: [
                              ...block.items,
                              {
                                title: partnerSection
                                  ? 'Yeni partnyor'
                                  : 'Yeni kart',
                                text: '',
                                ...(partnerSection
                                  ? { image: '', url: '' }
                                  : block.id === 'about-directions'
                                    ? { url: '' }
                                    : {}),
                              },
                            ],
                          })
                        }
                      >
                        {partnerSection
                          ? '+ Partnyor əlavə et'
                          : '+ Kart əlavə et'}
                      </button>
                    </>
                  )}

                  {['about-hero', 'about-cta'].includes(
                    block.id,
                  ) && (
                    <>
                      <h3>Düymələr</h3>

                      {[
                        ['buttonText', 'buttonUrl'],
                        ['secondText', 'secondUrl'],
                        ...(block.id === 'about-hero'
                          ? [['thirdText', 'thirdUrl']]
                          : []),
                      ].map(([textKey, urlKey], index) => (
                        <div key={textKey}>
                          <Field
                            label={`Düymə ${index + 1} — mətn`}
                            value={block[textKey]}
                            maxLength={80}
                            onChange={(value) =>
                              patch({ [textKey]: value })
                            }
                          />

                          <Field
                            label={`Düymə ${index + 1} — keçid`}
                            value={block[urlKey]}
                            maxLength={1000}
                            onChange={(value) =>
                              patch({ [urlKey]: value })
                            }
                          />
                        </div>
                      ))}
                    </>
                  )}

                  {block.id === 'about-directions' && (
                    <Field
                      label="Kart keçidinin mətni"
                      value={block.buttonText}
                      maxLength={80}
                      onChange={(buttonText) =>
                        patch({ buttonText })
                      }
                    />
                  )}
                </>
              )}

              {selectedId === '__history' && (
                <>
                  <h2>Nəşr tarixçəsi</h2>

                  <p className="editor-help">
                    Bərpa yalnız qaralamanı dəyişir.
                    Sonra dərc et.
                  </p>

                  {!history.length && (
                    <p>Hələ nəşr yoxdur.</p>
                  )}

                  {history.map((version) => (
                    <button
                      type="button"
                      className="editor-list-button"
                      key={version.id}
                      onClick={() => {
                        if (
                          window.confirm(
                            'Cari qaralama bu versiya ilə əvəz edilsin?',
                          )
                        ) {
                          run(
                            () =>
                              api(`/site/restore/${version.id}`, {
                                method: 'POST',
                                body: {
                                  expectedRevision: revision,
                                },
                              }),
                            'Versiya qaralamaya bərpa edildi.',
                          );
                        }
                      }}
                    >
                      <strong>Versiya #{version.id}</strong>

                      <small>
                        {new Date(
                          version.created_at,
                        ).toLocaleString('az-AZ')}
                      </small>
                    </button>
                  ))}
                </>
              )}
            </fieldset>
          </aside>
        </div>
      )}
    </div>
  );
}