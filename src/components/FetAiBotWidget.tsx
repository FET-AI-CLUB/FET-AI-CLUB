import {
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation } from '../router/Router';
import {
  FET_AI_QUICK_PROMPTS,
  fetAiAssistantService,
  type FetAiMessage,
} from '../services/fetAiAssistantService';

const POS_STORAGE_KEY = 'fet-ai-launcher-pos';
const SIZE_STORAGE_KEY = 'sigma-panel-size';
const EDGE_MARGIN = 14;
const PANEL_GAP = 10;
const DRAG_THRESHOLD_PX = 6;
const DEFAULT_PANEL_SIZE = { width: 356, height: 430 };
const EXPANDED_PANEL_SIZE = { width: 460, height: 560 };
const MIN_PANEL_SIZE = { width: 290, height: 280 };
const MAX_PANEL_SIZE = { width: 620, height: 740 };

interface Position {
  x: number;
  y: number;
}

interface PanelSize {
  width: number;
  height: number;
}

function clampSize(size: PanelSize, maxW = MAX_PANEL_SIZE.width, maxH = MAX_PANEL_SIZE.height): PanelSize {
  const safeMaxW = Math.max(MIN_PANEL_SIZE.width, Math.min(MAX_PANEL_SIZE.width, maxW));
  const safeMaxH = Math.max(MIN_PANEL_SIZE.height, Math.min(MAX_PANEL_SIZE.height, maxH));
  return {
    width: Math.round(Math.min(Math.max(MIN_PANEL_SIZE.width, size.width), safeMaxW)),
    height: Math.round(Math.min(Math.max(MIN_PANEL_SIZE.height, size.height), safeMaxH)),
  };
}

function clampPosition(pos: Position, btnWidth: number, btnHeight: number): Position {
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - btnWidth - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - btnHeight - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, pos.y), maxY),
  };
}

function getDefaultPosition(btnWidth: number, btnHeight: number): Position {
  return clampPosition(
    {
      x: window.innerWidth - btnWidth - 22,
      y: window.innerHeight - btnHeight - 22,
    },
    btnWidth,
    btnHeight
  );
}

function FetAiOrbIcon({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      {/* Antenna */}
      <line
        x1="18"
        y1="5.5"
        x2="18"
        y2="10.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="18" cy="4.2" r="2.3" fill="#7be0c3" />
      {/* Side receiver ears */}
      <rect x="3" y="16" width="3.5" height="7" rx="1.75" fill="currentColor" />
      <rect x="29.5" y="16" width="3.5" height="7" rx="1.75" fill="currentColor" />
      {/* Rounded bot-sign head */}
      <rect
        x="7"
        y="10.5"
        width="22"
        height="18"
        rx="6"
        stroke="currentColor"
        strokeWidth="2.3"
      />
      {/* Visor bar */}
      <rect
        x="10.5"
        y="14.5"
        width="15"
        height="7.5"
        rx="3.75"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Expressive bot eyes */}
      <circle cx="14.5" cy="18.25" r="1.8" fill="currentColor" />
      <circle cx="21.5" cy="18.25" r="1.8" fill="currentColor" />
      {/* Friendly mouth / signal line */}
      <path
        d="M14.5 25c1 1 2.2 1.4 3.5 1.4s2.5-.4 3.5-1.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderInlineBold(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="fet-ai-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <span key={key}>{part}</span>;
  });
}

function FormattedBotText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="fet-ai-text">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="fet-ai-spacer" />;
        return <p key={i}>{renderInlineBold(line, `l-${i}`)}</p>;
      })}
    </div>
  );
}

const WELCOME_MESSAGE: FetAiMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm **Sigma** — the AI assistant for the **FET Artificial Intelligence Club**.\nAsk me about upcoming dates, activities, joining the club, QR attendance & badges, Live Quiz Arena, Core Team, tutorials, or navigating the app.",
  links: [
    { label: 'Events & Dates', to: '/our-initiatives/opportunities/' },
    { label: 'Join the Club', to: '/connect/' },
  ],
  source: 'knowledge',
};

