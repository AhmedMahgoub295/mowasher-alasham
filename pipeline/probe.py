import json,urllib.request
cols=["name","description","close","change","volume","open","high","low","RSI","MACD.macd","MACD.signal","SMA20","SMA50","SMA200","Recommend.All","market_cap_basic","sector","industry","price_earnings_ttm","Value.Traded","Perf.W","Perf.1M","Perf.3M","Perf.YTD","Perf.Y","price_52_week_high","price_52_week_low","relative_volume_10d_calc","average_volume_30d_calc","ADX","Stoch.K","ATR","BB.upper","BB.lower","dividend_yield_recent","earnings_per_share_basic_ttm","type","subtype","currency"]
def scan(cols,rng=[0,400]):
    req=urllib.request.Request("https://scanner.tradingview.com/egypt/scan",json.dumps({"columns":cols,"range":rng,"sort":{"sortBy":"Value.Traded","sortOrder":"desc"}}).encode(),{"Content-Type":"application/json"})
    return json.load(urllib.request.urlopen(req,timeout=30))
r=scan(cols)
print(r['totalCount'],len(r['data']))
print(r['data'][0])
import collections
print(collections.Counter((d['d'][-3],d['d'][-2]) for d in r['data']))
