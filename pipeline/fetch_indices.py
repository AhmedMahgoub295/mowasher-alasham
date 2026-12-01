# Official EGX index levels and market totals. Writes indices_official.json
# Usage: python3 fetch_indices.py && python3 export.py
import json, os, urllib.request, datetime, time
BASE = 'https://beta.egx.com.eg'
H = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'x-egx-bff-request': '1'}

def get(path):
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE + path, headers=H)
            return json.load(urllib.request.urlopen(req, timeout=40))
        except Exception as e:
            last = e
            print('  retry %d on %s: %s' % (attempt + 1, path.split('?')[0], type(e).__name__), flush=True)
            if attempt < 3:
                time.sleep(2 + 3 * attempt)
    raise last

IDX = [('EGX30', 'CASE30'), ('EGX70EWI', 'EGX70_EWI'), ('EGX100EWI', 'EGX100_EWI'), ('EGX35LV', 'EGX35LV')]
out = {'fetchedAt': datetime.datetime.now().isoformat(timespec='seconds'),
       'source': BASE + '/ar/market/indices/overview', 'indices': [], 'totals': None}
for label, name in IDX:
    d = get('/api/bff/egx/index-data?indexName=%s&interval=250' % name)['data']
    li = d['liveIndex']; ii = d.get('intervalIndex') or []
    close = li['indexClose']
    prev = ii[1]['indexClose'] if len(ii) > 1 else None
    # changePer from the feed glitches during updates; recompute from the previous session close
    chg = round((close - prev) / prev * 100, 2) if prev else round(li['changePer'] * 100, 2)
    def perf(n):
        if len(ii) > n and ii[n]['indexClose']:
            return round((close - ii[n]['indexClose']) / ii[n]['indexClose'] * 100, 2)
        return None
    out['indices'].append({'name': label, 'egxName': name, 'close': round(close, 2), 'change': chg,
                           'points': round(li['change'], 2), 'high': li['high'], 'low': li['low'],
                           'open': li['indexOpen'], 'perfW': perf(5), 'perf1M': perf(21),
                           'perf3M': perf(63), 'perfYTD': round(li['ytdPercent'], 2),
                           'day': li['indexDay'][:10], 'sessions': len(ii)})
    print(label, close, chg, 'sessions', len(ii))
# The session shown on the site is the last completed one, never the fetch date.
try:
    status = get('/api/bff/egx/market-status')['data']['status']
except Exception:
    status = 'Unknown'
day = out['indices'][0]['day']
if status == 'Open':
    d = datetime.date.fromisoformat(day) - datetime.timedelta(days=1)
    while d.weekday() in (4, 5):  # EGX trades Sun-Thu; Fri=4, Sat=5
        d -= datetime.timedelta(days=1)
    out['session'] = d.isoformat()
else:
    out['session'] = day
out['marketStatus'] = status
print('status', status, 'session', out['session'])
recs = get('/api/bff/egx/market-summaries')['data']['records']
pick = {r['identifier']: r for r in recs}
r = pick.get('Main Market') or pick.get('Listed')
if r:
    tot = {'companies': r['totalNumberOfCompanies'], 'value': r['totalValue'],
           'volume': r['totalVolume'], 'trades': r['totalNumberOfTrades'],
           'labelAr': (r['identifier_Ar'] or '').strip(), 'fetchedAt': out['fetchedAt']}
    out['totals'] = tot if tot['value'] else None
    print('totals', tot)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'indices_official.json')
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
