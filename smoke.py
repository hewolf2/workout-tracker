from playwright.sync_api import sync_playwright
import json
import sys

# Use a synthetic log by default, or pass a private seven-session fixture.
seed = json.load(open(sys.argv[1])) if len(sys.argv)>1 else [
    dict(id=str(i), date=f'2026-12-{i+1:02}' if i<6 else '2026-12-15',
         type='strength', status='completed', name='Test', notes=[], sources=[],
         duration_seconds=None, rpe=None, feeling=None, exercises=[], cardio=[], measurements=[])
    for i in range(7)
]
upload = dict(name='fixture.json', mimeType='application/json', buffer=json.dumps(seed).encode())
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 320, 'height': 812})
    page.on('pageerror', lambda e: print(e))
    page.set_default_timeout(2400)
    page.clock.set_fixed_time('2026-12-16T18:00:00Z')
    page.goto('http://localhost:3000')
    page.wait_for_selector('nav button')

    def click(s):
        page.locator('[data-action="' + s + '"]').first.click()

    def check():
        assert page.evaluate('document.body.scrollWidth<=innerWidth')

    def data():
        return json.loads(page.evaluate("localStorage.getItem('tempo.v1')"))
    assert data() == []
    click('page 2')
    with page.expect_file_chooser() as f:
        click('import')
    f.value.set_files(upload)
    click('apply')
    assert data() == seed
    for i in [3, 2, 1, 0]:
        click('page ' + str(i))
        check()
    click('page 2')
    with page.expect_file_chooser() as f:
        click('import')
    f.value.set_files(upload)
    click('apply')
    assert len(data()) == 7
    click('page 1')
    click('preview 1')
    check()
    click('start 1')
    check()
    click('interval 1')
    page.locator('[data-path="cardio.1.duration_seconds"]').fill('75')
    click('close')
    assert '6:15–7:45' in page.locator('body').inner_text()
    page.locator('[data-path="cardio.1.completed"]').click()
    page.locator('#ex0 summary').first.click()
    page.locator('[data-path="exercises.0.sets.0.weight_lb"]').fill('95')
    page.locator('[data-path="exercises.0.sets.0.completed"]').click()
    page.locator('[data-path="exercises.0.notes"]').fill('solid')
    check()
    page.reload()
    page.wait_for_selector('nav button')
    click('edit 7')
    x = data()[-1]
    assert x['exercises'][0]['notes'] == ['solid'] and x['cardio'][1]['end_seconds'] == 375 and (x['exercises'][0]['sets'][0]['reps'] == 12) and (x['exercises'][0]['sets'][1]['reps'] == None)
    click('finish')
    click('status partial')
    assert data()[-1]['status'] == 'partial'
    click('new')
    click('start 0')
    click('finish')
    click('status partial')
    assert len(data()) == 9
    page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector('nav button')
    assert len(data()) == 9
    page.context.set_offline(False)
    click('page 2')
    with page.expect_download() as event:
        click('export')
    backup = event.value.path()
    assert json.load(open(backup)) == data()
    page.evaluate('localStorage.clear()')
    page.reload()
    page.wait_for_selector('nav button')
    click('page 2')
    with page.expect_file_chooser() as f:
        click('import')
    f.value.set_files(backup)
    click('apply')
    assert len(data()) == 9
    click('edit 8')
    click('finish')
    click('status completed')
    assert data()[-1]['status'] == 'completed'
    assert 'Two gym sessions' in page.locator('#toast').inner_text()
    assert data()[:7] == seed
    click('page 3')
    check()
    print('passed')
