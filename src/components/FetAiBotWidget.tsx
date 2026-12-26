import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from '../router/Router';
import {
  FET_AI_QUICK_PROMPTS,
  fetAiAssistantService,
  type FetAiMessage,
} from '../services/fetAiAssistantService';

function FetAiOrbIcon({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <ellipse
        cx="18"
        cy="18"
        rx="15"
        ry="7.5"
        transform="rotate(-24 18 18)"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <path
        d="M11 26L18 9L25 26"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="20.5" r="2.2" fill="currentColor" />
      <circle cx="29.5" cy="9.5" r="2.5" fill="#7be0c3" />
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
  const [messages, setMessages] = useState<FetAiMessage[]>([WELCOME_MESSAGE]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
          role="dialog"
          aria-modal="false"
          aria-label="FET AI Club Assistant"
        >
          <header className="fet-ai-header">
            <div className="fet-ai-header__id">
              <span className="fet-ai-avatar">
                <FetAiOrbIcon size={22} />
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
        type="button"
        className={`fet-ai-launcher ${open ? 'fet-ai-launcher--open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close FET AI assistant' : 'Ask FET AI assistant'}
        aria-expanded={open}
      >
        <span className="fet-ai-launcher__pulse" aria-hidden="true" />
        <FetAiOrbIcon size={26} />
        <span className="fet-ai-launcher__label">FET AI</span>
      </button>
    </div>
  );
}
