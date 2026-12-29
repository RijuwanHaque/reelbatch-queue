from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':800})
 p.set_default_timeout(4000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.add_init_script("""window.calls=[];window.QueueExport={
 gallery:(id,cap)=>{calls.push(['gallery',id,cap]);studioEvent(id,'sent','Open Instagram')},
 share:(id,cap)=>{calls.push(['share',id,cap]);studioEvent(id,'sent','Open Instagram')},
 publish:(id,cap)=>{calls.push(['post',id,cap]);setTimeout(()=>studioEvent(id,'done','Published'),80)},
 connect:()=>studioEvent(0,'connected','@sample'),forget:()=>{}}""")
 for mode in ('manual','api'):
  p.goto(Path(__file__).resolve().with_name('index.html').as_uri())
  p.evaluate('window.clipKeys=[5,7,9]')
  p.locator('input[type=file]').first.set_input_files([dict(name='same.mp4',mimeType='video/mp4',buffer=bytes([i])) for i in range(3)])
  p.fill('#live','Test\n#daily')
  p.click('#applyAll')
  assert 'Test' not in p.inner_text('#stage') and not p.locator('#overlay').count()
  p.click('#forward')
  assert p.input_value('#live')=='Test\n#daily'
  p.fill('#live','Second')
  p.click('#prev')
  if mode=='manual':
   p.click('#fallback');p.click('#advance')
   assert p.input_value('#live')=='Second'
   p.click('#quickPost');p.click('#advance')
   assert p.input_value('#live')=='Test\n#daily'
   assert p.evaluate('calls')==[['gallery',5,'Test\n#daily'],['share',7,'Second']]
  else:
   p.click('[data-page=method]');p.select_option('#mode','api');p.click('#connect')
   p.click('[data-page=queuePage]');p.click('#series')
   p.wait_for_function("document.querySelector('output').textContent.includes('3 posted')")
   assert p.evaluate('calls')==[['post',5,'Test\n#daily'],['post',7,'Second'],['post',9,'Test\n#daily']]
  assert not errors,errors
  print(mode,'separate clips passed')
