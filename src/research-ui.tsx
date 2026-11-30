import React, { useState } from 'react';
import { big, dir, nameOf, num, pct, price, secOf } from './lib';
import { Caption, useLocalState } from './kit';

const COLS = [
  { k: 'c', l: 'السعر', get: (s: any) => s.c, fmt: price },
  { k: 'ch', l: 'التغير %', get: (s: any) => s.ch, fmt: pct },
  { k: 'val', l: 'السيولة (جنيه)', get: (s: any) => s.val, fmt: big },
  { k: 'mc', l: 'القيمة السوقية (جنيه)', get: (s: any) => s.mc, fmt: big },
  { k: 'pe', l: 'P/E', get: (s: any) => s.pe > 0 ? s.pe : undefined, fmt: (v: number) => num(v, 1) },
  { k: 'dy', l: 'عائد التوزيع %', get: (s: any) => s.f?.dy, fmt: (v: number) => num(v, 2) + '%' },
  { k: 'roe', l: 'ROE %', get: (s: any) => s.f?.roe, fmt: (v: number) => num(v, 1) + '%' },
];
export function Results({ rows, children, open, star, verdict, complianceOnly = false, hideStar = false }: { rows: any[]; children: React.ReactNode; open: (t: string) => void; star: (s: any) => React.ReactNode; verdict: (s: any) => React.ReactNode; complianceOnly?: boolean; hideStar?: boolean }) {
  const [view, setView] = useLocalState('ep-results-view.v1', 'cards');
  const [cols, setCols] = useLocalState<string[]>('ep-results-cols.v1', ['c', 'ch', 'val']);
  const [order, setOrder] = useState<{ k: string; asc: boolean } | null>(null);
  const selected = COLS.filter(c => cols.includes(c.k));
  const display = [...rows];
  if (order) { const c = COLS.find(c => c.k === order.k)!; display.sort((a, b) => { const av = c.get(a), bv = c.get(b); if (av == null) return bv == null ? 0 : 1; if (bv == null) return -1; return (order.asc ? 1 : -1) * (av - bv); }); }
  return <>
    <div className="ep-results-toolbar"><div className="ep-seg" aria-label="طريقة العرض"><button type="button" className={view === 'cards' ? 'on' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}>كروت</button><button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')}>جدول</button></div>{view === 'table' && <details className="ep-col-picker"><summary>اختيار الأعمدة</summary><div>{COLS.map(c => <label key={c.k}><input type="checkbox" checked={cols.includes(c.k)} onChange={() => setCols(cols.includes(c.k) ? cols.filter(k => k !== c.k) : [...cols, c.k])} />{c.l}</label>)}</div></details>}</div>
    {view === 'cards' ? children : <><Caption>الجدول يعرض كل النتائج ({rows.length}). اسحب أفقياً على الهاتف. اضغط عنوان العمود للترتيب. — تعني لا بيانات. {order && <button type="button" className="ep-sh-reset" onClick={() => setOrder(null)}>العودة لترتيب القائمة</button>}</Caption><div className="ep-table-wrap" tabIndex={0} role="region" aria-label="جدول الأسهم"><table className="ep-stock-table"><thead><tr><th>السهم / القطاع</th>{selected.map(c => <th key={c.k} aria-sort={order?.k === c.k ? order.asc ? 'ascending' : 'descending' : 'none'}><button type="button" onClick={() => setOrder({ k: c.k, asc: order?.k === c.k ? !order.asc : false })}>{c.l}{order?.k === c.k ? order.asc ? ' ↑' : ' ↓' : ' ↕'}</button></th>)}{!hideStar || complianceOnly ? <th>{complianceOnly ? 'التوافق' : 'متابعة'}</th> : null}</tr></thead><tbody>{display.map(s => <tr key={s.t}><th><button type="button" className="ep-table-name" onClick={() => open(s.t)}>{nameOf(s)}<span><bdi>{s.t}</bdi> · {secOf(s)}</span></button>{!complianceOnly && <div className="ep-table-verdict">{verdict(s)}</div>}</th>{selected.map(c => { const v = c.get(s); return <td key={c.k} className={c.k === 'ch' && v != null ? dir(v) : ''}><bdi>{v == null || !Number.isFinite(v) ? '—' : c.fmt(v)}</bdi></td>; })}{!hideStar || complianceOnly ? <td>{complianceOnly ? verdict(s) : star(s)}</td> : null}</tr>)}</tbody></table></div></>}
  </>;
}

