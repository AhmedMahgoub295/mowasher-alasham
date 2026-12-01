# Official EGX per-stock snapshot from the market watch.
# Writes prices_official.json. When the feed returns no rows the file records source "none"
# and the pipeline keeps the previous price source for that run.
import json, os, urllib.request, datetime, time
BASE = 'https://beta.egx.com.eg'
H = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'x-egx-bff-request': '1'}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prices_official.json')

def get(path):
    # A reset from the exchange is worth another try before the run falls back to the other source.
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(BASE + path, headers=H)
            return json.load(urllib.request.urlopen(req, timeout=45))
        except Exception as e:
            last = e
            print('  retry %d on %s: %s' % (attempt + 1, path.split('?')[0], type(e).__name__), flush=True)
            if attempt < 3:
                time.sleep(2 + 3 * attempt)
    raise last

out = {'source': 'none', 'fetchedAt': datetime.datetime.now().isoformat(timespec='seconds'),
       'session': None, 'count': 0, 'stocks': {}, 'sourceUrl': BASE + '/ar/market/market-watch'}
try:
    rows = get('/api/bff/egx/market-watch?Page=1&PageSize=400')['data']['data']
except Exception as e:
    rows = []
    out['error'] = str(e)[:200]
stocks = {}
dates = set()
for r in rows:
    t = (r.get('reuters') or '').replace('.CA', '').strip()
    if not t or not r.get('lastPrice'):
        continue
    # lastTradeDate is stale in this feed; writeTime carries the real session stamp (yyyyMMddHHmm)
    w = (r.get('writeTime') or '')
    if len(w) >= 8 and w[:8].isdigit():
        dates.add('%s-%s-%s' % (w[:4], w[4:6], w[6:8]))
    stocks[t] = {
        'c': r.get('lastPrice'), 'ch': r.get('chgPer'), 'o': r.get('openPrice'),
        'h': r.get('high'), 'l': r.get('low'), 'pc': r.get('prevClose'),
        'v': r.get('volume'), 'val': r.get('value'), 'tr': r.get('trades'),
        'mc': r.get('mc'), 'name': r.get('name'), 'nameA': r.get('nameA'),
        'sec': r.get('sector'), 'secA': r.get('sectorA'), 'lt': (r.get('lastTradeDate') or '')[:10],
    }
if stocks:
    out['source'] = 'egx-market-watch'
    out['stocks'] = stocks
    out['count'] = len(stocks)
    out['session'] = sorted(dates)[-1] if dates else None
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('official prices:', out['source'], out['count'], 'session', out['session'], 'rows', len(rows))
