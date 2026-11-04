import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import {
  SiteRenderer,
  SiteSocials,
} from '../components/SiteContent.jsx';

import AboutEditor from '../components/AboutEditor.jsx';

import '../site-editor.css';

const pages = [
  {
    key: 'home',
    name: 'Ana səhifə',
    path: '/',
  },
  {
    key: 'about',
    name: 'Haqqımızda',
    path: '/about',
  },
  {
    key: 'contact',
    name: 'Əlaqə',
    path: '/contact',
  },
  {
    key: 'catalog',
    name: 'Kataloq',
    path: '/catalog',
  },
  {
    key: 'completed-works',
    name: 'Təhvil verilmiş işlər',
    path: '/completed-works',
  },
  {
    key: 'studio',
    name: '3D studiya',
    path: '/studio',
  },
];

const types = {
  hero: 'Hero',
  text: 'Mətn və şəkil',
  products: 'Məhsullar',
  steps: 'Addımlar',
  banner: 'Çağırış banneri',
};

async function responseJson(response) {
  let result;

  try {
    result = JSON.parse(await response.text());
  } catch {
    throw Object.assign(
      new Error(
        'API cavabı düzgün deyil. Serverin işlədiyini yoxla.',
      ),
      {
        status: response.status,
      },
    );
  }

  if (!response.ok) {
    throw Object.assign(
      new Error(
        result.message || 'Sorğu yerinə yetirilmədi.',
      ),
      {
        status: response.status,
      },
    );
  }

  return result;
}

