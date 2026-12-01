import json,urllib.request,datetime,statistics,sys
exec(open('probe.py').read().split("r=scan(cols)")[0])
cols=cols[:-3]  # drop type/subtype/currency
r=scan(cols+["type"])
rows=[]
for d in r['data']:
    v=dict(zip(cols+["type"],d['d'])); rows.append(v)
idx=None
req=urllib.request.Request("https://scanner.tradingview.com/global/scan",json.dumps({"symbols":{"tickers":["EGX:EGX30","EGX:EGX70EWI","EGX:EGX100EWI"]},"columns":["name","description","close","change","Perf.W","Perf.1M","Perf.3M","Perf.YTD","high","low"]}).encode(),{"Content-Type":"application/json"})
indices=[dict(zip(["name","description","close","change","perfW","perf1M","perf3M","perfYTD","high","low"],x['d'])) for x in json.load(urllib.request.urlopen(req,timeout=30))['data']]
greq=urllib.request.Request("https://scanner.tradingview.com/global/scan",json.dumps({"symbols":{"tickers":["SP:SPX","DJ:DJI","OANDA:XAUUSD","FX_IDC:USDEGP"]},"columns":["name","description","close","change"]}).encode(),{"Content-Type":"application/json"})
GNAME={"SP:SPX":"ستاندرد آند بورز 500","DJ:DJI":"داو جونز الصناعي","OANDA:XAUUSD":"الذهب · أونصة بالدولار","FX_IDC:USDEGP":"دولار / جنيه"}
try:
    gdata=json.load(urllib.request.urlopen(greq,timeout=30))['data']
    globals_=[{"name":x['s'],"ar":GNAME.get(x['s'],x['d'][1]),"close":x['d'][2],"chg":x['d'][3]} for x in gdata]
except Exception as e:
    print("global quotes failed",e); globals_=[]
def _prev_session(d):
    d -= datetime.timedelta(days=1)
    while d.weekday() in (4, 5):  # EGX trades Sun-Thu; Fri=4, Sat=5
        d -= datetime.timedelta(days=1)
    return d
_cairo = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2)))
_today = _cairo.date()
# Session date comes from the official EGX day (pipeline/fetch_indices.py), never from a price feed's own dates
sess = None
try:
    io = json.load(open('indices_official.json', encoding='utf-8'))
    sess = io.get('session')
except Exception:
    pass
if not sess:
    sess = _prev_session(_today).isoformat()
print('session', sess)

idx_ret30 = None
try:
    _io = json.load(open('indices_official.json', encoding='utf-8'))
    idx_ret30 = [i['perf1M'] for i in _io['indices'] if i['name'] == 'EGX30'][0]
except Exception:
    idx_ret30 = [i for i in indices if i['name'] == 'EGX30'][0]['perf1M']
out=[]
for v in rows:
    s={k:v[k] for k in v if k!='type'}
    out.append(s)
# Official EGX prices take precedence when the market watch returned rows; TradingView fills the rest.
po = {'source': 'none', 'stocks': {}}
try:
    po = json.load(open('prices_official.json', encoding='utf-8'))
except Exception:
    pass
price_src = 'tradingview'; matched = 0
if po.get('source') == 'egx-market-watch' and po.get('stocks'):
    os_ = po['stocks']
    for s_ in out:
        o_ = os_.get(s_['name'])
        if not o_ or o_.get('c') in (None, 0):
            s_['ps'] = 't'
            continue
        for src, dst in (('c', 'close'), ('ch', 'change'), ('o', 'open'), ('h', 'high'), ('l', 'low'), ('v', 'volume'), ('val', 'Value.Traded'), ('mc', 'market_cap_basic')):
            if o_.get(src) is not None:
                s_[dst] = o_[src]
        s_['trades'] = o_.get('tr')
        s_['ps'] = 'e'
        matched += 1
    price_src = 'egx' if matched == len(out) else ('mixed' if matched else 'tradingview')
    print('official prices served', matched, 'of', len(out), '->', price_src)
else:
    for s_ in out:
        s_['ps'] = 't'
print('price source', price_src)
for s in out:
    s['rs30']=(s['Perf.1M']-idx_ret30) if s.get('Perf.1M') is not None else None
# RS percentile
vals=sorted(x['rs30'] for x in out if x.get('rs30') is not None)
for s in out:
    if s.get('rs30') is not None:
        s['rs_rank']=round(100*sum(1 for x in vals if x<=s['rs30'])/len(vals))
asof=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2))).strftime('%Y-%m-%d %H:%M')
meta={'asof':asof,'count':len(out),'priceSource':price_src,'priceMatched':matched,'priceSession':po.get('session'),'indices':indices,'idx_ret30':idx_ret30,'session':sess,'global':globals_}
json.dump({'meta':meta,'stocks':out},open('data.json','w'),ensure_ascii=False)
print(meta['asof'],len(out),idx_ret30)
