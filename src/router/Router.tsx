import {
  createContext,
  useContext,
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  pathname: '/',
  search: '',
  hash: '',
  navigate: () => {},
});

export function normalizePath(path: string): string {
  const [withoutHash] = path.split('#');
  const [clean] = withoutHash.split('?');
  if (!clean || clean === '/') return '/';
  return clean.endsWith('/') ? clean : `${clean}/`;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(() => ({
    pathname: normalizePath(window.location.pathname),
    search: window.location.search,
    hash: window.location.hash,
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocation({
        pathname: normalizePath(window.location.pathname),
        search: window.location.search,
        hash: window.location.hash,
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (to.startsWith('http://') || to.startsWith('https://') || to.startsWith('mailto:')) {
      window.open(to, '_blank', 'noopener,noreferrer');
      return;
    }

    const [beforeHash, rawHash] = to.split('#');
    const [rawPath, rawSearch] = beforeHash.split('?');
    const targetPath = rawPath ? normalizePath(rawPath) : location.pathname;
    const targetSearch = rawSearch ? `?${rawSearch}` : '';
    const targetHash = rawHash ? `#${rawHash}` : '';
    const fullUrl = `${targetPath}${targetSearch}${targetHash}`;

    if (
      targetPath !== location.pathname ||
      targetSearch !== location.search ||
      targetHash !== location.hash
    ) {
      window.history.pushState({}, '', fullUrl);
      setLocation({ pathname: targetPath, search: targetSearch, hash: targetHash });
    }

    if (targetHash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(targetHash.slice(1));
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <RouterContext.Provider
      value={{ pathname: location.pathname, search: location.search, hash: location.hash, navigate }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useLocation() {
  return useContext(RouterContext);
}

export function useNavigate() {
  return useContext(RouterContext).navigate;
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
}

export function Link({ to, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useLocation();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

export function matchRoute(pattern: string, pathname: string): Record<string, string> | null {
  const pSegs = normalizePath(pattern).split('/').filter(Boolean);
  const aSegs = normalizePath(pathname).split('/').filter(Boolean);
  if (pSegs.length !== aSegs.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < pSegs.length; i++) {
    if (pSegs[i].startsWith(':')) {
      params[pSegs[i].slice(1)] = decodeURIComponent(aSegs[i]);
    } else if (pSegs[i] !== aSegs[i]) {
      return null;
    }
  }
  return params;
}
