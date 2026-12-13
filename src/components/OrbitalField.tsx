import { useEffect, useRef } from 'react';

/**
 * OrbitalField — Kinetic geometric backdrop inspired by the orbital Ai emblem
 * of FET Artificial Intelligence Club. Elliptical trajectories rotate smoothly
 * in opposing directions while satellite nodes glide along each tilted orbit
 * and respond subtly to pointer movement.
 */
export function OrbitalField({ compact = false }: { compact?: boolean }) {
  const fieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      targetX = nx * 12;
      targetY = ny * 8;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;
      el.style.setProperty('--parallax-x', `${currentX.toFixed(2)}px`);
      el.style.setProperty('--parallax-y', `${currentY.toFixed(2)}px`);
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (compact) {
    return (
      <div ref={fieldRef} className="orbital-field orbital-field--compact" aria-hidden="true">
        <svg viewBox="0 0 640 320" fill="none" className="orbital-svg orbital-svg--right">
          <g transform="translate(470, 155) rotate(-18) scale(1, 0.36)">
            <g className="orbit-spin-slow">
              <circle cx="0" cy="0" r="240" stroke="var(--soc-line)" strokeWidth="2.2" />
              <circle cx="240" cy="0" r="7" fill="var(--soc-accent)" />
            </g>
            <g className="orbit-spin-reverse">
              <circle
                cx="0"
                cy="0"
                r="190"
                stroke="var(--soc-line)"
                strokeWidth="2"
                strokeDasharray="10 14"
              />
              <circle cx="-190" cy="0" r="6" fill="var(--soc-pixel-blue)" />
            </g>
            <g className="orbit-spin-medium">
              <circle
                cx="0"
                cy="0"
                r="138"
                stroke="var(--soc-pixel-periwinkle)"
                strokeOpacity="0.7"
                strokeWidth="2.4"
              />
              <circle cx="0" cy="-138" r="5.5" fill="var(--soc-pixel-green)" />
              <circle cx="96" cy="98" r="4.5" fill="var(--soc-pixel-pink)" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div ref={fieldRef} className="orbital-field" aria-hidden="true">
      {/* Left sweeping kinetic orbital constellation */}
      <svg viewBox="0 0 500 500" fill="none" className="orbital-svg orbital-svg--left">
        <g transform="translate(105, 245) rotate(-24) scale(1, 0.37)">
          {/* Outer orbit */}
          <g className="orbit-spin-slow">
            <circle cx="0" cy="0" r="280" stroke="var(--soc-line)" strokeWidth="2.2" />
            <circle cx="280" cy="0" r="8" fill="var(--soc-accent)" />
            <circle cx="-140" cy="242" r="5" fill="var(--soc-pixel-periwinkle)" />
          </g>

          {/* Second orbit (counter-rotating) */}
          <g className="orbit-spin-reverse">
            <circle
              cx="0"
              cy="0"
              r="224"
              stroke="var(--soc-pixel-blue)"
              strokeOpacity="0.4"
              strokeWidth="2.2"
              strokeDasharray="12 14"
            />
            <circle cx="224" cy="0" r="7" fill="var(--soc-pixel-blue)" />
          </g>

          {/* Third orbit */}
          <g className="orbit-spin-medium">
            <circle
              cx="0"
              cy="0"
              r="168"
              stroke="var(--soc-pixel-periwinkle)"
              strokeOpacity="0.78"
              strokeWidth="2.4"
            />
            <circle cx="-118" cy="-118" r="6" fill="var(--soc-pixel-green)" />
            <circle cx="168" cy="0" r="5" fill="var(--soc-accent)" />
          </g>

          {/* Inner core orbit */}
          <g className="orbit-spin-fast">
            <circle
              cx="0"
              cy="0"
              r="112"
              stroke="var(--soc-pixel-pink)"
              strokeWidth="2.6"
              strokeDasharray="8 10"
            />
            <circle cx="0" cy="112" r="5.5" fill="var(--soc-pixel-periwinkle)" />
          </g>
        </g>

        {/* Engineering coordinate crosshair */}
        <g className="orbital-float">
          <line x1="34" y1="68" x2="66" y2="68" stroke="var(--soc-line)" strokeWidth="1.2" />
          <line x1="50" y1="52" x2="50" y2="84" stroke="var(--soc-line)" strokeWidth="1.2" />
          <circle cx="50" cy="68" r="2.8" fill="var(--soc-accent)" />
        </g>
      </svg>

      {/* Right sweeping kinetic orbital constellation */}
      <svg viewBox="0 0 500 500" fill="none" className="orbital-svg orbital-svg--right">
        <g transform="translate(395, 255) rotate(16) scale(1, 0.37)">
          <g className="orbit-spin-reverse-slow">
            <circle cx="0" cy="0" r="286" stroke="var(--soc-line)" strokeWidth="2.2" />
            <circle cx="-286" cy="0" r="8.5" fill="var(--soc-accent)" />
            <circle cx="143" cy="-247" r="5" fill="var(--soc-pixel-green)" />
          </g>

          <g className="orbit-spin-medium">
            <circle
              cx="0"
              cy="0"
              r="228"
              stroke="var(--soc-pixel-blue)"
              strokeOpacity="0.45"
              strokeWidth="2.2"
              strokeDasharray="12 12"
            />
            <circle cx="-228" cy="0" r="6.5" fill="var(--soc-pixel-periwinkle)" />
            <circle cx="160" cy="160" r="5" fill="var(--soc-pixel-blue)" />
          </g>

          <g className="orbit-spin-reverse">
            <circle
              cx="0"
              cy="0"
              r="170"
              stroke="var(--soc-pixel-periwinkle)"
              strokeOpacity="0.68"
              strokeWidth="2.2"
            />
            <circle cx="0" cy="-170" r="6" fill="var(--soc-pixel-blue)" />
          </g>

          <g className="orbit-spin-fast">
            <circle
              cx="0"
              cy="0"
              r="114"
              stroke="var(--soc-pixel-green)"
              strokeOpacity="0.6"
              strokeWidth="2.4"
              strokeDasharray="6 10"
            />
            <circle cx="-114" cy="0" r="5" fill="var(--soc-pixel-pink)" />
          </g>
        </g>

        <g className="orbital-float">
          <line x1="422" y1="422" x2="454" y2="422" stroke="var(--soc-line)" strokeWidth="1.2" />
          <line x1="438" y1="406" x2="438" y2="438" stroke="var(--soc-line)" strokeWidth="1.2" />
          <circle cx="438" cy="422" r="2.8" fill="var(--soc-pixel-blue)" />
        </g>
      </svg>
    </div>
  );
}
