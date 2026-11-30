import React, { useCallback, useEffect, useState } from 'react';

export function FileCard({ children, lang, dir }: { children: React.ReactNode; lang?: string; dir?: string }) {
  return <main className="file-card" lang={lang} dir={dir}>{children}</main>;
}
export function Caption({ children }: { children: React.ReactNode }) { return <p className="k-caption">{children}</p>; }
export function Closing({ children }: { children: React.ReactNode }) { return <p className="k-closing">{children}</p>; }
export function Callout({ title, tone, children }: { title: string; tone?: string; children: React.ReactNode }) {
  return <div className={'k-callout ' + (tone || 'note')} role="note"><strong>{title}</strong><div>{children}</div></div>;
}
export function Group({ label, heading, children }: { label?: string; heading?: string; children: React.ReactNode }) {
  return <section className="k-group">{label && <div className="k-label">{label}</div>}{heading && <h3>{heading}</h3>}{children}</section>;
}
export function Facts({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return <dl className="k-facts">{items.map((i, n) => <div key={n}><dt>{i.label}</dt><dd><bdi dir="ltr">{i.value}</bdi></dd></div>)}</dl>;
}
export function ChoiceRow({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return <div className="k-choice"><div className="k-label">{label}</div><div className="k-chips" role="radiogroup" aria-label={label}>
    {options.map(o => <button type="button" role="radio" aria-checked={value === o.value} key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div></div>;
}
export function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="k-field"><span className="k-label">{label}</span><input type="text" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} /></label>;
}
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a className="k-link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
export function useLocalState<T>(key: string, init: T): [T, (v: T) => void, { ready: boolean; message?: string }] {
  const [v, setV] = useState<T>(init);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(key); if (raw !== null) setV(JSON.parse(raw)); } catch { /* private mode */ }
    setReady(true);
  }, [key]);
  const set = useCallback((n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ } }, [key]);
  return [v, set, { ready }];
}
