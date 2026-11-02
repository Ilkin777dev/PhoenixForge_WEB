import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useCategories } from './CatalogContext.jsx';

export default function CatalogNavigation() {
  const { categories, loading, error } = useCategories();
  const ref = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);
  useEffect(() => {
    function close(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && ref.current?.contains(event.target)) return;
      if (ref.current) ref.current.open = false;
    }
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 901px)');
    function update() {
      ref.current?.querySelectorAll('.catalog-menu-group').forEach(group => { group.open = media.matches; });
    }
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [categories]);
  const childrenOf = id => categories.filter(item => item.parent_id === id);
  return <details className="catalog-menu" ref={ref}>
    <summary className={pathname.startsWith('/catalog') ? 'active' : ''}>Kataloq <span aria-hidden="true">⌄</span></summary>
    <div className="catalog-mega">
      <Link className="catalog-all" to="/catalog" onClick={() => { ref.current.open = false; }}>Bütün kataloq ↗</Link>
      {loading ? <p role="status">Kateqoriyalar yüklənir...</p> : error ? <p role="alert">{error}</p> :
        <div className="catalog-mega-grid">{childrenOf(null).map(root =>
          <section key={root.id}>
            <Link className="catalog-root-link" to={`/catalog/category/${root.slug}`}>{root.name}</Link>
            {childrenOf(root.id).map(child => <details className="catalog-menu-group" key={child.id}>
              <summary>{child.name}</summary>
              <Link to={`/catalog/category/${child.slug}`}>Bütün {child.name} ↗</Link>
              {childrenOf(child.id).map(leaf => <Link key={leaf.id} to={`/catalog/category/${leaf.slug}`}>{leaf.name}</Link>)}
            </details>)}
          </section>
        )}</div>}
      <Link className="catalog-studio-link" to="/studio">Öz dizaynını yarat — 3D studiya ↗</Link>
    </div>
  </details>;
}
