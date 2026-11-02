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
  ProductPage,
  StudioPage,
  NotFoundPage,
} from './pages/SitePages.jsx';

import AboutPage from './pages/AboutPage.jsx';
import ContactPage from './pages/ContactPage.jsx';

import AdminPage from './pages/AdminPage.jsx';

import CategoriesAdminPage from './pages/CategoriesAdminPage.jsx';

import SiteEditorPage from './pages/SiteEditorPage.jsx';

import {
  SiteProvider,
  SiteSocials,
  ManagedHomePage,
} from './components/SiteContent.jsx';

import {
  CatalogProvider,
} from './components/CatalogContext.jsx';

import {
  CatalogNavigation,
  CatalogPage,
} from './components/CatalogExperience.jsx';

import './site.css';
import './catalog-structure.css';
import './catalog-header-fix.css';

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

            <small>
              CUSTOM DESIGN ATELIER
            </small>
          </span>
        </Link>

        <nav
          className="main-navigation"
          aria-label="Əsas naviqasiya"
        >
          <NavLink to="/about">
            Haqqımızda
          </NavLink>

          <CatalogNavigation />

          <NavLink to="/contact">
            Əlaqə
          </NavLink>

          <Link
            className="phnx-nav-studio"
            to="/studio"
          >
            Öz dizaynını yarat ↗
          </Link>
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <Link to="/">
          PHOENIX FORGE
        </Link>

        <span>
          DESIGN / PRINT / COAT
        </span>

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
        <NavLink
          to="/admin"
          end
        >
          Məhsullar
        </NavLink>

        <NavLink to="/admin/categories">
          Kateqoriyalar
        </NavLink>

        <NavLink to="/admin/site">
          Sayt redaktoru
        </NavLink>

        <Link to="/">
          Sayta qayıt ↗
        </Link>
      </nav>

      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <CatalogProvider>
        <ScrollToTop />

        <Routes>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin"
              element={<AdminPage />}
            />

            <Route
              path="/admin/categories"
              element={<CategoriesAdminPage />}
            />

            <Route
              path="/admin/site"
              element={<SiteEditorPage />}
            />
          </Route>

          <Route element={<PublicLayout />}>
            <Route
              index
              element={<ManagedHomePage />}
            />

            <Route
              path="/about"
              element={<AboutPage />}
            />

            <Route
              path="/contact"
              element={<ContactPage />}
            />

            <Route
              path="/catalog"
              element={<CatalogPage />}
            />

            <Route
              path="/catalog/category/:categorySlug"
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
      </CatalogProvider>
    </BrowserRouter>
  );
}