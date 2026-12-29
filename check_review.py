from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
 for mode in ['different','shared','mixed']:
  p=b.new_page(viewport={'width':360,'height':760})
  p.set_default_timeout(4000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  answers=[False,True]
  p.on('dialog',lambda d:d.accept() if answers.pop(0) else d.dismiss())
  p.add_init_script("""window.calls=[];window.QueueExport={
  publish:(id,cap)=>{calls.push([id,cap]);setTimeout(()=>studioEvent(id,'done','Published'),80)},
  connect:()=>studioEvent(0,'connected','@example'),forget:()=>{}}""")
  p.goto(Path(__file__).resolve().with_name('index.html').as_uri())
  p.evaluate('window.clipKeys=[5,7,9]')
  p.locator('input[type=file]').first.set_input_files([dict(name='clip'+str(i)+'.mp4',mimeType='video/mp4',buffer=bytes([i])) for i in range(3)])
  p.click('#reviewBatch')
  p.click('#startAll')
  p.wait_for_selector('#review[open]')
  assert '@example' in p.inner_text('#destination')
  caps=['First #a','नया 🎥\n#b','Third & +']
  for i,t in enumerate(caps):p.locator('#entries textarea').nth(i).fill(t)
  if mode!='different':
   p.click('#shared');p.fill('#common','Hello 🎥\n#video')
   caps=['Hello 🎥\n#video']*3
   if mode=='mixed':
    p.click('#keep');p.click('#reviewBatch')
    caps[1]='Updated'
    p.locator('#entries textarea').nth(1).fill(caps[1])
  if mode=='different':p.screenshot(path='/tmp/review.png')
  assert p.evaluate('document.querySelector("#review").scrollWidth<=document.querySelector("#review").clientWidth')
  p.click('#startAll');assert p.evaluate('calls')==[]
  p.click('#startAll')
  p.wait_for_function('!locked()')
  assert p.evaluate('calls')==[[k,t] for k,t in zip([5,7,9],caps)]
  assert p.is_hidden('#editBatch') and p.is_disabled('#series')
  assert not errors,errors
  print(mode,'passed',flush=True);p.close()
 b.close()
