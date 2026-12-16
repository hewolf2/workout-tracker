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
    page.goto('http://localhost:3010')
    page.wait_for_selector('nav button')

    def click(s):
        page.locator('[data-action="' + s + '"]').first.click()

    def check():
        assert page.evaluate('document.body.scrollWidth<=innerWidth')

    def data():
        return json.loads(page.evaluate("localStorage.getItem('tempo.v1')"))
    assert data() == []
    # A fresh browser has no recorded run to use as a target.
    click('new')
    click('generate')
    page.locator('#minutes').fill('45')
    click('build')
    check()
    rows = page.locator('#tread .interval').all_inner_texts()
    assert len(rows) == 9 and 'Warm-up' in rows[0]
    assert all('Brisk walk' in r and '3.3 mph' in r and '1%' in r for r in rows[1::2])
    assert all('recovery' in r.lower() and '2.9 mph' in r for r in rows[2::2])
    assert '15:30–18:00' in rows[-1]
    assert data() == []
    click('back')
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
    click('preview 0')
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
    import io
    import zipfile
    xml = b'''<HealthData>
    <Workout workoutActivityType="HKWorkoutActivityTypeSwimming" startDate="2026-12-12 12:30:00 -0600" duration="25" durationUnit="min">
    <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceSwimming" sum="800" unit="m"/>
    </Workout>
    <Workout workoutActivityType="HKWorkoutActivityTypeHighIntensityIntervalTraining" startDate="2026-12-11 10:00:00 -0600"/>
    </HealthData>'''
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('apple_health_export/export.xml', xml)
    click('page 1')
    assert page.locator('.choice').count() == 4
    check()
    click('watch')
    page.locator('#health').set_input_files(dict(name='export.zip',mimeType='application/zip',buffer=archive.getvalue()))
    page.locator('#watchName').fill('Pool session')
    page.locator('#watchNotes').fill('Comfortable')
    page.locator('#logWatch').click()
    swim = data()[-1]
    assert swim['duration_seconds']==1500 and swim['notes']==['Comfortable']
    assert swim['name']=='Pool session' and swim['type']=='swim'
    assert 0.49 < swim['measurements'][0]['distance_mi'] < 0.50
    click('page 1')
    click('watch')
    page.locator('#health').set_input_files(dict(name='export.xml',mimeType='application/xml',buffer=xml))
    page.get_by_text('Already imported.').wait_for()
    page.locator('#activity').select_option(index=1)
    page.locator('#watchName').fill('Tread Sculpt')
    page.locator('#logWatch').click()
    assert data()[-1]['duration_seconds'] is None
    assert len(data())==11
    click('page 1')
    click('generate')
    page.locator('#minutes').fill('15')
    page.locator('#ankle').select_option(index=2)
    click('build')
    check()
    assert len(data())==11
    click('start custom')
    plan = data()[-1]
    assert plan['cardio']==[] and plan['exercises']
    assert all(e['floor']==4 for e in plan['exercises'])
    assert all(s['weight_lb'] is None for e in plan['exercises'] for s in e['sets'])
    click('finish')
    click('status partial')
    click('new')
    click('generate')
    page.locator('#minutes').fill('10')
    page.locator('#energy').select_option(index=1)
    click('build')
    click('start custom')
    short = data()[-1]
    assert short['exercises'] and short['cardio']
    assert all(c['activity']=='walk' for c in short['cardio'])
    assert all(len(e['sets'])==1 for e in short['exercises'])
    assert sum(c['planned_duration_seconds'] for c in short['cardio']) <= 7*60
    assert len(short['cardio']) >= 3
    assert len({c['planned_speed_mph'] for c in short['cardio']}) == 2
    assert all(c['planned_incline_pct'] == 0 for c in short['cardio'])
    assert all(c['speed_mph'] is None and c['completed'] is None for c in short['cardio'])
    print('passed')