export const RANGES = [
  { k: 'pe', l: 'مضاعف الربحية P/E', get: (s: any) => s.pe > 0 ? s.pe : undefined },
  { k: 'mc', l: 'القيمة السوقية (مليون جنيه)', get: (s: any) => s.mc == null ? undefined : s.mc / 1e6 },
  { k: 'dy', l: 'عائد التوزيعات %', get: (s: any) => s.f?.dy },
  { k: 'roe', l: 'العائد على حقوق الملكية %', get: (s: any) => s.f?.roe },
  { k: 'rg', l: 'نمو الإيرادات %', get: (s: any) => s.f?.rg },
];
export type Bounds = Record<string, { min: string; max: string }>;
export function rangeMatch(s: any, bounds: Bounds) { return RANGES.every(r => { const b = bounds[r.k]; if (!b || (!b.min.trim() && !b.max.trim())) return true; const v = r.get(s); return v != null && Number.isFinite(v) && (!b.min.trim() || v >= Number(b.min)) && (!b.max.trim() || v <= Number(b.max)); }); }
export function RangeFields({ bounds, setBounds }: { bounds: Bounds; setBounds: (b: Bounds) => void }) {
  return <details className="ep-fold ep-numeric"><summary>فلاتر الأرقام المالية {Object.values(bounds).filter(b => b.min || b.max).length > 0 && `(${Object.values(bounds).filter(b => b.min || b.max).length})`}</summary><Caption>الحدود شاملة. الحقل الفارغ بلا حد. الأسهم التي تفتقد المقياس تُستبعد عند تفعيل شرطه، ولا تُحسب كصفر.</Caption><div className="ep-range-fields">{RANGES.map(r => { const b = bounds[r.k] || { min: '', max: '' }; const bad = b.min !== '' && b.max !== '' && Number(b.min) > Number(b.max); return <fieldset key={r.k}><legend>{r.l}</legend><div>{(['min', 'max'] as const).map(k => <label className="k-field" key={k}><span className="k-label">{k === 'min' ? 'من' : 'إلى'}</span><input type="number" step="any" inputMode="decimal" value={b[k]} aria-invalid={bad} onChange={e => setBounds({ ...bounds, [r.k]: { ...b, [k]: e.target.value } })} /></label>)}</div>{bad && <span className="ep-range-error">الحد الأدنى أكبر من الأعلى، عدّل القيم.</span>}</fieldset>; })}</div></details>;
}

export function Definitions({ financial }: { financial?: boolean }) {
  const defs = financial ? [
    ['القيمة السوقية', 'سعر السهم × عدد الأسهم، وليست قيمة الشركة العادلة.'],
    ['P/E', 'السعر مقسوماً على ربحية السهم. لا نعرضه عند الخسائر؛ انخفاضه وحده ليس دليلاً على فرصة.'],
    ['P/B', 'السعر إلى القيمة الدفترية للسهم. تختلف دلالته حسب القطاع.'],
    ['عائد التوزيعات', 'التوزيع السنوي نسبةً إلى السعر، وليس عائداً مضموناً في المستقبل.'],
    ['ROE', 'صافي الربح نسبةً إلى حقوق الملكية؛ يُقرأ مع الديون وطبيعة القطاع.'],
    ['نمو الإيرادات', 'تغير الإيرادات عن الفترة المقارنة كما يورده المصدر.'],
    ['EPS', 'نصيب السهم من الأرباح وفق البيانات المالية المتاحة.'],
  ] : [
    ['RSI', 'مقياس زخم من 0 إلى 100؛ المستويات المرتفعة والمنخفضة تصف الحركة ولا تتنبأ بانعكاسها.'],
    ['المتوسط المتحرك', 'متوسط السعر خلال عدد من الجلسات لتوضيح الاتجاه السابق.'],
    ['MACD', 'فرق متوسطات متحركة يصف الزخم؛ ليس إشارة تداول مستقلة.'],
    ['القوة النسبية', 'ترتيب أداء السهم مقارنةً بالأسهم المتاحة، وليست احتمال ربح.'],
    ['درجة الزخم', 'ملخص وصفي محسوب من مؤشرات السعر والحجم، وليس تقييماً استثمارياً.'],
    ['الدعم والمقاومة', 'مستويات حسابية وتاريخية قد يتجاوزها السعر، وليست حدوداً مضمونة.'],
  ];
  return <details className="ep-fold"><summary>ما معنى هذه المقاييس؟</summary><dl className="ep-defs">{defs.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></details>;
}
