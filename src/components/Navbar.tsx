import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from '../router/Router';
import { CloseIcon, MenuIcon, NavbarLogoMark } from './Icons';

interface NavTabItem {
  label: string;
  to: string;
  badge?: string;
  icon: ReactNode;
}

const iconProps = {
  width: 15,
  height: 15,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const NAV_TABS: NavTabItem[] = [
  {
    label: 'Home',
    to: '/',
    icon: (
      <svg {...iconProps}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
        <path d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6" />
      </svg>
    ),
  },
  {
    label: 'About',
    to: '/about-us/',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 19.5c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5" />
      </svg>
    ),
  },
  {
    label: 'Initiatives',
    to: '/our-initiatives/',
    badge: '5',
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="4" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="4" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="14" width="7" height="6" rx="1.5" />
        <rect x="13.5" y="14" width="7" height="6" rx="1.5" />
      </svg>
    ),
  },
  {
    label: 'Tutorials',
    to: '/our-initiatives/tutorials/',
    icon: (
      <svg {...iconProps}>
        <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22V6.5Z" />
        <path d="M20 6.5A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2V6.5Z" />
      </svg>
    ),
  },
  {
    label: 'Events',
    to: '/our-initiatives/opportunities/',
    icon: (
      <svg {...iconProps}>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
      </svg>
    ),
  },
  {
    label: 'Quiz Arena',
    to: '/quiz/',
    badge: 'Live',
    icon: (
      <svg {...iconProps}>
        <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />
      </svg>
    ),
  },
  {
    label: 'Blog',
    to: '/blog/',
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
];

const QUICK_JUMP_ITEMS = [
  { label: 'Home', path: '/', section: 'Club' },
  { label: 'Who We Are & Core Team', path: '/about-us/', section: 'Club' },
  { label: 'Our Initiatives & FET Labs', path: '/our-initiatives/', section: 'Programs' },
  { label: 'FET Labs — 5 Applied Build Domains', path: '/our-initiatives/fet-labs/', section: 'Programs' },
  { label: 'Machine Learning Tutorials', path: '/our-initiatives/tutorials/', section: 'Learning' },
  { label: '2026–2027 Curriculum', path: '/our-initiatives/tutorials/2026-2027/', section: 'Learning' },
  { label: 'Journal Club Archive', path: '/our-initiatives/journal-club/', section: 'Learning' },
  { label: 'Events & Opportunities', path: '/our-initiatives/opportunities/', section: 'Community' },
  { label: 'Live Quiz Arena', path: '/quiz/', section: 'Interactive' },
  { label: 'Join the Club (Registration)', path: '/connect/', section: 'Account' },
  { label: 'Donate & Contribute', path: '/donate/', section: 'Support' },
  { label: 'Member Portal & QR Check-in', path: '/portal/', section: 'Account' },
  { label: 'Engineering Blog', path: '/blog/', section: 'Stories' },
];

function getContextSlug(pathname: string): string {
  if (pathname === '/') return 'club';
  if (pathname.startsWith('/about-us/')) return 'about';
  if (pathname.startsWith('/our-initiatives/tutorials/')) return 'tutorials';
  if (pathname.startsWith('/our-initiatives/fet-labs/')) return 'fet-labs';
  if (pathname.startsWith('/our-initiatives/journal-club/')) return 'journal-club';
  if (pathname.startsWith('/our-initiatives/opportunities/')) return 'events';
  if (pathname.startsWith('/our-initiatives/')) return 'initiatives';
  if (pathname.startsWith('/learn/tutorials/')) return 'lesson';
  if (pathname.startsWith('/connect/')) return 'join';
  if (pathname.startsWith('/donate/') || pathname.startsWith('/contribute/')) return 'support';
  if (pathname.startsWith('/portal/') || pathname.startsWith('/checkin/')) return 'portal';
  if (pathname.startsWith('/quiz/')) return 'quiz-arena';
  if (pathname.startsWith('/blog/')) return 'blog';
  if (pathname.startsWith('/admin/')) return 'admin';
  return 'club';
}

