import { useEffect, useState } from 'react';
import { FetAiBotWidget } from './components/FetAiBotWidget';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { ArchiveYearPage } from './pages/ArchiveYearPage';
import { BlogPage } from './pages/BlogPage';
import { ConnectPage } from './pages/ConnectPage';
import { DonatePage } from './pages/DonatePage';
import { FetLabsPage } from './pages/FetLabsPage';
import { HomePage } from './pages/HomePage';
import { InitiativesPage } from './pages/InitiativesPage';
import { JournalClubPage } from './pages/JournalClubPage';
import { MemberPortalPage } from './pages/MemberPortalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { PartnersPage } from './pages/PartnersPage';
import { QuizArenaPage } from './pages/QuizArenaPage';
import { TutorialDetailPage } from './pages/TutorialDetailPage';
import { TutorialsPage } from './pages/TutorialsPage';
import { matchRoute, RouterProvider, useLocation } from './router/Router';

function AppRoutes() {
  const { pathname } = useLocation();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('fet-ai-theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('fet-ai-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const base = 'FET Artificial Intelligence Club';
    if (pathname === '/') document.title = `Home | ${base}`;
    else if (pathname === '/about-us/') document.title = `About Us | ${base}`;
    else if (pathname === '/partners/') document.title = `Partners | ${base}`;
    else if (pathname === '/our-initiatives/') document.title = `Our Initiatives | ${base}`;
    else if (pathname === '/our-initiatives/tutorials/') {
      document.title = `Tutorials and learning materials | ${base}`;
    } else if (pathname === '/our-initiatives/fet-labs/') document.title = `FET Labs | ${base}`;
    else if (pathname === '/our-initiatives/opportunities/') {
      document.title = `Events & opportunities | ${base}`;
    } else if (pathname === '/our-initiatives/journal-club/') {
      document.title = `Journal Club | ${base}`;
    } else if (pathname === '/connect/') document.title = `Join & Connect | ${base}`;
    else if (pathname === '/donate/' || pathname === '/contribute/') {
      document.title = `Support & Contribute | ${base}`;
    } else if (pathname === '/portal/' || pathname === '/checkin/') {
      document.title = `Member Portal | ${base}`;
    } else if (pathname === '/sadmin12/') document.title = `Admin Console | ${base}`;
    else if (pathname === '/quiz/') document.title = `Quiz Arena | ${base}`;
    else if (pathname.startsWith('/blog/')) document.title = `Blog | ${base}`;
    else if (pathname.startsWith('/learn/tutorials/')) document.title = `Tutorial | ${base}`;
    else document.title = `404 — Page Not Found | ${base}`;
  }, [pathname]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const renderPage = () => {
    if (pathname === '/') return <HomePage />;
    if (pathname === '/about-us/') return <AboutPage />;
    if (pathname === '/partners/') return <PartnersPage />;
    if (pathname === '/our-initiatives/') return <InitiativesPage />;
    if (pathname === '/our-initiatives/tutorials/') return <TutorialsPage />;
    if (pathname === '/our-initiatives/fet-labs/') return <FetLabsPage />;
    if (pathname === '/our-initiatives/opportunities/') return <OpportunitiesPage />;
    if (pathname === '/our-initiatives/journal-club/') return <JournalClubPage />;
    if (pathname === '/connect/') return <ConnectPage />;
    if (pathname === '/donate/' || pathname === '/contribute/') return <DonatePage />;
    if (pathname === '/portal/' || pathname === '/checkin/') return <MemberPortalPage />;
    if (pathname === '/sadmin12/') return <AdminPage />;
    if (pathname === '/quiz/') return <QuizArenaPage />;
    if (pathname === '/blog/') return <BlogPage />;

    const blogMatch = matchRoute('/blog/:slug/', pathname);
    if (blogMatch) return <BlogPage slug={blogMatch.slug} />;

    const yearMatch = matchRoute('/our-initiatives/tutorials/:year/', pathname);
    if (yearMatch) return <ArchiveYearPage yearSlug={yearMatch.year} />;

    const tutMatch = matchRoute('/learn/tutorials/:slug/', pathname);
    if (tutMatch) return <TutorialDetailPage slug={tutMatch.slug} />;

    return <NotFoundPage />;
  };

  return (
    <div className="app-shell">
      <a className="skip-to-content" href="#main-content">
        Skip to main content
      </a>
      <Navbar />
      <div id="main-content" className="main-wrapper">
        {renderPage()}
      </div>
      <Footer />
      <ThemeSwitcher theme={theme} onToggle={toggleTheme} />
      <FetAiBotWidget />
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AppRoutes />
    </RouterProvider>
  );
}
