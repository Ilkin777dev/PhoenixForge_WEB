import { useEffect } from 'react';

import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router';

import {
  CatalogPage,
  ProductPage,
  StudioPage,
  NotFoundPage,
} from './pages/SitePages.jsx';

import AdminPage from './pages/AdminPage.jsx';
import SiteEditorPage from './pages/SiteEditorPage.jsx';

import {
  SiteProvider,
  SiteSocials,
  ManagedHomePage,
} from './components/SiteContent.jsx';

import './site.css';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
  }, [pathname, search]);

  return null;
}

function PublicShell() {
  return (
    <div className="site-shell">
      <header className="site-header">
        <Link
          className="brand"
          to="/"
          aria-label="Phoenix Forge — ana səhifə"
        >
          <img
            className="site-logo"
            src="/brand/logo.jpg"
            alt=""
          />

          <span className="brand-text">
            PHOENIX FORGE
            <small>CUSTOM AIRSOFT ATELIER</small>
          </span>
        </Link>

        <nav
          className="main-navigation"
          aria-label="Əsas naviqasiya"
        >
          <NavLink to="/" end>
            Ana səhifə
          </NavLink>

          <NavLink to="/catalog">
            Kataloq
          </NavLink>

          <NavLink to="/studio">
            3D studiya
          </NavLink>

          <SiteSocials />
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <span>PHOENIX FORGE</span>

        <span>DESIGN / PRINT / COAT</span>

        <SiteSocials />
      </footer>
    </div>
  );
}

function PublicLayout() {
  return (
    <SiteProvider>
      <PublicShell />
    </SiteProvider>
  );
}

function AdminLayout() {
  return (
    <>
      <nav
        className="admin-page-navigation"
        aria-label="Administrator bölmələri"
      >
        <NavLink to="/admin" end>
          Məhsullar
        </NavLink>

        <NavLink to="/admin/site">
          Sayt redaktoru
        </NavLink>

        <Link to="/">Sayta qayıt ↗</Link>
      </nav>

      <Outlet />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <Routes>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminPage />} />

          <Route
            path="/admin/site"
            element={<SiteEditorPage />}
          />
        </Route>

        <Route element={<PublicLayout />}>
          <Route index element={<ManagedHomePage />} />

          <Route
            path="/catalog"
            element={<CatalogPage />}
          />

          <Route
            path="/catalog/:slug"
            element={<ProductPage />}
          />

          <Route
            path="/studio"
            element={<StudioPage />}
          />

          <Route
            path="*"
            element={<NotFoundPage />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;