export function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (to === '/our-initiatives/') {
      return (
        pathname === '/our-initiatives/' || pathname.startsWith('/our-initiatives/fet-labs/')
      );
    }
    if (to === '/our-initiatives/tutorials/') {
      return (
        pathname.startsWith('/our-initiatives/tutorials/') ||
        pathname.startsWith('/learn/tutorials/') ||
        pathname.startsWith('/our-initiatives/journal-club/')
      );
    }
    return pathname.startsWith(to);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.key === '/' && !inEditable && !paletteOpen) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === 'Escape' && paletteOpen) {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen]);

  useEffect(() => {
    if (!paletteOpen) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [paletteOpen]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_JUMP_ITEMS;
    return QUICK_JUMP_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
    );
  }, [query]);

  const goToResult = (path: string) => {
    setPaletteOpen(false);
    setQuery('');
    navigate(path);
  };

  const slug = getContextSlug(pathname);

  return (
    <>
      <header aria-label="Main" className="gh-header">
        {/* Top global utility bar (GitHub-style) */}
        <div className="gh-topbar">
          <div className="gh-topbar__left">
            <button
              type="button"
              className="navbar__toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon />
            </button>

            <Link to="/" className="gh-brand">
              <span className="gh-logo">
                <NavbarLogoMark />
              </span>
              <span className="gh-org">FET AI Club</span>
            </Link>

            <span className="gh-slash" aria-hidden="true">
              /
            </span>

            <span className="gh-context-pill" title={`Current section: ${slug}`}>
              {slug}
            </span>
          </div>

          <div className="gh-topbar__right">
            <button
              type="button"
              className="gh-search-btn"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick search or jump to a page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.8-3.8" />
              </svg>
              <span className="gh-search-btn__text">
                Type <kbd>/</kbd> to jump
              </span>
            </button>

            <Link
              to="/connect/"
              className={`gh-action-btn${pathname.startsWith('/connect/') ? ' gh-action-btn--active' : ''}`}
            >
              Join
            </Link>
            <Link
              to="/portal/"
              className={`gh-action-btn gh-action-btn--primary${
                pathname.startsWith('/portal/') || pathname.startsWith('/checkin/')
                  ? ' gh-action-btn--active'
                  : ''
              }`}
            >
              Portal
            </Link>
          </div>
        </div>

        {/* Underline icon-tab navigation strip (GitHub-style) */}
        <nav className="gh-tabs" aria-label="Primary sections">
          <div className="gh-tabs__scroll">
            {NAV_TABS.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`gh-tab${active ? ' gh-tab--active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="gh-tab__icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge && <span className="gh-tab__badge">{item.badge}</span>}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <>
          <div
            className="navbar-drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="navbar-drawer" aria-label="Mobile navigation">
            <div className="navbar-drawer__header">
              <Link to="/" className="gh-brand" onClick={() => setDrawerOpen(false)}>
                <span className="gh-logo">
                  <NavbarLogoMark />
                </span>
                <b className="gh-org">FET AI Club</b>
              </Link>
              <button
                type="button"
                className="theme-toggle"
                aria-label="Close navigation menu"
                onClick={() => setDrawerOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="navbar-drawer__links">
              {NAV_TABS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`navbar-drawer__link gh-drawer-link${
                    isActive(item.to) ? ' navbar-drawer__link--active' : ''
                  }`}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="gh-tab__icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge && <span className="gh-tab__badge">{item.badge}</span>}
                </Link>
              ))}
              <Link
                to="/connect/"
                className={`navbar-drawer__link gh-drawer-link${
                  pathname.startsWith('/connect/') ? ' navbar-drawer__link--active' : ''
                }`}
                onClick={() => setDrawerOpen(false)}
              >
                <span>Join the Club</span>
              </Link>
              <Link
                to="/portal/"
                className={`navbar-drawer__link gh-drawer-link${
                  pathname.startsWith('/portal/') ? ' navbar-drawer__link--active' : ''
                }`}
                onClick={() => setDrawerOpen(false)}
              >
                <span>Member Portal</span>
              </Link>
            </div>
          </aside>
        </>
      )}

      {/* Quick Jump Command Palette */}
      {paletteOpen && (
        <div
          className="gh-palette-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation search"
          onClick={() => setPaletteOpen(false)}
        >
          <div className="gh-palette" onClick={(e) => e.stopPropagation()}>
            <div className="gh-palette__input-row">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.8-3.8" />
              </svg>
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a page, tutorial, or club section..."
                aria-label="Search club pages"
              />
              <button
                type="button"
                className="gh-palette__esc"
                onClick={() => setPaletteOpen(false)}
              >
                Esc
              </button>
            </div>

            <div className="gh-palette__list">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    className="gh-palette__item"
                    onClick={() => goToResult(item.path)}
                  >
                    <span className="gh-palette__label">{item.label}</span>
                    <span className="gh-palette__meta">{item.section}</span>
                  </button>
                ))
              ) : (
                <div className="gh-palette__empty">No matching pages found.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
