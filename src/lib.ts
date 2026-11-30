import { DATA } from './data';

export const SECTORS: any[] = DATA.sectors;
const SEC: Record<string, any> = Object.fromEntries(SECTORS.map((x: any) => [x.code, x]));
export const sectorAr = (code?: string) => (code && SEC[code] ? SEC[code].ar : 'غير مصنف');
export const sectorInfo = (code?: string) => (code ? SEC[code] : undefined);
export const FLOWS: any = DATA.flows;
export const NEWS: any[] = DATA.news;
export const norm = (x: string) => (x || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
export type Stock = any;
export const STOCKS: Stock[] = DATA.stocks;
export const META = DATA.meta;
export const BY: Record<string, Stock> = Object.fromEntries(STOCKS.map((s: Stock) => [s.t, s]));
export const SHARIA: { t: string; ar: string }[] = DATA.sharia;
export const SHARIA_SET = new Set(SHARIA.map(x => x.t));
const AR: Record<string, string> = Object.fromEntries(SHARIA.map(x => [x.t, x.ar]));
const NAME_FIX: Record<string,string> = {APSW:'العربية وبولفارا للغزل والنسيج (يونيراب)',SMFR:'سماد مصر (ايجيفرت)',ETRS:'المصرية لخدمات النقل والتجارة (إيجيترانس نوسكو)'};
export const nameOf = (s: Stock) => NAME_FIX[s.t] || AR[s.t] || s.ar || s.n;
export const isSharia = (t: string) => SHARIA_SET.has(t);

export const num = (x: any, d = 2) => (x === null || x === undefined || isNaN(x) ? '—' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const price = (x: any) => num(x, x !== undefined && x < 1 ? 3 : 2);
export const pct = (x: any) => (x === null || x === undefined || isNaN(x) ? '—' : (x > 0 ? '+' : '') + Number(x).toFixed(2) + '%');
export const big = (x: any) => {
  if (x === null || x === undefined || isNaN(x)) return '—';
  const a = Math.abs(x);
  if (a >= 1e9) return (x / 1e9).toFixed(2) + ' مليار';
  if (a >= 1e6) return (x / 1e6).toFixed(1) + ' مليون';
  if (a >= 1e3) return (x / 1e3).toFixed(0) + ' ألف';
  return String(Math.round(x));
};
export const dir = (x: any) => (x > 0.005 ? 'up' : x < -0.005 ? 'down' : 'flat');

export function momentum(s: Stock): number {
  let p = 0;
  if (s.c > s.s20) p += 20;
  if (s.c > s.s50) p += 15;
  if (s.c > s.s200) p += 15;
  if (s.macd > s.sig) p += 15;
  if (s.rsi >= 45 && s.rsi <= 70) p += 15; else if (s.rsi > 70) p += 5;
  if (s.rv > 1.2) p += 10;
  if (s.rs > 0) p += 10;
  return p;
}
export const momentumLabel = (m: number) => (m >= 75 ? 'زخم قوي' : m >= 50 ? 'زخم متوسط' : m >= 30 ? 'زخم ضعيف' : 'اتجاه هابط');

export function pivots(s: Stock) {
  const P = (s.h + s.l + s.c) / 3;
  return { P, R1: 2 * P - s.l, S1: 2 * P - s.h, R2: P + (s.h - s.l), S2: P - (s.h - s.l) };
}

export function tags(s: Stock): string[] {
  const t: string[] = [];
  if (s.hi20 !== undefined && false) t.push('');
  const ch = s.chart;
  if (ch) {
    const c = ch.c; const prevHi = Math.max(...c.slice(-21, -1));
    const prevLo = Math.min(...c.slice(-21, -1));
    if (s.c > prevHi) t.push('اختراق أعلى 20 جلسة');
    if (s.c < prevLo) t.push('كسر أدنى 20 جلسة');
  }
  if (s.rsi >= 70) t.push('RSI تشبع شراء');
  if (s.rsi <= 30) t.push('RSI تشبع بيع');
  if (s.rv >= 2) t.push('نشاط حجم غير عادي');
  if (s.h52 && s.c >= s.h52 * 0.95) t.push('قرب أعلى 52 أسبوع');
  if (s.c > s.s50 && s.c > s.s200 && s.s50 > s.s200) t.push('اتجاه صاعد');
  if (s.macd > s.sig && s.macd < 0) t.push('MACD يتحسن');
  if (s.val !== undefined && s.val < 2e6) t.push('سيولة ضعيفة');
  return t;
}

export function sma(arr: number[], n: number) {
  return arr.map((_, i) => (i + 1 < n ? null : arr.slice(i + 1 - n, i + 1).reduce((a, b) => a + b, 0) / n));
}

export const secOf = (s: Stock) => (s.sec && SEC[s.sec] ? SEC[s.sec].ar : 'غير مصنف');
export function verdict(s: Stock): { k: 'ok' | 'no' | 'mix' | 'na'; l: string; d: string } {
  const v = [s.cm, s.ck].filter((x: any) => x !== undefined);
  const d = `مصفى: ${s.cm === undefined ? 'لا بيانات' : s.cm === 1 ? 'متوافق' : s.cm === 2 ? 'مشكوك فيه' : 'غير متوافق'} · كاشف: ${s.ck === undefined ? 'لا بيانات' : s.ck ? 'متوافق' : 'غير مدرج'}`;
  if (!v.length) return { k: 'na', l: 'بدون تصنيف', d };
  if (v.every((x: any) => x === 1)) return { k: 'ok', l: 'متوافق', d };
  if (v.every((x: any) => x === 0)) return { k: 'no', l: 'غير متوافق', d };
  return { k: 'mix', l: 'مختلف عليه', d };
}
export const DATA_MEMBERS: Record<string, { t: string; w?: number }[]> = Object.fromEntries(Object.entries(DATA.members || {}).filter(([, v]) => Array.isArray(v))) as any;
export const MEM_DATE: Record<string, string> = Object.fromEntries(['EGX30', 'EGX70EWI', 'EGX100EWI'].map(k => [k, (DATA.members || {})[k + '_date']]));
export const PX_SORTS = [{ value: 'ch', label: 'التغير % (الأعلى)' }, { value: 'chu', label: 'التغير % (الأقل)' }, { value: 'px', label: 'السعر (الأعلى)' }, { value: 'pxu', label: 'السعر (الأقل)' }];
export const isPx = (k: string) => k === 'ch' || k === 'chu' || k === 'px' || k === 'pxu';
export const cmpPx = (k: string, a: Stock, b: Stock) => (k === 'ch' ? (b.ch ?? -999) - (a.ch ?? -999) : k === 'chu' ? (a.ch ?? 999) - (b.ch ?? 999) : k === 'px' ? (b.c ?? -1) - (a.c ?? -1) : (a.c ?? 1e12) - (b.c ?? 1e12));
