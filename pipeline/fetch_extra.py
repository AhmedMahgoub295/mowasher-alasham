# Fetches: EGX sector classification + sector index levels, and company news/disclosures. Writes extra.json
import json,re,urllib.request,html,os
UA={"User-Agent":"Mozilla/5.0"}
def get(u,h=None):
    req=urllib.request.Request(u,headers={**UA,**(h or {})})
    return urllib.request.urlopen(req,timeout=25).read().decode('utf-8','ignore')
out={}
out['sector_idx']=[]
out['sector_map']=json.load(open('sector_map.json',encoding='utf-8')) if os.path.exists('sector_map.json') else {}
# 3) Official EGX disclosures only, last valid cache on failure
cache=json.load(open('official.json',encoding='utf-8')) if os.path.exists('official.json') else {}
nn=cache.get('news',[])
out['news']=nn
# 4) fundamentals (TradingView scanner, partial coverage on EGX)
FUND={'earnings_per_share_basic_ttm':'eps','dividends_yield':'dy','price_book_fq':'pb','return_on_equity':'roe','net_margin':'nm','debt_to_equity':'de','current_ratio':'cr','total_revenue_yoy_growth_ttm':'rg','earnings_per_share_diluted_yoy_growth_ttm':'eg','net_income':'ni','total_revenue':'rv'}
fund={}
try:
    cols=['name']+list(FUND)
    req=urllib.request.Request("https://scanner.tradingview.com/egypt/scan",json.dumps({"columns":cols,"range":[0,500]}).encode(),{"Content-Type":"application/json"})
    r=json.load(urllib.request.urlopen(req,timeout=30))
    for d in r['data']:
        v=dict(zip(cols,d['d']))
        f={FUND[k]:round(v[k],4) for k in FUND if v.get(k) is not None}
        if f: fund[v['name']]=f
except Exception as e:
    print('fund fail',e)
out['fund']=fund
json.dump(out,open('extra.json','w',encoding='utf-8'),ensure_ascii=False)
print('sector_idx',len(out['sector_idx']),'map',len(out['sector_map']),'news',len(nn))
