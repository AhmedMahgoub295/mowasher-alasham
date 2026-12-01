import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Callout, Caption, Closing, Facts, FileCard, Group, ChoiceRow, TextField, TextLink, useLocalState } from './kit';
import { Results, RangeFields, rangeMatch, Definitions, Bounds } from './research-ui';
import heroUrl from './assets/hero.jpg';
import { PX_SORTS, isPx, cmpPx, DATA_MEMBERS, MEM_DATE, BY, META, NEWS, FLOWS, SECTORS, SHARIA, STOCKS, big, dir, isSharia, momentum, momentumLabel, nameOf, norm, num, pct, pivots, price, sectorAr, sectorInfo, secOf, verdict, sma, tags } from './lib';

type Stock = any;
const Ctx = createContext<{ open: (t: string) => void; has: (t: string) => boolean; toggle: (t: string) => void }>({ open: () => {}, has: () => false, toggle: () => {} });

function Star({ t }: { t: string }) {
  const { has, toggle } = useContext(Ctx); const on = has(t);
  return <button type="button" className={'ep-star' + (on ? ' on' : '')} aria-pressed={on} aria-label={on ? `إزالة ${t} من المتابعة` : `إضافة ${t} للمتابعة`} onClick={() => toggle(t)}>{on ? '★' : '☆'}</button>;
}

function Hero({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!; let raf = 0; let nx = 0, ny = 0, mx = 50, my = 50;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = true;
    const sync = () => el.classList.toggle('ep-hero-paused', document.hidden || !inView || motion.matches);
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; sync(); });
    observer.observe(el); document.addEventListener('visibilitychange', sync); motion.addEventListener('change', sync); sync();
    const on = (e: PointerEvent | TouchEvent) => {
      if (motion.matches || document.hidden || !inView) return;
      const p: any = 'touches' in e ? e.touches[0] : e; if (!p) return; const r = el.getBoundingClientRect();
      nx = Math.max(-1, Math.min(1, ((p.clientX - r.left) / r.width - 0.5) * 2)); ny = Math.max(-1, Math.min(1, ((p.clientY - r.top) / r.height - 0.5) * 2));
      mx = ((p.clientX - r.left) / r.width) * 100; my = ((p.clientY - r.top) / r.height) * 100;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; el.style.setProperty('--px', String(nx)); el.style.setProperty('--py', String(ny)); el.style.setProperty('--mx', mx + '%'); el.style.setProperty('--my', my + '%'); });
    };
    window.addEventListener('pointermove', on as any, { passive: true }); window.addEventListener('touchmove', on as any, { passive: true });
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); motion.removeEventListener('change', sync); window.removeEventListener('pointermove', on as any); window.removeEventListener('touchmove', on as any); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <div className="ep-hero" ref={ref}><div className="ep-hero-bg"><div className="ep-hero-img" style={{ backgroundImage: `url(${heroUrl})` }} /></div><div className="ep-hero-candles" aria-hidden="true">{[42, 66, 38, 85, 54, 76, 44, 92, 58, 70].map((h, i) => <span key={i} className={'ep-live-candle ' + (i % 3 === 1 ? 'coral' : '')} style={{ left: (3 + i * 4.2) + '%', top: (62 - h * .36) + '%', height: h + 'px', animationDelay: (-i * .63) + 's', animationDuration: (4.6 + (i % 4) * .7) + 's' }} />)}</div><div className="ep-hero-shade" /><div className="ep-hero-spot" /><div className="ep-hero-in">{children}</div></div>;
}

function Verdict({ s, full }: { s: Stock; full?: boolean }) {
  const v = verdict(s);
  return <span className={'ep-vd ' + v.k} title={v.d}>{v.l}{full && v.k !== 'na' && <small> ({v.d})</small>}</span>;
}

function StockRow({ s, extra }: { s: Stock; extra?: React.ReactNode }) {
  const { open } = useContext(Ctx);
  return <div className="ep-row">
    <button type="button" className="ep-row-open" onClick={() => open(s.t)}>
      <span className="ep-row-main">
        <span className="ep-name">{nameOf(s)}</span>
        <span className="ep-meta"><bdi className="ep-code">{s.t}</bdi><span>{secOf(s)}</span><Verdict s={s} />{isSharia(s.t) && <span className="ep-sh">قائمتك</span>}</span>
        {extra}
      </span>
      <span className="ep-row-num"><bdi className="ep-price">{price(s.c)}</bdi><bdi className={'ep-chg ' + dir(s.ch)}>{pct(s.ch)}</bdi></span>
    </button>
    <Star t={s.t} />
  </div>;
}

function StockResults({ rows, children, complianceOnly = false, hideStar = false }: { rows: Stock[]; children: React.ReactNode; complianceOnly?: boolean; hideStar?: boolean }) {
  const { open } = useContext(Ctx);
  return <Results complianceOnly={complianceOnly} hideStar={hideStar} rows={rows} open={open} star={s => <Star t={s.t} />} verdict={s => <Verdict s={s} />}>{children}</Results>;
}

function Stat({ label, value, sub, d, onClick }: { label: string; value: string; sub?: string; d?: string; onClick?: () => void }) {
  if (onClick) return <button type="button" className="ep-stat ep-stat-btn" onClick={onClick}><span className="ep-stat-l">{label} ‹</span><bdi className="ep-stat-v">{value}</bdi>{sub && <bdi className={'ep-stat-s ' + (d || '')}>{sub}</bdi>}</button>;
  return <div className="ep-stat"><span className="ep-stat-l">{label}</span><bdi className="ep-stat-v">{value}</bdi>{sub && <bdi className={'ep-stat-s ' + (d || '')}>{sub}</bdi>}</div>;
}

function membersOf(code: string) { return STOCKS.filter(s => s.sec === code); }

function treeTiles(items: Stock[], x: number, y: number, w: number, h: number): any[] {
  if (!items.length) return [];
  if (items.length===1) return [{s:items[0],x,y,w,h}];
  const sum=items.reduce((q,s)=>q+s.mc,0); let n=1,part=items[0].mc;
  while(n<items.length-1 && Math.abs((part+items[n].mc)/sum-.5)<Math.abs(part/sum-.5)){part+=items[n].mc;n++;}
  const ratio=part/sum;
  return w>=h ? [...treeTiles(items.slice(0,n),x,y,w*ratio,h),...treeTiles(items.slice(n),x+w*ratio,y,w*(1-ratio),h)] : [...treeTiles(items.slice(0,n),x,y,w,h*ratio),...treeTiles(items.slice(n),x,y+h*ratio,w,h*(1-ratio))];
}
function TVChart({ t }: { t: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = box.current; if (!host) return;
    host.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'tradingview-widget-container'; wrap.style.height = '100%'; wrap.style.width = '100%';
    const inner = document.createElement('div'); inner.className = 'tradingview-widget-container__widget'; inner.style.height = '100%'; inner.style.width = '100%';
    const sc = document.createElement('script'); sc.type = 'text/javascript'; sc.async = true;
    sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    sc.textContent = JSON.stringify({ symbol: 'EGX:' + t, interval: 'D', timezone: 'Africa/Cairo', theme: 'dark', style: '1', locale: 'ar_AE', hide_side_toolbar: true, allow_symbol_change: false, withdateranges: true, autosize: true, support_host: 'https://www.tradingview.com' });
    wrap.appendChild(inner); wrap.appendChild(sc); host.appendChild(wrap);
    return () => { host.innerHTML = ''; };
  }, [t]);
  return <div className="ep-tvchart" ref={box} />;
}
function Heatmap() {
  const {open}=useContext(Ctx); const [count,setCount]=useState(30),[sector,setSector]=useState('all');
  const box=useRef<HTMLDivElement>(null);const [width,setWidth]=useState(0);
  useEffect(()=>{const ob=new ResizeObserver(es=>{const w=Math.floor(es[0].contentRect.width||0);if(w>0)setWidth(w)});if(box.current)ob.observe(box.current);return ()=>ob.disconnect()},[]);
  const height=width>0&&width<500?470:430;
  const items=STOCKS.filter(s=>s.mc>0&&(sector==='all'||s.sec===sector)).sort((a,b)=>b.mc-a.mc).slice(0,count);
  const tiles=width>0?treeTiles(items,0,0,width,height):[];
  return <><div className="ep-map-controls"><ChoiceRow label="حسب القطاع" value={sector} onChange={setSector} options={[{value:'all',label:'كل القطاعات'},...SECTORS.map(s=>({value:s.code,label:s.ar}))]} /><div className="ep-seg">{[30,70,100].map(n=><button type="button" key={n} className={count===n?'on':''} onClick={()=>setCount(n)}>أفضل {n}</button>)}</div></div>
    <div ref={box} className="ep-treemap" style={{height}}>{tiles.map(({s,x,y,w,h})=>{const small=w<65||h<55,tiny=w<52||h<44;const bg=Math.abs(s.ch)<1?'#2b3b50':s.ch>0?`hsl(164 46% ${Math.max(21,39-Math.min(Math.abs(s.ch),9)*1.9)}%)`:`hsl(351 52% ${Math.max(21,41-Math.min(Math.abs(s.ch),9)*1.9)}%)`;return <button type="button" key={s.t} className={'ep-tree-tile'+(small?' small':'')+(tiny?' tiny':'')} style={{left:x+2,top:y+2,width:Math.max(0,Math.min(w-4,width-x-2)),height:Math.max(0,Math.min(h-4,height-y-2)),background:bg}} onClick={()=>open(s.t)} title={`${nameOf(s)} (${s.t}) · ${secOf(s)} · ${pct(s.ch)} · القيمة السوقية ${big(s.mc)}`} aria-label={`${nameOf(s)} ${s.t} ${secOf(s)} ${pct(s.ch)}`}><bdi>{s.t}</bdi>{w>85&&h>100&&<span className="ep-tree-name">{nameOf(s)}</span>}<bdi>{pct(s.ch)}</bdi></button>})}</div><Caption>{items.length} سهم · الحجم: القيمة السوقية · اللون: التغير اليومي. الرمادي لتغير أقل من 1٪. اضغط أي مساحة لاسم السهم والقطاع والتفاصيل.</Caption></>;
}

function Donut({ buy, sell, size = 34 }: { buy: number; sell: number; size?: number }) {
  const total = (buy || 0) + (sell || 0);
  const r = size / 2 - 3.5, c = 2 * Math.PI * r;
  const buyShare = total > 0 ? buy / total : 0.5;
  return <svg className="ep-donut" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#c0392b" strokeWidth="4" />
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#178a5b" strokeWidth="4" strokeDasharray={`${(buyShare * c).toFixed(1)} ${c.toFixed(1)}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
  </svg>;
}

function InvestorFlows() {
  const [scope, setScope] = useState('stocks');
  if (!FLOWS) return null;
  const nations = [['Egyptians', 'المصريون'], ['Arab', 'العرب'], ['Non-Arab Foreigners', 'الأجانب']];
  const rows = FLOWS[scope] || [];
  const maxAbs = Math.max(1, ...rows.map((r: any) => Math.abs(r.net || 0)));
  const totalNet = rows.reduce((a: number, r: any) => a + (r.net || 0), 0);
  const fmt = (v: number) => `${v > 0 ? '+' : ''}${num(v / 1e6)}`;
  return <section className="ep-flows"><h3>حركة المستثمرين</h3>
    <div className="ep-seg">{[['stocks', 'الأسهم فقط'], ['all', 'كل السوق']].map(([k, v]) => <button type="button" key={k} className={scope === k ? 'on' : ''} onClick={() => setScope(k)}>{v}</button>)}</div>
    <Caption>جلسة <bdi>{arDate(FLOWS.date)}</bdi> · صافي التعاملات بالمليون جنيه · {scope === 'all' ? 'يشمل الأسهم والسندات وأذون الخزانة' : 'الأسهم فقط، دون السندات وأذون الخزانة'}. الدائرة تقارن الشراء (أخضر) بالبيع (أحمر).</Caption>
    <div className="ep-flow-grid">{nations.map(([k, n]) => <div className="ep-flow-card" key={k}><h4>{n}</h4>
      {[['Individuals', 'أفراد'], ['Institutions', 'مؤسسات']].map(([t, l]) => {
        const r = rows.find((r: any) => r.nation === k && r.type === t);
        return <div className="ep-flow-row2" key={t}>
          <Donut buy={r?.buy || 0} sell={r?.sell || 0} />
          <div className="ep-flow-main"><span className="ep-flow-l">{l}</span><bdi className={'ep-flow-v ' + dir(r?.net)}>{r ? fmt(r.net) : '—'}</bdi></div>
          <div className="ep-netbar" aria-hidden="true">{r && <i className={r.net >= 0 ? 'up' : 'down'} style={{ width: Math.max(3, (Math.abs(r.net || 0) / maxAbs) * 50) + '%' }} />}</div>
        </div>;
      })}
    </div>)}</div>
    <Caption>آخر بيانات صحيحة محفوظة. لا تُعرض جلسة أحدث إلا بعد اجتياز فحوص الاتساق. <TextLink href={FLOWS.source}>المصدر: البورصة المصرية</TextLink></Caption></section>;
}

