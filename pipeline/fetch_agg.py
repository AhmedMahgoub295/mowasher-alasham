# Fetches third-party aggregated labels (sector category + Musaffa/Kasheif status) for stocks outside the Sharia list.
import json,urllib.request,os
URL='https://stocks.templatesnippet.com/data/stocks_merged.json'
try:
    raw=urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
    d=json.loads(raw); out={}
    for x in d:
        s=x.get('symbol'); 
        if not s: continue
        m=(x.get('musaffa') or {}).get('status'); k=(x.get('kashif') or {}).get('status')
        o={}
        if x.get('category_ar'): o['ar']=x['category_ar']
        if m in ('compliant','non_compliant'): o['m']=1 if m=='compliant' else 0
        if k in ('compliant','non_compliant'): o['k']=1 if k=='compliant' else 0
        if o: out[s]=o
    if len(out)<150: raise Exception('too few rows %d'%len(out))
    json.dump(out,open('agg_ext.json','w',encoding='utf-8'),ensure_ascii=False)
    print('agg rows',len(out))
except Exception as e:
    print('WARN fetch_agg failed, keeping previous:',e)
