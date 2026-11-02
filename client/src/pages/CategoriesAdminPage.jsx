import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useCategories, orderedCategories, categoryPath } from '../components/CatalogContext.jsx';
import '../admin.css';

const empty = () => ({ name: '', slug: '', parent_id: '', sort_order: 10 });
async function request(path, options = {}) {
  const response = await fetch(`/api/admin${path}`, { credentials: 'same-origin', ...options });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('API cavabı alınmadı.');
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.message || 'Sorğu alınmadı.'), { status: response.status });
  return body;
}
export default function CategoriesAdminPage() {
  const { categories, loading, error: categoryError, reload } = useCategories();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  useEffect(() => {
    const controller = new AbortController();
    request('/me', { signal: controller.signal })
      .then(() => { if (!controller.signal.aborted) setAuthenticated(true); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, []);
  function change(key, value) { setForm(previous => ({ ...previous, [key]: value })); }
  function reset() { setEditing(null); setForm(empty()); }
  async function mutate(path, method, body) {
    const csrf = await request('/csrf');
    return request(path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.csrfToken },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  function handleError(error) {
    if (error.status === 401) setAuthenticated(false);
    setError(error.message);
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      await mutate(editing ? `/categories/${editing}` : '/categories', editing ? 'PUT' : 'POST', {
        name: form.name.trim(), slug: form.slug.trim(),
        parent_id: form.parent_id === '' ? null : Number(form.parent_id),
        sort_order: Number(form.sort_order),
      });
      reset(); reload(); setNotice('Kateqoriya saxlanıldı.');
    } catch (error) { handleError(error); }
    finally { setBusy(false); }
  }
  async function remove(category) {
    if (!window.confirm(`"${category.name}" kateqoriyasını silmək istəyirsən?`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await mutate(`/categories/${category.id}`, 'DELETE');
      if (editing === category.id) reset();
      reload(); setNotice('Kateqoriya silindi.');
    } catch (error) { handleError(error); }
    finally { setBusy(false); }
  }
  if (checking) return <main className="admin-shell"><p role="status">Sessiya yoxlanılır...</p></main>;
  if (!authenticated) return <main className="admin-shell"><section className="admin-card">
    <h1>Administrator girişi</h1><p role="alert">{error || 'Sessiya bitdi.'}</p>
    <Link className="site-action site-action--gold" to="/admin">Daxil ol ↗</Link>
  </section></main>;
  const ordered = orderedCategories(categories);
  const parentOptions = ordered.filter(category => category.depth < 2 && !categoryPath(categories, category.id).some(item => item.id === editing));
  return <main className="admin-shell">
    <header className="admin-header"><div><p className="eyebrow">PHNX / CATALOG STRUCTURE</p><h1>Kateqoriyalar.</h1></div></header>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {(error || categoryError) && <p className="admin-error" role="alert">{error || categoryError}</p>}
    <section className="admin-card">
      <h2>{editing ? 'Kateqoriyanı redaktə et' : 'Yeni kateqoriya'}</h2>
      <p className="admin-muted">Maksimum 3 səviyyə. Məhsulu və ya alt bölməsi olan kateqoriya silinmir.</p>
      <form className="admin-form" onSubmit={save}><fieldset disabled={busy || loading || Boolean(categoryError)}>
        <div className="admin-form-grid">
          <div><label htmlFor="category-name">Ad</label><input id="category-name" required maxLength={80} value={form.name} onChange={event => change('name', event.target.value)} /></div>
          <div><label htmlFor="category-slug">Slug / ünvan</label><input id="category-slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} onChange={event => change('slug', event.target.value)} /><small>Slug dəyişsə, kateqoriyanın köhnə keçidi işləməyəcək.</small></div>
          <div><label htmlFor="category-parent">Üst kateqoriya</label><select id="category-parent" value={form.parent_id} onChange={event => change('parent_id', event.target.value)}>
            <option value="">Əsas istiqamət</option>{parentOptions.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
          </select></div>
          <div><label htmlFor="category-order">Sıra</label><input id="category-order" type="number" min={0} max={10000} required value={form.sort_order} onChange={event => change('sort_order', event.target.value)} /></div>
        </div>
        <div className="action-row"><button className="site-action site-action--gold" type="submit">{busy ? 'Saxlanılır...' : 'Yadda saxla'}</button>
          {editing && <button className="site-action site-action--outline" type="button" onClick={reset}>Ləğv et</button>}
        </div>
      </fieldset></form>
    </section>
    <section className="admin-card category-admin-list" aria-label="Kateqoriya siyahısı">
      {loading ? <p role="status">Kateqoriyalar yüklənir...</p> : ordered.map(category => <article key={category.id} style={{ '--category-depth': category.depth }}>
        <div><strong>{category.label}</strong><small>{category.slug} · sıra {category.sort_order}</small></div>
        <div className="action-row"><button className="site-action site-action--outline" disabled={busy} onClick={() => {
          setEditing(category.id); setError(''); setForm({ name: category.name, slug: category.slug, parent_id: category.parent_id ?? '', sort_order: category.sort_order });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}>Redaktə et</button><button className="site-action site-action--outline" disabled={busy} onClick={() => remove(category)}>Sil</button></div>
      </article>)}
      {!loading && ordered.length === 0 && !categoryError && <p>Kateqoriya yoxdur.</p>}
      {categoryError && <button className="site-action site-action--outline" onClick={reload}>Yenidən yoxla</button>}
    </section>
  </main>;
}