function Market({ openSector }: { openSector: (c: string) => void }) {
  const liquid = STOCKS.filter(s => (s.val || 0) >= 1e6);
  const up = STOCKS.filter(s => s.ch > 0).length, down = STOCKS.filter(s => s.ch < 0).length, flat = STOCKS.length - up - down;
  const byVal = [...STOCKS].sort((a, b) => (b.val || 0) - (a.val || 0)).slice(0, 8);
  const gain = [...liquid].sort((a, b) => b.ch - a.ch).slice(0, 8);
  const lose = [...liquid].sort((a, b) => a.ch - b.ch).slice(0, 8);
  const rsl = liquid.filter(s => s.rk !== undefined).sort((a, b) => b.rk - a.rk || b.val - a.val).slice(0, 8);
  const totalVal = STOCKS.reduce((a, s) => a + (s.val || 0), 0);
  const [lst, setLst] = useState('val');
  const lists: Record<string, { label: string; rows: any[]; ex: (s: any) => React.ReactNode }> = {
    val: { label: 'الأكثر تداولاً', rows: byVal, ex: s => <span className="ep-sub">قيمة التداول {big(s.val)} جنيه</span> },
    up: { label: 'الأعلى ارتفاعاً', rows: gain, ex: s => <span className="ep-sub">قيمة التداول {big(s.val)} جنيه</span> },
    down: { label: 'الأعلى انخفاضاً', rows: lose, ex: s => <span className="ep-sub">قيمة التداول {big(s.val)} جنيه</span> },
    rs: { label: 'القوة النسبية', rows: rsl, ex: s => <span className="ep-sub">ترتيب القوة <bdi>{s.rk}</bdi> من 100 · أداء شهر <bdi>{pct(s.p1m)}</bdi></span> },
  };
  const cur = lists[lst];
  return <>
    <div className="ep-grid4">
      {META.indices.filter((i: any) => i.name !== 'EGX35LV').map((i: any) => <Stat key={i.name} label={i.name === 'EGX30' ? 'EGX30' : i.name === 'EGX70EWI' ? 'EGX70' : 'EGX100'} value={num(i.close, 0)} sub={pct(i.change)} d={dir(i.change)} onClick={() => openSector('IDX:' + i.name)} />)}
      {(() => { const m = (DATA_MEMBERS.EGX33 || []).map(x => BY[x.t]).filter(Boolean); const av = m.length ? m.reduce((q, s) => q + (s.ch || 0), 0) / m.length : 0; return m.length ? <Stat label="EGX33 الشريعة" value={pct(av)} sub={`متوسط ${m.length} سهم`} d={dir(av)} onClick={() => openSector('IDX:EGX33')} /> : null; })()}
      {(() => { const lv = META.indices.find((x: any) => x.name === 'EGX35LV'); return lv ? <Stat label="EGX35-LV" value={num(lv.close, 0)} sub={pct(lv.change)} d={dir(lv.change)} /> : null; })()}
    </div>
    {(() => { const t = (META as any).totals; return t && t.value ? <div className="ep-totals" aria-label="إجمالي تداولات السوق"><span>إجمالي السوق: <bdi>{big(t.value)}</bdi> جنيه</span><span><bdi>{big(t.volume)}</bdi> سهم</span><span><bdi>{num(t.companies, 0)}</bdi> شركة</span><span><bdi>{num(t.trades, 0)}</bdi> صفقة</span><span className="ep-totals-s">بيانات البورصة المصرية</span></div> : null; })()}
    <section className="ep-heat-section" aria-labelledby="heat-heading"><h3 id="heat-heading">الخريطة الحرارية</h3><Caption>أكبر الأسهم بالقيمة السوقية، مع تصفية القطاع. الحجم يعكس القيمة السوقية واللون يعكس التغير اليومي.</Caption><Heatmap /></section>
    <InvestorFlows />
    <div className="ep-breadth" aria-label="اتساع السوق"><span className="up" style={{ flex: up }} /><span className="flat" style={{ flex: flat || 0.0001 }} /><span className="down" style={{ flex: down }} /></div>
    <div className="ep-breadth-l"><bdi className="up">{up} صاعد</bdi><bdi>{flat} ثابت</bdi><bdi className="down">{down} هابط</bdi></div>
    <Caption>أداء شهر: <span dir="ltr" style={{unicodeBidi:"isolate"}}>EGX30 <span dir="ltr" style={{unicodeBidi:"isolate"}}>{pct(META.indices[0].perf1M)}</span></span>، <span dir="ltr" style={{unicodeBidi:"isolate"}}>EGX70 <span dir="ltr" style={{unicodeBidi:"isolate"}}>{pct(META.indices[1].perf1M)}</span></span>، <span dir="ltr" style={{unicodeBidi:"isolate"}}>EGX100 <span dir="ltr" style={{unicodeBidi:"isolate"}}>{pct(META.indices[2].perf1M)}</span></span>. تصنيف الشريعة بجوار كل سهم منقول من مصفى وكاشف، وليس حكماً من هذا الموقع، والقطاعات حسب تصنيف البورصة المصرية الرسمي؛ ما لم يتحدد يظهر «غير مصنف».</Caption>
    <div className="ep-seg" role="tablist">{Object.entries(lists).map(([k, v]) => <button type="button" key={k} role="tab" aria-selected={lst === k} className={lst === k ? 'on' : ''} onClick={() => setLst(k)}>{v.label}</button>)}</div>
    <div className="ep-list">{cur.rows.slice(0, 5).map(s => <StockRow key={s.t} s={s} extra={cur.ex(s)} />)}</div>
    <details className="ep-fold"><summary>عرض المزيد</summary>
      <div className="ep-list">{cur.rows.slice(5, 8).map(s => <StockRow key={s.t} s={s} extra={cur.ex(s)} />)}</div></details>


  </>;
}

function Watch({ list, add }: { list: string[]; add: (ts: string[]) => void }) {
  const items = list.map(t => BY[t]).filter(Boolean);
  const avg = items.length ? items.reduce((a, s) => a + s.ch, 0) / items.length : 0;
  const [sort, setSort] = useState('add');
  const rows = isPx(sort) ? [...items].sort((a, b) => cmpPx(sort, a, b)) : sort === 'mo' ? [...items].sort((a, b) => momentum(b) - momentum(a)) : items;
  if (!items.length) return <>
    <Callout title="قائمة أسهمي فارغة" tone="note">ابحث عن سهم من الشريط في الأعلى واضغط النجمة، أو اضغط النجمة بجانب أي سهم في الموقع. القائمة تُحفظ على هذا المتصفح فقط.</Callout>
    <div className="ep-actions">
      <button type="button" className="ep-btn" onClick={() => add(SHARIA.filter(x => BY[x.t]).map(x => x.t))}>إضافة كل أسهم الشريعة ({SHARIA.filter(x => BY[x.t]).length})</button>
      <button type="button" className="ep-btn" onClick={() => add([...STOCKS].sort((a, b) => (b.val || 0) - (a.val || 0)).slice(0, 10).map(s => s.t))}>إضافة أكثر 10 أسهم تداولاً</button>
    </div></>;
  return <>
    <div className="ep-grid3"><Stat label="أسهم المتابعة" value={String(items.length)} /><Stat label="متوسط التغير" value={pct(avg)} d={dir(avg)} /><Stat label="صاعد / هابط" value={items.filter(s => s.ch > 0).length + ' / ' + items.filter(s => s.ch < 0).length} /></div>
    <ChoiceRow label="الترتيب" value={sort} onChange={setSort} options={[{ value: 'add', label: 'ترتيب الإضافة' }, ...PX_SORTS, { value: 'mo', label: 'الزخم' }]} />
    <StockResults hideStar rows={rows}>    <div className="ep-list">{rows.map(s => { const m = momentum(s); return <StockRow key={s.t} s={s} extra={<span className="ep-sub">زخم {m}/100 ({momentumLabel(m)}) · RSI <bdi>{num(s.rsi, 0)}</bdi></span>} />; })}</div></StockResults>
    <Caption>اضغط النجمة بجانب السهم لإزالته. القائمة محفوظة على هذا المتصفح فقط ولا تُرسل لأحد.</Caption>
  </>;
}

