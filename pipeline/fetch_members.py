# Index constituents from openstockeg.com public API (EGX30 has weights; EGX70/EGX100 equal weight).
import json,urllib.request
out={}
try:
    for n in ('EGX30','EGX70EWI','EGX100EWI'):
        d=json.load(urllib.request.urlopen(urllib.request.Request('https://openstockeg.com/api/indices/'+n,headers={'User-Agent':'Mozilla/5.0'}),timeout=40))
        out[n]=[{'t':c['ticker'],**({'w':float(c['weight'])} if c.get('weight') else {})} for c in d['constituents']]
        out[n+'_date']=d['latest']['date']
    if len(out['EGX30'])<25 or len(out['EGX70EWI'])<50 or len(out['EGX100EWI'])<80: raise Exception('too few')
    json.dump(out,open('members.json','w',encoding='utf-8'),ensure_ascii=False)
    print({k:(len(v) if isinstance(v,list) else v) for k,v in out.items()})
except Exception as e:
    print('WARN fetch_members failed, keeping previous:',e)
