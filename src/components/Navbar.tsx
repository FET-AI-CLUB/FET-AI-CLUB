import { useState } from 'react';
import { Link, useLocation } from '../router/Router';
import { CloseIcon, MenuIcon, MoonIcon, NavbarLogoMark, SunIcon } from './Icons';

interface NavbarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about-us/' },
  { label: 'Initiatives', to: '/our-initiatives/' },
  { label: 'Opportunities', to: '/our-initiatives/opportunities/' },
  { label: 'Join', to: '/connect/' },
  { label: 'Portal', to: '/portal/' },
  { label: 'Quiz Arena', to: '/quiz/' },
  { label: 'Blog', to: '/blog/' },
];

export function Navbar({ theme, onToggleTheme }: NavbarProps) {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (to === '/our-initiatives/') {
      return (
        (pathname.startsWith('/our-initiatives/') &&
          !pathname.startsWith('/our-initiatives/opportunities/')) ||
        pathname.startsWith('/learn/')
      );
    }
    if (to === '/portal/') {
      return pathname.startsWith('/portal/') || pathname.startsWith('/checkin/');
    }
    return pathname.startsWith(to);
  };

  return (
    <>
      <nav aria-label="Main" className="navbar">
        <div className="navbar__inner">
          <div className="navbar__items">
            <button
              type="button"
              className="navbar__toggle"
              aria-label="Toggle navigation bar"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon />
            </button>

            <Link to="/" className="navbar__brand">
              <span className="navbar__logo">
                <NavbarLogoMark />
              </span>
              <b className="navbar__title">FET AI Club</b>
            </Link>

            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`navbar__link${isActive(item.to) ? ' navbar__link--active' : ''}`}
                aria-current={isActive(item.to) ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="navbar__items--right">
            <button
              type="button"
              className="theme-toggle"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              aria-label={`Switch between dark and light mode (currently ${theme} mode)`}
            >
              {theme === 'light' ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </div>
      </nav>

      {drawerOpen && (
        <>
          <div
            className="navbar-drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="navbar-drawer" aria-label="Mobile navigation">
            <div className="navbar-drawer__header">
              <Link to="/" className="navbar__brand" onClick={() => setDrawerOpen(false)}>
                <span className="navbar__logo">
                  <NavbarLogoMark />
                </span>
                <b className="navbar__title">FET AI Club</b>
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
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`navbar-drawer__link${
                    isActive(item.to) ? ' navbar-drawer__link--active' : ''
                  }`}
                  onClick={() => setDrawerOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