const SH_FILTERS = [
  { value: 'all', label: 'الكل' }, { value: 'both', label: 'متفق عليه' }, { value: 'mus', label: 'مصفى فقط' }, { value: 'kas', label: 'كاشف فقط' },
  { value: 'pure', label: 'نقي' }, { value: 'semi', label: 'شبه نقي' }, { value: 'egx33', label: 'EGX33' },
];
const shMus = (x: any) => x.m === 'Halal';
const shKas = (x: any) => !!(x.k && x.k.ok);
function shMatch(x: any, f: string) {
  if (f === 'both') return shMus(x) && shKas(x);
  if (f === 'mus') return shMus(x) && !shKas(x);
  if (f === 'kas') return shKas(x) && !shMus(x);
  if (f === 'pure') return x.k?.grade === 'نقي';
  if (f === 'semi') return x.k?.grade === 'شبه نقي';
  if (f === 'egx33') return !!x.k?.egx33;
  return true;
}
function shTags(x: any): { t: string; c?: string }[] {
  const o: { t: string; c?: string }[] = [];
  o.push(x.m ? { t: 'مصفى: ' + (x.m === 'Halal' ? 'متوافق' : x.m === 'Not Halal' ? 'غير متوافق' : x.m === 'Doubtful' ? 'مشكوك فيه' : x.m === 'Not Covered' ? 'غير مغطى' : x.m), c: x.m === 'Halal' ? 'ok' : 'no' } : { t: 'مصفى: لا بيانات' });
  o.push(shKas(x) ? { t: 'كاشف: متوافق', c: 'ok' } : { t: 'كاشف: غير مدرج في المتوافق' });
  if (x.k?.grade) o.push({ t: x.k.grade, c: 'ok' });
  if (x.k && x.k.pur !== undefined) o.push({ t: 'تطهير ' + num(x.k.pur, 2) + '%' });
  if (x.k?.egx33) o.push({ t: 'EGX33' });
  return o;
}
function ShVerdict({ t, ticker }: { t: string; ticker: string }) {
  const i = t.indexOf(': ');
  const src = i > 0 ? t.slice(0, i) : '';
  const rest = i > 0 ? t.slice(i + 2) : t;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const a = (href: string, label: string) => <a href={href} target="_blank" rel="noopener noreferrer" className="ep-sh-src" onClick={stop}>{label}</a>;
  if (src === 'مصفى') return <><bdi>{a('https://musaffa.com/stock/' + ticker + '.CA/', 'مصفى')}</bdi>: {rest}</>;
  if (src === 'كاشف') return <>{a('https://kasheif.com/', 'كاشف')}: {rest}</>;
  return <>{t}</>;
}
function Sharia() {
  const [sort, setSort] = useState('ch'); const [flt, setFlt] = useState('all');
  const all = SHARIA.map(x => ({ x, s: BY[x.t] }));
  const rows = all.filter(r => shMatch(r.x, flt));
  const found = rows.filter(r => r.s).map(r => r.s);
  const missing = rows.filter(r => !r.s);
  const byT: Record<string, any> = Object.fromEntries(SHARIA.map(x => [x.t, x]));
  const sorted = [...found].sort((a, b) => isPx(sort) ? cmpPx(sort, a, b) : sort === 'mo' ? momentum(b) - momentum(a) : sort === 'val' ? (b.val || 0) - (a.val || 0) : (b.rk || 0) - (a.rk || 0));
  const allFound = all.filter(r => r.s).map(r => r.s);
  const up = allFound.filter(s => s.ch > 0).length, down = allFound.filter(s => s.ch < 0).length;
  const avg = allFound.reduce((a, s) => a + s.ch, 0) / (allFound.length || 1);
  const cnt = (f: string) => all.filter(r => shMatch(r.x, f)).length;
  return <>
    <div className="ep-grid3"><Stat label="أسهم قائمتك" value={String(SHARIA.length)} sub={allFound.length + ' بياناتها متاحة'} /><Stat label="متوسط التغير" value={pct(avg)} d={dir(avg)} /><Stat label="صاعد / هابط" value={up + ' / ' + down} /></div>
    <Caption>قائمتك (45 سهماً). التصنيف من مصفى وكاشف، وليس حكماً شرعياً من الموقع.</Caption>
    <details className="ep-fold"><summary>مصادر التصنيف وحدوده</summary>    <Callout title="عن التصنيفات" tone="note">القائمة قائمتك أنت (45 سهماً). التصنيفات المعروضة منقولة كما هي من موقعي <TextLink href="https://musaffa.com/stock-screener/eg/">مصفى</TextLink> و<TextLink href="https://kasheif.com/">كاشف</TextLink> وهما يختلفان في المنهجية، وليست حكماً شرعياً من هذا الموقع. «غير مدرج في كاشف» تعني أن السهم غير موجود في قائمة كاشف المتوافقة، وليست حكماً بعدم التوافق. راجع المصدر وجهة الفتوى قبل أي قرار.</Callout></details>
    <div className="ep-sh-controls">
      <div className="ep-sh-controls-head"><strong>تصفية وترتيب القائمة</strong><button type="button" className="ep-sh-reset" disabled={flt === 'all' && sort === 'ch'} onClick={() => { setFlt('all'); setSort('ch'); }}>إعادة ضبط</button></div>
      <div className="ep-sh-controls-grid">
        <label className="k-field"><span className="k-label">عرض الأسهم</span><select className="ep-select" value={flt} onChange={e => setFlt(e.target.value)}>{SH_FILTERS.map(o => <option key={o.value} value={o.value}>{o.label} ({cnt(o.value)})</option>)}</select></label>
        <label className="k-field"><span className="k-label">ترتيب حسب</span><select className="ep-select" value={sort} onChange={e => setSort(e.target.value)}>{[...PX_SORTS, { value: 'mo', label: 'الزخم' }, { value: 'val', label: 'السيولة' }, { value: 'rk', label: 'القوة النسبية' }].map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      </div>
      <Caption>{sorted.length} سهم · {SH_FILTERS.find(o => o.value === flt)?.label}</Caption>
    </div>
    {sorted.length === 0 && <Callout title="لا أسهم" tone="note">لا يوجد سهم في قائمتك بهذا التصنيف.</Callout>}
    <StockResults complianceOnly rows={sorted}>    <div className="ep-list">{sorted.map(s => {
      const m = momentum(s); const x = byT[s.t]; const tg = shTags(x);
      const main = tg.find(q => q.c === 'ok') || tg[1] || tg[0];
      return <StockRow key={s.t} s={s} extra={<span className="ep-sub">{main ? <ShVerdict t={main.t} ticker={s.t} /> : 'لا تصنيف'} · زخم {m}/100 · RSI <bdi>{num(s.rsi, 0)}</bdi></span>} />;
    })}</div></StockResults>
    {missing.length > 0 && <Callout title="بدون بيانات" tone="warning">{missing.map(r => `${r.x.ar} (${r.x.t}، ${secOf(BY[r.x.t] || r.x)})`).join('، ')}: غير موجود في مصدر الأسعار اليوم، ربما تغير رمزه أو تم إيقافه.</Callout>}
    <Caption>مصدر التصنيفات: مصفى (musaffa.com) وكاشف (kasheif.com)، آخر تحديث مع بيانات السوق. نسبة التطهير ودرجة النقاء من كاشف.</Caption>
  </>;
}

function Sectors({ openSector }: { openSector: (c: string) => void }) {
  const secs = [...SECTORS].filter(x => x.chg !== undefined).sort((a, b) => b.chg - a.chg);
  const maxAbs = Math.max(...secs.map(x => Math.abs(x.chg)), 1);
  const [sort, setSort] = useState('chg');
  const rows = SECTORS.map(x => { const m = membersOf(x.code); return { ...x, n: m.length, up: m.filter(s => s.ch > 0).length, down: m.filter(s => s.ch < 0).length, val: m.reduce((a, s) => a + (s.val || 0), 0) }; })
    .sort((a, b) => sort === 'chg' ? (b.chg ?? -99) - (a.chg ?? -99) : sort === 'val' ? b.val - a.val : a.ar.localeCompare(b.ar, 'ar'));
  return <>
    <h2 className="ep-dt">أداء القطاعات اليوم</h2>
    <Caption>تصنيف القطاعات وأسماؤها من جدول مراقبة السوق في موقع البورصة المصرية الرسمي، بحسب آخر جلسة ({arDate(META.session)}). تغير القطاع محسوب من أسهمه في بيانات هذا الموقع ومرجّح بالسيولة، وليس مؤشر قطاع رسمي.</Caption>
    <ChoiceRow label="الترتيب" value={sort} onChange={setSort} options={[{ value: 'chg', label: 'الأفضل أداءً' }, { value: 'val', label: 'السيولة' }, { value: 'name', label: 'الاسم' }]} />
    <details className="ep-fold"><summary>ملخص أداء القطاعات بالأشرطة</summary><div className="ep-secs">{secs.map(x => <div key={x.code} className="ep-sec">
      <div className="ep-sec-h"><span>{x.ar}</span><bdi className={dir(x.chg)}>{pct(x.chg)}</bdi></div>
      <div className="ep-sec-bar"><span className={dir(x.chg)} style={{ width: Math.max(4, (Math.abs(x.chg) / maxAbs) * 100) + '%' }} /></div>
    </div>)}</div><Caption>تفاصيل كل قطاع وأسهمه في تبويب القطاعات.</Caption></details>
    <div className="ep-list">{rows.map(x => <button type="button" key={x.code} className="ep-row ep-row-open ep-sec-card" onClick={() => openSector(x.code)}>
      <span className="ep-row-main"><span className="ep-name">{x.ar}</span><span className="ep-meta"><bdi className="ep-code">{x.code}</bdi></span>
        <span className="ep-sub">{x.n} سهم · {x.up} صاعد / {x.down} هابط · سيولة {big(x.val)} جنيه</span></span>
      <span className="ep-row-num"><bdi className={'ep-chg ' + dir(x.chg)}>{x.chg !== undefined ? pct(x.chg) : '—'}</bdi></span>
    </button>)}</div>
  </>;
}

const IDX_AR: Record<string, string> = { EGX33: 'مؤشر EGX33 للشريعة', EGX30: 'مؤشر EGX30', EGX70EWI: 'مؤشر EGX70 متساوي الأوزان', EGX100EWI: 'مؤشر EGX100 متساوي الأوزان' };
function IndexDetail({ name, back }: { name: string; back: () => void }) {
  const info = META.indices.find((i: any) => i.name === name);
  const mem: { t: string; w?: number }[] = (DATA_MEMBERS[name] || []);
  const hasW = mem.some(m => m.w !== undefined);
  const [sort, setSort] = useState(hasW ? 'w' : 'ch');
  const rows = mem.map(m => ({ s: BY[m.t], t: m.t, w: m.w })).filter(r => r.s);
  const missing = mem.length - rows.length;
  rows.sort((a, b) => sort === 'w' ? (b.w || 0) - (a.w || 0) : sort === 'val' ? (b.s.val || 0) - (a.s.val || 0) : sort === 'name' ? nameOf(a.s).localeCompare(nameOf(b.s), 'ar') : cmpPx(sort, a.s, b.s));
  const avg = rows.length ? rows.reduce((a, r) => a + (r.s.ch || 0), 0) / rows.length : 0;
  const up = rows.filter(r => r.s.ch > 0).length;
  const opts = [...(hasW ? [{ value: 'w', label: 'الوزن' }] : []), ...PX_SORTS, { value: 'val', label: 'السيولة' }, { value: 'name', label: 'الاسم' }];
  return <>
    <button type="button" className="ep-back" onClick={back}>رجوع</button>
    <h2 className="ep-dt">{IDX_AR[name] || name}</h2>
    <div className="ep-grid3" style={{ marginTop: 12 }}>{info ? <Stat label="المؤشر" value={num(info.close, 0)} sub={pct(info.change)} d={dir(info.change)} /> : null}<Stat label="الأسهم" value={String(mem.length)} sub={`${up} صاعد`} /><Stat label="متوسط التغير" value={pct(avg)} d={dir(avg)} /></div>
    <ChoiceRow label="الترتيب" value={sort} onChange={setSort} options={opts} />
    <Group label={`${rows.length} سهم`} heading="أسهم المؤشر"><div className="ep-list">{rows.map(r => <StockRow key={r.t} s={r.s} extra={<span className="ep-sub">{r.w !== undefined ? <>الوزن <bdi>{r.w.toFixed(2)}%</bdi> · </> : null}سيولة {big(r.s.val)} جنيه</span>} />)}</div></Group>
    <Caption>{name === 'EGX33' ? 'مكونات EGX33 كما تعرضها كاشف (kasheif.com)، وهي الأسهم المتوافقة من المؤشر بحسب كاشف، فقد تكون أقل من 33 سهماً. مستوى المؤشر نفسه غير متاح تلقائياً هنا، والرقم المعروض هو متوسط تغير الأسهم المعروضة وليس تغير المؤشر.' : `المكونات والأوزان بحسب آخر تحديث متاح للمؤشر (${MEM_DATE[name] || '—'}).`} تتغير تركيبة المؤشرات دورياً، وقد تختلف عن القائمة الرسمية لدى EGX.{missing > 0 ? ` ${missing} سهماً غير موجود في مصدر الأسعار اليوم.` : ''} المؤشرات الأخرى متساوية الأوزان، وللمعلومات فقط.</Caption>
  </>;
}
function SectorDetail({ code, back }: { code: string; back: () => void }) {
  const x = sectorInfo(code)!; const [sort, setSort] = useState('ch'); const m = membersOf(code).sort((a, b) => sort === 'val' ? (b.val || 0) - (a.val || 0) : sort === 'name' ? nameOf(a).localeCompare(nameOf(b), 'ar') : cmpPx(sort, a, b));
  const avg = m.length ? m.reduce((a, s) => a + s.ch, 0) / m.length : 0;
  return <>
    <button type="button" className="ep-back" onClick={back}>رجوع</button>
    <h2 className="ep-dt">{x.ar}</h2>
    <div className="ep-meta"><bdi className="ep-code">{x.code}</bdi><span dir="ltr">{x.en}</span></div>
    <div className="ep-grid3" style={{ marginTop: 12 }}><Stat label="المؤشر" value={x.close !== undefined ? num(x.close) : '—'} sub={x.chg !== undefined ? pct(x.chg) : undefined} d={dir(x.chg)} /><Stat label="الأسهم" value={String(m.length)} /><Stat label="متوسط تغير الأسهم" value={pct(avg)} d={dir(avg)} /></div>
    <ChoiceRow label="الترتيب" value={sort} onChange={setSort} options={[...PX_SORTS, { value: 'val', label: 'السيولة' }, { value: 'name', label: 'الاسم' }]} />
    <Group label={`${m.length} سهم`} heading="أسهم القطاع"><div className="ep-list">{m.map(s => <StockRow key={s.t} s={s} extra={<span className="ep-sub">سيولة {big(s.val)} جنيه · RSI <bdi>{num(s.rsi, 0)}</bdi></span>} />)}</div></Group>
  </>;
}

const CATS = ['الكل', 'نتائج أعمال', 'توزيعات نقدية', 'جمعيات عمومية', 'إجراءات رأسمالية', 'إفصاحات', 'أخبار الشركات'];
function NewsItem({ n }: { n: any }) {
  const { open } = useContext(Ctx); const s = BY[n.t];
  return <div className="ep-news">
    <div className="ep-news-top"><span className="ep-tag">{n.cat}</span><bdi className="ep-sub">{n.ts}</bdi></div>
    <div className="ep-news-t"><span>{n.title}</span>{n.u && <a className="ep-news-go" href={n.u} target="_blank" rel="noopener noreferrer" aria-label="فتح الخبر في المصدر الرسمي">↗</a>}</div>
    {n.body && <details className="ep-disclosure-body"><summary><span>نص الإفصاح</span>{n.u && <a className="k-link ep-disc-src" href={n.u} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>المصدر الرسمي</a>}</summary><p>{n.body}</p></details>}
    <div className="ep-news-f">
      {s ? <button type="button" className="ep-chip" onClick={() => open(s.t)}><bdi className="ep-code">{s.t}</bdi><span>{nameOf(s)}</span><span className="ep-sub">{secOf(s)}</span></button> : n.t ? <bdi className="ep-code">{n.t}</bdi> : null}
      <span className="ep-sub">{n.src}</span>
    </div>
  </div>;
}
function News({ watch }: { watch: string[] }) {
  const [cat, setCat] = useState('الكل'); const [scope, setScope] = useState('all'); const [more, setMore] = useState(false);
  const list = NEWS.filter(n => (cat === 'الكل' || n.cat === cat) && (scope === 'all' || (scope === 'watch' ? watch.includes(n.t) : isSharia(n.t))));
  const shown = more ? list : list.slice(0, 20);
  return <>
    <div className="ep-control-pair">    <ChoiceRow label="النوع" value={cat} onChange={v => { setCat(v); setMore(false); }} options={CATS.map(c => ({ value: c, label: c }))} />
    <ChoiceRow label="النطاق" value={scope} onChange={v => { setScope(v); setMore(false); }} options={[{ value: 'all', label: 'كل الشركات' }, { value: 'watch', label: 'أسهمي' }, { value: 'sh', label: 'أسهم الشريعة' }]} /></div>
    <Caption>{list.length} إفصاح رسمي من البورصة المصرية. النص من المصدر الرسمي، وزر المصدر الرسمي يفتح صفحة الإفصاح على موقع البورصة.</Caption>
    <div className="ep-list">{shown.map(n => <NewsItem key={n.u} n={n} />)}</div>
    {list.length > 20 && !more && <button type="button" className="ep-more" onClick={() => setMore(true)}>عرض الكل ({list.length})</button>}
    {list.length === 0 && <Callout title="لا أخبار" tone="note">لا توجد أخبار تطابق هذا الاختيار في آخر الأيام.</Callout>}
  </>;
}

const FILTERS: { value: string; label: string; test: (s: Stock, has: (k: string) => boolean) => boolean }[] = [
  { value: 'brk', label: 'اختراق 20 جلسة', test: (s, h) => h('اختراق أعلى 20 جلسة') },
  { value: 'os', label: 'تشبع بيع (RSI)', test: (s, h) => h('RSI تشبع بيع') },
  { value: 'ob', label: 'تشبع شراء (RSI)', test: s => s.rsi > 70 },
  { value: 'vol', label: 'نشاط حجم', test: (s, h) => h('نشاط حجم غير عادي') },
  { value: 'hi', label: 'قرب أعلى سنة', test: (s, h) => h('قرب أعلى 52 أسبوع') },
  { value: 'mo', label: 'زخم قوي', test: s => momentum(s) >= 75 },
  { value: 'up', label: 'اتجاه صاعد', test: (s, h) => h('اتجاه صاعد') },
  { value: 'a200', label: 'فوق متوسط 200', test: s => s.c > s.s200 },
  { value: 'macd', label: 'MACD فوق الإشارة', test: s => s.macd > s.sig },
  { value: 'gain', label: 'مرتفع اليوم', test: s => s.ch > 0 },
];
const SCR_SORTS: Record<string, { l: string; f: (s: Stock) => number }> = {
  mo: { l: 'الزخم', f: s => momentum(s) }, ch: { l: 'التغير % (الأعلى)', f: s => s.ch ?? -999 }, chu: { l: 'التغير % (الأقل)', f: s => -(s.ch ?? 999) }, px: { l: 'السعر (الأعلى)', f: s => s.c ?? -1 }, pxu: { l: 'السعر (الأقل)', f: s => -(s.c ?? 1e12) }, val: { l: 'السيولة', f: s => s.val || 0 },
  rsi: { l: 'RSI الأقل', f: s => -(s.rsi ?? 999) }, hi: { l: 'القرب من أعلى سنة', f: s => (s.h52 && s.l52 && s.h52 > s.l52 ? (s.c - s.l52) / (s.h52 - s.l52) : -1) },
};
function Screener({ watch }: { watch: string[] }) {
  const [fs, setFs] = useState<string[]>([]); const [scope, setScope] = useState('all'); const [liq, setLiq] = useState('on'); const [more, setMore] = useState(false);
  const [sec, setSec] = useState('all'); const [shf, setShf] = useState('all'); const [sort, setSort] = useState('mo');
  const [bounds, setBounds] = useState<Bounds>({});
  const [presets, setPresets, presetSaved] = useLocalState<{ name: string; config: any }[]>('ep-screen-presets.v1', []);
  const [presetName, setPresetName] = useState(''); const [presetNote, setPresetNote] = useState('');
  const savePreset = () => {
    const name = presetName.trim(); if (!name) { setPresetNote('اكتب اسماً للفلتر أولاً.'); return; }
    if (presets.some(p => p.name === name)) { setPresetNote('الاسم مستخدم، اختر اسماً آخر أو احذف القديم.'); return; }
    setPresets([...presets, { name, config: { fs, scope, liq, sec, shf, sort, bounds } }]); setPresetName(''); setPresetNote('حُفظ على هذا المتصفح فقط.');
  };
  const loadPreset = (c: any) => { setFs(c.fs || []); setScope(c.scope || 'all'); setLiq(c.liq || 'on'); setSec(c.sec || 'all'); setShf(c.shf || 'all'); setSort(c.sort || 'mo'); setBounds(c.bounds || {}); setMore(false); setPresetNote('تم تطبيق الفلتر المحفوظ.'); };
  const toggle = (v: string) => { setFs(x => (x.includes(v) ? x.filter(y => y !== v) : [...x, v])); setMore(false); };
  const reset = () => { setBounds({}); setFs([]); setScope('all'); setLiq('on'); setSec('all'); setShf('all'); setSort('mo'); setMore(false); };
  const res = useMemo(() => {
    const idx = (n: string) => new Set((DATA_MEMBERS[n] || []).map(m => m.t));
    const sc = scope === 'sh' ? null : scope === 'watch' ? new Set(watch) : scope === 'all' ? undefined : idx(scope);
    let r = STOCKS.filter(s => (scope === 'sh' ? isSharia(s.t) : sc === undefined ? true : sc!.has(s.t)) && (liq === 'off' || (s.val || 0) >= 2e6) && (sec === 'all' || secOf(s) === sec) && (shf === 'all' || verdict(s).k === shf));
    const has = (s: Stock) => (k: string) => tags(s).includes(k);
    for (const v of fs) { const f = FILTERS.find(x => x.value === v)!; r = r.filter(s => f.test(s, has(s))); }
    r = r.filter(s => rangeMatch(s, bounds));
    const g = SCR_SORTS[sort].f;
    return r.sort((a, b) => g(b) - g(a) || (b.val || 0) - (a.val || 0));
  }, [fs, scope, liq, sec, shf, sort, watch, bounds]);
  const secs = useMemo(() => Array.from(new Set(STOCKS.map(secOf))).sort((a, b) => a === 'غير مصنف' ? 1 : b === 'غير مصنف' ? -1 : a.localeCompare(b, 'ar')), []);
  const shown = more ? res : res.slice(0, 25);
  const active = Object.values(bounds).filter(b => b.min || b.max).length + fs.length + (scope !== 'all' ? 1 : 0) + (liq !== 'on' ? 1 : 0) + (sec !== 'all' ? 1 : 0) + (shf !== 'all' ? 1 : 0);
  return <>
    <details className="ep-fold ep-tech-filters"><summary>الشروط الفنية <span className="ep-filter-count">{fs.length ? `${fs.length} محدد` : 'بدون شروط'}</span></summary><Caption>يمكن اختيار أكثر من شرط، والنتيجة تطابقها كلها.</Caption><div className="ep-tech-checks">{FILTERS.map(f => <label key={f.value}><input type="checkbox" checked={fs.includes(f.value)} onChange={() => toggle(f.value)} />{f.label}</label>)}</div></details>
    <details className="ep-fold ep-scope-filter"><summary>نطاق البحث <span className="ep-filter-count">{scope === 'all' ? 'كل السوق' : scope === 'sh' ? 'أسهم الشريعة' : scope === 'watch' ? 'أسهمي' : scope.replace('EWI','')}</span></summary>
      <label className="k-field"><span className="k-label">النطاق</span><select className="ep-select" value={scope} onChange={e => { setScope(e.target.value); setMore(false); }}>{[{ value: 'all', label: 'كل السوق' }, { value: 'sh', label: 'أسهم الشريعة' }, { value: 'watch', label: 'أسهمي' }, { value: 'EGX30', label: 'EGX30' }, { value: 'EGX70EWI', label: 'EGX70' }, { value: 'EGX100EWI', label: 'EGX100' }].map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label></details>
    <div className="ep-scr-sel">

      <label className="k-field"><span className="k-label">القطاع</span><select className="ep-select" value={sec} onChange={e => { setSec(e.target.value); setMore(false); }}><option value="all">كل القطاعات</option>{secs.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
      <label className="k-field"><span className="k-label">التصنيف الشرعي (من مصفى وكاشف)</span><select className="ep-select" value={shf} onChange={e => { setShf(e.target.value); setMore(false); }}><option value="all">الكل</option><option value="ok">متوافق</option><option value="mix">مختلف عليه</option><option value="no">غير متوافق</option></select></label>
      <label className="k-field"><span className="k-label">الترتيب</span><select className="ep-select" value={sort} onChange={e => setSort(e.target.value)}>{Object.entries(SCR_SORTS).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</select></label>
      <label className="k-field"><span className="k-label">السيولة</span><select className="ep-select" value={liq} onChange={e => { setLiq(e.target.value); setMore(false); }}><option value="on">أكبر من 2 مليون جنيه</option><option value="off">بدون حد</option></select></label>
    </div>
    <Caption>القطاعات بمسميات البورصة المصرية الرسمية. «غير مصنف» يعني أن القطاع غير متاح أو غير محدد، وليس وصفاً لنشاط الشركة.</Caption>
    <RangeFields bounds={bounds} setBounds={b => { setBounds(b); setMore(false); }} />
    <details className="ep-fold"><summary>فلاتري المحفوظة ({presets.length})</summary><Caption>تُحفظ الشروط والترتيب على هذا المتصفح فقط، بدون حساب أو مزامنة.</Caption><div className="ep-preset-save"><label className="k-field"><span className="k-label">اسم الفلتر</span><input type="text" maxLength={40} value={presetName} onChange={e => setPresetName(e.target.value)} /></label><button type="button" className="ep-btn" disabled={!presetSaved.ready} onClick={savePreset}>حفظ الحالي</button></div>{presetNote && <p role="status" className="k-caption">{presetNote}</p>}{presetSaved.message && <Caption>{presetSaved.message}</Caption>}{presets.map((p, i) => <div className="ep-preset-row" key={p.name}><button type="button" className="ep-btn" onClick={() => loadPreset(p.config)}>{p.name}</button><button type="button" className="ep-sh-reset" onClick={() => { setPresets(presets.filter((_, j) => i !== j)); setPresetNote('حُذف الفلتر.'); }}>حذف</button></div>)}</details>
    <div className="ep-scr-bar"><strong>{res.length} سهم</strong>{active > 0 && <button type="button" className="ep-more ep-reset" onClick={reset}>مسح الفلاتر ({active})</button>}</div>
    <Caption>الفلاتر وصف فني لحالة السهم وليست توصية. التصنيف الشرعي منقول من مصفى وكاشف وليس حكماً من هذا الموقع.</Caption>
    <StockResults rows={res}>    <div className="ep-list">{shown.map(s => {
      const m = momentum(s);
      return <StockRow key={s.t} s={s} extra={<><span className="ep-sub">زخم {m}/100 · RSI <bdi>{num(s.rsi, 0)}</bdi> · سيولة {big(s.val)} جنيه</span><span className="ep-tags">{tags(s).slice(0, 3).map(x => <span key={x} className="ep-tag">{x}</span>)}</span></>} />;
    })}</div></StockResults>
    {res.length > 25 && !more && <button type="button" className="ep-more" onClick={() => setMore(true)}>عرض كل النتائج ({res.length})</button>}
    {res.length === 0 && <Callout title="لا نتائج" tone="note">لا يوجد سهم يطابق هذه الشروط الآن. خفّف بعض الشروط أو أوقف حد السيولة.</Callout>}
  </>;
}

function Calc({ entry0, stop0, target0 }: { entry0?: number; stop0?: number; target0?: number }) {
  const [cap, setCap] = useState('100000'); const [risk, setRisk] = useState('1'); const [entry, setEntry] = useState(entry0 ? String(entry0.toFixed(2)) : '');
  const [stop, setStop] = useState(stop0 ? String(stop0.toFixed(2)) : ''); const [target, setTarget] = useState(target0 ? String(target0.toFixed(2)) : ''); const [fee, setFee] = useState('0');
  const C = parseFloat(cap), R = parseFloat(risk), E = parseFloat(entry), S = parseFloat(stop), T = parseFloat(target), F = parseFloat(fee) || 0;
  const ok = C > 0 && R > 0 && E > 0 && S > 0 && E > S;
  const riskAmt = ok ? C * R / 100 : 0; const perShare = ok ? E - S : 0; const shares = ok ? Math.floor(riskAmt / perShare) : 0;
  const value = shares * E; const fees = value * F / 100 * 2;
  const rr = ok && T > E ? (T - E) / (E - S) : null;
  return <div className="ep-calc">
    <TextField label="رأس المال (جنيه)" value={cap} onChange={setCap} />
    <TextField label="نسبة المخاطرة من رأس المال %" value={risk} onChange={setRisk} />
    <TextField label="سعر الدخول" value={entry} onChange={setEntry} />
    <TextField label="سعر وقف الخسارة" value={stop} onChange={setStop} />
    <TextField label="سعر الهدف (اختياري)" value={target} onChange={setTarget} />
    <TextField label="عمولة الشراء أو البيع % (اكتب عمولة وسيطك)" value={fee} onChange={setFee} />
    {ok ? <Facts items={[
      { label: 'عدد الأسهم', value: shares.toLocaleString('en-US') },
      { label: 'قيمة الصفقة', value: num(value) + ' جنيه' },
      { label: 'أقصى خسارة', value: num(shares * perShare) + ' جنيه' },
      { label: 'العمولات (ذهاب وإياب)', value: num(fees) + ' جنيه' },
      { label: 'العائد مقابل المخاطرة', value: rr ? '1 : ' + rr.toFixed(2) : 'أضف سعر الهدف' },
    ]} /> : <Caption>أدخل أرقاماً صحيحة بحيث يكون سعر الدخول أعلى من وقف الخسارة.</Caption>}
  </div>;
}

function Tools() {
  return <>
    <Group label="إدارة المخاطرة" heading="حاسبة حجم الصفقة"><Caption>تحدد عدد الأسهم بحيث لو ضرب وقف الخسارة تخسر نسبة محددة من رأس مالك فقط. أرقامك تبقى في المتصفح ولا تُرسل لأحد.</Caption><Calc /></Group>
    <details className="ep-fold"><summary>شرح المؤشرات المستخدمة</summary>    <Group label="شرح سريع" heading="المؤشرات المستخدمة">
      <Facts items={[
        { label: 'RSI', value: 'مقياس من 0 إلى 100. فوق 70 تشبع شراء، تحت 30 تشبع بيع.' },
        { label: 'MACD', value: 'يقارن متوسطين لقياس الزخم. فوق خط الإشارة يعني زخماً إيجابياً.' },
        { label: 'المتوسطات', value: 'متوسط 20 و50 و200 جلسة. السعر فوقها يدل على اتجاه صاعد.' },
        { label: 'القوة النسبية', value: 'أداء السهم خلال شهر مقارنة بـ EGX30، مرتب من 0 إلى 100.' },
        { label: 'نقاط الارتكاز', value: 'مستويات محسوبة من أعلى وأدنى وإغلاق الجلسة السابقة لتقدير دعم ومقاومة الجلسة التالية.' },
        { label: 'درجة الزخم', value: 'تقدير فني من 0 إلى 100 يجمع الاتجاه وMACD وRSI والحجم. ليست احتمال نجاح.' },
      ]} />
    </Group></details>
  </>;
}

function Chart({ s }: { s: Stock }) {
  const ch = s.chart; const W = 640, H = 250, VH = 46, pad = 8;
  const c: number[] = ch.c; const n = c.length;
  const m20 = sma(c, 20), m50 = sma(c, 50);
  const levels: number[] = [...(s.sup || []), ...(s.res || [])];
  const all = [...c, ...levels.filter(x => x > Math.min(...c) * 0.85 && x < Math.max(...c) * 1.15)];
  const lo = Math.min(...all), hi = Math.max(...all);
  const x = (i: number) => pad + (i / (n - 1)) * (W - 2 * pad);
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo || 1)) * (H - VH - 2 * pad);
  const path = (a: (number | null)[]) => a.map((v, i) => v === null ? '' : (a[i - 1] == null || i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const vmax = Math.max(...ch.v, 1);
  return <div className="ep-chart" dir="ltr">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`رسم بياني لسعر ${s.t}`}>
      {(s.sup || []).map((v: number, i: number) => <g key={'s' + i}><line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} className="ep-ln-s" /><text x={W - pad} y={y(v) - 3} textAnchor="end" className="ep-lt">S {num(v)}</text></g>)}
      {(s.res || []).map((v: number, i: number) => <g key={'r' + i}><line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} className="ep-ln-r" /><text x={W - pad} y={y(v) - 3} textAnchor="end" className="ep-lt">R {num(v)}</text></g>)}
      {ch.v.map((v: number, i: number) => <rect key={i} x={x(i) - 1.5} width={3} y={H - (v / vmax) * (VH - 6)} height={(v / vmax) * (VH - 6)} className="ep-vol" />)}
      <path d={path(m50)} className="ep-m50" /><path d={path(m20)} className="ep-m20" /><path d={path(c)} className="ep-px" />
      <text x={pad} y={H - VH - 0} className="ep-lt">{ch.d[0]}</text><text x={W - pad} y={H - VH - 0} textAnchor="end" className="ep-lt">{ch.d[n - 1]}</text>
    </svg>
    <div className="ep-legend"><span><i className="px" />السعر</span><span><i className="m20" />متوسط 20</span><span><i className="m50" />متوسط 50</span><span><i className="sr" />دعم / مقاومة</span></div>
  </div>;
}


function median(a: number[]) { const x = [...a].sort((p, q) => p - q); const n = x.length; return n ? (n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2) : 0; }
function checksFor(s: Stock) {
  const liquid = STOCKS.filter(x => (x.val || 0) > 0);
  const rank = [...liquid].sort((a, b) => b.val - a.val).findIndex(x => x.t === s.t) + 1;
  const mkt1m = median(STOCKS.filter(x => x.p1m !== undefined).map(x => x.p1m));
  const avgMove = STOCKS.reduce((a, x) => a + Math.abs(x.ch || 0), 0) / STOCKS.length;
  const peers = STOCKS.filter(x => s.sec && x.sec === s.sec && x.t !== s.t);
  const secMed = peers.length >= 2 ? median(peers.map(x => x.ch || 0)) : null;
  const pos = s.h52 && s.l52 && s.h52 > s.l52 ? (s.c - s.l52) / (s.h52 - s.l52) : null;
  type C = { ok: boolean | null; t: string; d: string };
  const c: C[] = [
    { ok: s.s20 ? s.c > s.s20 : null, t: 'فوق متوسط 20 يوم', d: `السعر ${price(s.c)} مقابل المتوسط ${price(s.s20)}` },
    { ok: s.p1m !== undefined ? s.p1m > mkt1m : null, t: 'أفضل من السوق خلال شهر', d: `${pct(s.p1m)} مقابل وسيط السوق ${pct(mkt1m)}` },
    { ok: s.rsi ? s.rsi >= 40 && s.rsi <= 70 : null, t: 'زخم صحي (RSI بين 40 و70)', d: `RSI ${num(s.rsi, 1)}` },
    { ok: pos !== null ? pos >= 0.5 : null, t: 'في النصف الأعلى من نطاق 52 أسبوع', d: pos !== null ? `عند ${Math.round(pos * 100)}% من النطاق` : 'لا بيانات' },
    { ok: s.rv ? s.rv >= 1 : null, t: 'نشاط التداول عادي أو أعلى', d: s.rv ? `حجم نسبي ${num(s.rv, 2)}` : 'لا بيانات' },
    { ok: rank ? rank <= liquid.length / 2 : null, t: 'سيولة في النصف الأعلى من السوق', d: rank ? `ترتيب ${rank} من ${liquid.length}` : 'لا بيانات' },
    { ok: Math.abs(s.ch) <= avgMove * 2, t: 'حركة اليوم ضمن المعتاد', d: `${pct(s.ch)} مقابل متوسط حركة السوق ${avgMove.toFixed(2)}%` },
    { ok: secMed !== null ? s.ch > secMed : null, t: 'أفضل من قطاعه اليوم', d: secMed !== null ? `${pct(s.ch)} مقابل وسيط القطاع ${pct(secMed)}` : 'لا بيانات' },
  ];
  return { checks: c, rank, total: liquid.length };
}
function Checks({ s }: { s: Stock }) {
  const { checks } = checksFor(s); const ok = checks.filter(c => c.ok === true).length, tot = checks.filter(c => c.ok !== null).length;
  return <><div className="ep-score"><bdi className="ep-score-n">{ok} / {tot}</bdi><span>فحوصات إيجابية</span></div>
    <div className="ep-checks">{checks.map(c => <div key={c.t} className={'ep-check ' + (c.ok === null ? 'na' : c.ok ? 'yes' : 'no')}><span className="ep-check-i" aria-hidden="true">{c.ok === null ? '–' : c.ok ? '✓' : '!'}</span><span><span className="ep-check-t">{c.t}</span><span className="ep-sub">{c.d}</span></span></div>)}</div>
    <Caption>فحوصات وصفية من السعر والحجم والتاريخ، وليست توصية. علامة التعجب تعني أن الشرط غير متحقق الآن.</Caption></>;
}

function Technicals({ s }: { s: Stock }) {
  type R = { t: string; v: string; d: string; k: 'pos' | 'neg' | 'neu' };
  const rows: R[] = [];
  const ab = (t: string, ma: number | undefined) => { if (ma) rows.push({ t, v: price(ma), d: `${pct((s.c / ma - 1) * 100)} عن السعر`, k: s.c > ma ? 'pos' : 'neg' }); };
  ab('متوسط 20 يوم', s.s20); ab('متوسط 50 يوم', s.s50); ab('متوسط 200 يوم', s.s200);
  if (s.s50 && s.s200) rows.push({ t: 'متوسط 50 مقابل 200', v: pct((s.s50 / s.s200 - 1) * 100), d: s.s50 > s.s200 ? 'ترتيب صاعد' : 'ترتيب هابط', k: s.s50 > s.s200 ? 'pos' : 'neg' });
  if (s.macd !== undefined) rows.push({ t: 'MACD (12، 26، 9)', v: num(s.macd, 3), d: s.macd > s.sig ? 'فوق خط الإشارة' : 'تحت خط الإشارة', k: s.macd > s.sig ? 'pos' : 'neg' });
  if (s.adx) rows.push({ t: 'قوة الاتجاه ADX', v: num(s.adx, 1), d: s.adx >= 25 ? 'اتجاه واضح' : 'اتجاه ضعيف', k: s.adx >= 25 ? (s.c > s.s50 ? 'pos' : 'neg') : 'neu' });
  if (s.rsi) rows.push({ t: 'RSI (14)', v: num(s.rsi, 1), d: s.rsi >= 70 ? 'تشبع شراء' : s.rsi <= 30 ? 'تشبع بيع' : 'محايد', k: s.rsi >= 70 ? 'neg' : s.rsi <= 30 ? 'pos' : 'neu' });
  if (s.stk !== undefined) rows.push({ t: 'ستوكاستك %K', v: num(s.stk, 1), d: s.stk >= 80 ? 'تشبع شراء' : s.stk <= 20 ? 'تشبع بيع' : 'محايد', k: s.stk >= 80 ? 'neg' : s.stk <= 20 ? 'pos' : 'neu' });
  if (s.rec !== undefined) rows.push({ t: 'قراءة المؤشرات المجمعة', v: num(s.rec, 2), d: s.rec > 0.1 ? 'ميل إيجابي' : s.rec < -0.1 ? 'ميل سلبي' : 'محايد', k: s.rec > 0.1 ? 'pos' : s.rec < -0.1 ? 'neg' : 'neu' });
  const P = rows.filter(r => r.k === 'pos').length, Ng = rows.filter(r => r.k === 'neg').length, U = rows.length - P - Ng;
  const label = P >= rows.length * 0.65 ? 'قراءة إيجابية' : Ng >= rows.length * 0.65 ? 'قراءة سلبية' : 'قراءات متباينة';
  return <><div className="ep-score"><bdi className="ep-score-n">{P} / {rows.length}</bdi><span>{label}: {P} إيجابي، {U} محايد، {Ng} سلبي</span></div>
    <div className="ep-ind">{rows.map(r => <div key={r.t} className="ep-ind-r"><span className="ep-ind-t">{r.t}</span><bdi className="ep-ind-v">{r.v}</bdi><span className={'ep-ind-d ' + r.k}>{r.d}</span></div>)}</div>
    <Caption>كل مؤشر يُقرأ بقاعدته المعروفة. ملخص وصفي وليس توصية بشراء أو بيع.</Caption></>;
}

function Snapshot({ s }: { s: Stock }) {
  const { open } = useContext(Ctx); const { rank, total } = checksFor(s);
  const pos = s.h52 && s.l52 && s.h52 > s.l52 ? Math.max(0, Math.min(100, ((s.c - s.l52) / (s.h52 - s.l52)) * 100)) : null;
  const peers = STOCKS.filter(x => s.sec && x.sec === s.sec && x.t !== s.t).sort((a, b) => (b.val || 0) - (a.val || 0)).slice(0, 4);
  return <>
    <div className="ep-grid3"><Stat label="الأسهم المتداولة" value={big(s.v)} /><Stat label="قيمة التداول" value={big(s.val)} sub="جنيه" /><Stat label="ترتيب السيولة" value={rank ? `${rank} / ${total}` : '—'} /></div>
    {pos !== null && <><div className="ep-gauge"><span className="ep-gauge-m" style={{ insetInlineStart: pos + '%' }} /></div>
      <div className="ep-gauge-l"><bdi>{num(s.l52)}</bdi><span>نطاق 52 أسبوع: السعر عند {Math.round(pos)}% من النطاق</span><bdi>{num(s.h52)}</bdi></div></>}
    {peers.length > 0 && <><div className="ep-sub" style={{ margin: '12px 0 4px' }}>أسهم من نفس القطاع ({secOf(s)})</div>
      <div className="ep-peers">{peers.map(p => <button type="button" key={p.t} className="ep-chip" onClick={() => open(p.t)}><bdi className="ep-code">{p.t}</bdi><span>{nameOf(p)}</span><bdi className={'ep-chg ' + dir(p.ch)}>{pct(p.ch)}</bdi></button>)}</div></>}
  </>;
}

function Detail({ s, back }: { s: Stock; back: () => void }) {
  const [panel, setPanel] = useState('overview');
  const p = pivots(s); const m = momentum(s); const tg = tags(s);
  const news = NEWS.filter(n => n.t === s.t).slice(0, 6);
  const pos = s.h52 && s.l52 && s.h52 > s.l52 ? Math.round(((s.c - s.l52) / (s.h52 - s.l52)) * 100) : null;
  return <>
    <div className="ep-dh">
      <div className="ep-dh-l"><div className="ep-dh-name"><button type="button" className="ep-back" onClick={back}>رجوع</button><h2 className="ep-dt">{nameOf(s)}</h2></div>
        <div className="ep-meta"><bdi className="ep-code">{s.t}</bdi><span>{secOf(s)}</span><span dir="ltr">{s.n}</span><VerdictChips s={s} />{isSharia(s.t) && <span className="ep-sh">ضمن قائمتك</span>}</div></div>
      <div className="ep-dh-r"><div className="ep-dh-px"><bdi className="ep-price big">{price(s.c)} <small>جنيه</small></bdi><bdi className={'ep-chg ' + dir(s.ch)}>{pct(s.ch)}</bdi></div><Star t={s.t} /></div>
    </div>
    <div className="ep-detail-tabs" role="tablist" aria-label="تفاصيل السهم">{[{ k: 'overview', l: 'نظرة عامة' }, { k: 'financial', l: 'مالي' }, { k: 'technical', l: 'فني' }, { k: 'news', l: 'أخبار' }, { k: 'sources', l: 'المصادر' }].map(t => <button type="button" key={t.k} id={'dt-' + t.k} role="tab" aria-selected={panel === t.k} aria-controls="stock-panel" tabIndex={panel === t.k ? 0 : -1} className={panel === t.k ? 'on' : ''} onClick={() => setPanel(t.k)} onKeyDown={e => { const ks = ['overview','financial','technical','news','sources']; if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) { e.preventDefault(); const k = e.key === 'Home' ? ks[0] : e.key === 'End' ? ks[4] : ks[(ks.indexOf(panel) + (e.key === 'ArrowLeft' ? 1 : 4)) % 5]; setPanel(k); setTimeout(() => document.getElementById('dt-' + k)?.focus(), 0); } }}>{t.l}</button>)}</div>
    <div id="stock-panel" role="tabpanel" aria-labelledby={'dt-' + panel} className="ep-detail-panel">
    {panel === 'overview' && <>
    <Group label="TradingView" heading="الرسم البياني"><TVChart t={s.t} /><Caption>رسم <bdi>EGX:{s.t}</bdi> من TradingView، ببيانات متأخرة نحو 15 دقيقة، وقد يختلف عن وسيطك. <TextLink href="https://www.tradingview.com/">TradingView</TextLink></Caption></Group>
    <Group label="لقطة السوق" heading="سيولة ونطاق السعر"><Snapshot s={s} /></Group>
    <Group label="ملخص" heading="سجل السهم"><Paragraph2 s={s} pos={pos} /></Group>
    <Group label="تفاصيل" heading="أرقام أخرى">
      <Facts items={[
        { label: 'ATR (متوسط المدى)', value: num(s.atr) }, { label: 'القيمة السوقية', value: big(s.mc) + ' جنيه' },
        { label: 'مضاعف الربحية', value: s.pe ? num(s.pe, 1) : '—' }, { label: 'عائد التوزيعات', value: s.dy ? num(s.dy, 2) + '%' : '—' },
        { label: 'أسبوع / شهر', value: `${pct(s.pw)} / ${pct(s.p1m)}` }, { label: '3 شهور / منذ بداية العام', value: `${pct(s.p3m)} / ${pct(s.pytd)}` }, { label: 'سنة', value: pct(s.py) },
      ]} />
    </Group>
    </>}
    {panel === 'financial' && <><FinBlock s={s} /><Definitions financial /><Caption>المصدر: TradingView. وقت جلب الموقع {META.asof}، وليس بالضرورة تاريخ القوائم المالية. فترة كل رقم حسب المصدر، والتغطية جزئية.</Caption></>}
    {panel === 'technical' && <>
    <div className="ep-grid3">
      <Stat label="درجة الزخم" value={m + '/100'} sub={momentumLabel(m)} />
      <Stat label="RSI (14)" value={num(s.rsi, 0)} sub={s.rsi >= 70 ? 'تشبع شراء' : s.rsi <= 30 ? 'تشبع بيع' : 'محايد'} />
      <Stat label="القوة النسبية" value={s.rk !== undefined ? String(s.rk) : '—'} sub="من 100" />
    </div>
    {tg.length > 0 && <div className="ep-tags big">{tg.map(x => <span key={x} className="ep-tag"><ShVerdict t={x} ticker={s.t} /></span>)}</div>}
    <Group label="فحوصات وصفية" heading="قراءة السهم"><Checks s={s} /></Group>
    <Group label="مؤشرات فنية" heading="المؤشرات الفنية"><Technicals s={s} /></Group>
    <Group label="مستويات" heading="الدعم والمقاومة">
      <Facts items={[{ label: 'مقاومة 2', value: num(p.R2) }, { label: 'مقاومة 1', value: num(p.R1) }, { label: 'نقطة الارتكاز', value: num(p.P) }, { label: 'دعم 1', value: num(p.S1) }, { label: 'دعم 2', value: num(p.S2) }]} />
      <Caption>نقاط الارتكاز محسوبة من أعلى {num(s.h)} وأدنى {num(s.l)} وإغلاق {num(s.c)} لآخر جلسة، وتصلح كمرجع لجلسة الغد.{s.sup && s.res ? ` الخطوط المتقطعة في الرسم قمم وقيعان حقيقية من آخر 90 جلسة. دعم: ${(s.sup as number[]).map(v => num(v)).join('، ') || 'لا يوجد'}. مقاومة: ${(s.res as number[]).map(v => num(v)).join('، ') || 'لا يوجد'}.` : ''}</Caption>
    </Group>
    <details className="ep-fold"><summary>حاسبة حجم الصفقة</summary>    <Group label="إدارة المخاطرة" heading="حاسبة الصفقة لهذا السهم"><Caption>القيم الأولية: الدخول عند الإغلاق، وقف الخسارة عند الدعم 1، الهدف عند المقاومة 1. عدّلها كما تريد.</Caption><Calc entry0={s.c} stop0={p.S1 < s.c ? p.S1 : undefined} target0={p.R1} /></Group></details>
    <Definitions /><Caption>مؤشرات الجلسة من TradingView، وتاريخ الجلسة من البورصة المصرية الرسمية. آخر جلسة {arDate(META.session)}، وقد يتأخر التاريخ عن السعر الحالي. لا توصيات شراء أو بيع.</Caption></>}
    {panel === 'news' && <><Caption>أخبار متاحة حتى جلب الموقع {META.asof}؛ ليست تغطية كاملة.</Caption>{news.length ? <div className="ep-list">{news.map(n => <NewsItem key={n.u} n={n} />)}</div> : <Callout title="لا أخبار متاحة" tone="note">لا توجد أخبار لهذا السهم ضمن الأخبار التي جُلبت، وهذا لا يعني عدم وجود إفصاحات.</Callout>}</>}
    {panel === 'sources' && <><Group heading="مصادر البيانات وحدودها"><Caption>آخر جلسة {arDate(META.session)} · آخر جلب {META.asof}. {s.ps === 'e' ? 'سعر هذا السهم وحجمه وقيمته من البورصة المصرية الرسمية.' : 'سعر هذا السهم من TradingView، لأن البورصة لا تعرضه في جدول مراقبة السوق.'} وقت الجلب لا يثبت حداثة كل مصدر. البيانات ليست لحظية ولا توجد ضمانات لاكتمالها.</Caption><ul className="ep-source-list"><li><TextLink href="https://www.tradingview.com/">TradingView</TextLink>: الأسعار والمؤشرات واللقطات المالية. تاريخ القوائم المالية التفصيلي غير متاح لدينا لكل رقم.</li><li><TextLink href="https://beta.egx.com.eg/ar/market/indices/overview">البورصة المصرية · المؤشرات</TextLink>: مستويات المؤشرات الرسمية، وإجماليات تداولات السوق، وتاريخ آخر جلسة مكتملة.</li><li><TextLink href="https://beta.egx.com.eg/ar/market/market-watch">البورصة المصرية</TextLink>: أسماء الشركات وتصنيف القطاعات من جدول مراقبة السوق الرسمي بدلاً من تخمينه من وصف النشاط.</li><li><TextLink href="https://musaffa.com/stock-screener/eg/">مصفى</TextLink> و<TextLink href="https://kasheif.com/">كاشف</TextLink>: تصنيفات طرف ثالث، وليست فتوى من الموقع. غير مدرج لا يعني غير متوافق.</li><li><TextLink href="https://beta.egx.com.eg/ar/media-center?tab=disclosure">البورصة المصرية</TextLink>: الإفصاحات الرسمية بنصها وبرابط صفحة كل إفصاح، وحركة المستثمرين من صفحة المستثمرين الرسمية.</li><li>الأسواق العالمية: مؤشر ستاندرد آند بورز 500 وداو جونز الصناعي، والذهب والدولار، من TradingView. الأرقام استرشادية وقد تتأخر ولا تُعد أسعاراً لحظية.</li></ul><Verdict s={s} full /><Caption>قد تختلف البيانات عن وسيطك. راجع تقارير الشركة والمصدر الأصلي قبل أي قرار.</Caption></Group></>}
    </div>
  </>;
}
function Paragraph2({ s, pos }: { s: Stock; pos: number | null }) {
  const sec = s.sec ? secOf(s) : 'غير مصنف';
  return <p className="ep-para">{nameOf(s)} (<bdi>{s.t}</bdi>) سهم في قطاع {sec}، آخر سعر <bdi>{price(s.c)}</bdi> جنيه ({pct(s.ch)} اليوم).{s.p1m !== undefined ? ` خلال شهر ${s.p1m >= 0 ? 'ارتفع' : 'انخفض'} ${Math.abs(s.p1m).toFixed(1)}% مقابل ${pct(META.indices[0].perf1M)} لمؤشر EGX30.` : ''}{pos !== null ? ` يتداول عند ${pos}% من نطاق 52 أسبوع (${num(s.l52)} إلى ${num(s.h52)}).` : ''}{s.rsi ? ` مؤشر RSI ${num(s.rsi, 1)}.` : ''} وصف آلي من بيانات السوق، وليس توصية.</p>;
}

