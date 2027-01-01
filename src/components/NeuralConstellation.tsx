import { useEffect, useRef } from 'react';

interface NodePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  tint: 'accent' | 'mint' | 'gold';
}

export function NeuralConstellation() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let width = 0;
    let height = 0;
    const mouse = { x: -9999, y: -9999, active: false };
    let nodes: NodePoint[] = [];

    const buildNodes = () => {
      const area = width * height;
      const count = Math.max(54, Math.min(115, Math.round(area / 10200)));
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.36,
        vy: (Math.random() - 0.5) * 0.36,
        r: i % 9 === 0 ? 2.8 : i % 4 === 0 ? 2.1 : 1.5,
        tint: i % 11 === 0 ? 'gold' : i % 7 === 0 ? 'mint' : 'accent',
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildNodes();
    };

    const getPalette = () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      return {
        isDark,
        lineBase: isDark ? '186, 134, 244' : '91, 24, 138',
        lineAlpha: isDark ? 0.38 : 0.2,
        mouseLine: isDark ? '123, 224, 195' : '61, 12, 92',
        accent: isDark ? 'rgba(202, 160, 250, 0.92)' : 'rgba(61, 12, 92, 0.62)',
        mint: isDark ? 'rgba(110, 231, 183, 0.9)' : 'rgba(16, 148, 120, 0.62)',
        gold: isDark ? 'rgba(250, 204, 21, 0.85)' : 'rgba(180, 122, 14, 0.56)',
        glow: isDark ? 10 : 0,
      };
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const pal = getPalette();
      const maxDist = Math.min(152, Math.max(106, width * 0.125));

      // Move nodes
      if (!prefersReduced) {
        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;
          n.x = Math.max(0, Math.min(width, n.x));
          n.y = Math.max(0, Math.min(height, n.y));
        }
      }

      // Connecting constellation lines
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const strength = 1 - dist / maxDist;
            ctx.strokeStyle = `rgba(${pal.lineBase}, ${(strength * pal.lineAlpha).toFixed(3)})`;
            ctx.lineWidth = strength * 1.15;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Interactive cursor tether lines
        if (mouse.active) {
          const mdx = a.x - mouse.x;
          const mdy = a.y - mouse.y;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < 155) {
            const ms = 1 - mDist / 155;
            ctx.strokeStyle = `rgba(${pal.mouseLine}, ${(ms * (pal.isDark ? 0.55 : 0.3)).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      // Glowing neural nodes
      for (const n of nodes) {
        const color = n.tint === 'mint' ? pal.mint : n.tint === 'gold' ? pal.gold : pal.accent;
        ctx.save();
        if (pal.glow > 0) {
          ctx.shadowBlur = pal.glow;
          ctx.shadowColor = color;
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(draw);
      }
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active =
        mouse.x >= 0 && mouse.x <= rect.width && mouse.y >= 0 && mouse.y <= rect.height;
    };

    const onLeave = () => {
      mouse.active = false;
    };

    resize();
    draw();

    const parent = canvas.parentElement;
    window.addEventListener('resize', resize);
    parent?.addEventListener('pointermove', onMove);
    parent?.addEventListener('pointerleave', onLeave);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      parent?.removeEventListener('pointermove', onMove);
      parent?.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="neural-constellation" aria-hidden="true" />;
}
