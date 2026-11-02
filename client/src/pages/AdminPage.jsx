import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import '../admin.css';
import { useCategories, orderedCategories } from '../components/CatalogContext.jsx';
async function adminRequest(path, options = {}) {
  const {
    body,
    signal,
    method = 'GET',
    csrfToken,
  } = options;
  const headers = {};
  const isFormData = body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const response = await fetch(`/api/admin${path}`, {
    method,
    credentials: 'same-origin',
    signal,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : JSON.stringify(body),
  });
  const type = response.headers.get('content-type');
  if (!type?.includes('application/json')) {
    throw new Error(
      'API cavabı alınmadı. Backend-i yoxla.',
    );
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
async function mutate(path, method, body) {
  const csrf = await adminRequest('/csrf');
  return adminRequest(path, {
    method,
    body,
    csrfToken: csrf.csrfToken,
  });
}
function emptyProduct() {
  return {
    name: '',
    slug: '',
    category: 'custom-design',
    category_id: null,
    short_description: '',
    description: '',
    price: '',
    currency: 'AZN',
    cover_image: null,
    gallery: [],
    is_published: false,
    is_featured: false,
    is_demo: false,
  };
}
function createSlug(value) {
  const replacements = {
    ə: 'e',
    Ə: 'e',
    ı: 'i',
    İ: 'i',
    ş: 's',
    Ş: 's',
    ç: 'c',
    Ç: 'c',
    ö: 'o',
    Ö: 'o',
    ü: 'u',
    Ü: 'u',
    ğ: 'g',
    Ğ: 'g',
  };
  return value
    .replace(/[əƏıİşŞçÇöÖüÜğĞ]/g, (char) => replacements[char])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160)
    .replace(/-+$/g, '');
}
function ProductEditor({
  product,
  onSaved,
  onCancel,
  onExpired,
}) {
  const categoryResource = useCategories();
  const categoryOptions = orderedCategories(categoryResource.categories);
  const [form, setForm] = useState(() =>
    product
      ? {
          ...emptyProduct(),
          ...product,
          price: product.price ?? '',
          gallery: [...(product.gallery || [])],
        }
      : emptyProduct(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function change(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }
  function handleError(requestError) {
    if (requestError.status === 401) {
      onExpired();
    } else {
      setError(requestError.message);
    }
  }
  async function uploadImage(event, target) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) {
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Şəkil maksimum 2 MB ola bilər.');
      return;
    }
    if (target === 'gallery' && form.gallery.length >= 10) {
      setError('Qalereyada maksimum 10 şəkil ola bilər.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = new FormData();
      data.append('image', file);
      const result = await mutate(
        '/uploads',
        'POST',
        data,
      );
      if (target === 'cover') {
        change('cover_image', result.url);
      } else {
        setForm((previous) => ({
          ...previous,
          gallery: [...previous.gallery, result.url],
        }));
      }
    } catch (requestError) {
      handleError(requestError);
    } finally {
      setBusy(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    if (busy) {
      return;
    }
    if (!product && form.category_id === null) {
      setError('Məhsul üçün kateqoriya seç.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        slug: form.slug,
        category: form.category,
        category_id: form.category_id,
        short_description: form.short_description,
        description: form.description,
        price: form.price === '' ? null : form.price,
        currency: form.currency,
        cover_image: form.cover_image,
        gallery: form.gallery,
        is_published: form.is_published,
        is_featured: form.is_featured,
        is_demo: form.is_demo,
      };
      const result = await mutate(
        product ? `/products/${product.id}` : '/products',
        product ? 'PUT' : 'POST',
        payload,
      );
      onSaved(result.message);
    } catch (requestError) {
      handleError(requestError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PRODUCT EDITOR</p>
          <h2>
            {product ? 'Məhsulu redaktə et' : 'Yeni məhsul'}
          </h2>
        </div>
      </div>
      <form onSubmit={save} className="admin-form">
        <fieldset disabled={busy}>
          <div className="admin-form-grid">
            <div>
              <label htmlFor="product-name">Məhsulun adı</label>
              <input
                id="product-name"
                value={form.name}
                maxLength={160}
                required
                onChange={(event) => {
                  change('name', event.target.value);
                }}
              />
            </div>
            <div>
              <label htmlFor="product-slug">Slug / ünvan</label>
              <div className="admin-input-action">
                <input
                  id="product-slug"
                  value={form.slug}
                  maxLength={160}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  placeholder="woodland-signal"
                  required
                  onChange={(event) => {
                    change('slug', event.target.value);
                  }}
                />
                <button
                  type="button"
                  className="site-action site-action--outline"
                  onClick={() => {
                    change('slug', createSlug(form.name));
                  }}
                >
                  Addan yarat
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="product-category">Kateqoriya</label>
              <select id="product-category" value={form.category_id ?? ''}
                required={!product}
                disabled={categoryResource.loading || Boolean(categoryResource.error)}
                onChange={event => change('category_id', event.target.value === '' ? null : Number(event.target.value))}>
                <option value="">Kateqoriya seçilməyib</option>
                {categoryOptions.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
              </select>
              {categoryResource.loading && <small role="status">Kateqoriyalar yüklənir...</small>}
              {categoryResource.error && <p role="alert">{categoryResource.error} <button type="button" onClick={categoryResource.reload}>Yenidən yoxla</button></p>}
              {product && form.category_id === null && <small>Məhsulu uyğun yeni kateqoriyaya yerləşdir.</small>}
            </div>
            <div className="admin-price-row">
              <div>
                <label htmlFor="product-price">Qiymət</label>
                <input
                  id="product-price"
                  type="number"
                  min="0"
                  max="9999999999.99"
                  step="0.01"
                  placeholder="Boş = sorğu əsasında"
                  value={form.price}
                  onChange={(event) => {
                    change('price', event.target.value);
                  }}
                />
              </div>
              <div>
                <label htmlFor="product-currency">Valyuta</label>
                <select
                  id="product-currency"
                  value={form.currency}
                  onChange={(event) => {
                    change('currency', event.target.value);
                  }}
                >
                  <option value="AZN">AZN</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          </div>
          <label htmlFor="product-short">Qısa təsvir</label>
          <textarea
            id="product-short"
            rows={3}
            maxLength={350}
            value={form.short_description}
            onChange={(event) => {
              change('short_description', event.target.value);
            }}
          />
          <label htmlFor="product-description">
            Ətraflı təsvir
          </label>
          <textarea
            id="product-description"
            rows={7}
            maxLength={10000}
            value={form.description}
            onChange={(event) => {
              change('description', event.target.value);
            }}
          />
          <div className="admin-form-grid">
            <section>
              <h3>Örtük şəkli</h3>
              <p className="admin-muted">
                JPG, PNG, WebP. Maksimum 2 MB.
              </p>
              {form.cover_image && (
                <div className="admin-image-item">
                  <img
                    src={form.cover_image}
                    alt="Məhsulun örtük şəkli"
                  />
                  <button
                    type="button"
                    className="site-action site-action--outline"
                    onClick={() => change('cover_image', null)}
                  >
                    Örtüyü çıxar
                  </button>
                </div>
              )}
              <label htmlFor="cover-upload">
                Örtük şəklini seç
              </label>
              <input
                id="cover-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  uploadImage(event, 'cover');
                }}
              />
            </section>
            <section>
              <h3>Qalereya</h3>
              <p className="admin-muted">
                {form.gallery.length} / 10 şəkil.
                Şəkilləri bir-bir əlavə et.
              </p>
              <div className="admin-gallery">
                {form.gallery.map((image, index) => (
                  <div
                    key={image}
                    className="admin-image-item"
                  >
                    <img
                      src={image}
                      alt={`Qalereya şəkli ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="site-action site-action--outline"
                      onClick={() => {
                        change(
                          'gallery',
                          form.gallery.filter(
                            (item) => item !== image,
                          ),
                        );
                      }}
                    >
                      Çıxar
                    </button>
                  </div>
                ))}
              </div>
              <label htmlFor="gallery-upload">
                Qalereyaya şəkil əlavə et
              </label>
              <input
                id="gallery-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={form.gallery.length >= 10}
                onChange={(event) => {
                  uploadImage(event, 'gallery');
                }}
              />
            </section>
          </div>
          <div className="admin-options">
            {[
              ['is_published', 'Saytda dərc et'],
              ['is_featured', 'Seçilmiş məhsul kimi işarələ'],
              ['is_demo', 'Nümunə konsept kimi işarələ'],
            ].map(([field, label]) => (
              <label key={field} className="admin-check">
                <input
                  type="checkbox"
                  checked={form[field]}
                  onChange={(event) => {
                    change(field, event.target.checked);
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="action-row">
            <button
              type="submit"
              className="site-action site-action--gold"
            >
              {product ? 'Dəyişiklikləri saxla' : 'Məhsulu yarat'}
            </button>
            <button
              type="button"
              className="site-action site-action--outline"
              onClick={onCancel}
            >
              Ləğv et
            </button>
          </div>
        </fieldset>
        {busy && (
          <p className="admin-muted" role="status">
            Əməliyyat yerinə yetirilir...
          </p>
        )}
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [canLogin, setCanLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    published: 0,
  });
  // undefined — редактор закрыт, null — новый товар.
  const [editing, setEditing] = useState(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function initialize() {
      setLoading(true);
      setError('');
      setAdmin(null);
      setCanLogin(false);
      setProducts([]);
      setEditing(undefined);
      try {
        await adminRequest('/csrf', {
          signal: controller.signal,
        });
        if (controller.signal.aborted) {
          return;
        }
        setCanLogin(true);
        let session;
        try {
          session = await adminRequest('/me', {
            signal: controller.signal,
          });
        } catch (requestError) {
          if (requestError.status === 401) {
            return;
          }
          throw requestError;
        }
        if (controller.signal.aborted) {
          return;
        }
        setAdmin(session.admin);
        const catalog = await adminRequest('/products', {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setProducts(catalog.data);
          setSummary(catalog.summary);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    initialize();
    return () => controller.abort();
  }, [attempt]);
  function reload() {
    setAttempt((previous) => previous + 1);
  }
  function handleExpired() {
    setNotice('Sessiya bitdi. Yenidən daxil ol.');
    reload();
  }
  async function handleLogin(event) {
    event.preventDefault();
    if (busy) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await mutate('/login', 'POST', {
        email,
        password,
      });
      setPassword('');
      setNotice('');
      reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function handleLogout() {
    setBusy(true);
    setError('');
    try {
      await mutate('/logout', 'POST');
      setPassword('');
      setNotice('');
      reload();
    } catch (requestError) {
      if (requestError.status === 401) {
        handleExpired();
      } else {
        setError(requestError.message);
      }
    } finally {
      setBusy(false);
    }
  }
  async function deleteProduct(product) {
    if (
      !window.confirm(
        `"${product.name}" məhsulunu silmək istəyirsən?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await mutate(
        `/products/${product.id}`,
        'DELETE',
      );
      setNotice(result.message);
      reload();
    } catch (requestError) {
      if (requestError.status === 401) {
        handleExpired();
      } else {
        setError(requestError.message);
      }
    } finally {
      setBusy(false);
    }
  }
  if (loading) {
    return (
      <main className="admin-shell">
        <div className="admin-card" role="status">
          Məlumat yüklənir...
        </div>
      </main>
    );
  }
  if (!admin) {
    return (
      <main className="admin-shell admin-shell--login">
        <section className="admin-card admin-login">
          <Link className="text-link" to="/">
            ← Sayta qayıt
          </Link>
          <p className="eyebrow">PHOENIX FORGE / ADMIN</p>
          <h1>İdarəetmə paneli.</h1>
          {notice && (
            <p className="admin-muted" role="status">
              {notice}
            </p>
          )}
          <form onSubmit={handleLogin}>
            <fieldset disabled={busy || !canLogin}>
              <label htmlFor="admin-email">Elektron poçt</label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                maxLength={254}
                value={email}
                required
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
              />
              <label htmlFor="admin-password">Parol</label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                required
                onChange={(event) => {
                  setPassword(event.target.value);
                }}
              />
              <button
                type="submit"
                className="site-action site-action--gold"
              >
                {busy ? 'Yoxlanılır...' : 'Daxil ol ↗'}
              </button>
            </fieldset>
          </form>
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          {!canLogin && (
            <button
              type="button"
              className="site-action site-action--outline"
              onClick={reload}
            >
              Bağlantını yenilə
            </button>
          )}
        </section>
      </main>
    );
  }
  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">PHOENIX FORGE / ADMIN</p>
          <h1>Salam, {admin.name}.</h1>
          <p className="admin-muted">{admin.email}</p>
        </div>
        <div className="action-row">
          <Link
            className="site-action site-action--outline"
            to="/"
          >
            Sayta bax ↗
          </Link>
          <button
            type="button"
            className="site-action site-action--gold"
            disabled={busy}
            onClick={handleLogout}
          >
            Çıxış
          </button>
        </div>
      </header>
      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <div className="admin-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="site-action site-action--outline"
            onClick={reload}
          >
            Yenidən yoxla
          </button>
        </div>
      )}
      {editing !== undefined ? (
        <ProductEditor
          key={editing?.id ?? 'new'}
          product={editing}
          onCancel={() => setEditing(undefined)}
          onExpired={handleExpired}
          onSaved={(message) => {
            setNotice(message);
            reload();
          }}
        />
      ) : (
        <>
          <section className="admin-stats">
            {[
              ['Bütün məhsullar', summary.total],
              ['Dərc edilmiş', summary.published],
              [
                'Gizli məhsullar',
                summary.total - summary.published,
              ],
            ].map(([label, value]) => (
              <article className="admin-card" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
          </section>
          <section className="admin-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">CATALOG MANAGEMENT</p>
                <h2>Məhsullar</h2>
                <p className="admin-muted">Son 100 məhsul</p>
              </div>
              <button
                type="button"
                className="site-action site-action--gold"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setNotice('');
                  setEditing(null);
                }}
              >
                + Yeni məhsul
              </button>
            </div>
            {products.length === 0 ? (
              <p className="admin-muted">
                Hələ məhsul əlavə edilməyib.
              </p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Məhsul</th>
                      <th scope="col">Status</th>
                      <th scope="col">Əməliyyatlar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <strong>{product.name}</strong>
                          <small>{product.slug}</small>
                          {product.is_demo && (
                            <span className="demo-label">
                              NÜMUNƏ
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={
                              product.is_published
                                ? 'admin-status admin-status--published'
                                : 'admin-status'
                            }
                          >
                            {product.is_published
                              ? 'Dərc edilib'
                              : 'Gizlidir'}
                          </span>
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="site-action site-action--outline"
                              disabled={busy}
                              onClick={() => {
                                setError('');
                                setNotice('');
                                setEditing(product);
                              }}
                            >
                              Redaktə et
                            </button>
                            {product.is_published && (
                              <Link
                                className="text-link"
                                to={`/catalog/${product.slug}`}
                              >
                                Bax ↗
                              </Link>
                            )}
                            <button
                              type="button"
                              className="site-action admin-delete"
                              disabled={busy}
                              onClick={() => {
                                deleteProduct(product);
                              }}
                            >
                              Sil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
export default AdminPage;