const TABS = [{ v: 'market', l: 'السوق' }, { v: 'watch', l: 'أسهمي' }, { v: 'sharia', l: 'الشريعة' }, { v: 'sectors', l: 'القطاعات' }, { v: 'news', l: 'الأخبار' }, { v: 'screener', l: 'الفاحص' }];

function Tape({ watch }: { watch: string[] }) {
  const { open } = useContext(Ctx);
  const list = (watch.length ? watch.map(t => BY[t]).filter(Boolean) : [...STOCKS].sort((a, b) => (b.val || 0) - (a.val || 0)).slice(0, 30)).slice(0, 40);
  const items = [...list, ...list];
  return <div className="ep-tape" dir="ltr" aria-label="شريط الأسعار"><div className="ep-tape-track" style={{ animationDuration: Math.max(30, list.length * 3) + 's' }}>
    {items.map((s, i) => <button type="button" key={i} className="ep-tape-i" onClick={() => open(s.t)}><bdi className="ep-tape-t">{s.t}</bdi><bdi>{price(s.c)}</bdi><bdi className={'ep-chg ' + dir(s.ch)}>{dir(s.ch) === 'up' ? '▲' : dir(s.ch) === 'down' ? '▼' : '■'} {pct(s.ch)}</bdi></button>)}
  </div></div>;
}

