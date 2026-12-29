import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':360,'height':800})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.add_init_script("""window.calls=[];window.QueueExport={
    share:(id,cap)=>{calls.push(['share',id,cap]);studioEvent(id,'sent','Check Instagram')},
    publish:(id,cap)=>calls.push(['publish',id,cap]),connect:()=>studioEvent(0,'connected','@example'),forget:()=>{}}""")
    p.goto(Path(__file__).with_name('index.html').resolve().as_uri())
    p.evaluate('window.clipKeys=[11,22]')
    p.locator('input[type=file]').first.set_input_files([dict(name='demo.mp4',mimeType='video/mp4',buffer=bytes([i])) for i in (1,2)])
    p.click('[data-page="queuePage"]')
    p.locator('article textarea').first.fill('First #clip')
    p.locator('article textarea').last.fill('Second')
    p.get_by_text('Down',exact=True).click(timeout=2000)
    post=p.locator('article .post')
    post.first.click()
    assert p.evaluate('calls[0]')==['share',22,'Second']
    assert '0 posted' in p.locator('output').inner_text()
    p.locator('article').get_by_text('Mark posted').click()
    assert post.first.is_disabled()
    p.click('[data-page="method"]')
    p.select_option('#mode','pro')
    p.click('[data-page="queuePage"]')
    post.last.click()
    assert p.evaluate('calls[1]')==['share',11,'First #clip']
    p.click('[data-page="method"]')
    p.select_option('#mode','api')
    assert post.last.is_disabled()
    p.click('#connect')
    p.click('[data-page="queuePage"]')
    post.last.click()
    assert p.evaluate('calls[2]')==['publish',11,'First #clip']
    p.evaluate("studioEvent(11,'error','Try again')")
    assert post.last.is_enabled()
    p.click('[data-page="queuePage"]')
    post.last.click()
    p.evaluate("studioEvent(11,'done','Published')")
    assert '2 posted' in p.locator('output').inner_text()
    p.get_by_text('Reset status').first.click()
    p.evaluate("document.querySelector('#start').value='2099-01-01T12:00';render()")
    p.click('#batch')
    assert p.locator('#mode').is_disabled()
    p.click('#batch')
    assert p.locator('#mode').is_enabled()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print("Sharing, duplicate filenames, reorder, manual confirmation, API retry, schedule cancel and width passed with mock Android bridge")
    b.close()
