import React, { useEffect, useRef } from 'react';
import { STOCKS } from './lib';

// Header animation: today's biggest-traded stocks as 3D bars on a rotating ring.
// Green rises above the baseline, red falls below it, height follows today's % change. Canvas 2D only.
export function Bg3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const cx = cv.getContext('2d'); if (!cx) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const small = window.innerWidth < 600;
    const items = [...STOCKS].filter(s => s.ch !== undefined).sort((a, b) => (b.val || 0) - (a.val || 0)).slice(0, small ? 26 : 40)
      .map((s, i, a) => ({ ch: Math.max(-4, Math.min(4, s.ch)) / 4, ang: (i / a.length) * Math.PI * 2, ph: (i * 1.7) % 6.28 }));
    let W = 0, H = 0;
    const resize = () => { W = window.innerWidth; W = Math.min(window.innerWidth, 820); H = 130; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener('resize', resize);
    let tx = 0, ty = 0, ax = 0, ay = 0, raf = 0, last = 0; const t0 = performance.now();
    const move = (e: PointerEvent | TouchEvent) => { const p: any = 'touches' in e ? e.touches[0] : e; if (!p) return; tx = (p.clientX / window.innerWidth - 0.5) * 2; ty = (p.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', move as any, { passive: true }); window.addEventListener('touchmove', move as any, { passive: true });
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33) return; last = now;
      const dark = document.documentElement.dataset.ep === 'dark';
      const t = (now - t0) / 1000; const grow = reduce ? 1 : Math.min(1, t / 1.6); const e = 1 - Math.pow(1 - grow, 3);
      ax += (tx - ax) * 0.05; ay += (ty - ay) * 0.05;
      const rot = t * 0.12 + ax * 0.9; const tilt = 0.32 + ay * 0.18;
      cx.clearRect(0, 0, W, H);
      const base = H * 0.5, Rr = Math.min(W * 0.42, 240), Hh = H * 0.42;
      const pts = items.map(it => {
        const a = it.ang + rot; const x = Math.cos(a), z = Math.sin(a);
        const k = 1 / (1.8 - z * 0.6); const sway = reduce ? 0 : Math.sin(t * 1.3 + it.ph) * 0.05;
        const yb = z * Math.sin(tilt) * Rr * 0.12; // ring depth tilts the baseline
        return { X: W / 2 + x * Rr * 1.7 * k, Y: base + yb * k, k, z, h: (it.ch + sway) * Hh * e * k, up: it.ch >= 0 };
      }).sort((p, q) => p.z - q.z);
      // baseline glow
      cx.strokeStyle = dark ? 'rgba(150,175,255,.22)' : 'rgba(70,100,220,.22)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(W / 2, base, Rr * 1.7 * 0.85, Rr * 0.12 * 0.8, 0, 0, 6.2832); cx.stroke();
      for (const p of pts) {
        const a = 0.35 + (p.z + 1) * 0.3; const c = p.up ? (dark ? '70,220,160' : '15,159,110') : (dark ? '255,120,134' : '220,53,69');
        const w = Math.max(2.5, 6 * p.k);
        cx.strokeStyle = `rgba(${c},${a.toFixed(3)})`; cx.lineWidth = w; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(p.X, p.Y); cx.lineTo(p.X, p.Y - p.h); cx.stroke();
        cx.fillStyle = `rgba(${c},${Math.min(1, a + 0.15).toFixed(3)})`; cx.beginPath(); cx.arc(p.X, p.Y - p.h, w * 0.75, 0, 6.2832); cx.fill();
      }
      if (reduce && grow >= 1) cancelAnimationFrame(raf);
    };
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } };
    document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move as any); window.removeEventListener('touchmove', move as any); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="ep-bg3d" />;
}