async function request(
  path,
  {
    method = 'GET',
    body,
    signal,
    page = 'home',
  } = {},
) {
  const headers = {};

  if (method !== 'GET') {
    const csrf = await responseJson(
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
    ? `?page=${encodeURIComponent(page)}`
    : '';

  return responseJson(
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

function newBlock(type) {
  return {
    id: crypto.randomUUID(),
    type,
    visible: true,
    eyebrow: 'PHOENIX FORGE',
    title: 'Yeni bölmə',
    text: '',
    image: '',
    buttonText: '',
    buttonUrl: '',
    secondText: '',
    secondUrl: '',
    limit: 6,

    items:
      type === 'steps'
        ? [
            {
              title: 'Birinci addım',
              text: '',
            },
            {
              title: 'İkinci addım',
              text: '',
            },
            {
              title: 'Üçüncü addım',
              text: '',
            },
          ]
        : [],
  };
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
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      ) : (
        <input
          value={value}
          maxLength={maxLength}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      )}
    </label>
  );
}

export default function SiteEditorPage() {
  const [page, setPage] = useState('home');

  const currentPage = pages.find(
    (item) => item.key === page,
  );

  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState([]);

  const [selectedId, setSelectedId] = useState(null);
  const [newType, setNewType] = useState('text');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [unauthorized, setUnauthorized] = useState(false);

  const lock = useRef(false);

  function accept(result) {
    setDraft(result.draft);
    setRevision(result.revision);
    setHistory(result.history || []);
    setDirty(false);

    setSelectedId((previous) => {
      if (
        previous === '__socials' ||
        previous === '__history' ||
        result.draft.blocks.some(
          (block) => block.id === previous,
        )
      ) {
        return previous;
      }

      return result.draft.blocks[0]?.id;
    });
  }

  function report(error) {
    setError(error.message);
    setUnauthorized(error.status === 401);
  }

  useEffect(() => {
    // Haqqımızda загружается своим редактором.
    if (page === 'about') {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    request('/site', {
      signal: controller.signal,
      page,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          accept(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          report(error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [page]);

  useEffect(() => {
    function warn(event) {
      if (!dirty && !busy) return;

      event.preventDefault();
      event.returnValue = '';
    }

    function guard(event) {
      const link = event.target.closest?.('a');

      if (
        !link ||
        link.closest('.editor-preview') ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const url = new URL(
        link.href,
        window.location.href,
      );

      if (
        url.origin === window.location.origin &&
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return;
      }

      if (
        busy ||
        (
          dirty &&
          !window.confirm(
            'Saxlanmamış dəyişikliklər itəcək. Səhifədən çıxaq?',
          )
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);

    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty, busy]);

  function switchPage(nextPage) {
    if (
      lock.current ||
      busy ||
      nextPage === page
    ) {
      return;
    }

    if (
      dirty &&
      !window.confirm(
        'Saxlanmamış dəyişikliklər itəcək. Səhifəni dəyişək?',
      )
    ) {
      return;
    }

    setDraft(null);
    setLoading(true);
    setDirty(false);
    setError('');
    setMessage('');
    setUnauthorized(false);
    setSelectedId(null);
    setPage(nextPage);
  }

  function change(updater) {
    if (lock.current) return;

    setDraft(updater);
    setDirty(true);
    setMessage('');
    setError('');
  }

  function patchBlock(patch, id = selectedId) {
    change((previous) => ({
      ...previous,

      blocks: previous.blocks.map((block) =>
        block.id === id
          ? { ...block, ...patch }
          : block,
      ),
    }));
  }

  function move(index, direction) {
    const target = index + direction;

    if (
      target < 0 ||
      target >= draft.blocks.length
    ) {
      return;
    }

    change((previous) => {
      const blocks = [...previous.blocks];

      [blocks[index], blocks[target]] = [
        blocks[target],
        blocks[index],
      ];

      return {
        ...previous,
        blocks,
      };
    });
  }

  function add() {
    if (draft.blocks.length >= 12) return;

    const block = newBlock(newType);

    change((previous) => ({
      ...previous,
      blocks: [...previous.blocks, block],
    }));

    setSelectedId(block.id);
  }

  function duplicate() {
    if (draft.blocks.length >= 12) return;

    const source = draft.blocks.find(
      (block) => block.id === selectedId,
    );

    if (!source) return;

    const copy = {
      ...structuredClone(source),
      id: crypto.randomUUID(),
    };

    change((previous) => {
      const blocks = [...previous.blocks];

      const index = blocks.findIndex(
        (block) => block.id === source.id,
      );

      blocks.splice(index + 1, 0, copy);

      return {
        ...previous,
        blocks,
      };
    });

    setSelectedId(copy.id);
  }

  function remove() {
    if (draft.blocks.length <= 1) return;

    if (
      !window.confirm('Seçilmiş bölmə silinsin?')
    ) {
      return;
    }

    const nextId = draft.blocks.find(
      (block) => block.id !== selectedId,
    )?.id;

    change((previous) => ({
      ...previous,

      blocks: previous.blocks.filter(
        (block) => block.id !== selectedId,
      ),
    }));

    setSelectedId(nextId);
  }

  async function run(action, success) {
    if (lock.current) return;

    lock.current = true;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      accept(await action());
      setMessage(success);
    } catch (error) {
      report(error);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function save() {
    run(
      () =>
        request('/site/draft', {
          method: 'PUT',
          page,

          body: {
            document: draft,
            expectedRevision: revision,
          },
        }),

      'Qaralama saxlanıldı. Dərc etmək üçün “Dərc et” düyməsinə bas.',
    );
  }

  function publish() {
    if (dirty) return;

    if (
      !window.confirm(
        'Qaralama saytda dərc edilsin?',
      )
    ) {
      return;
    }

    run(
      () =>
        request('/site/publish', {
          method: 'POST',
          page,

          body: {
            expectedRevision: revision,
          },
        }),

      'Seçilmiş səhifənin məzmunu dərc edildi.',
    );
  }

  function restore(id) {
    if (
      !window.confirm(
        'Bu versiya cari qaralamanı əvəz edəcək. Davam edək?',
      )
    ) {
      return;
    }

    run(
      () =>
        request(`/site/restore/${id}`, {
          method: 'POST',
          page,

          body: {
            expectedRevision: revision,
          },
        }),

      'Versiya qaralamaya bərpa edildi. Yoxladıqdan sonra dərc et.',
    );
  }

  function reload() {
    if (busy) return;

    if (
      dirty &&
      !window.confirm(
        'Saxlanmamış dəyişikliklər itəcək. Yenidən yükləyək?',
      )
    ) {
      return;
    }

    window.location.reload();
  }

  async function upload(event) {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file || lock.current) return;

    if (
      file.size > 2 * 1024 * 1024 ||
      ![
        'image/jpeg',
        'image/png',
        'image/webp',
      ].includes(file.type)
    ) {
      setError(
        'JPG, PNG və ya WebP seç. Maksimum ölçü: 2 MB.',
      );

      return;
    }

    const blockId = selectedId;

    lock.current = true;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const body = new FormData();

      body.append('image', file);

      const result = await request('/uploads', {
        method: 'POST',
        body,
      });

      if (typeof result.url !== 'string') {
        throw new Error('Şəkil ünvanı alınmadı.');
      }

      setDraft((previous) => ({
        ...previous,

        blocks: previous.blocks.map((block) =>
          block.id === blockId
            ? {
                ...block,
                image: result.url,
              }
            : block,
        ),
      }));

      setDirty(true);

      setMessage(
        'Şəkil yükləndi. Qaralamanı saxla.',
      );
    } catch (error) {
      report(error);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const pageSelector = (
    <label
      className="editor-field"
      style={{ maxWidth: 440 }}
    >
      <span>Redaktə edilən səhifə</span>

      <select
        value={page}
        disabled={busy}
        onChange={(event) =>
          switchPage(event.target.value)
        }
      >
        {pages.map((item) => (
          <option
            key={item.key}
            value={item.key}
          >
            {item.name}
          </option>
        ))}
      </select>
    </label>
  );

  // Все хуки остаются выше условных return.
  if (page === 'about') {
    return (
      <AboutEditor
        pageSelector={pageSelector}
        onDirtyChange={setDirty}
        onBusyChange={setBusy}
      />
    );
  }

  if (loading) {
    return (
      <div className="editor-shell">
        <p role="status">
          Redaktor yüklənir...
        </p>
      </div>
    );
  }

  if (unauthorized || !draft) {
    return (
      <div className="editor-shell">
        {pageSelector}

        <div className="editor-panel">
          <h2>Sayt redaktoru</h2>

          <p role="alert">
            {error ||
              'Administrator girişi tələb olunur.'}
          </p>

          <div className="action-row">
            <Link
              className="site-action site-action--gold"
              to="/admin"
            >
              Girişə keç
            </Link>

            {!unauthorized && (
              <button
                type="button"
                className="site-action site-action--outline"
                onClick={reload}
              >
                Yenidən yüklə
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const block = draft.blocks.find(
    (item) => item.id === selectedId,
  );

  return (
    <div className="editor-shell">
      <header className="editor-toolbar">
        <div>
          <p className="editor-kicker">
            SƏHİFƏ REDAKTORU
          </p>

          <h1>{currentPage.name}</h1>

          <span
            className={
              `editor-status ${
                dirty ? 'is-dirty' : ''
              }`
            }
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
            href={currentPage.path}
            target="_blank"
            rel="noopener noreferrer"
          >
            Sayta bax ↗
          </a>

          <button
            type="button"
            className="site-action site-action--outline"
            disabled={busy}
            onClick={reload}
          >
            Yenilə
          </button>

          <button
            type="button"
            className="site-action site-action--outline"
            disabled={busy || !dirty}
            onClick={save}
          >
            Qaralamanı saxla
          </button>

          <button
            type="button"
            className="site-action site-action--gold"
            disabled={busy || dirty}
            onClick={publish}
          >
            Dərc et
          </button>
        </div>
      </header>

      {pageSelector}

      {error && (
        <p
          className="editor-alert is-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          className="editor-alert"
          role="status"
        >
          {message}
        </p>
      )}

      <div className="editor-workspace">
        <aside className="editor-sidebar editor-panel">
          <fieldset disabled={busy}>
            <p className="editor-kicker">
              STRUKTUR
            </p>

            <h2>
              Bölmələr{' '}
              <small>
                {draft.blocks.length}/12
              </small>
            </h2>

            {draft.blocks.map((item, index) => (
              <div
                className="editor-block-row"
                key={item.id}
              >
                <button
                  type="button"
                  className={
                    `editor-list-button ${
                      selectedId === item.id
                        ? 'is-selected'
                        : ''
                    }`
                  }
                  aria-pressed={
                    selectedId === item.id
                  }
                  onClick={() =>
                    setSelectedId(item.id)
                  }
                >
                  <span>
                    {String(index + 1).padStart(2, '0')}
                    {' · '}
                    {types[item.type]}
                  </span>

                  <strong>
                    {item.title || 'Başlıqsız bölmə'}
                  </strong>

                  <small>
                    {item.visible
                      ? 'Görünür'
                      : 'Gizli'}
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
                    disabled={
                      index === draft.blocks.length - 1
                    }
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                </div>
              </div>
            ))}

            <label className="editor-field">
              <span>Yeni bölmənin növü</span>

              <select
                value={newType}
                onChange={(event) =>
                  setNewType(event.target.value)
                }
              >
                {Object.entries(types).map(
                  ([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <button
              type="button"
              className="editor-small-button"
              disabled={draft.blocks.length >= 12}
              onClick={add}
            >
              + Bölmə əlavə et
            </button>

            <hr />

            {page === 'home' && (
              <button
                type="button"
                className={
                  `editor-list-button ${
                    selectedId === '__socials'
                      ? 'is-selected'
                      : ''
                  }`
                }
                onClick={() =>
                  setSelectedId('__socials')
                }
              >
                Sosial şəbəkələr
              </button>
            )}

            <button
              type="button"
              className={
                `editor-list-button ${
                  selectedId === '__history'
                    ? 'is-selected'
                    : ''
                }`
              }
              onClick={() =>
                setSelectedId('__history')
              }
            >
              Nəşr tarixçəsi
            </button>
          </fieldset>
        </aside>

        <section
          className="editor-preview"
          aria-label={
            `${currentPage.name} — ön baxış`
          }
        >
          <div className="editor-preview-top">
            <strong>Ön baxış</strong>

            <span>
              Redaktə etmək üçün bölməyə bas
            </span>
          </div>

          <div
            className="editor-preview-canvas"
            inert={busy ? true : undefined}
          >
            <div className="site-shell">
              <div
                className="editor-preview-socials"
                onClickCapture={(event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  if (!busy && page === 'home') {
                    setSelectedId('__socials');
                  }
                }}
              >
                <strong>PHOENIX FORGE</strong>

                <SiteSocials
                  socials={draft.socials}
                />
              </div>

              <SiteRenderer
                document={draft}
                editing
                selectedId={selectedId}
                onSelect={(id) => {
                  if (!busy) {
                    setSelectedId(id);
                  }
                }}
              />
            </div>
          </div>
        </section>

        <aside
          className="editor-inspector editor-panel"
          aria-label="Seçilmiş bölmənin parametrləri"
        >
          <fieldset disabled={busy}>
            <p className="editor-kicker">
              PARAMETRLƏR
            </p>

            {block && (
              <>
                <h2>{types[block.type]}</h2>

                <label className="editor-check">
                  <input
                    type="checkbox"
                    checked={block.visible}
                    onChange={(event) =>
                      patchBlock({
                        visible: event.target.checked,
                      })
                    }
                  />

                  Saytda göstər
                </label>

                <Field
                  label="Üst başlıq"
                  value={block.eyebrow}
                  maxLength={150}
                  onChange={(value) =>
                    patchBlock({ eyebrow: value })
                  }
                />

                <Field
                  label="Başlıq"
                  value={block.title}
                  multiline
                  onChange={(value) =>
                    patchBlock({ title: value })
                  }
                />

                <Field
                  label="Mətn"
                  value={block.text}
                  multiline
                  maxLength={2000}
                  onChange={(value) =>
                    patchBlock({ text: value })
                  }
                />

                {(
                  ['hero', 'text'].includes(block.type) ||
                  (
                    block.type === 'banner' &&
                    block.id === 'contact'
                  )
                ) && (
                  <>
                    <label className="editor-field">
                      <span>
                        Şəkil · JPG / PNG / WebP · 2 MB
                      </span>

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={upload}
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
                          onClick={() =>
                            patchBlock({ image: '' })
                          }
                        >
                          Şəkli çıxar
                        </button>
                      </>
                    )}
                  </>
                )}

                {block.type === 'products' && (
                  <label className="editor-field">
                    <span>Məhsul sayı</span>

                    <select
                      value={block.limit}
                      onChange={(event) =>
                        patchBlock({
                          limit: Number(
                            event.target.value,
                          ),
                        })
                      }
                    >
                      {Array.from(
                        { length: 12 },
                        (_, index) => (
                          <option
                            key={index + 1}
                            value={index + 1}
                          >
                            {index + 1}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                )}

                {block.type === 'steps' && (
                  <>
                    <h3>Addımlar</h3>

                    {block.items.map((item, index) => (
                      <div
                        className="editor-social-item"
                        key={index}
                      >
                        <Field
                          label={`Addım ${index + 1}`}
                          value={item.title}
                          maxLength={120}
                          onChange={(value) =>
                            patchBlock({
                              items: block.items.map(
                                (entry, i) =>
                                  i === index
                                    ? {
                                        ...entry,
                                        title: value,
                                      }
                                    : entry,
                              ),
                            })
                          }
                        />

                        <Field
                          label="Təsvir"
                          value={item.text}
                          multiline
                          maxLength={600}
                          onChange={(value) =>
                            patchBlock({
                              items: block.items.map(
                                (entry, i) =>
                                  i === index
                                    ? {
                                        ...entry,
                                        text: value,
                                      }
                                    : entry,
                              ),
                            })
                          }
                        />

                        <button
                          type="button"
                          className="editor-small-button is-danger"
                          onClick={() =>
                            patchBlock({
                              items: block.items.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          Addımı sil
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      className="editor-small-button"
                      disabled={block.items.length >= 6}
                      onClick={() =>
                        patchBlock({
                          items: [
                            ...block.items,
                            {
                              title: 'Yeni addım',
                              text: '',
                            },
                          ],
                        })
                      }
                    >
                      + Addım
                    </button>
                  </>
                )}

                <details
                  className="editor-details"
                  open
                >
                  <summary>
                    Düymələr və keçidlər
                  </summary>

                  <Field
                    label="Əsas düymənin mətni"
                    value={block.buttonText}
                    maxLength={80}
                    onChange={(value) =>
                      patchBlock({
                        buttonText: value,
                      })
                    }
                  />

                  <Field
                    label="Əsas düymənin keçidi"
                    value={block.buttonUrl}
                    maxLength={1000}
                    onChange={(value) =>
                      patchBlock({
                        buttonUrl: value,
                      })
                    }
                  />

                  <Field
                    label="İkinci düymənin mətni"
                    value={block.secondText}
                    maxLength={80}
                    onChange={(value) =>
                      patchBlock({
                        secondText: value,
                      })
                    }
                  />

                  <Field
                    label="İkinci düymənin keçidi"
                    value={block.secondUrl}
                    maxLength={1000}
                    onChange={(value) =>
                      patchBlock({
                        secondUrl: value,
                      })
                    }
                  />
                </details>

                <hr />

                <button
                  type="button"
                  className="editor-small-button"
                  disabled={draft.blocks.length >= 12}
                  onClick={duplicate}
                >
                  Bölmənin surətini yarat
                </button>

                <button
                  type="button"
                  className="editor-small-button is-danger"
                  disabled={draft.blocks.length <= 1}
                  onClick={remove}
                >
                  Bölməni sil
                </button>
              </>
            )}

            {page === 'home' &&
              selectedId === '__socials' && (
                <>
                  <h2>Sosial şəbəkələr</h2>

                  <p className="editor-help">
                    Bunlar bütün sayt üçün ümumi
                    keçidlərdir. Dərc edildikdən sonra
                    yenilənir.
                  </p>

                  {draft.socials.map((social, index) => (
                    <div
                      className="editor-social-item"
                      key={index}
                    >
                      <Field
                        label="Ad"
                        value={social.label}
                        maxLength={40}
                        onChange={(value) =>
                          change((previous) => ({
                            ...previous,

                            socials: previous.socials.map(
                              (item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      label: value,
                                    }
                                  : item,
                            ),
                          }))
                        }
                      />

                      <Field
                        label="Keçid — https://..."
                        value={social.url}
                        maxLength={1000}
                        onChange={(value) =>
                          change((previous) => ({
                            ...previous,

                            socials: previous.socials.map(
                              (item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      url: value,
                                    }
                                  : item,
                            ),
                          }))
                        }
                      />

                      <button
                        type="button"
                        className="editor-small-button is-danger"
                        onClick={() =>
                          change((previous) => ({
                            ...previous,

                            socials: previous.socials.filter(
                              (_, i) => i !== index,
                            ),
                          }))
                        }
                      >
                        Keçidi sil
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="editor-small-button"
                    disabled={draft.socials.length >= 12}
                    onClick={() =>
                      change((previous) => ({
                        ...previous,

                        socials: [
                          ...previous.socials,
                          {
                            label: 'Yeni sosial şəbəkə',
                            url: '',
                          },
                        ],
                      }))
                    }
                  >
                    + Sosial keçid
                  </button>
                </>
              )}

            {selectedId === '__history' && (
              <>
                <h2>Nəşr tarixçəsi</h2>

                <p className="editor-help">
                  Yalnız seçilmiş səhifənin versiyaları
                  göstərilir. Bərpa qaralamanı dəyişir.
                  Saytı yeniləmək üçün “Dərc et”
                  düyməsinə bas.
                </p>

                {!history.length && (
                  <p className="editor-help">
                    Hələ nəşr yoxdur.
                  </p>
                )}

                {history.map((version) => (
                  <button
                    type="button"
                    className="editor-list-button"
                    key={version.id}
                    onClick={() =>
                      restore(version.id)
                    }
                  >
                    <strong>
                      Versiya #{version.id}
                    </strong>

                    <small>
                      {new Date(
                        version.created_at,
                      ).toLocaleString('az-AZ')}
                    </small>

                    <span>
                      Qaralamaya bərpa et ↗
                    </span>
                  </button>
                ))}
              </>
            )}
          </fieldset>
        </aside>
      </div>
    </div>
  );
}