function GlobalTape() {
  const rows = ((META as any).global || []) as { name: string; ar: string; close: number; chg: number }[];
  if (!rows.length) return null;
  const loop = [...rows, ...rows];
  return <section className="ep-global-tape" aria-label="الأسواق العالمية">
    <div className="ep-tape" dir="ltr"><div className="ep-tape-track" style={{ animationDuration: Math.max(28, rows.length * 8) + 's' }}>
      {loop.map((g, i) => <span key={i} className="ep-tape-i"><bdi className="ep-tape-t">{g.ar || g.name}</bdi><bdi>{g.close == null ? '—' : g.close.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</bdi><bdi className={'ep-chg ' + dir(g.chg)}>{g.chg == null ? '■' : (g.chg > 0 ? '▲ ' : g.chg < 0 ? '▼ ' : '■ ') + Math.abs(g.chg).toFixed(2) + '%'}</bdi></span>)}
    </div></div>
  </section>;
}

function Search() {
  const { open } = useContext(Ctx); const [q, setQ] = useState('');
  const res = useMemo(() => {
    const n = norm(q); if (n.length < 1) return [];
    const sc = (s: Stock) => { const t = s.t.toLowerCase(); const a = norm(nameOf(s)), e = norm(s.n || ''); return t === n ? 100 : t.startsWith(n) ? 80 : a.startsWith(n) || e.startsWith(n) ? 60 : a.includes(n) || e.includes(n) ? 40 : 0; };
    return STOCKS.map(s => ({ s, k: sc(s) })).filter(x => x.k > 0).sort((a, b) => b.k - a.k || (b.s.val || 0) - (a.s.val || 0)).slice(0, 8).map(x => x.s);
  }, [q]);
  return <div className="ep-search">
    <input type="search" className="ep-input" value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث باسم الشركة أو كود السهم" aria-label="بحث عن سهم" />
    {q && <div className="ep-results">{res.length ? res.map(s => <button type="button" key={s.t} className="ep-res" onClick={() => { open(s.t); setQ(''); }}>
      <span className="ep-row-main"><span className="ep-name">{nameOf(s)}</span><span className="ep-meta"><bdi className="ep-code">{s.t}</bdi><span>{secOf(s)}</span><Verdict s={s} /></span></span>
      <span className="ep-row-num"><bdi className="ep-price">{price(s.c)}</bdi><bdi className={'ep-chg ' + dir(s.ch)}>{pct(s.ch)}</bdi></span></button>) : <div className="ep-sub" style={{ padding: 12 }}>لا نتائج لـ "{q}"</div>}</div>}
  </div>;
}


const FIN_SORTS: Record<string, { l: string; f: (s: any) => number | undefined; asc?: boolean }> = {
  ch: { l: 'التغير % (الأعلى)', f: s => s.ch },
  chu: { l: 'التغير % (الأقل)', f: s => s.ch, asc: true },
  px: { l: 'السعر (الأعلى)', f: s => s.c },
  pxu: { l: 'السعر (الأقل)', f: s => s.c, asc: true },
  mc: { l: 'القيمة السوقية', f: s => s.mc },
  pe: { l: 'مكرر الربحية (الأقل أولاً)', f: s => (s.pe > 0 ? s.pe : undefined), asc: true },
  dy: { l: 'عائد التوزيعات', f: s => s.f?.dy },
  roe: { l: 'العائد على حقوق الملكية', f: s => s.f?.roe },
  rg: { l: 'نمو الإيرادات', f: s => s.f?.rg },
};
function finBits(s: any): string[] {
  const f = s.f || {}; const o: string[] = [];
  if (s.pe > 0) o.push('P/E ' + num(s.pe, 1));
  if (f.pb !== undefined) o.push('P/B ' + num(f.pb, 2));
  if (f.dy !== undefined) o.push('عائد توزيع ' + num(f.dy, 2) + '%');
  if (f.roe !== undefined) o.push('ROE ' + num(f.roe, 1) + '%');
  if (f.nm !== undefined) o.push('هامش صافي ' + num(f.nm, 1) + '%');
  if (f.rg !== undefined) o.push('نمو إيرادات ' + pct(f.rg));
  return o;
}
function Fin({ watch }: { watch: string[] }) {
  const [scope, setScope] = useState('sharia'); const [sort, setSort] = useState('mc'); const [more, setMore] = useState(false);
  const pool = scope === 'sharia' ? STOCKS.filter(s => isSharia(s.t)) : scope === 'watch' ? STOCKS.filter(s => watch.includes(s.t)) : STOCKS;
  const sd = FIN_SORTS[sort];
  const withVal = pool.filter(s => sd.f(s) !== undefined && !isNaN(sd.f(s) as number)).sort((a, b) => sd.asc ? (sd.f(a) as number) - (sd.f(b) as number) : (sd.f(b) as number) - (sd.f(a) as number));
  const noVal = pool.length - withVal.length;
  const rows = more ? withVal : withVal.slice(0, 15);
  const med = (k: (s: any) => any) => { const v = pool.map(k).filter(x => x !== undefined && x !== null && !isNaN(x)).sort((a: number, b: number) => a - b); return v.length ? v[Math.floor(v.length / 2)] : undefined; };
  return <>
    <div className="ep-control-pair">    <ChoiceRow label="النطاق" value={scope} onChange={v => { setScope(v); setMore(false); }} options={[{ value: 'sharia', label: 'أسهم الشريعة' }, { value: 'watch', label: 'أسهمي' }, { value: 'all', label: 'كل السوق' }]} />
    <ChoiceRow label="الترتيب" value={sort} onChange={v => { setSort(v); setMore(false); }} options={Object.entries(FIN_SORTS).map(([k, x]) => ({ value: k, label: x.l }))} /></div>
    <div className="ep-grid3">
      <Stat label="وسيط P/E" value={num(med(s => (s.pe > 0 ? s.pe : undefined)), 1)} />
      <Stat label="وسيط عائد التوزيع" value={med(s => s.f?.dy) === undefined ? '—' : num(med(s => s.f?.dy), 2) + '%'} />
      <Stat label="وسيط ROE" value={med(s => s.f?.roe) === undefined ? '—' : num(med(s => s.f?.roe), 1) + '%'} />
    </div>
    <Caption>{pool.length} سهم في النطاق، منها {withVal.length} لها بيانات في هذا الترتيب{noVal > 0 ? ` و${noVal} بدون بيانات` : ''}. أرقام مالية وصفية من TradingView (آخر قوائم متاحة)، وتغطيتها ناقصة لبعض الأسهم المصرية، وقد تختلف عن تقارير الشركات. ليست توصية.</Caption>
    {pool.length === 0 && <Callout title="لا أسهم" tone="note">قائمة أسهمي فارغة. أضف أسهماً بالنجمة أو اختر نطاقاً آخر.</Callout>}
    <StockResults rows={withVal}>    <div className="ep-list">{rows.map(s => { const b = finBits(s); return <StockRow key={s.t} s={s} extra={<>
      <span className="ep-sub">القيمة السوقية {big(s.mc)} جنيه</span>
      {b.length > 0 && <span className="ep-tags">{b.map(x => <span key={x} className="ep-tag">{x}</span>)}</span>}
    </>} />; })}</div></StockResults>
    {withVal.length > 15 && <button type="button" className="ep-more" onClick={() => setMore(!more)}>{more ? 'عرض أقل' : `عرض الكل (${withVal.length})`}</button>}
  </>;
}

function FinBlock({ s }: { s: any }) {
  const f = s.f || {};
  const items: { label: string; value: string }[] = [];
  const add = (l: string, v: string | undefined) => { if (v !== undefined) items.push({ label: l, value: v }); };
  add('القيمة السوقية', s.mc ? big(s.mc) + ' جنيه' : undefined);
  add('مكرر الربحية P/E', s.pe > 0 ? num(s.pe, 1) : undefined);
  add('ربحية السهم EPS', f.eps !== undefined ? num(f.eps, 2) + ' جنيه' : undefined);
  add('السعر إلى القيمة الدفترية P/B', f.pb !== undefined ? num(f.pb, 2) : undefined);
  add('عائد التوزيعات', f.dy !== undefined ? num(f.dy, 2) + '%' : undefined);
  add('العائد على حقوق الملكية ROE', f.roe !== undefined ? num(f.roe, 1) + '%' : undefined);
  add('هامش صافي الربح', f.nm !== undefined ? num(f.nm, 1) + '%' : undefined);
  add('الإيرادات (آخر 12 شهراً)', f.rv !== undefined ? big(f.rv) + ' جنيه' : undefined);
  add('صافي الربح', f.ni !== undefined ? big(f.ni) + ' جنيه' : undefined);
  add('نمو الإيرادات', f.rg !== undefined ? pct(f.rg) : undefined);
  add('نمو ربحية السهم', f.eg !== undefined ? pct(f.eg) : undefined);
  add('الدين إلى حقوق الملكية', f.de !== undefined ? num(f.de, 2) : undefined);
  add('نسبة التداول', f.cr !== undefined ? num(f.cr, 2) : undefined);
  if (!items.length) return <Caption>لا توجد بيانات مالية لهذا السهم في المصدر المجاني.</Caption>;
  return <><Facts items={items} /><Caption>أرقام وصفية من TradingView وتغطيتها ناقصة لبعض الأسهم. قارنها بتقارير الشركة. ليست توصية.</Caption></>;
}

function ScreenerHub({ watch }: { watch: string[] }) {
  const modeForHash = () => window.location.hash === '#fin' ? 'financial' : 'technical';
  const [mode, setMode] = useState(modeForHash);
  const [toolsOpen, setToolsOpen] = useState(() => window.location.hash === '#tools');
  useEffect(() => {
    const restore = () => { setMode(modeForHash()); setToolsOpen(window.location.hash === '#tools'); };
    window.addEventListener('popstate', restore); window.addEventListener('hashchange', restore);
    return () => { window.removeEventListener('popstate', restore); window.removeEventListener('hashchange', restore); };
  }, []);
  const choose = (v: string) => { setMode(v); history.pushState(null, '', v === 'financial' ? '#fin' : '#screener'); };
  return <>
    <label className="k-field ep-hub-mode"><span className="k-label">وضع الفاحص</span><select className="ep-select" value={mode} onChange={e => choose(e.target.value)}><option value="technical">فني وفلاتر متقدمة</option><option value="financial">التحليل المالي</option></select></label>
    <Caption>{mode === 'financial' ? 'ترتيب مالي مع ملخص مكرر الربحية وعائد التوزيعات والعائد على حقوق الملكية.' : 'فحص بالشروط الفنية ونطاق البحث والأرقام المالية، مع حفظ اختياراتك.'}</Caption>
    {mode === 'financial' ? <Fin watch={watch} /> : <Screener watch={watch} />}
    <details className="ep-fold" open={toolsOpen} onToggle={e => setToolsOpen(e.currentTarget.open)}><summary>أدوات الفاحص: حاسبة حجم الصفقة</summary><Tools /></details>
  </>;
}

const SunI = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>;
const MoonI = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>;

const AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function arDate(v: string) { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? `${+m[3]} ${AR_MONTHS[+m[2] - 1]}` : (v || ''); }
function arAsof(v: string) { let m = /(\d{1,2}):(\d{2})\s+(\d{2})-(\d{2})-(\d{4})/.exec(v || ''); if (m) return `${+m[4]} ${AR_MONTHS[+m[3] - 1]}، ${m[1].padStart(2, '0')}:${m[2]}`; m = /(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(v || ''); return m ? `${+m[3]} ${AR_MONTHS[+m[2] - 1]}، ${m[4].padStart(2, '0')}:${m[5]}` : (v || ''); }
function VerdictChips({ s }: { s: Stock }) {
  const v = verdict(s);
  const parts = (v.d || '').split(' · ').map(x => x.replace(/[()]/g, '').trim()).filter(Boolean);
  if (!parts.length) return <span className={'ep-vd ' + v.k}>{v.l}</span>;
  return <>{parts.map((x, i) => <span key={i} className={'ep-vd ' + v.k}>{x}</span>)}</>;
}
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, weekday: 'short' }).formatToParts(now);
  const g = (t: string) => parts.find(p => p.type === t)?.value || '';
  const time = `${g('hour')}:${g('minute')}:${g('second')}`;
  const wd = g('weekday'); const mins = (+g('hour')) * 60 + (+g('minute'));
  const tradingDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].includes(wd);
  const open = tradingDay && mins >= 600 && mins < 870;
  const date = new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return <div className="ep-clock" aria-label="الوقت بتوقيت القاهرة">
    <bdi className="ep-clock-t" dir="ltr">{time}</bdi>
    <span className="ep-clock-d">{date} · توقيت القاهرة</span>
    <span className={'ep-clock-s ' + (open ? 'on' : '')}>{open ? 'الجلسة مفتوحة (10:00 إلى 14:30)' : 'خارج ساعات الجلسة'}</span>
  </div>;
}


