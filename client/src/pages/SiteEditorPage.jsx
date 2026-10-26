import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import {
  SiteRenderer,
  SiteSocials,
} from '../components/SiteContent.jsx';

async function request(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = {};

  if (method !== 'GET') {
    const csrfResponse = await fetch('/api/admin/csrf', {
      credentials: 'same-origin',
    });

    if (!csrfResponse.ok) {
      throw new Error('Sessiyanı yenilə.');
    }

    const csrf = await csrfResponse.json();

    headers['X-CSRF-Token'] = csrf.csrfToken;
  }

  const multipart = body instanceof FormData;

  if (body !== undefined && !multipart) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`/api/admin${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body:
      body === undefined
        ? undefined
        : multipart
          ? body
          : JSON.stringify(body),
  });

  if (
    !response.headers.get('content-type')?.includes('application/json')
  ) {
    throw new Error('Backend bağlantısını yoxla.');
  }

  const result = await response.json();

  if (!response.ok) {
    const error = new Error(
      result.message || 'Sorğu yerinə yetirilmədi.',
    );

    error.status = response.status;
    throw error;
  }

  return result;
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
            { title: 'Birinci addım', text: '' },
            { title: 'İkinci addım', text: '' },
            { title: 'Üçüncü addım', text: '' },
          ]
        : [],
  };
}

function Field({
  label,
  value,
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

function SiteEditorPage() {
  const [draft, setDraft] = useState(null);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState([]);

  const [selectedId, setSelectedId] = useState('settings');
  const [newType, setNewType] = useState('text');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [unauthorized, setUnauthorized] = useState(false);

  function acceptState(result) {
    setDraft(result.draft);
    setRevision(result.revision);
    setHistory(result.history);

    setDirty(false);
  }

  useEffect(() => {
    let active = true;

    request('/site')
      .then((result) => {
        if (active) acceptState(result);
      })
      .catch((requestError) => {
        if (!active) return;

        setUnauthorized(requestError.status === 401);
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function warn(event) {
      if (!dirty) return;

      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', warn);

    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty]);

  function updateDocument(updater) {
    setDraft(updater);
    setDirty(true);
    setMessage('');
  }

  function updateBlock(patch, id = selectedId) {
    updateDocument((previous) => ({
      ...previous,

      blocks: previous.blocks.map((block) =>
        block.id === id
          ? { ...block, ...patch }
          : block,
      ),
    }));
  }

  function moveBlock(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= draft.blocks.length) {
      return;
    }

    updateDocument((previous) => {
      const blocks = [...previous.blocks];

      [blocks[index], blocks[target]] = [
        blocks[target],
        blocks[index],
      ];

      return { ...previous, blocks };
    });
  }

  function addBlock() {
    if (draft.blocks.length >= 12) {
      setError('Maksimum 12 bölmə əlavə etmək olar.');
      return;
    }

    const block = newBlock(newType);

    updateDocument((previous) => ({
      ...previous,
      blocks: [...previous.blocks, block],
    }));

    setSelectedId(block.id);
  }

  function removeBlock() {
    if (draft.blocks.length <= 1) {
      setError('Ən azı bir bölmə qalmalıdır.');
      return;
    }

    if (!window.confirm('Bu bölməni silmək istəyirsən?')) {
      return;
    }

    updateDocument((previous) => ({
      ...previous,
      blocks: previous.blocks.filter(
        (block) => block.id !== selectedId,
      ),
    }));

    setSelectedId('settings');
  }

  async function run(action, successMessage) {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const result = await action();

      acceptState(result);
      setMessage(successMessage);
    } catch (requestError) {
      setUnauthorized(requestError.status === 401);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function saveDraft() {
    run(
      () =>
        request('/site/draft', {
          method: 'PUT',
          body: {
            document: draft,
            expectedRevision: revision,
          },
        }),
      'Qaralama saxlanıldı. Sayt hələ dəyişməyib.',
    );
  }

  function publish() {
    if (dirty) {
      setError('Əvvəlcə qaralamanı saxla.');
      return;
    }

    if (!window.confirm('Bu qaralamanı saytda dərc edək?')) {
      return;
    }

    run(
      () =>
        request('/site/publish', {
          method: 'POST',
          body: { expectedRevision: revision },
        }),
      'Dəyişikliklər dərc edildi. Saytı yenilə.',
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
          body: { expectedRevision: revision },
        }),
      'Versiya qaralamaya bərpa edildi. Dərc etmək üçün yoxla.',
    );
  }

  async function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('Şəkil maksimum 8 MB ola bilər.');
      return;
    }

    const blockId = selectedId;

    setBusy(true);
    setError('');

    try {
      const form = new FormData();
      form.append('image', file);

      const result = await request('/uploads', {
        method: 'POST',
        body: form,
      });

      updateBlock({ image: result.url }, blockId);
      setMessage('Şəkil əlavə edildi. Qaralamanı saxla.');
    } catch (requestError) {
      setUnauthorized(requestError.status === 401);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function reloadDraft() {
    if (
      dirty &&
      !window.confirm('Saxlanmamış dəyişikliklər itəcək. Davam edək?')
    ) {
      return;
    }

    window.location.reload();
  }

  if (loading) {
    return (
      <main className="admin-shell">
        <p role="status">Redaktor yüklənir...</p>
      </main>
    );
  }

  if (unauthorized || !draft) {
    return (
      <main className="admin-shell">
        <div className="admin-card">
          <h1>Sayt redaktoru</h1>

          <p role="alert">{error}</p>

          <Link
            className="site-action site-action--gold"
            to="/admin"
          >
            Administrator girişinə keç
          </Link>

          {!unauthorized && (
            <button
              className="site-action site-action--outline"
              onClick={reloadDraft}
            >
              Yenidən yüklə
            </button>
          )}
        </div>
      </main>
    );
  }

  const selectedBlock = draft.blocks.find(
    (block) => block.id === selectedId,
  );

  return (
    <main className="editor-shell">
      <header className="editor-toolbar">
        <div>
          <strong>PHNX / SAYT REDAKTORU</strong>

          <p>
            {dirty
              ? 'Saxlanmamış dəyişikliklər var'
              : `Qaralama versiyası: ${revision}`}
          </p>
        </div>

        <div className="action-row">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="site-action site-action--outline"
          >
            Sayta bax ↗
          </a>

          <button
            className="site-action site-action--outline"
            disabled={busy}
            onClick={reloadDraft}
          >
            Yenilə
          </button>

          <button
            className="site-action site-action--outline"
            disabled={busy || !dirty}
            onClick={saveDraft}
          >
            Qaralamanı saxla
          </button>

          <button
            className="site-action site-action--gold"
            disabled={busy || dirty}
            onClick={publish}
          >
            Dərc et
          </button>
        </div>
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

      <div className="editor-workspace">
        <aside className="editor-sidebar">
          <fieldset disabled={busy}>
            <button
              className="editor-list-button"
              onClick={() => setSelectedId('settings')}
            >
              Sosial şəbəkələr
            </button>

            <h3>Səhifə bölmələri</h3>

            {draft.blocks.map((block, index) => (
              <div className="editor-block-row" key={block.id}>
                <button
                  className={
                    selectedId === block.id
                      ? 'editor-list-button is-selected'
                      : 'editor-list-button'
                  }
                  onClick={() => setSelectedId(block.id)}
                >
                  {index + 1}. {block.title || block.type}
                  {!block.visible && ' / Gizli'}
                </button>

                <div className="editor-order">
                  <button
                    aria-label="Yuxarı köçür"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                  >
                    ↑
                  </button>

                  <button
                    aria-label="Aşağı köçür"
                    disabled={index === draft.blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                  >
                    ↓
                  </button>
                </div>
              </div>
            ))}

            <label className="editor-field">
              <span>Yeni bölmə</span>

              <select
                value={newType}
                onChange={(event) => setNewType(event.target.value)}
              >
                <option value="text">Mətn və şəkil</option>
                <option value="hero">Hero</option>
                <option value="products">Məhsullar</option>
                <option value="steps">Addımlar</option>
                <option value="banner">Çağırış banneri</option>
              </select>
            </label>

            <button
              className="site-action site-action--outline"
              onClick={addBlock}
              disabled={draft.blocks.length >= 12}
            >
              + Bölmə əlavə et
            </button>

            <hr />

            {selectedId === 'settings' && (
              <>
                <h3>Sosial şəbəkələr</h3>

                {draft.socials.map((social, index) => (
                  <div className="editor-social-item" key={index}>
                    <Field
                      label="Ad"
                      value={social.label}
                      maxLength={40}
                      onChange={(value) => {
                        updateDocument((previous) => ({
                          ...previous,
                          socials: previous.socials.map((item, i) =>
                            i === index
                              ? { ...item, label: value }
                              : item,
                          ),
                        }));
                      }}
                    />

                    <Field
                      label="Keçid — https://..."
                      value={social.url}
                      maxLength={1000}
                      onChange={(value) => {
                        updateDocument((previous) => ({
                          ...previous,
                          socials: previous.socials.map((item, i) =>
                            i === index
                              ? { ...item, url: value }
                              : item,
                          ),
                        }));
                      }}
                    />

                    <button
                      className="editor-small-button"
                      onClick={() => {
                        updateDocument((previous) => ({
                          ...previous,
                          socials: previous.socials.filter(
                            (_, i) => i !== index,
                          ),
                        }));
                      }}
                    >
                      Keçidi sil
                    </button>
                  </div>
                ))}

                <button
                  className="site-action site-action--outline"
                  disabled={draft.socials.length >= 12}
                  onClick={() => {
                    updateDocument((previous) => ({
                      ...previous,
                      socials: [
                        ...previous.socials,
                        { label: 'Facebook', url: '' },
                      ],
                    }));
                  }}
                >
                  + Sosial keçid
                </button>
              </>
            )}

            {selectedBlock && (
              <>
                <h3>Seçilmiş bölmə</h3>

                <label className="editor-check">
                  <input
                    type="checkbox"
                    checked={selectedBlock.visible}
                    onChange={(event) => {
                      updateBlock({ visible: event.target.checked });
                    }}
                  />

                  Saytda göstər
                </label>

                <Field
                  label="Üst başlıq"
                  value={selectedBlock.eyebrow}
                  maxLength={150}
                  onChange={(value) => updateBlock({ eyebrow: value })}
                />

                <Field
                  label="Başlıq — yeni sətir üçün Enter"
                  value={selectedBlock.title}
                  multiline
                  onChange={(value) => updateBlock({ title: value })}
                />

                <Field
                  label="Mətn"
                  value={selectedBlock.text}
                  multiline
                  maxLength={2000}
                  onChange={(value) => updateBlock({ text: value })}
                />

                {['hero', 'text'].includes(selectedBlock.type) && (
                  <>
                    <label className="editor-field">
                      <span>Şəkil yüklə</span>

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={uploadImage}
                      />
                    </label>

                    {selectedBlock.image && (
                      <>
                        <img
                          className="editor-image-thumb"
                          src={selectedBlock.image}
                          alt="Seçilmiş şəkil"
                        />

                        <button
                          className="editor-small-button"
                          onClick={() => updateBlock({ image: '' })}
                        >
                          Şəkli çıxar
                        </button>
                      </>
                    )}
                  </>
                )}

                {selectedBlock.type === 'products' && (
                  <label className="editor-field">
                    <span>Məhsul sayı</span>

                    <select
                      value={selectedBlock.limit}
                      onChange={(event) => {
                        updateBlock({
                          limit: Number(event.target.value),
                        });
                      }}
                    >
                      {Array.from({ length: 12 }, (_, index) => (
                        <option key={index + 1} value={index + 1}>
                          {index + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {selectedBlock.type === 'steps' && (
                  <>
                    {selectedBlock.items.map((item, index) => (
                      <div className="editor-social-item" key={index}>
                        <Field
                          label={`Addım ${index + 1}: başlıq`}
                          value={item.title}
                          maxLength={120}
                          onChange={(value) => {
                            updateBlock({
                              items: selectedBlock.items.map((entry, i) =>
                                i === index
                                  ? { ...entry, title: value }
                                  : entry,
                              ),
                            });
                          }}
                        />

                        <Field
                          label="Təsvir"
                          value={item.text}
                          maxLength={600}
                          multiline
                          onChange={(value) => {
                            updateBlock({
                              items: selectedBlock.items.map((entry, i) =>
                                i === index
                                  ? { ...entry, text: value }
                                  : entry,
                              ),
                            });
                          }}
                        />
                      </div>
                    ))}
                  </>
                )}

                <Field
                  label="Əsas düymənin mətni"
                  value={selectedBlock.buttonText}
                  maxLength={80}
                  onChange={(value) => updateBlock({ buttonText: value })}
                />

                <Field
                  label="Əsas düymənin keçidi"
                  value={selectedBlock.buttonUrl}
                  maxLength={1000}
                  onChange={(value) => updateBlock({ buttonUrl: value })}
                />

                <Field
                  label="İkinci düymənin mətni"
                  value={selectedBlock.secondText}
                  maxLength={80}
                  onChange={(value) => updateBlock({ secondText: value })}
                />

                <Field
                  label="İkinci düymənin keçidi"
                  value={selectedBlock.secondUrl}
                  maxLength={1000}
                  onChange={(value) => updateBlock({ secondUrl: value })}
                />

                <button
                  className="site-action admin-delete"
                  onClick={removeBlock}
                >
                  Bölməni sil
                </button>
              </>
            )}

            <hr />

            <h3>Nəşr tarixçəsi</h3>

            <p className="editor-help">
              Bərpa seçilmiş versiyanı qaralamaya gətirir.
              Sayt yalnız “Dərc et” düyməsindən sonra dəyişir.
            </p>

            {history.map((version) => (
              <button
                key={version.id}
                className="editor-list-button"
                onClick={() => restore(version.id)}
              >
                #{version.id} —{' '}
                {new Date(version.created_at).toLocaleString('az-AZ')}
              </button>
            ))}
          </fieldset>
        </aside>

        <section className="editor-preview">
          <p className="editor-preview-note">
            ÖN BAXIŞ — redaktə etmək üçün bölməyə bas.
            Gizli bölmələr yalnız burada solğun göstərilir.
          </p>

          <div className="site-shell">
            <div
              className="editor-preview-socials"
              onClickCapture={(event) => {
                event.preventDefault();
                setSelectedId('settings');
              }}
            >
              <strong>PHOENIX FORGE</strong>

              <SiteSocials socials={draft.socials} />
            </div>

            <SiteRenderer
              document={draft}
              editing
              selectedId={selectedId}
              onSelect={(id) => {
                if (!busy) setSelectedId(id);
              }}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

export default SiteEditorPage;