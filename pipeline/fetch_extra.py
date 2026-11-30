# Fetches: EGX sector classification + sector index levels, and company news/disclosures. Writes extra.json
import json,re,urllib.request,html,os
UA={"User-Agent":"Mozilla/5.0"}
def get(u,h=None):
    req=urllib.request.Request(u,headers={**UA,**(h or {})})
    return urllib.request.urlopen(req,timeout=25).read().decode('utf-8','ignore')
out={}
# 1) sector index levels (public sector page of openstockeg.com, EGX sector indices)
try:
    h=get("https://openstockeg.com/sectors")
    t=re.sub(r'<script.*?</script>|<style.*?</style>','',h,flags=re.S)
    t=re.sub(r'<[^>]+>','|',t); t=re.sub(r'(\|\s*)+','|',t); t=re.sub(r'\s+',' ',t)
    sec=[]
    for m in re.finditer(r'\|([A-Z]{4})\|([^|]+)\|([^|]+)\|\s*([\d,\.]+)\s*\|\s*([▲▼])\s*([+\-][\d\.]+)%',t):
        sec.append({'code':m.group(1),'ar':html.unescape(m.group(2)).strip(),'en':html.unescape(m.group(3)).strip(),'close':float(m.group(4).replace(',','')),'chg':float(m.group(6))})
    out['sector_idx']=sec
    if len(sec)>=15: json.dump([{k:x[k] for k in ('code','ar','en')} for x in sec],open('sector_names.json','w',encoding='utf-8'),ensure_ascii=False)
except Exception as e:
    out['sector_idx']=[]; print('sector idx fail',e)
# 2) stock -> EGX sector classification (cached locally; refreshed when reachable)
try:
    j=json.loads(get("https://openstockeg.com/api/market/stocks-list",{"Accept":"application/json"}))
    m={s['ticker']:{'en':s['sector'],'ar':s['sector_ar'],'name_ar':s.get('name_ar')} for s in j['stocks']}
    json.dump(m,open('sector_map.json','w',encoding='utf-8'),ensure_ascii=False)
except Exception as e:
    print('sector map fetch fail, using cache',e)
out['sector_map']=json.load(open('sector_map.json',encoding='utf-8')) if os.path.exists('sector_map.json') else {}
# 3) news and disclosures (marketmakerseg.com/news, pages 1-3)
news=[]
for p in (1,2,3):
    try:
        h=get("https://marketmakerseg.com/news"+("?page=%d"%p if p>1 else ""))
    except Exception as e:
        print('news page fail',p,e); continue
    for m in re.finditer(r'<a class="mm-news-card" href="(/news/\d+)"><div class="mm-news-card-top"><span class="mm-news-category">([^<]*)</span><time>([^<]*)</time></div><h2>([^<]*)</h2><p>([^<]*)</p><footer><span>([^<]*)</span><span>([^<]*)</span>',h):
        news.append({'u':'https://marketmakerseg.com'+m.group(1),'cat':html.unescape(m.group(2)),'ts':m.group(3),'title':html.unescape(m.group(4)),'sum':html.unescape(m.group(5)),'t':html.unescape(m.group(6)),'src':html.unescape(m.group(7))})
seen=set();nn=[]
for n in news:
    if n['u'] in seen: continue
    seen.add(n['u']);nn.append(n)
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
