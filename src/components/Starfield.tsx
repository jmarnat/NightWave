import { useEffect, useRef } from 'react';

type Star = { x: number; y: number; r: number; a: number; twinkle: number; drift: number };

const DENSITY = 0.0002; // stars per CSS pixel^2 -- tuned to stay cheap on a Pi

/**
 * Canvas starfield with slow vertical drift and gentle twinkling.
 * Canvas keeps the DOM flat (hundreds of divs would be far heavier).
 */
export function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stars: Star[] = [];
    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round(width * height * DENSITY);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.1 + 0.25,
        a: Math.random() * 0.5 + 0.25,
        twinkle: Math.random() * 0.001 + 0.004,
        drift: Math.random() * 0.02 + 0.004,
      }));
    };

    const render = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const star of stars) {
        const alpha = reduceMotion
          ? star.a
          : star.a + Math.sin(t * star.twinkle) * 0.22;
        ctx.globalAlpha = Math.max(0.05, Math.min(1, alpha));
        ctx.fillStyle = '#dfe9ff';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();

        if (!reduceMotion) {
          star.y += star.drift;
          if (star.y > height) {
            star.y = -2;
            star.x = Math.random() * width;
          }
        }
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(render);
    };

    resize();
    frame = requestAnimationFrame(render);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}