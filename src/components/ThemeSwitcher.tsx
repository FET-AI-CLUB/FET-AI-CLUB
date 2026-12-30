interface ThemeSwitcherProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
}

/** Minimal geometric half-eclipse contrast icon + tactile sliding pill switch. */
export function ThemeSwitcher({ theme, onToggle }: ThemeSwitcherProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`theme-dock ${isDark ? 'theme-dock--dark' : ''}`}
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      <span className="theme-dock__track" aria-hidden="true">
        <span className="theme-dock__thumb">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            className="theme-dock__icon"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.1" />
            <path
              d="M12 3a9 9 0 0 1 0 18V3Z"
              fill="currentColor"
              transform={isDark ? 'rotate(180 12 12)' : undefined}
            />
          </svg>
        </span>
      </span>
      <span className="theme-dock__label">{isDark ? 'Dark' : 'Light'}</span>
    </button>
  );
}