const priceSourceLine = () => {
  const ps = (META as any).priceSource, n = (META as any).priceMatched;
  if (ps === 'egx') return 'أسعار الأسهم وحجم التداول وقيمتها والقيمة السوقية من البورصة المصرية الرسمية';
  if (ps === 'mixed') return `أسعار الأسهم من البورصة المصرية الرسمية لـ${num(n, 0)} سهماً، ومن TradingView للبقية`;
  return 'أسعار الأسهم وحجم التداول وقيمتها من TradingView';
};
const SOURCES = () => `${priceSourceLine()}، والمؤشرات الفنية والأداء من TradingView، ومستويات المؤشرات الرسمية وإجماليات تداولات السوق من موقع البورصة المصرية، وأسماء الشركات وتصنيف القطاعات من جدول مراقبة السوق في موقع البورصة المصرية، وتصنيفات الشريعة من مصفى وكاشف، والإفصاحات والأخبار وحركة المستثمرين من موقع البورصة المصرية الرسمي. بيانات مجانية قد تتأخر أو تختلف عن وسيطك. للمعلومات فقط وليست توصية بشراء أو بيع.`;



const IcoMenu = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
const IcoX = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>;
const IcoChev = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>;
const IcoBack = () => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>;
const BN_ICO: Record<string, any> = {
  market: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 20h18"/><path d="M6.5 20v-5.5M11.5 20V8M16.5 20v-8.5M21 20V5.5"/></svg>,
  watch: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z"/></svg>,
  sharia: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 2.6v5.6c0 4.3-2.9 7.7-7 9.8-4.1-2.1-7-5.5-7-9.8V5.6z"/><path d="M8.8 11.8l2.2 2.2 4.2-4.2"/></svg>,
  sectors: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>,
  news: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 3.5h8l5 5v12h-13z"/><path d="M13.5 3.5v5h5"/><path d="M8.5 12.5h7M8.5 16h7"/></svg>,
};
const IcoBook = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3z"/></svg>;
const IcoShare = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.7l7.2-4.1M8.4 13.3l7.2 4.1"/></svg>;
const IcoFilter = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 5h17l-6.6 7.6V19l-3.8 1.8v-8.2z"/></svg>;

