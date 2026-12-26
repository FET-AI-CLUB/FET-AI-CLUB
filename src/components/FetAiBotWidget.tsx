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
const EDGE_MARGIN = 14;
const DRAG_THRESHOLD_PX = 6;

interface Position {
  x: number;
  y: number;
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

/** Clean, minimal chat bubble icon — no sparkles, orbits, or robot clichés. */
function FetAiChatIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H11l-4.2 3.3c-.45.35-1.1.03-1.1-.54V16H7.5A2.5 2.5 0 0 1 5 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 9h7M8.5 12h4.5"
        stroke="currentColor"
        strokeWidth="1.9"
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
  text: "Hi! I'm **FET AI** — your guide to the **FET Artificial Intelligence Club**.\nAsk me about upcoming dates, activities, joining the club, QR attendance & badges, Live Quiz Arena, Core Team, tutorials, or navigating the app.",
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
  const [messages, setMessages] = useState<FetAiMessage[]>([WELCOME_MESSAGE]);

  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [pos, setPos] = useState<Position>(() => {
    if (typeof window === 'undefined') return { x: 22, y: 22 };
    try {
      const saved = localStorage.getItem(POS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Position>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampPosition({ x: parsed.x, y: parsed.y }, 112, 48);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return getDefaultPosition(112, 48);
  });

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const syncClamp = useCallback((candidate?: Position) => {
    const rect = launcherRef.current?.getBoundingClientRect();
    const w = rect?.width || 112;
    const h = rect?.height || 48;
    setPos((prev) => clampPosition(candidate ?? prev, w, h));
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

  // Position chat panel smartly so it stays on screen regardless of where the icon is dragged
  const getPanelStyle = () => {
    if (typeof window === 'undefined') return {};
    const isBottomHalf = pos.y > window.innerHeight * 0.45;
    const isRightHalf = pos.x > window.innerWidth * 0.45;
    const btnRect = launcherRef.current?.getBoundingClientRect();
    const btnH = btnRect?.height || 48;
    const btnW = btnRect?.width || 56;

    const style: Record<string, string | number> = {};
    if (isRightHalf) {
      style.right = Math.max(EDGE_MARGIN, window.innerWidth - (pos.x + btnW));
    } else {
      style.left = Math.max(EDGE_MARGIN, pos.x);
    }
    if (isBottomHalf) {
      style.bottom = Math.max(EDGE_MARGIN, window.innerHeight - pos.y + 10);
    } else {
      style.top = Math.max(EDGE_MARGIN, pos.y + btnH + 10);
    }
    return style;
  };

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
          className="fet-ai-panel"
          style={getPanelStyle()}
          role="dialog"
          aria-modal="false"
          aria-label="FET AI Club Assistant"
        >
          <header className="fet-ai-header">
            <div className="fet-ai-header__id">
              <span className="fet-ai-avatar">
                <FetAiChatIcon size={20} />
              </span>
              <div>
                <div className="fet-ai-title">FET AI</div>
                <div className="fet-ai-subtitle">Club guide &amp; navigator</div>
              </div>
            </div>
            <div className="fet-ai-header__actions">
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
                title="Close FET AI"
                aria-label="Close FET AI"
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
              placeholder="Ask about events, joining, quizzes..."
              aria-label="Message FET AI"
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
        aria-label={open ? 'Close FET AI assistant (drag to move)' : 'Open FET AI assistant (drag to move)'}
        aria-expanded={open}
        title="Click to chat · Drag to move"
      >
        <FetAiChatIcon size={21} />
        <span className="fet-ai-launcher__label">FET AI</span>
      </button>
    </div>
  );
}
