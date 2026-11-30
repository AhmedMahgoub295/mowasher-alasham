# Third-party Shariah screening labels for the user's own list (attribution only, not our ruling).
# Sources: kasheif.com (public lists) and musaffa.com (public stock pages). Usage: python3 fetch_sharia.py
import json,re,html,time,urllib.request,urllib.error
UA={"User-Agent":"Mozilla/5.0"}
def get(u):
    for _ in range(2):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=25).read().decode('utf-8','ignore')
        except Exception as e: err=e; time.sleep(1.5)
    raise err
def cards(h):
    out=[]
    for blk in h.split('<div class="stock-card h-100">')[1:]:
        t=re.search(r'stock-ticker">(?:\s|&#x200E;|\u200e)*([A-Z0-9]+)',blk)
        if not t: continue
        st=re.search(r'status-badge status-([a-z-]+)',blk)
        sec=re.search(r'meta-label"><i class="bi bi-diagram-3"></i> [^<]*</span>\s*<span class="meta-value">([^<]*)',blk)
        pur=re.search(r'purity-rate">\s*([\d.]+)',blk)
        grade=re.search(r'badge bg-success">([^<]*)',blk)
        fs=re.search(r'(\d\d/\d\d/\d{4})',blk)
        out.append({'t':t.group(1),'s':st.group(1) if st else '', 'sec':html.unescape(sec.group(1)).strip() if sec else '',
          'pur':float(pur.group(1)) if pur else None,'grade':html.unescape(grade.group(1)).strip() if grade else '', 'fs':fs.group(1) if fs else ''})
    return out
def crawl(q):
    res=[]
    for p in range(1,30):
        try: h=get("https://kasheif.com/?%s&page=%d"%(q,p))
        except Exception as e: print('kasheif fail',q,p,e); break
        nb=h.count('<div class="stock-card h-100">')
        if nb==0: break
        res+=cards(h)
        time.sleep(0.5)
    return res
K={}
for c in crawl("shariahStatus=Halal&pure=False&semiPure=False"): K.setdefault(c['t'],c)
n_all=len(K)
for key,q in (('egx33',"indexIds=5&pure=False&semiPure=False"),('naskh',"indexIds=6&pure=False&semiPure=False")):
    for c in crawl(q):
        K.setdefault(c['t'],c); K[c['t']][key]=True
print('kasheif halal',n_all,'total',len(K))
tickers=[l.split(' ',1)[0] for l in open('sharia_list.txt',encoding='utf-8').read().strip().split('\n')]
M={}
import concurrent.futures as cf
allt=set(tickers)
try:
    allt|={x['name'] for x in json.load(open('data.json'))['stocks'] if re.fullmatch(r'[A-Z]{3,6}',x['name'])}
except Exception as e: print('no data.json, only list tickers',e)
def one(t):
    for _ in range(2):
        try:
            h=urllib.request.urlopen(urllib.request.Request("https://musaffa.com/stock/%s.CA/"%t,headers=UA),timeout=25).read().decode('utf-8','ignore')
            m=re.search(r'is classified as ([A-Z ]+?) by Musaffa',h)
            return t,(m.group(1).strip().title() if m else None)
        except urllib.error.HTTPError as e:
            if e.code==404: return t,None
        except Exception: pass
        time.sleep(1.5)
    return t,None
with cf.ThreadPoolExecutor(6) as ex:
    for t,v in ex.map(one,sorted(allt)):
        if v: M[t]=v
import os
if os.path.exists('sharia_ext.json'):
    try:
        prev=json.load(open('sharia_ext.json',encoding='utf-8')).get('m',{})
        for t,v in prev.items(): M.setdefault(t,v)
    except Exception: pass
print('musaffa',len(M))
if len(K)>=20 or len(M)>=20:
    json.dump({'k':K,'m':M},open('sharia_ext.json','w',encoding='utf-8'),ensure_ascii=False)
else: print('too little data, keeping previous file')
