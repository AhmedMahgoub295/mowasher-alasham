"""Official EGX disclosures and validated investor snapshots. Keeps last valid cache."""
import json,re,datetime,urllib.request,html,os,collections,time
from html.parser import HTMLParser
from playwright.sync_api import sync_playwright
BASE='https://beta.egx.com.eg'
class Text(HTMLParser):
    def __init__(self): super().__init__();self.parts=[];self.skip=0
    def handle_starttag(self,t,a):
        if t in ('script','style'):self.skip+=1
        if t in ('br','p','div'):self.parts.append('\n')
    def handle_endtag(self,t):
        if t in ('script','style'):self.skip=max(0,self.skip-1)
    def handle_data(self,s):
        if not self.skip:self.parts.append(s)
def clean(s):
    p=Text();p.feed(s or '');return re.sub(r'\n\s*\n+','\n',''.join(p.parts)).strip()
def get(path):
    # The exchange resets connections on us now and then; a reset should cost a retry, not a run.
    last=None
    for attempt in range(4):
        try:
            req=urllib.request.Request(BASE+path,headers={'User-Agent':'Mozilla/5.0','Accept':'application/json','x-egx-bff-request':'1'})
            return json.load(urllib.request.urlopen(req,timeout=30))
        except Exception as e:
            last=e;print('  retry %d on %s: %s'%(attempt+1,path.split('?')[0],type(e).__name__),flush=True)
            if attempt<3:time.sleep(2+3*attempt)
    raise last
def save(d):
    json.dump(d,open('official.json.tmp','w',encoding='utf-8'),ensure_ascii=False);os.replace('official.json.tmp','official.json')
old=json.load(open('official.json',encoding='utf-8')) if os.path.exists('official.json') else {}
now=datetime.datetime.now(datetime.timezone.utc).isoformat()
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,**({'executable_path':os.environ['CHROME_PATH']} if os.environ.get('CHROME_PATH') else {}));p=b.new_page(); captured={}
    def receive(r):
        if '/api/bff/egx/news-search' in r.url:
            try:captured['news']=r.json()
            except:pass
    p.on('response',receive)
    try:
        p.goto(BASE+'/ar/media-center?tab=disclosure',timeout=60000)
        p.get_by_role('button',name='عرض التفاصيل',exact=True).first.wait_for(timeout=45000)
        with p.expect_response(lambda r:'/api/bff/egx/news-search' in r.url,timeout=45000):p.get_by_role('combobox',name='حجم الصفحة',exact=True).first.select_option('100')
        p.wait_for_timeout(500)
        rows=captured['news']['data'];assert len(rows)>=10
        # Resolve the site's own news route and validate each exact item title before publishing.
        news=[]
        from concurrent.futures import ThreadPoolExecutor
        def check(row):
            title=clean(row.get('headingArabic') or row['heading']);code=int(row['code']);u=BASE+'/ar/news/'+str(code)
            body=clean(row.get('contentArabic') or row.get('content'))
            # Server-rendered canonical detail page must carry the matching Arabic title.
            try:
                req=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'});h=urllib.request.urlopen(req,timeout=20).read().decode()
                if html.escape(title,quote=False) not in h and title not in html.unescape(h):return None
            except Exception:return None
            m=re.search(r'\b([A-Z][A-Z0-9]{1,9})\.CA\b',title+' '+body)
            return {'u':u,'id':code,'cat':'إفصاحات','ts':row['dateStamp'].replace('T',' ')[:16],'title':title,'sum':body[:160],'body':body,'t':m.group(1) if m else '', 'src':'البورصة المصرية'}
        with ThreadPoolExecutor(6) as ex:news=[x for x in ex.map(check,rows) if x]
        assert len(news)>=10
        old['news']=news;old['newsFetchedAt']=now;save(old);print('Official verified disclosures',len(news))
    except Exception as e:print('Official news failed, keeping last valid:',e)
    b.close()
try:
    f=get('/api/bff/egx/investor-full-statistics');d=f['data']
    if not f.get('success'):raise RuntimeError('investor-full-statistics returned success=false')
    watch=get('/api/bff/egx/market-watch')['data']['data']
    # writeTime is stamped on the rows that traded, so stocks that sat out the session keep the
    # previous date. The session is the newest date the feed carries, not the only date it carries.
    dates=[r.get('writeTime','')[:8] for r in watch if re.match(r'^\d{12}$',r.get('writeTime',''))]
    if not dates:raise RuntimeError('market-watch carried no writeTime on any of its %d rows'%len(watch))
    counts=collections.Counter(dates);latest=max(counts)
    print('market-watch writeTime dates',dict(counts),'-> session',latest,'rows',len(watch))
    if counts[latest]<max(10,len(dates)//2):
        raise RuntimeError('the newest writeTime date %s covers only %d of %d stamped rows'%(latest,counts[latest],len(dates)))
    date=datetime.datetime.strptime(latest,'%Y%m%d').date().isoformat()
    summaries=get('/api/bff/egx/market-summaries')['data']['records'];totals={r['identifier']:r['totalValue'] for r in summaries}
    def scope(a,z,totkey,turnover):
        arr=[r for k in (a,z) for r in d[k] if r['nationalityEnglish']!='Arabs & Foreigners'];assert len(arr)==6,'investor rows %d instead of 6'%len(arr)
        assert all(abs(r['buyValue']-r['sellValue']-r['netValue'])<1 for r in arr),'buy-sell-net does not reconcile'
        assert abs(sum(r['netValue'] for r in arr))<1,'net does not sum to zero: %s'%sum(r['netValue'] for r in arr)
        gap=abs(sum(r['buyValue'] for r in arr)-turnover)
        # The two endpoints update on their own schedule: the investor file can miss the closing
        # auction, so a rounding-sized gap is expected. Anything near a different session is not.
        tol=max(1.0,turnover*0.0005)
        assert gap<=tol,'turnover %s vs investor buys %s, gap %s over tolerance %s'%(turnover,sum(r['buyValue'] for r in arr),gap,tol)
        print('  %s turnover gap %.0f, tolerance %.0f'%(totkey,gap,tol))
        for t in d[totkey]:
            if t['clientType']=='Arabs & Foreigners':continue
            assert abs(sum(r['netValue'] for r in arr if r['nationalityEnglish']==t['clientType'])-t['netValue'])<1,'net by nationality does not match investorsType'
        return [{'nation':r['nationalityEnglish'],'type':r['typeEnglish'],'buy':r['buyValue'],'sell':r['sellValue'],'net':r['netValue']} for r in arr]
    stocks=scope('individiualInvestorsByNationNB','institutionInvestorsByNationNB','investorsTypeNoBonds',totals['Main Market'])
    all_=scope('individiualInvestorsByNationality','institutionInvestorsByNationality','investorsType',totals['Listed'])
    old['flows']={'date':date,'dateBasis':'official market-watch writeTime; reconciled to official turnover','fetchedAt':now,'stocks':stocks,'all':all_,'source':BASE+'/ar/market/investors'};save(old);print('Validated official flows',date)
except Exception as e:print('Official flows failed, keeping last valid:',type(e).__name__,repr(e))
if not old.get('news') or not old.get('flows'):raise SystemExit('Official initial data unavailable')
