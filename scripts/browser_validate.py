"""Run the real application in Chromium and capture unmocked results.
Default: standalone HTML supplied to an empty document, with actual cooperative computation.
This avoids local-navigation restrictions in the packaging environment, without changing browser policy.
Optional: --url http://127.0.0.1:4173 for the module/worker edition on an unrestricted test machine.
Requires Python Playwright and Chromium; nothing is fetched from a CDN.
"""
import argparse, base64, hashlib, json, pathlib, time
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--url');parser.add_argument('--chromium',default='/usr/bin/chromium');args=parser.parse_args()
OUT=ROOT/'validation';SHOTS=OUT/'screenshots';EXPORTS=OUT/'browser-exports';SHOTS.mkdir(exist_ok=True);EXPORTS.mkdir(exist_ok=True)
checks=[];errors=[];captures=[]
def checked(name,condition=True):
    assert condition,name
    checks.append({'name':name,'passed':True});print('PASS '+name,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1520,'height':1100},device_scale_factor=1)
    page.on('pageerror',lambda e:errors.append(str(e)))
    if args.url: page.goto(args.url)
    else: page.set_content((ROOT/'Buffons-Match-Lab.html').read_text(),wait_until='load')
    page.wait_for_function('window.__MATCH_LAB_RESULT__?.done',timeout=20000)
    checked('real seeded startup completes without page errors',not errors)
    checked('startup is computed, not the manually entered 163/52 example',page.evaluate('window.__MATCH_LAB_RESULT__.crossings')=='46')
    def run(config):
        previous=page.evaluate('window.__MATCH_LAB_RESULT__?.id')
        page.evaluate('(c)=>{window.__MATCH_LAB__.applyConfig(c);window.__MATCH_LAB__.start(c)}',config)
        page.wait_for_function('id=>window.__MATCH_LAB_RESULT__?.id!==id && window.__MATCH_LAB_RESULT__?.done',arg=previous,timeout=60000)
        page.wait_for_timeout(90)
        return page.evaluate('window.__MATCH_LAB_RESULT__')
    for name in ['one','box','demonstration','thousand','million','truck','billion','trillion','all-hypothetical','extreme']:
        expected=json.loads((OUT/'runs'/f'{name}.json').read_text()); r=run(expected['config'])
        checked(f'{name}: browser count and estimate match headless engine',r['n']==expected['n'] and r['crossings']==expected['crossings'] and r['pi']==expected['pi'])
        checked(f'{name}: truthful representation label',('not' in r['representation'].lower()) if r['backend']=='aggregate' else 'actual' in r['representation'].lower())
        page.screenshot(path=str(SHOTS/f'{name}.png'),full_page=True)
        captures.append({'scenario':name,'screenshot':f'screenshots/{name}.png','id':r['id'],'n':r['n'],'crossings':r['crossings'],'pi':r['pi'],'backend':r['backend'],'renderer':page.evaluate('window.__MATCH_LAB__.renderer.mode')})
    # Camera and visual changes cannot alter the completed numerical result.
    before=page.evaluate('window.__MATCH_LAB_RESULT__.crossings')
    page.select_option('#camera','top');page.check('#highlight');page.select_option('#quality','performance');page.wait_for_timeout(100)
    checked('camera, crossing highlighting and quality preserve counts',page.evaluate('window.__MATCH_LAB_RESULT__.crossings')==before)
    for kind in ['error','orientation','position','parameter','convergence']:
        page.click(f'[data-chart="{kind}"]');checked(f'{kind} chart renders SVG',page.locator('#chartHost svg').count()==1)
    page.click('#manualBtn');checked('manual calculator preserves 163/52', '3.134615384615' in page.locator('#manualOutput').inner_text())
    page.fill('#manualC','0');page.click('#manualCalculate');checked('manual zero-crossing outcome is undefined and unbounded','undefined' in page.locator('#manualOutput').inner_text() and '∞' in page.locator('#manualOutput').inner_text());page.click('#closeModalBtn')
    r=run({'quantity':'163','seed':'browser-study','renderLimit':163})
    page.fill('#repetitions','30');page.click('#studyBtn');page.wait_for_selector('#exportStudy',timeout=30000)
    checked('replicated study computes all 30 runs','30 / 30' in page.locator('#studyStatus').inner_text())
    page.screenshot(path=str(SHOTS/'replicated-study.png'),full_page=True)
    # Capture actual Blob payloads produced by the export buttons, regardless of managed download permissions.
    page.evaluate("""()=>{window.__EXPORT_BLOBS__=[];const original=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.__EXPORT_BLOBS__.push(b);return original(b)};}""")
    page.click('#exportBtn')
    for button,filename in [('downloadJSON','run.json'),('downloadCSV','convergence.csv'),('downloadSVG','chart.svg'),('downloadReport','report.html'),('downloadConfig','config.json'),('downloadPNG','board.png')]:
        old=page.evaluate('window.__EXPORT_BLOBS__.length');page.click('#'+button)
        page.wait_for_function('n=>window.__EXPORT_BLOBS__.length>n',arg=old,timeout=10000)
        data=page.evaluate("""async()=>{const a=new Uint8Array(await window.__EXPORT_BLOBS__.at(-1).arrayBuffer());let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}""")
        raw=base64.b64decode(data);(EXPORTS/filename).write_bytes(raw);checked(f'actual {filename} export produced nonempty bytes',len(raw)>30)
    page.click('#closeModalBtn')
    exported=json.loads((EXPORTS/'run.json').read_text());checked('manifest preserves exact crossing count',exported['crossings']==r['crossings'])
    checked('CSV has raw crossings and estimate values', '"crossings"' in (EXPORTS/'convergence.csv').read_text() and r['pi'] in (EXPORTS/'convergence.csv').read_text())
    # Actual import path, including a maliciously changed signed manifest.
    page.set_input_files('#importFile',str(EXPORTS/'run.json'));page.wait_for_timeout(100)
    checked('valid manifest is verified by browser SHA-256','hash verified' in page.locator('#toast').inner_text())
    bad=dict(exported);bad['crossings']='0';badpath=EXPORTS/'tampered-test-input.json';badpath.write_text(json.dumps(bad));page.set_input_files('#importFile',str(badpath));page.wait_for_timeout(100)
    checked('tampered manifest is rejected','hash verification failed' in page.locator('#formError').inner_text())
    # Missing physics is a clear error, never a replacement animation.
    if not page.evaluate('window.__MATCH_LAB__.capabilities.rapier'):
        page.evaluate("()=>window.__MATCH_LAB__.start({quantity:'1',mode:'physics'})")
        checked('unavailable rigid-body engine fails closed','unavailable' in page.locator('#formError').inner_text())
    # Cooperative and dedicated channel implementations share pause/resume behavior.
    page.evaluate("()=>{window.__MATCH_LAB__.applyConfig({quantity:'300000',batchSize:1000,seed:'browser-pause'});window.__MATCH_LAB__.start()}")
    page.wait_for_function("window.__MATCH_LAB_RESULT__?.seed==='browser-pause' && !window.__MATCH_LAB_RESULT__.done")
    page.click('#pauseBtn');page.wait_for_timeout(100);n=page.evaluate('window.__MATCH_LAB_RESULT__.n');page.wait_for_timeout(150)
    checked('pause leaves completed count stable',page.evaluate('window.__MATCH_LAB_RESULT__.n')==n)
    page.click('#pauseBtn');page.wait_for_function('window.__MATCH_LAB_RESULT__.done',timeout=60000);checked('resume completes all requested trials',page.evaluate('window.__MATCH_LAB_RESULT__.n')=='300000')
    page.evaluate("()=>{window.__MATCH_LAB__.applyConfig({quantity:'1000000000',backend:'explicit',seed:'browser-cancel'});window.__MATCH_LAB__.start()}")
    page.wait_for_function("window.__MATCH_LAB_RESULT__?.seed==='browser-cancel'");page.click('#cancelBtn');page.wait_for_function("document.querySelector('#runStatus').textContent==='CANCELLED'")
    checked('cancel produces an actual partial count',int(page.evaluate('window.__MATCH_LAB_RESULT__.n'))<1000000000)
    run({'quantity':'40','seed':'mobile-validation','renderLimit':40});page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
    page.screenshot(path=str(SHOTS/'mobile.png'),full_page=True)
    checked('mobile page does not overflow horizontally',page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'))
    checked('no uncaught JavaScript errors',not errors)
    browser.close()
(OUT/'browser-validation.json').write_text(json.dumps({'harness':'hosted module edition' if args.url else 'standalone real app via set_content; local navigation blocked by managed policy','checks':checks,'checksPassed':len(checks),'pageErrors':errors,'captures':captures,'limitations':['No real WebGL or Rapier dependency integration was exercised in the packaging environment.','Exports were read from the application-generated Blob; managed browser download policy was not changed.']},indent=2)+'\n')
print(f'{len(checks)} browser checks passed; {len(captures)} scenario screenshots plus study and mobile; no mocked statistics.')