export function FetAiBotWidget() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [messages, setMessages] = useState<FetAiMessage[]>([WELCOME_MESSAGE]);

  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [panelSize, setPanelSize] = useState<PanelSize>(() => {
    if (typeof window === 'undefined') return DEFAULT_PANEL_SIZE;
    try {
      const saved = localStorage.getItem(SIZE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PanelSize>;
        if (typeof parsed.width === 'number' && typeof parsed.height === 'number') {
          return clampSize(
            { width: parsed.width, height: parsed.height },
            window.innerWidth - EDGE_MARGIN * 2,
            window.innerHeight - 96
          );
        }
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_PANEL_SIZE;
  });

  const [pos, setPos] = useState<Position>(() => {
    if (typeof window === 'undefined') return { x: 22, y: 22 };
    try {
      const saved = localStorage.getItem(POS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Position>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampPosition({ x: parsed.x, y: parsed.y }, 104, 48);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return getDefaultPosition(104, 48);
  });

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const resizeStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    dirX: 1 | -1;
    dirY: 1 | -1;
  } | null>(null);

  const syncClamp = useCallback((candidate?: Position) => {
    const rect = launcherRef.current?.getBoundingClientRect();
    const w = rect?.width || 104;
    const h = rect?.height || 48;
    setPos((prev) => clampPosition(candidate ?? prev, w, h));
    setViewport({ w: window.innerWidth, h: window.innerHeight });
  }, []);

  useEffect(() => {
    syncClamp();
    const onResize = () => syncClamp();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [syncClamp, open]);

  useEffect(() => {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage errors
    }
  }, [pos]);

  useEffect(() => {
    try {
      localStorage.setItem(SIZE_STORAGE_KEY, JSON.stringify(panelSize));
    } catch {
      // Ignore storage errors
    }
  }, [panelSize]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking, open]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (!ds.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      ds.moved = true;
      setDragging(true);
    }
    if (ds.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      setPos(clampPosition({ x: ds.originX + dx, y: ds.originY + dy }, rect.width, rect.height));
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!ds.moved) {
      setOpen((prev) => !prev);
    }
  };

  const handlePointerCancel = () => {
    dragStateRef.current = null;
    setDragging(false);
  };

  // Choose whichever vertical side has more room so the panel header is ALWAYS visible on desktop
  const btnH = 48;
  const btnW = open ? 52 : 104;
  const spaceAbove = pos.y - PANEL_GAP - EDGE_MARGIN;
  const spaceBelow = viewport.h - (pos.y + btnH) - PANEL_GAP - EDGE_MARGIN;
  const openUpward = spaceAbove >= spaceBelow || spaceAbove >= 360;
  const isRightHalf = pos.x > viewport.w * 0.45;
  const isMobile = viewport.w <= 640;

  const availableH = Math.max(MIN_PANEL_SIZE.height, openUpward ? spaceAbove : spaceBelow);
  const availableW = Math.max(MIN_PANEL_SIZE.width, viewport.w - EDGE_MARGIN * 2);

  const clampedPanel = isMobile
    ? { width: viewport.w - 24, height: Math.min(Math.round(viewport.h * 0.72), 480) }
    : clampSize(panelSize, availableW, availableH);

  const panelStyle: Record<string, string | number> = isMobile
    ? {
        left: 12,
        right: 12,
        bottom: Math.min(Math.max(76, viewport.h - pos.y + 8), Math.max(76, viewport.h - clampedPanel.height - EDGE_MARGIN)),
        width: 'auto',
        height: clampedPanel.height,
        maxHeight: Math.max(240, viewport.h - 90),
      }
    : {
        width: clampedPanel.width,
        height: clampedPanel.height,
        maxWidth: availableW,
        maxHeight: Math.max(MIN_PANEL_SIZE.height, viewport.h - EDGE_MARGIN * 2),
        ...(isRightHalf
          ? { right: Math.max(EDGE_MARGIN, viewport.w - (pos.x + btnW)) }
          : { left: Math.max(EDGE_MARGIN, pos.x) }),
        ...(openUpward
          ? {
              bottom: Math.min(
                Math.max(EDGE_MARGIN, viewport.h - pos.y + PANEL_GAP),
                Math.max(EDGE_MARGIN, viewport.h - clampedPanel.height - EDGE_MARGIN)
              ),
            }
          : {
              top: Math.min(
                Math.max(EDGE_MARGIN, pos.y + btnH + PANEL_GAP),
                Math.max(EDGE_MARGIN, viewport.h - clampedPanel.height - EDGE_MARGIN)
              ),
            }),
      };

  const handleResizePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    resizeStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startW: clampedPanel.width,
      startH: clampedPanel.height,
      dirX: isRightHalf ? -1 : 1,
      dirY: openUpward ? -1 : 1,
    };
    setResizing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const rs = resizeStateRef.current;
    if (!rs || rs.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = (e.clientX - rs.startX) * rs.dirX;
    const dy = (e.clientY - rs.startY) * rs.dirY;
    setPanelSize(clampSize({ width: rs.startW + dx, height: rs.startH + dy }, availableW, availableH));
  };

  const handleResizePointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const rs = resizeStateRef.current;
    if (!rs || rs.pointerId !== e.pointerId) return;
    resizeStateRef.current = null;
    setResizing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const isExpanded = clampedPanel.width >= 430 || clampedPanel.height >= 520;
  const toggleExpandSize = () => {
    const target = isExpanded ? DEFAULT_PANEL_SIZE : EXPANDED_PANEL_SIZE;
    setPanelSize(clampSize(target, availableW, availableH));
  };

  const resizeCornerClass = `fet-ai-resize-handle ${openUpward ? 'is-top' : 'is-bottom'} ${
    isRightHalf ? 'is-left' : 'is-right'
  }`;

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || thinking) return;

    const userMsg: FetAiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setThinking(true);

    const reply = await fetAiAssistantService.ask(trimmed, nextHistory, pathname);
    const botMsg: FetAiMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: reply.text,
      links: reply.links,
      source: reply.source,
    };

    setMessages((prev) => [...prev, botMsg]);
    setThinking(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const clearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setInput('');
  };

  return (
    <div className="fet-ai-root">
      {open && (
        <section
          className={`fet-ai-panel ${resizing ? 'fet-ai-panel--resizing' : ''}`}
          style={panelStyle}
          role="dialog"
          aria-modal="false"
          aria-label="Sigma — FET AI Club Assistant"
        >
          {!isMobile && (
            <button
              type="button"
              className={resizeCornerClass}
              onPointerDown={handleResizePointerDown}
              onPointerMove={handleResizePointerMove}
              onPointerUp={handleResizePointerUp}
              onPointerCancel={handleResizePointerUp}
              aria-label="Drag to resize Sigma chat window"
              title="Drag to resize"
            />
          )}

          <header className="fet-ai-header">
            <div className="fet-ai-header__id">
              <span className="fet-ai-avatar">
                <FetAiOrbIcon size={22} />
              </span>
              <div>
                <div className="fet-ai-title">Sigma</div>
                <div className="fet-ai-subtitle">FET AI Club · Guide</div>
              </div>
            </div>
            <div className="fet-ai-header__actions">
              {!isMobile && (
                <button
                  type="button"
                  className="fet-ai-icon-btn"
                  onClick={toggleExpandSize}
                  title={isExpanded ? 'Compact window' : 'Expand window'}
                  aria-label={isExpanded ? 'Compact Sigma window' : 'Expand Sigma window'}
                >
                  {isExpanded ? '⤡' : '⤢'}
                </button>
              )}
              <button
                type="button"
                className="fet-ai-icon-btn"
                onClick={clearChat}
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                ↺
              </button>
              <button
                type="button"
                className="fet-ai-icon-btn"
                onClick={() => setOpen(false)}
                title="Close Sigma"
                aria-label="Close Sigma"
              >
                ×
              </button>
            </div>
          </header>

          <div className="fet-ai-body">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`fet-ai-msg fet-ai-msg--${msg.role}`}
              >
                {msg.role === 'assistant' ? (
                  <>
                    <FormattedBotText text={msg.text} />
                    {msg.links && msg.links.length > 0 && (
                      <div className="fet-ai-links">
                        {msg.links.map((lk) => (
                          <Link
                            key={`${msg.id}-${lk.to}`}
                            to={lk.to}
                            className="fet-ai-link-pill"
                            onClick={() => {
                              if (window.innerWidth <= 640) setOpen(false);
                            }}
                          >
                            {lk.label} →
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p>{msg.text}</p>
                )}
              </div>
            ))}

            {thinking && (
              <div className="fet-ai-msg fet-ai-msg--assistant fet-ai-thinking" aria-live="polite">
                <span />
                <span />
                <span />
              </div>
            )}

            {messages.length <= 1 && !thinking && (
              <div className="fet-ai-chips" aria-label="Suggested questions">
                {FET_AI_QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="fet-ai-chip"
                    onClick={() => void sendPrompt(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          <form className="fet-ai-composer" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Sigma about events, joining, quizzes..."
              aria-label="Message Sigma"
              maxLength={400}
            />
            <button
              type="submit"
              className="fet-ai-send"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
            >
              Send
            </button>
          </form>
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        className={`fet-ai-launcher ${open ? 'fet-ai-launcher--open' : ''} ${dragging ? 'fet-ai-launcher--dragging' : ''}`}
        style={{ left: pos.x, top: pos.y }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        aria-label={open ? 'Close Sigma assistant (drag to move)' : 'Open Sigma assistant (drag to move)'}
        aria-expanded={open}
        title="Click to chat with Sigma · Drag to move"
      >
        <FetAiOrbIcon size={24} />
        <span className="fet-ai-launcher__label">Sigma</span>
      </button>
    </div>
  );
}
