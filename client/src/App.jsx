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
import CompletedWorksPage from './pages/CompletedWorksPage.jsx';

import AdminPage from './pages/AdminPage.jsx';
import CategoriesAdminPage from './pages/CategoriesAdminPage.jsx';
import SiteEditorPage from './pages/SiteEditorPage.jsx';
import CompletedWorksAdminPage from './pages/CompletedWorksAdminPage.jsx';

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
import './admin-ui.css';

const adminLinks = [
  {
    to: '/admin',
    label: 'Məhsullar',
    mark: '01',
  },
  {
    to: '/admin/categories',
    label: 'Kateqoriyalar',
    mark: '02',
  },
  {
    to: '/admin/completed-works',
    label: 'Təhvil verilmiş işlər',
    mark: '03',
  },
  {
    to: '/admin/site',
    label: 'Sayt redaktoru',
    mark: '04',
  },
];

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
            <small>CUSTOM DESIGN ATELIER</small>
          </span>
        </Link>

        <nav
          className="main-navigation"
          aria-label="Əsas naviqasiya"
        >
          <NavLink to="/about">Haqqımızda</NavLink>

          <CatalogNavigation />

          <NavLink to="/contact">Əlaqə</NavLink>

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
        <Link to="/">PHOENIX FORGE</Link>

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
  const { pathname } = useLocation();

  const current = adminLinks.find(
    (link) => link.to === pathname,
  );

  return (
    <div className="phnx-admin">
      <a
        className="phnx-admin-skip"
        href="#admin-content"
      >
        Məzmuna keç
      </a>

      <aside className="phnx-admin-sidebar">
        <Link
          className="phnx-admin-brand"
          to="/admin"
        >
          <img src="/brand/logo.jpg" alt="" />

          <span>
            PHOENIX FORGE
            <small>İDARƏETMƏ PANELİ</small>
          </span>
        </Link>

        <p className="phnx-admin-nav-label">
          İŞ SAHƏSİ
        </p>

        <nav
          className="phnx-admin-nav"
          aria-label="Administrator bölmələri"
        >
          {adminLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/admin'}
            >
              <span aria-hidden="true">
                {link.mark}
              </span>

              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="phnx-admin-sidebar-bottom">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Saytı aç ↗
          </a>

          <small>
            PHNX / CONTENT MANAGEMENT
          </small>
        </div>
      </aside>

      <div className="phnx-admin-main">
        <header className="phnx-admin-topbar">
          <div>
            <span>İdarəetmə</span>

            <strong>
              {current?.label || 'PHOENIX FORGE'}
            </strong>
          </div>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Sayta bax ↗
          </a>
        </header>

        <div
          className="phnx-admin-content"
          id="admin-content"
          tabIndex={-1}
        >
          <Outlet />
        </div>
      </div>
    </div>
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
              path="/admin/completed-works"
              element={<CompletedWorksAdminPage />}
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
              path="/completed-works"
              element={<CompletedWorksPage />}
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