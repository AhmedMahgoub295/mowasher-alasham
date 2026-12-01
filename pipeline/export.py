# Usage: python3 fetch.py && python3 fetch_extra.py && python3 export.py  -> writes ../src/data.ts
import json,os
d=json.load(open('data.json')); e=json.load(open('extra.json',encoding='utf-8'))
M={'name':'t','description':'n','close':'c','change':'ch','volume':'v','open':'o','high':'h','low':'l','RSI':'rsi','MACD.macd':'macd','MACD.signal':'sig','SMA20':'s20','SMA50':'s50','SMA200':'s200','Recommend.All':'rec','market_cap_basic':'mc','price_earnings_ttm':'pe','Value.Traded':'val','Perf.W':'pw','Perf.1M':'p1m','Perf.3M':'p3m','Perf.YTD':'pytd','Perf.Y':'py','price_52_week_high':'h52','price_52_week_low':'l52','relative_volume_10d_calc':'rv','ADX':'adx','Stoch.K':'stk','ATR':'atr','dividend_yield_recent':'dy','chart':'chart','sup':'sup','res':'res','rs30':'rs','rs_rank':'rk'}
def r(x):
    if isinstance(x,float): return round(x,3)
    if isinstance(x,list): return [r(i) for i in x]
    if isinstance(x,dict): return {k:r(v) for k,v in x.items()}
    return x
names=json.load(open('sector_names.json',encoding='utf-8'))
# Stock list and index list use different English translations. Join by canonical Arabic first.
def sector_key(v):
    return ' '.join((v or '').replace('أ','ا').replace('إ','ا').replace('آ','ا').replace('ى','ي').split()).strip()
ar2code={sector_key(x['ar']):x['code'] for x in names}
en2code={sector_key(x['en']).lower():x['code'] for x in names}
SECTOR_ALIASES={
 'non-bank financial services':'NBFC', 'food, beverages and tobacco':'FOBT',
 'health care & pharmaceuticals':'HLTH', 'contracting & construction engineering':'COCE',
 'industrial goods , services and automobiles':'IGSA', 'it , media & communication services':'IMCS',
 'shipping & transportation services':'SHTS', 'energy & support services':'ENGY',
}
en2code.update(SECTOR_ALIASES)
def sector_code(m):
    return ar2code.get(sector_key(m.get('ar'))) or en2code.get(sector_key(m.get('en')).lower(),'')
smap=e['sector_map']
ext=json.load(open('sharia_ext.json',encoding='utf-8')) if os.path.exists('sharia_ext.json') else {'k':{},'m':{}}
agg=json.load(open('agg_ext.json',encoding='utf-8')) if os.path.exists('agg_ext.json') else {}
stocks=[]
for s in d['stocks']:
    o={M[k]:r(v) for k,v in s.items() if k in M and v is not None}
    if s.get('ps'): o['ps']=s['ps']
    if s.get('trades') is not None: o['tr']=s['trades']
    m=smap.get(s['name'])
    if m:
        o['sec']=sector_code(m)
        if m.get('name_ar'): o['ar']=m['name_ar']
    else: o['sec']=''
    a=agg.get(s['name'])
    if a:
        if not o['sec'] and a.get('ar'): o['sx']=a['ar']
        if 'm' in a: o['cm']=a['m']
        if 'k' in a: o['ck']=a['k']
    if not o['sec'] and 'sx' not in o and (ext['k'].get(s['name']) or {}).get('sec'): o['sx']=ext['k'][s['name']]['sec']
    fu=(e.get('fund') or {}).get(s['name'])
    if fu: o['f']=fu
    # Musaffa and Kasheif labels come from direct scrapes (fetch_sharia.py), never from the aggregator copy
    o.pop('cm',None); o.pop('ck',None)
    mm=ext['m'].get(s['name'])
    if mm in ('Halal','Not Halal','Doubtful'): o['cm']={'Halal':1,'Not Halal':0,'Doubtful':2}[mm]
    if ext['k']: o['ck']=1 if s['name'] in ext['k'] else 0
    stocks.append(o)
sh=[l.split(' ',1) for l in open('sharia_list.txt',encoding='utf-8').read().strip().split('\n')]
sh_out=[]
for a,b in sh:
    m=smap.get(a) or {}
    x={'t':a,'ar':b,'sec':sector_code(m),'en':m.get('en','')}
    k=ext['k'].get(a)
    if k: x['k']={q:k[q] for q in ('pur','grade','fs','egx33') if k.get(q) not in (None,'',False)}; x['k']['ok']=1
    if ext['m'].get(a): x['m']=ext['m'][a]
    sh_out.append(x)
idx=r(e['sector_idx']) if e['sector_idx'] else []
news=[{k:v for k,v in n.items() if k!='sum'} | {'sum':n['sum'][:160]} for n in e['news']]
mem=json.load(open('members.json',encoding='utf-8')) if os.path.exists('members.json') else {}
official=json.load(open('official.json',encoding='utf-8')) if os.path.exists('official.json') else {}
mem=dict(mem); mem['EGX33']=[{'t':t} for t,v in ext['k'].items() if v.get('egx33') and t in {x['name'] for x in d['stocks']}]
out={'members':mem,'meta':{'asof':d['meta']['asof'],'session':d['meta']['session'],'priceSource':d['meta'].get('priceSource'),'priceMatched':d['meta'].get('priceMatched'),'priceSession':d['meta'].get('priceSession'),'indices':r(d['meta']['indices']),'global':r(d['meta'].get('global') or [])},'stocks':stocks,'sharia':sh_out,'sectors':[{**x,**({'chg':(round(sum((q.get('ch') or 0)*(q.get('val') or 0) for q in stocks if q.get('sec')==x['code'])/sum((q.get('val') or 0) for q in stocks if q.get('sec')==x['code']),2) if sum((q.get('val') or 0) for q in stocks if q.get('sec')==x['code']) else None)})} for x in names],'news':news,'flows':official.get('flows'),'officialNewsFetchedAt':official.get('newsFetchedAt')}
if os.path.exists('indices_official.json'):
    io=json.load(open('indices_official.json',encoding='utf-8'))
    if io.get('indices'):
        out['meta']['indices']=[{k:i[k] for k in ('name','close','change','high','low','perfW','perf1M','perf3M','perfYTD','day') if i.get(k) is not None} for i in io['indices']]
        out['meta']['indicesSource']='official-egx'
    out['meta']['totals']=io.get('totals')
open('../src/data.ts','w',encoding='utf-8').write('export const DATA: any = '+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(stocks),len(sh_out),len(out['sectors']),len(news))