type DocSection = { h: string; items: string[] };
type Doc = { title: string; paras?: string[]; secs?: DocSection[] };
type DocKey = 'list' | 'sources' | 'about' | 'disclaimer' | 'privacy' | 'terms';

const DOCS: Record<Exclude<DocKey, 'list'>, Doc> = {
  sources: { title: 'المصادر الرسمية', paras: [SOURCES(), 'تصنيفات الشريعة المعروضة في الموقع منقولة كما هي من موقعي مصفى (musaffa.com) وكاشف (kasheif.com)، وليست حكماً شرعياً من هذا الموقع ولا اجتهاداً منه، ولا يصدر الموقع تصنيفاً خاصاً به. راجع المصدر نفسه قبل أي قرار.'] },
  about: {
    title: 'من نحن',
    paras: [
      'مؤشر الأسهم موقع عربي لمتابعة البورصة المصرية: أسعار الأسهم، حركة القطاعات، الأخبار والإفصاحات، حركة المستثمرين، ومؤشرات فنية وصفية لآخر جلسة.',
      'الموقع مستقل، وليس تابعاً للبورصة المصرية ولا لأي شركة سمسرة أو وسيط ولا لأي جهة رسمية، ولا يمثلها.',
      'البيانات معروضة كما تصل من مصادرها، وهي مجانية وقد تتأخر. لا نقدم توصيات استثمارية ولا ننفذ عمليات تداول.',
    ],
  },
  disclaimer: {
    title: 'إخلاء المسؤولية',
    paras: [
      'المعلومات في هذا الموقع للعرض والمتابعة فقط، وليست نصيحة استثمارية ولا توصية بشراء أو بيع أي ورقة مالية.',
      'البيانات قد تتأخر أو تختلف عن بيانات وسيطك، وقد تحتوي أخطاء أو نقصاً. تحقق من المصدر الرسمي قبل أي قرار.',
      'المؤشرات الفنية وصفية لحالة السعر في الجلسات السابقة، وليست توقعاً لما سيحدث.',
      'تصنيفات الشريعة منقولة كما هي من مصفى وكاشف، وليست فتوى.',
      'القرار الاستثماري ومسؤوليته على المستخدم وحده.',
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية',
    secs: [
      { h: 'نطاق هذه السياسة', items: [
        'تنطبق هذه السياسة على موقع مؤشر الأسهم، ويُشار إليه فيما بعد بـ«الموقع»، وعلى ما يُخزَّن في متصفحك عند استخدامه.',
        'لا يتطلب الموقع تسجيلاً ولا حساباً، ولا يجمع بيانات شخصية عن الزائر.',
      ] },
      { h: 'البيانات التي لا يجمعها الموقع', items: [
        'لا يجمع الموقع أسماء ولا بريداً إلكترونياً ولا أرقام هواتف ولا أي بيانات تعريفية.',
        'لا يستخدم الموقع أدوات تحليل للزيارات ولا تتبعاً إعلانياً ولا إعلانات، ولا يبيع أي بيانات ولا يشاركها.',
      ] },
      { h: 'ما يُخزَّن في متصفحك', items: [
        'يخزّن الموقع في متصفحك محلياً ثلاثة عناصر فقط: قائمة الأسهم المفضلة، واختيار الوضع الفاتح أو الداكن، وعلم واحد لجلسة التصفح يُستخدم للتأكد من تحميل أحدث نسخة من الموقع.',
        'تبقى هذه العناصر على جهازك، ولا تُرسل إلى الموقع ولا إلى أي طرف آخر.',
        'يمكنك حذفها في أي وقت بمسح بيانات الموقع من إعدادات المتصفح، دون أن يتأثر استخدامك للموقع.',
      ] },
      { h: 'الخدمات الخارجية', items: [
        'تعرض صفحات الأسهم رسماً بيانياً من TradingView يُحمَّل من خوادمها عند فتح الصفحة فقط.',
        'عند تحميل الرسم يطّلع TradingView على عنوان IP الخاص بك، وقد يضع ملفات تعريف ارتباط خاصة به وفق سياسته، وذلك خارج نطاق تحكم الموقع.',
        'لا تُحمَّل أي خدمة خارجية في بقية صفحات الموقع.',
      ] },
      { h: 'الاستضافة', items: [
        'يُستضاف الموقع على GitHub Pages، وقد تسجّل خوادم الاستضافة بيانات تقنية معتادة عن الطلبات وفق سياسة GitHub.',
      ] },
      { h: 'تعديل هذه السياسة', items: [
        'قد تُحدَّث هذه السياسة عند تغيّر الخدمات أو المتطلبات، ويُعمل بالنسخة المنشورة على الموقع من تاريخ نشرها.',
      ] },
    ],
  },
  terms: {
    title: 'الشروط والأحكام',
    secs: [
      { h: 'قبول الشروط', items: [
        'استخدامك للموقع يعني موافقتك على هذه الشروط. وإن لم توافق عليها فلا تستخدم الموقع.',
      ] },
      { h: 'طبيعة الخدمة', items: [
        'الموقع أداة عرض ومتابعة لمعلومات سوق البورصة المصرية، ولا يقدّم توصيات استثمارية ولا ينفّذ عمليات تداول.',
        'البيانات معروضة كما تصل من مصادرها، وقد تكون متأخرة أو ناقصة، ولا تصلح أساساً وحيداً لأي قرار.',
      ] },
      { h: 'الخدمة كما هي', items: [
        'يُقدَّم الموقع ومحتواه كما هو، دون أي ضمان صريح أو ضمني.',
        'لا يضمن الموقع استمرار توفره ولا دقة البيانات ولا اكتمالها ولا خلوه من الأخطاء أو الانقطاع.',
        'للموقع أن يوقف الخدمة أو يعدّلها في أي وقت.',
      ] },
      { h: 'الملكية الفكرية والاستخدام المسموح', items: [
        'تصميم الموقع ونصوصه وأدواته مملوكة للموقع، ولا يجوز نسخها أو إعادة نشرها دون إذن.',
        'لا يجوز بيع بيانات الموقع ولا استخدامها تجارياً ولا إعادة توزيعها ولا سحبها آلياً بشكل مكثف.',
        'يُسمح بالاستخدام الشخصي غير التجاري.',
      ] },
      { h: 'الروابط الخارجية', items: [
        'قد يتضمن الموقع روابط إلى مواقع أخرى، وتخضع تلك المواقع لشروطها وسياساتها الخاصة، ولا يتحمل الموقع مسؤوليتها.',
      ] },
      { h: 'التعديل والإيقاف', items: [
        'يحق للموقع تعديل هذه الشروط أو الخدمة أو إيقافها في أي وقت، ويُعمل بالنسخة المنشورة من تاريخ نشرها.',
      ] },
      { h: 'عدم الارتباط الرسمي', items: [
        'الموقع مستقل، وليس تابعاً للبورصة المصرية ولا لأي جهة رسمية، ولا يمثلها، ولا تُعدّ أي إشارة إلى جهة رسمية إقراراً بشراكة أو رعاية.',
      ] },
    ],
  },
};

const IcoInfo = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>;
const IcoShield = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z"/><path d="M12 9v4M12 16h.01"/></svg>;
const IcoLock = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>;
const IcoDoc = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>;

const DOC_ICON: Record<string, { cls: string; el: any }> = {
  sources: { cls: 't-teal', el: <IcoBook /> },
  about: { cls: 't-acc', el: <IcoInfo /> },
  disclaimer: { cls: 't-pur', el: <IcoShield /> },
  privacy: { cls: 't-teal', el: <IcoLock /> },
  terms: { cls: 't-acc', el: <IcoDoc /> },
};

function Drawer({ view, setView, close, goTab, tab }: { view: DocKey; setView: (v: DocKey) => void; close: () => void; goTab: (v: string) => void; tab: string }) {
  const panel = useRef<HTMLDivElement | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [close]);
  useEffect(() => { setMsg(''); panel.current?.scrollTo?.(0, 0); }, [view]);
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    const nav: any = navigator;
    if (nav.share) {
      try { await nav.share({ title: 'مؤشر الأسهم', text: 'متابعة سوق البورصة المصرية', url }); return; }
      catch (e: any) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); setMsg('تم نسخ رابط الموقع'); }
    catch (e) { setMsg('انسخ الرابط من شريط العنوان'); }
  };
  const page = view === 'list' ? null : DOCS[view];
  const infoRows: Exclude<DocKey, 'list'>[] = ['sources', 'about', 'disclaimer', 'privacy', 'terms'];
  return <>
    <div className="ep-dw-scrim" onClick={close} aria-hidden="true" />
    <aside className="ep-dw" role="dialog" aria-modal="true" aria-label="قائمة الموقع" tabIndex={-1} ref={panel}>
      <div className="ep-dw-top">
        <span className="ep-dw-name">مؤشر الأسهم</span>
        <span className="ep-dw-tag">متابعة سوق البورصة المصرية</span>
        <button type="button" className="ep-dw-x" onClick={close} aria-label="إغلاق القائمة"><IcoX /></button>
      </div>
      {page ? <>
        <button type="button" className="ep-dw-back" onClick={() => setView('list')}><IcoBack /> {page.title}</button>
        {page.paras && page.paras.map((t, i) => <p key={i} className="ep-dw-body">{t}</p>)}
        {page.secs && page.secs.map((sec, i) => <section key={i} className="ep-dw-sec2">
          <h3 className="ep-dw-h">{sec.h}</h3>
          {sec.items.map((t, j) => <div key={j} className="ep-dw-cl"><span className="ep-dw-n">{i + 1}.{j + 1}</span><span>{t}</span></div>)}
        </section>)}
      </> : <>
        <button type="button" className={'ep-dw-row' + (tab === 'screener' ? ' on' : '')} aria-current={tab === 'screener' ? 'page' : undefined} onClick={() => { close(); goTab('screener'); }}>
          <span className="ep-dw-ico t-acc"><IcoFilter /></span><span className="ep-dw-l">الفاحص</span><IcoChev />
        </button>
        <div className="ep-dw-sec">المعلومات</div>
        {infoRows.map(k => <button key={k} type="button" className="ep-dw-row" onClick={() => setView(k)}>
          <span className={'ep-dw-ico ' + DOC_ICON[k].cls}>{DOC_ICON[k].el}</span><span className="ep-dw-l">{DOCS[k].title}</span><IcoChev />
        </button>)}
        <div className="ep-dw-bottom">
          <div className="ep-dw-sec">الدعم</div>
          <button type="button" className="ep-dw-row" onClick={share}>
            <span className="ep-dw-ico t-acc"><IcoShare /></span><span className="ep-dw-l">شارك الموقع</span><IcoChev />
          </button>
          {msg && <p className="ep-dw-msg" role="status">{msg}</p>}
        </div>
        <div className="ep-dw-foot">الإصدار {__APP_VERSION__}</div>
      </>}
    </aside>
  </>;
}

