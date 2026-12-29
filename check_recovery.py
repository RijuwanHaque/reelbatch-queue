from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ["CHROME"],args=["--no-sandbox"])
 p=b.new_page(viewport={"width":360,"height":810})
 p.set_default_timeout(6000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.add_init_script("""window.hits=[];window.saves=[];window.QueueExport={
   prepareOnly:(id,n)=>{saves.push(id);setTimeout(()=>studioEvent(id,'ready','In gallery'),130)},
   publish:(id,cap)=>{hits.push(id);const state=id===7&&hits.filter(k=>k===7).length===1?'transient':id===9?'error':id===12?'uncertain':'done';setTimeout(()=>studioEvent(id,state,state),60)},
   connect:()=>studioEvent(0,'connected','@demo'),forget:()=>{}}""")
 p.goto(Path(__file__).resolve().with_name('index.html').as_uri())
 p.evaluate("window.clipKeys=[5,7,9,12,15]")
 p.locator('input[type=file]').first.set_input_files([dict(name='film'+str(i)+'.mp4',mimeType='video/mp4',buffer=bytes([i])) for i in range(5)])
 p.click('#openQueue')
 p.click('#prepare')
 p.click('#cancelCopies')
 p.wait_for_function('!locked()')
 assert len(p.evaluate('saves'))<5
 p.click('#prepare')
 p.wait_for_function('!locked()')
 assert p.evaluate('saves')==[5,7,9,12,15]
 p.click('#setup');p.click('#connect');p.click('#toQueue')
 p.click('#series')
 p.wait_for_function('!locked()',timeout=9000)
 assert p.evaluate('hits')==[5,7,7,9,12]
 p.click('#retry');p.wait_for_function('!locked()')
 assert p.evaluate('hits')==[5,7,7,9,12,9]
 p.click('#series');p.wait_for_function('!locked()')
 assert p.evaluate('hits')==[5,7,7,9,12,9,15]
 p.reload();p.click('[data-page=history]')
 assert p.locator('#results article').count()==11
 p.select_option('#historyFilter','error')
 assert p.locator('#results article').count()==3
 p.click('#wipe')
 assert p.locator('#results article').count()==0
 assert not errors,errors
 print('Gallery preparation, stop, safe retry, uncertain publish pause, duplicate exclusion and history passed.')
