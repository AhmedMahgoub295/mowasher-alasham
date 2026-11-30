import React, { useEffect, useRef } from 'react';

// Light 3D particle network: nodes rotate in perspective and react to pointer/touch. Canvas 2D only, no libraries.
export function Bg3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const cx = cv.getContext('2d'); if (!cx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    const N = small ? 38 : 70; const LINK = small ? 1.05 : 1.0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0, H = 0;
    const resize = () => { W = window.innerWidth; H = Math.min(340, Math.round(window.innerHeight * 0.45)); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener('resize', resize);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const P = Array.from({ length: N }, () => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: rnd() * 2 - 1, s: 0.6 + rnd() * 1.2, h: rnd() }));
    let tx = 0, ty = 0, ax = 0, ay = 0, raf = 0, t0 = performance.now(), last = 0;
    const move = (e: PointerEvent | TouchEvent) => { const p: any = 'touches' in e ? e.touches[0] : e; if (!p) return; tx = (p.clientX / window.innerWidth - 0.5) * 2; ty = (p.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', move as any, { passive: true }); window.addEventListener('touchmove', move as any, { passive: true });
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; last = now; // ~30fps
      const dark = document.documentElement.dataset.ep === 'dark';
      const t = (now - t0) / 1000;
      ax += (tx - ax) * 0.05; ay += (ty - ay) * 0.05;
      const ry = t * 0.08 + ax * 0.6, rx = ay * 0.4 + Math.sin(t * 0.05) * 0.15;
      const cy = Math.cos(ry), sy = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx);
      cx.clearRect(0, 0, W, H);
      const R = Math.min(W, H * 1.6) * 0.5; const pr: { x: number; y: number; z: number; s: number; h: number }[] = [];
      for (const p of P) {
        const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
        const y2 = p.y * cX - z1 * sX, z2 = p.y * sX + z1 * cX;
        const k = 1 / (1.9 - z2 * 0.7);
        pr.push({ x: W / 2 + x1 * R * k * 1.5, y: H / 2 + y2 * R * k * 1.5, z: z2, s: p.s * k, h: p.h });
      }
      const lc = dark ? '120,170,255' : '70,100,220';
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, dz = P[i].z - P[j].z; const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < LINK * 0.55) { cx.strokeStyle = `rgba(${lc},${((1 - d / (LINK * 0.55)) * 0.22).toFixed(3)})`; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(pr[i].x, pr[i].y); cx.lineTo(pr[j].x, pr[j].y); cx.stroke(); }
      }
      for (const p of pr) {
        const a = 0.18 + (p.z + 1) * 0.16; const c = p.h > 0.66 ? (dark ? '170,140,255' : '112,72,232') : p.h > 0.33 ? (dark ? '80,210,190' : '11,138,124') : lc;
        cx.fillStyle = `rgba(${c},${a.toFixed(3)})`; cx.beginPath(); cx.arc(p.x, p.y, 1.6 * p.s + 0.8, 0, 6.2832); cx.fill();
      }
      if (reduce) { cancelAnimationFrame(raf); }
    };
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else if (!reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } };
    document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move as any); window.removeEventListener('touchmove', move as any); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="ep-bg3d" />;
}