export function App() {
  const [tab, setTab] = useState(() => (['#fin', '#tools'].includes(window.location.hash) ? 'screener' : (TABS.find(t => '#' + t.v === window.location.hash) || TABS[0]).v)); const [sel, setSel] = useState<string | null>(null); const [selSec, setSelSec] = useState<string | null>(() => (window.location.hash.startsWith('#idx-') ? 'IDX:' + window.location.hash.slice(5) : null));
  const [drawer, setDrawer] = useState<null | DocKey>(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  const [savedTheme, setSavedTheme, themeSaved] = useLocalState('ep-theme.v1', 'light');
  const [savedWatch, setSavedWatch, watchSaved] = useLocalState<string[]>('ep-watch.v1', []);
  const [theme, setThemeS] = useState('light'); const [watch, setWatchS] = useState<string[]>([]);
  const hydT = useRef(false), hydW = useRef(false);
  useEffect(() => { if (themeSaved.ready && !hydT.current) { hydT.current = true; setThemeS(savedTheme); } }, [themeSaved.ready]);
  useEffect(() => { if (watchSaved.ready && !hydW.current) { hydW.current = true; setWatchS(savedWatch || []); } }, [watchSaved.ready]);
  const setTheme = (v: string) => { setThemeS(v); if (themeSaved.ready && hydT.current) setSavedTheme(v); };
  const setWatch = (v: string[]) => { setWatchS(v); if (watchSaved.ready && hydW.current) setSavedWatch(v); };
  useEffect(() => { document.documentElement.setAttribute('data-ep', theme === 'dark' ? 'dark' : 'light'); }, [theme]);
  const ctx = useMemo(() => ({
    open: (t: string) => { setSelSec(null); setSel(t); try { window.scrollTo?.(0, 0); } catch (e) {} },
    has: (t: string) => watch.includes(t),
    toggle: (t: string) => { setWatch(watch.includes(t) ? watch.filter(x => x !== t) : [...watch, t]); },
  }), [watch, watchSaved.ready]);
  const addMany = (ts: string[]) => { setWatch([...watch, ...ts.filter(t => !watch.includes(t))]); };
  const goTab = (v: string) => { setTab(v); setSel(null); setSelSec(null); if (window.location.hash !== '#' + v) history.pushState(null, '', '#' + v); };
  useEffect(() => {
    const restore = () => {
      const hash = window.location.hash; const found = TABS.find(t => '#' + t.v === hash);
      if (hash.startsWith('#idx-')) { setSel(null); setSelSec('IDX:' + hash.slice(5)); return; }
      setTab(['#fin', '#tools'].includes(hash) ? 'screener' : (found || TABS[0]).v); setSel(null); setSelSec(null);
    };
    window.addEventListener('popstate', restore); window.addEventListener('hashchange', restore);
    return () => { window.removeEventListener('popstate', restore); window.removeEventListener('hashchange', restore); };
  }, []);
  const s = sel ? BY[sel] : null;
  return <Ctx.Provider value={ctx}><FileCard lang="ar" dir="rtl">
    <Hero>
    <div className="ep-top">
      <div><button type="button" className="ep-brand ep-home" onClick={() => { goTab('market'); try { history.replaceState(null, '', window.location.pathname); window.scrollTo?.(0, 0); } catch (e) {} }} aria-label="الصفحة الرئيسية">مؤشر الأسهم</button><div className="ep-asof"><b className="ep-asof-s">آخر جلسة {arDate(META.session)}</b><span className="ep-asof-u">حُدّث {arAsof(META.asof)}</span></div></div>
      <button type="button" className="ep-theme" aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'} title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <SunI /> : <MoonI />}</button>
      <button type="button" className="ep-burger" aria-label="القائمة" aria-expanded={!!drawer} aria-haspopup="dialog" onClick={() => setDrawer('list')}><IcoMenu /></button>
    </div>
    <Clock />
    </Hero>
    <Tape watch={watch} />
    <GlobalTape />
    <Search />
    <nav className="ep-tabs" aria-label="الأقسام">{TABS.map(t => <button key={t.v} type="button" className={(tab === t.v && !s && !selSec ? 'on' : '') + (t.v === 'screener' ? ' ep-tab-scr' : '')} aria-pressed={tab === t.v && !s && !selSec} onClick={() => goTab(t.v)}>{t.l}</button>)}</nav>
    {s ? <Detail key={s.t} s={s} back={() => setSel(null)} /> : selSec ? (selSec.startsWith('IDX:') ? <IndexDetail name={selSec.slice(4)} back={() => setSelSec(null)} /> : <SectorDetail code={selSec} back={() => setSelSec(null)} />) :
      tab === 'market' ? <Market openSector={setSelSec} /> : tab === 'watch' ? <Watch list={watch} add={addMany} /> : tab === 'sharia' ? <Sharia /> : tab === 'sectors' ? <Sectors openSector={setSelSec} /> : tab === 'news' ? <News watch={watch} /> : <ScreenerHub watch={watch} />}
    {(watchSaved.message || themeSaved.message) && <Caption>{watchSaved.message || themeSaved.message}</Caption>}
    <Closing>{SOURCES()}</Closing>
    <nav className="ep-bnav" aria-label="التنقل السريع">{TABS.filter(t => t.v !== 'screener').map(t => { const on = tab === t.v && !s && !selSec; return <button key={t.v} type="button" className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => goTab(t.v)}><span className="ep-bnav-i">{BN_ICO[t.v]}</span><span className="ep-bnav-l">{t.l}</span></button>; })}</nav>
    {drawer && <Drawer view={drawer} setView={(v) => setDrawer(v)} close={closeDrawer} goTab={goTab} tab={tab} />}
  </FileCard></Ctx.Provider>;
}
