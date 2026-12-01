import json,urllib.request,datetime,statistics,sys
from concurrent.futures import ThreadPoolExecutor
exec(open('probe.py').read().split("r=scan(cols)")[0])
cols=cols[:-3]  # drop type/subtype/currency
r=scan(cols+["type"])
rows=[]
for d in r['data']:
    v=dict(zip(cols+["type"],d['d'])); rows.append(v)
def yget(sym,rng="8mo"):
    u=f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range={rng}&interval=1d"
    for _ in range(2):
        try:
            req=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0"})
            j=json.load(urllib.request.urlopen(req,timeout=20))
            res=j['chart']['result'][0]
            q=res['indicators']['quote'][0]
            out=[]
            for t,c,h,l,o,vol in zip(res['timestamp'],q['close'],q['high'],q['low'],q['open'],q['volume']):
                if c is None: continue
                out.append((datetime.datetime.fromtimestamp(t,datetime.timezone(datetime.timedelta(hours=2))).strftime('%Y-%m-%d'),o,h,l,c,vol or 0))
            return out
        except Exception as e: err=e
    return None
syms={v['name']:v for v in rows}
def job(n): return n,yget(n+".CA")
with ThreadPoolExecutor(8) as ex: hist=dict(ex.map(job,list(syms)))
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
_dates = [h[-1][0] for h in hist.values() if h]
_latest = max(_dates) if _dates else _today.isoformat()
sess = _latest
if sess == _today.isoformat() and (_cairo.hour, _cairo.minute) < (14, 30):
    # today's session has not closed yet, so the last completed session is the previous trading day
    sess = _prev_session(_today).isoformat()
elif sess > _today.isoformat():
    sess = _today.isoformat()
print('session', sess, 'latest price date', _latest)

today=datetime.date.today()
def swings(h,close):
    # swing lows/highs over last 90 sessions
    h=h[-90:]; lows=[];highs=[]
    for i in range(2,len(h)-2):
        if h[i][3]==min(x[3] for x in h[i-2:i+3]): lows.append(h[i][3])
        if h[i][2]==max(x[2] for x in h[i-2:i+3]): highs.append(h[i][2])
    sup=sorted({round(x,3) for x in lows if x<close*0.995},reverse=True)
    res=sorted({round(x,3) for x in highs if x>close*1.005})
    def cluster(a):
        o=[]
        for x in a:
            if not o or abs(x-o[-1])/o[-1]>0.025: o.append(x)
        return o
    return cluster(sup)[:2],cluster(res)[:2]
def ret(h,n):
    return (h[-1][4]/h[-1-n][4]-1)*100 if len(h)>n else None
idx_ret30=[i for i in indices if i['name']=='EGX30'][0]['perf1M']
out=[];ok=0
for v in rows:
    n=v['name'];h=hist.get(n)
    s={k:v[k] for k in v if k!='type'}
    s['chart']=None
    if h and len(h)>=40:
        prev=v['close']/(1+(v['change'] or 0)/100)
        if h[-1][0]<sess and abs(h[-1][4]/prev-1)<0.02 and v['volume']:
            h=h+[(sess,v['open'],v['high'],v['low'],v['close'],v['volume'])]
        fresh=h[-1][0]==sess and abs(h[-1][4]/v['close']-1)<0.01
        if fresh:
            ok+=1
            hh=h[-130:]
            s['chart']={'d':[x[0] for x in hh],'c':[round(x[4],3) for x in hh],'v':[int(x[5]) for x in hh]}
            s['sup'],s['res']=swings(h,v['close'])
            s['lo20']=min(x[3] for x in h[-20:]); s['hi20']=max(x[2] for x in h[-20:])
            s['ret30']=ret(h,30)
    out.append(s)
for s in out:
    s['rs30']=(s['Perf.1M']-idx_ret30) if s.get('Perf.1M') is not None else None
# RS percentile
vals=sorted(x['rs30'] for x in out if x.get('rs30') is not None)
for s in out:
    if s.get('rs30') is not None:
        s['rs_rank']=round(100*sum(1 for x in vals if x<=s['rs30'])/len(vals))
asof=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2))).strftime('%Y-%m-%d %H:%M')
meta={'asof':asof,'count':len(out),'charts':ok,'indices':indices,'idx_ret30':idx_ret30,'session':sess,'global':globals_}
json.dump({'meta':meta,'stocks':out},open('data.json','w'),ensure_ascii=False)
print(meta['asof'],len(out),ok,idx_ret30)
