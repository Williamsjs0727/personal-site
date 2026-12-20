import assert from 'node:assert/strict'
import {readFile, mkdtemp, rm, cp, writeFile, readdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {dirname, extname, join, resolve, sep} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [playwrightModule, trackerFile, headlessShell] = process.argv.slice(2)
assert(playwrightModule && trackerFile, 'Pass a local Playwright module and inspected Umami cloud tracker script')
const {chromium} = await import(pathToFileURL(resolve(playwrightModule)))
const sdk = await readFile(trackerFile)
const host = 'https://jingshan-shi.com'
const uuid = 'ef15e263-5b1d-414a-8aed-1c80d518c4e1'
const sandbox = await mkdtemp(join(tmpdir(), 'portfolio-analytics-'))
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
  '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.ttf': 'font/ttf',
}
let browser

try {
  for (const name of await readdir(root)) {
    if (['.git', 'dist', 'tests'].includes(name)) continue
    await cp(join(root, name), join(sandbox, name), {recursive: true})
  }
  const config = join(sandbox, 'umami-site.json')
  const build = () => execFileSync(process.execPath, ['scripts/build-static.mjs'], {
    cwd: sandbox, stdio: 'pipe',
  })
  const dist = join(sandbox, 'dist')
  await writeFile(config, JSON.stringify({websiteId: ''}))
  build()
  const source = await readFile(join(sandbox, 'index.html'), 'utf8')
  assert.equal(await readFile(join(dist, 'index.html'), 'utf8'), source)
  await assert.rejects(readFile(join(dist, 'portfolio-analytics.js')))
  await writeFile(config, JSON.stringify({websiteId: '" onload="broken'}))
  assert.throws(build, {status: 1})
  assert.equal(await readFile(join(dist, 'index.html'), 'utf8'), source)
  await writeFile(config, JSON.stringify({websiteId: uuid}))
  build()
  const enabled = await readFile(join(dist, 'index.html'), 'utf8')
  assert.equal(enabled.replace(/^.*portfolio-analytics\.js.*\n/m, ''), source)
  const shipped = (await readdir(dist)).filter(name => name.endsWith('.html'))
  for (const name of shipped) {
    const html = await readFile(join(dist, name), 'utf8')
    assert.equal((html.match(/portfolio-analytics\.js/g) || []).length, name === 'lyft-ar.html' ? 0 : 1)
  }
  await assert.rejects(readFile(join(dist, 'umami-site.json')))
  console.log('Build tests passed for disabled, rejected and enabled config')

  browser = await chromium.launch(headlessShell ? {
    executablePath: headlessShell,
    args: ['--single-process', '--disable-gpu', '--disable-crashpad-for-testing'],
  } : {channel: 'chrome', headless: true})
  const browserContext = await browser.newContext({reducedMotion: 'reduce', viewport: {width: 1440, height: 900}})
  await browserContext.addInitScript(() => {
    Reflect.defineProperty(navigator, 'webdriver', {get: () => false})
  })
  const sends = []
  const trackerLoads = []
  const errors = []
  let blockTracker = false
  let trackerGate
  await browserContext.route('**/*', async requestRoute => {
    const request = requestRoute.request()
    const url = new URL(request.url())
    if (url.href === 'https://cloud.umami.is/script.js') {
      trackerLoads.push(request)
      if (trackerGate) await trackerGate
      if (blockTracker) return requestRoute.abort()
      return requestRoute.fulfill({status: 200, body: sdk, contentType: mime['.js']})
    }
    if (url.href === 'https://gateway.umami.is/api/send') {
      const headers = {
        'access-control-allow-origin': request.headers().origin || '*',
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type,x-umami-website-id,x-umami-hostname,x-umami-cache',
      }
      if (request.method() === 'POST') {
        sends.push({envelope: request.postDataJSON(), headers: request.headers()})
      }
      return requestRoute.fulfill({status: 200, headers, json: {}})
    }
    if (url.origin === 'https://www.youtube.com' && url.pathname.startsWith('/embed/')) {
      return requestRoute.fulfill({status: 200, body: '<title>Isolated film test</title>', contentType: 'text/html'})
    }
    if (![host, 'https://preview.example.test'].includes(url.origin)) return requestRoute.abort()
    const path = resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
    assert(path.startsWith(dist + sep))
    try {
      return await requestRoute.fulfill({path, contentType: mime[extname(path)]})
    } catch {
      return requestRoute.fulfill({status: 404, body: ''})
    }
  })

  const events = name => sends.map(send => send.envelope.payload).filter(payload => payload.name === name)
  const reached = (content, view) => events('content_reached')
    .some(event => event.data.content === content && event.data.view === view)
  const actions = name => events('portfolio_action').filter(event => event.data.action === name)
  const pageviews = path => events(undefined).filter(event => event.url === path)
  async function until(predicate, message, timeout = 12000) {
    const end = Date.now() + timeout
    while (!predicate() && Date.now() < end) await new Promise(resolveTimeout => setTimeout(resolveTimeout, 100))
    assert(predicate(), message + '\n' + JSON.stringify(sends.slice(-12).map(send => send.envelope.payload), null, 2))
  }

  const page = await browserContext.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(host + '/?lang=en&utm_source=linkedin&utm_medium=profile&secret=PRIVATE#top')
  await until(() => reached('home', 'section'), 'home reached')
  assert.equal(pageviews('/').length, 1)
  assert.equal(events('portfolio_arrival')[0].data.channel, 'linkedin_profile')
  assert.equal(trackerLoads.length, 1)
  assert.equal(trackerLoads[0].headers().referer, undefined)
  await page.evaluate(async () => {
    await window.umami.track('should_never_send', {url: location.href})
    await window.umami.identify('should_never_send')
    window.dispatchEvent(new ErrorEvent('error', {message: 'should_never_send'}))
  })
  await page.locator('.languages').click()
  await until(() => actions('language_change').length === 1, 'language change')
  assert.equal(actions('language_change')[0].language, 'en')
  assert.equal(actions('language_change')[0].data.page_language, 'zh')
  await page.locator('#work').evaluate(node => node.scrollIntoView({behavior: 'instant'}))
  await until(() => reached('domie', 'exhibit'), 'Domie reached')
  await page.locator('.canopy .operating button').first().click()
  await until(() => actions('model_fold').length >= 1, 'model folding control')
  await page.locator('#projects').evaluate(node => node.scrollIntoView({behavior: 'instant'}))
  await until(() => reached('answer', 'exhibit'), 'Answer wall reached')
  await page.locator('.room .inspect').click()
  await until(() => reached('answer', 'walkthrough'), 'Answer walkthrough reached')
  await page.locator('.exit-study').click()
  const previousBrowse = actions('exhibit_browse').length
  await page.locator('.room-caption a').focus()
  await page.keyboard.press('ArrowRight')
  await until(() => actions('exhibit_browse').length === previousBrowse + 1, 'keyboard gallery selection')
  await until(() => reached('ideal_bag', 'exhibit'), 'ideal bag wall reached')
  const room = await page.locator('.room-space').boundingBox()
  const x = room.x + room.width / 2
  const y = Math.max(120, Math.min(700, room.y + room.height / 2))
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 48, {steps: 3})
  await page.mouse.up()
  await page.waitForTimeout(150)
  assert.equal(actions('exhibit_browse').length, previousBrowse + 1)
  // Desktop browsers can still activate the original anchor on vertical pointer release.
  if (await page.locator('html[data-visit]').count()) {
    await page.frameLocator('.project-visit[data-inside] iframe').locator('.case-back').click()
    await page.locator('html[data-visit]').waitFor({state: 'detached'})
  }
  await page.locator('.room .inspect').click()
  await until(() => reached('ideal_bag', 'walkthrough'), 'bag walkthrough reached distinct from Answer')
  await page.locator('.exit-study').click()
  await page.locator('.room-caption > button').first().click()
  await page.locator('.room-caption a').click()
  await until(() => reached('answer', 'detail'), 'settled iframe reached')
  assert.equal(trackerLoads.length, 1)
  assert.equal(pageviews('/enno.html').length, 1)
  await page.frameLocator('.project-visit iframe').locator('.case-back').click()
  await until(() => pageviews('/').length === 2, 'parent home restored once')
  console.log('Home, wall, controls and single-tracker iframe round trip passed')

  await page.goto(host + '/photography.html?view=album&private=PRIVATE#frames')
  await until(() => reached('photography', 'detail'), 'photography detail')
  await page.locator('[data-gallery-photo]').first().click()
  await until(() => reached('photography', 'viewer'), 'photograph viewer')
  assert.match(actions('photo_open').at(-1).data.print, /^(0[1-9]|1[0-8])$/)
  console.log('Photograph viewer and allowlisted print code passed')

  await page.goto(host + '/experience-cmi.html?print=PRIVATE#ai-stack')
  const steps = page.locator('.stack-progress button')
  await page.waitForFunction(() => window.umami?.track)
  const tourPlay = page.locator('.layer-tour .tour-play')
  const playerPlay = page.locator('.stack-play')
  const hasTour = await tourPlay.waitFor({state: 'visible', timeout: 5000}).then(() => true, () => false)
  if (hasTour) {
    await page.locator('.layer-index button').first().click()
    await until(() => events('idc_layer_select').some(e => e.data.layer === 4), 'IDC layer choice')
    await page.locator('.layer-index button').first().click()
    await until(() => events('idc_layer_select').length === 2, 'IDC repeated layer choice')
    assert.deepEqual(events('idc_layer_select').map(e => e.data.first), [true, false])
    await tourPlay.click()
    await playerPlay.click()
  }
  await steps.last().click()
  await until(() => events('idc_demo_step').some(e => e.data.mode === 'manual' && e.data.step === 6), 'manual step six')
  assert.equal(events('idc_demo_complete').length, 0)
  for (let index = 0; index < 6; index++) await steps.nth(index).click()
  await until(() => events('idc_demo_complete').some(e => e.data.mode === 'manual'), 'manual sequence complete')
  await playerPlay.click()
  await until(() => events('idc_demo_start').some(e => e.data.mode === 'autoplay'), 'autoplay start')
  await until(() => events('idc_demo_complete').some(e => e.data.mode === 'autoplay'), 'autoplay completion', 24000)
  const autoplayRuns = () => events('idc_demo_complete').filter(e => e.data.mode === 'autoplay').length
  await steps.last().click()
  await playerPlay.click()
  await until(() => autoplayRuns() === 2, 'deliberate autoplay replay from step six')
  assert.equal(events('idc_demo_start').filter(e => e.data.mode === 'autoplay').length, 2)
  assert(!actions('photo_browse').some(e => e.url === '/experience-cmi.html'))
  console.log('IDC manual sequence, rejected skip and autoplay completion passed')

  await page.clock.install()
  await page.goto(host + '/nyc.html?secret=PRIVATE')
  await page.clock.runFor(1500)
  await until(() => reached('nyc', 'detail'), 'NYC reached')
  await page.clock.runFor(63000)
  await until(() => events('dwell_milestone').some(e => e.url === '/nyc.html' && e.data.seconds === 30), 'foreground dwell milestones')
  const countDwell = () => events('foreground_dwell')
    .filter(e => e.url === '/nyc.html').reduce((sum, e) => sum + e.data.seconds, 0)
  await until(() => countDwell() >= 58, 'idle flush retains the final partial dwell batch')
  const previous = countDwell()
  await page.clock.runFor(12000)
  assert.equal(countDwell(), previous, 'idle stop prevents further accrual')
  await page.keyboard.press('Shift')
  await page.clock.runFor(3500)
  const hide = () => page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true})
      Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'})
      document.dispatchEvent(new Event('visibilitychange'))
    })
  await hide()
  await until(() => countDwell() > 60, 'resumed foreground time flushes on hide')
  const beforeHiddenWait = countDwell()
  assert(beforeHiddenWait <= 64, 'visible dwell excludes the settled and inactive intervals')
  assert.deepEqual(events('dwell_milestone').filter(e => e.url === '/nyc.html').map(e => e.data.seconds), [10, 30, 60])
  await page.clock.runFor(15000)
  assert.equal(countDwell(), beforeHiddenWait, 'hidden time is excluded')
  await page.evaluate(() => {
    delete document.hidden
    delete document.visibilityState
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(3500)
  await hide()
  await until(() => countDwell() > beforeHiddenWait, 'foreground resumes on show')
  const nycReaches = () => events('content_reached').filter(e => e.url === '/nyc.html').length
  const previousMilestones = events('dwell_milestone').filter(e => e.url === '/nyc.html').length
  await page.reload()
  await page.clock.runFor(12500)
  assert.equal(nycReaches(), 1, 'same visit retains one reach across reloads')
  assert.equal(events('dwell_milestone').filter(e => e.url === '/nyc.html').length, previousMilestones)
  await page.goto(host + '/experience.html?secret=PRIVATE')
  await page.locator('[data-cmi-entry]').first().click()
  await until(() => actions('detail_open').some(e => e.url === '/experience.html' && e.data.content === 'idc'), 'CMI detail click')
  assert(!actions('resume_open').some(e => e.url === '/experience.html'))
  console.log('Foreground milestone, idle and hidden interval tests passed')

  const homeCount = events('content_reached').filter(e => e.data.content === 'home').length
  const domieCount = events('content_reached').filter(e => e.data.content === 'domie').length
  // Suspend analytics before aging storage so the outgoing document cannot refresh the visit timestamp.
  await page.goto(host + '/?qa=1')
  await page.evaluate(() => {
    const key = 'portfolio.analytics.visit.v1'
    const visit = JSON.parse(sessionStorage.getItem(key))
    visit.last -= 31 * 60000
    sessionStorage.setItem(key, JSON.stringify(visit))
  })
  await page.emulateMedia({reducedMotion: 'no-preference'})
  await page.goto(host + '/?lang=en&utm_source=linkedin&utm_medium=post')
  await page.clock.runFor(750)
  assert.equal(events('content_reached').filter(e => e.data.content === 'home').length, homeCount, '750 ms cannot earn reach')
  await page.clock.runFor(750)
  await until(() => events('content_reached').filter(e => e.data.content === 'home').length > homeCount, 'normal-motion portrait')
  assert.equal(events('portfolio_arrival').at(-1).data.channel, 'linkedin_post')
  await page.locator('#work').evaluate(node => scrollTo({top: node.offsetTop * .5, behavior: 'instant'}))
  await page.clock.runFor(2000)
  assert.equal(events('content_reached').filter(e => e.data.content === 'domie').length, domieCount)
  await page.locator('#work').evaluate(node => node.scrollIntoView({behavior: 'instant'}))
  await page.clock.runFor(1500)
  await until(() => events('content_reached').filter(e => e.data.content === 'domie').length > domieCount, 'normal-motion settled Domie')
  console.log('Normal-motion camera transition and settled arrival passed')

  if (hasTour) {
    await page.goto(host + '/experience-cmi.html#ai-stack')
    const track = page.locator('#ai-stack.depth-ready')
    await track.waitFor({state: 'visible'})
    const scrollToPosition = position => track.evaluate((node, fraction) => {
      const start = node.getBoundingClientRect().top + scrollY - document.querySelector('.site-head').offsetHeight
      const distance = node.clientHeight - node.querySelector('.stack-pin').offsetHeight
      scrollTo({top: start + distance * fraction, behavior: 'instant'})
      return distance
    }, position)
    assert(await scrollToPosition(.035) > 1000)
    await page.locator('.layer-tour.playing-inference').waitFor({state: 'visible'})
    for (const [index, position] of [.09, .22, .37, .53, .70, .87, .97].entries()) {
      // Entering the film changes the sticky pin height. Measure the current
      // travel before every move and check that each position reaches the UI.
      await scrollToPosition(position)
      await page.clock.runFor(1100)
      if (index < 6) await page.waitForFunction(step => document.querySelector('.ai-stack').dataset.step === step, String(index + 1), {timeout: 3000})
    }
    await until(() => events('idc_demo_complete').some(e => e.data.mode === 'scroll'), 'natural-scroll IDC sequence')
    assert.deepEqual(events('idc_demo_step').filter(e => e.data.mode === 'scroll').map(e => e.data.step), [1, 2, 3, 4, 5, 6])
    console.log('Six-step IDC scroll completion passed')
  }

  await page.goto(host + '/domie.html')
  await page.clock.runFor(1500)
  await page.evaluate(() => {
    const fetch = window.fetch
    let settledAt
    window.filmReachAge = []
    const observer = new MutationObserver(() => {
      if (!document.querySelector('dialog.screening[open].at-screen')) return
      settledAt = performance.now()
      observer.disconnect()
    })
    observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']})
    window.fetch = function (url, options) {
      if (url === 'https://gateway.umami.is/api/send') {
        const {payload} = JSON.parse(options.body)
        if (payload.name === 'content_reached' && payload.data.view === 'film') {
          window.filmReachAge.push(settledAt === undefined ? -1 : performance.now() - settledAt)
        }
      }
      return fetch.call(this, url, options)
    }
  })
  await page.locator('a[data-film=design]').click()
  const filmFrame = () => page.frames().find(frame => frame.url().startsWith('https://www.youtube.com/embed/'))
  await page.locator('dialog.screening .film-network iframe').waitFor({state: 'attached'})
  await page.waitForTimeout(200)
  assert(filmFrame(), 'standalone Domie embed has a verified message source')
  const sendFilm = data => filmFrame().evaluate(({data, host}) => parent.postMessage(JSON.stringify(data), host), {data, host})
  await page.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.src = 'https://www.youtube.com/embed/unrelated-test-frame'
    frame.id = 'unrelated-test-frame'
    frame.hidden = true
    document.body.append(frame)
  })
  await page.locator('#unrelated-test-frame').contentFrame().locator('title').waitFor({state: 'attached'})
  const unrelated = page.frames().find(frame => frame.url().endsWith('unrelated-test-frame'))
  await unrelated.evaluate(host => parent.postMessage({event: 'onStateChange', info: 1}, host), host)
  await page.waitForTimeout(100)
  await sendFilm({event: 'onStateChange', info: 123})
  assert(!actions('film_play').some(e => e.data.detail === 'design'))
  await sendFilm({event: 'onStateChange', info: 1})
  await until(() => actions('film_play').some(e => e.data.detail === 'design'), 'verified player reports playing')
  for (let currentTime = 1; currentTime <= 13; currentTime++) {
    await sendFilm({event: 'infoDelivery', info: {currentTime, ignored: 'PRIVATE'}})
    await page.clock.runFor(1000)
  }
  await until(() => reached('domie', 'film'), 'settled normal-motion film reached')
  const filmReachAge = await page.evaluate(() => window.filmReachAge)
  assert(filmReachAge.length === 1 && filmReachAge[0] >= 1000,
    'film reach requires 1000 ms after the camera settles: ' + JSON.stringify(filmReachAge))
  await sendFilm({event: 'onStateChange', info: 0})
  await until(() => actions('film_complete').some(e => e.data.detail === 'design'), 'verified player reports ended')
  await page.locator('.film-exit').click()
  await page.clock.runFor(1500)
  await until(() => events('foreground_dwell').some(e => e.data.detail === 'design' && e.data.seconds >= 10), 'verified playing Domie dwell')
  await page.locator('a[data-film=design]').click()
  await until(() => actions('film_open').filter(e => e.data.detail === 'design').length === 2, 'two deliberate film launches')
  assert.deepEqual(actions('film_open').filter(e => e.data.detail === 'design').map(e => e.data.first), [true, false])
  await page.locator('.film-exit').click()
  await page.clock.runFor(1500)
  await page.locator('.case-next').click()
  await until(() => actions('next_project').some(e => e.url === '/domie.html' && e.data.content === 'answer'), 'next project categorized distinctly')
  console.log('Domie verified iframe playback and dwell, repeat action and next project tests passed')

  const loadCount = trackerLoads.length
  await page.goto(host + '/?qa=1')
  await page.goto('https://preview.example.test/')
  assert.equal(trackerLoads.length, loadCount)
  await page.goto(host + '/?qa=1&analytics=off')
  assert.equal(await page.evaluate(() => !!window.umami), false)
  assert.equal(await page.evaluate(() => localStorage.getItem('umami.disabled')), '1')
  await page.goto(host + '/?analytics=on')
  assert.equal(trackerLoads.length, loadCount)
  await page.evaluate(() => localStorage.removeItem('umami.disabled'))
  blockTracker = true
  await page.goto(host + '/photography.html?view=album#frames')
  await page.locator('[data-gallery-photo]').first().click()
  await page.locator('.gallery-lightbox[open]').waitFor()
  assert.equal(await page.evaluate(() => !!window.umami), false)
  assert.equal(trackerLoads.length, loadCount + 1)
  await page.close()
  blockTracker = false

  const arrivalOffset = () => events('portfolio_arrival').length
  const pageviewOffset = () => events(undefined).length
  async function entryPage() {
    const tab = await browserContext.newPage()
    tab.on('pageerror', error => errors.push(error.message))
    await tab.clock.install()
    await tab.clock.pauseAt(new Date(Date.now() + 10_000))
    return tab
  }

  async function goNext(tab, path = '/enno.html') {
    await tab.locator('.case-next').focus()
    await tab.keyboard.press('Enter')
    await tab.waitForURL(url => url.origin === host && url.pathname === path, {waitUntil: 'domcontentloaded'})
  }

  const entryPath = '/domie.html'
  const detailEntryUrl = host + entryPath + '?utm_source=linkedin&utm_medium=post&private=PRIVATE#entry'
  const entryStorage = 'portfolio.analytics.entry.v1'
  const fastEntry = await entryPage()
  const fastArrival = arrivalOffset()
  const fastViews = pageviewOffset()
  const fastReach = events('content_reached').length
  await fastEntry.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
  await until(() => arrivalOffset() === fastArrival + 1 && pageviewOffset() === fastViews + 1,
    'loaded entry sends while the clock is paused below one second')
  await fastEntry.goto('about:blank')
  assert.equal(events('portfolio_arrival').at(-1).url, entryPath)
  assert.equal(events(undefined).at(-1).url, entryPath)
  assert.equal(events('content_reached').length, fastReach)
  await fastEntry.close()

  for (const mode of ['ready', 'delayed', 'ready_then_delayed']) {
    const tab = await entryPage()
    const firstArrival = arrivalOffset()
    const firstView = pageviewOffset()
    const firstLoad = trackerLoads.length
    let release
    if (mode === 'delayed') trackerGate = new Promise(resolveGate => { release = resolveGate })
    await tab.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
    if (mode === 'delayed') {
      await until(() => trackerLoads.length === firstLoad + 1, 'originating SDK request held')
      assert.equal(arrivalOffset(), firstArrival)
      const [queued] = await tab.evaluate(key => JSON.parse(sessionStorage.getItem(key)), entryStorage)
      assert.deepEqual(queued, {path: entryPath, channel: 'linkedin_post', pageLanguage: 'zh', at: queued.at})
      assert(Number.isFinite(queued.at))
    } else {
      await until(() => arrivalOffset() === firstArrival + 1, 'originating ready SDK sent arrival')
    }
    if (mode === 'ready_then_delayed') trackerGate = new Promise(resolveGate => { release = resolveGate })
    await goNext(tab)
    const paths = [entryPath, '/enno.html']
    if (release) {
      await until(() => trackerLoads.length === firstLoad + 2, 'intermediate SDK request held')
      const queued = await tab.evaluate(key => JSON.parse(sessionStorage.getItem(key)), entryStorage)
      const expected = mode === 'delayed' ? paths : ['/enno.html']
      assert.deepEqual(queued.map(entry => entry.path), expected)
      assert.deepEqual(Object.keys(queued.at(-1)).sort(), ['at', 'path'])
      trackerGate = undefined
      await goNext(tab, '/ideal-bag.html')
      paths.push('/ideal-bag.html')
      release()
    }
    await until(() => arrivalOffset() === firstArrival + 1 && pageviewOffset() === firstView + paths.length,
      'fast same-tab navigation preserves every pageview and one arrival')
    const [arrival] = events('portfolio_arrival').slice(firstArrival)
    assert.equal(arrival.url, entryPath)
    assert.equal(arrival.data.channel, 'linkedin_post')
    assert.deepEqual(events(undefined).slice(firstView).map(event => event.url).sort(), paths.toSorted())
    assert.equal(await tab.evaluate(key => sessionStorage.getItem(key), entryStorage), null)
    await tab.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}))
      window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}))
    })
    const reaches = events('content_reached').length
    await tab.clock.runFor(1500)
    await until(() => events('content_reached').length > reaches, 'destination qualifies for settled content reach')
    assert.equal(events('content_reached').at(-1).url, paths.at(-1))
    assert.equal(events('content_reached').at(-1).data.channel, 'linkedin_post')
    assert.equal(pageviewOffset(), firstView + paths.length)
    assert.equal(arrivalOffset(), firstArrival + 1)
    await tab.close()
  }

  const expiryTab = await entryPage()
  const expiryLoad = trackerLoads.length
  const expiryArrival = arrivalOffset()
  const expiryViews = pageviewOffset()
  let releaseExpired
  trackerGate = new Promise(resolveGate => { releaseExpired = resolveGate })
  await expiryTab.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
  await until(() => trackerLoads.length === expiryLoad + 1, 'first SDK request is held for expiry')
  await expiryTab.clock.setSystemTime(new Date(await expiryTab.evaluate(() => Date.now() + 6 * 60_000)))
  trackerGate = undefined
  await goNext(expiryTab)
  releaseExpired()
  await until(() => pageviewOffset() === expiryViews + 1, 'current pageview survives expiration of older queued entries')
  assert.equal(events(undefined).at(-1).url, '/enno.html')
  assert.equal(arrivalOffset(), expiryArrival)
  assert.equal(await expiryTab.evaluate(key => sessionStorage.getItem(key), entryStorage), null)
  await expiryTab.close()

  const noStorage = await entryPage()
  await noStorage.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {get() { throw new Error('Storage disabled in fixture') }})
  })
  const fallbackArrival = arrivalOffset()
  const fallbackView = pageviewOffset()
  await noStorage.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
  await until(() => arrivalOffset() === fallbackArrival + 1 && pageviewOffset() === fallbackView + 1,
    'a visible page still dispatches when session storage is unavailable')
  assert.equal(events('portfolio_arrival').at(-1).url, entryPath)
  assert.equal(events(undefined).at(-1).url, entryPath)
  await noStorage.close()

  const hiddenEntry = await entryPage()
  await hiddenEntry.addInitScript(() => {
    Object.defineProperty(document, 'hidden', {configurable: true, value: true})
    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'})
    Object.defineProperty(document, 'prerendering', {configurable: true, value: true})
    document.hasFocus = () => false
  })
  const hiddenLoad = trackerLoads.length
  const hiddenArrival = arrivalOffset()
  const hiddenView = pageviewOffset()
  const hiddenReach = events('content_reached').length
  await hiddenEntry.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
  assert.equal(await hiddenEntry.evaluate(key => sessionStorage.getItem(key), entryStorage), null)
  await hiddenEntry.evaluate(() => {
    delete document.prerendering
    document.dispatchEvent(new Event('prerenderingchange'))
  })
  assert.equal(trackerLoads.length, hiddenLoad)
  await hiddenEntry.evaluate(() => {
    Object.defineProperty(document, 'hidden', {value: false})
    Object.defineProperty(document, 'visibilityState', {value: 'visible'})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await until(() => arrivalOffset() === hiddenArrival + 1 && pageviewOffset() === hiddenView + 1,
    'visible entry counts even before the tab gains focus')
  await hiddenEntry.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await hiddenEntry.clock.runFor(1600)
  assert.equal(events('content_reached').length, hiddenReach)
  assert.equal(arrivalOffset(), hiddenArrival + 1)
  assert.equal(pageviewOffset(), hiddenView + 1)
  await hiddenEntry.evaluate(key => {
    sessionStorage.setItem(key, JSON.stringify({
      path: '/enno.html?secret=PRIVATE', channel: 'PRIVATE', pageLanguage: 'en', at: Date.now() - 3600_000,
    }))
  }, entryStorage)
  await hiddenEntry.clock.setSystemTime(new Date(await hiddenEntry.evaluate(() => Date.now() + 31 * 60_000)))
  await hiddenEntry.evaluate(() => window.dispatchEvent(new Event('focus')))
  await until(() => arrivalOffset() === hiddenArrival + 2 && pageviewOffset() === hiddenView + 2,
    'first visible activation after visit expiry replaces a stale malformed entry')
  assert.equal(events('portfolio_arrival').at(-1).url, entryPath)
  assert.equal(events('portfolio_arrival').at(-1).data.channel, 'linkedin_post')
  await hiddenEntry.close()

  const revoked = await entryPage()
  const revokedLoad = trackerLoads.length
  const revokedSends = sends.length
  let releaseRevoked
  trackerGate = new Promise(resolveGate => { releaseRevoked = resolveGate })
  await revoked.goto(detailEntryUrl, {waitUntil: 'domcontentloaded'})
  await until(() => trackerLoads.length === revokedLoad + 1, 'opt-out fixture has a delayed SDK')
  await goNext(revoked)
  await until(() => trackerLoads.length === revokedLoad + 2, 'opt-out fixture has two delayed pages')
  const revokedQueue = await revoked.evaluate(key => JSON.parse(sessionStorage.getItem(key)), entryStorage)
  assert.deepEqual(revokedQueue.map(entry => entry.path), [entryPath, '/enno.html'])
  await revoked.evaluate(() => localStorage.setItem('umami.disabled', '1'))
  trackerGate = undefined
  releaseRevoked()
  await revoked.waitForLoadState('load')
  assert.equal(await revoked.evaluate(key => sessionStorage.getItem(key), entryStorage), null)
  await goNext(revoked, '/ideal-bag.html')
  await revoked.clock.runFor(1500)
  assert.equal(sends.length, revokedSends)
  assert.equal(trackerLoads.length, revokedLoad + 2)
  await revoked.evaluate(() => localStorage.removeItem('umami.disabled'))
  await revoked.close()
  console.log('Fast entry, ready and delayed same-tab navigation, visibility and opt-out regressions passed')

  assert(errors.length === 0, errors.join('\n'))
  assert(sends.length > 0)
  for (const {envelope, headers} of sends) {
    assert.equal(envelope.type, 'event')
    const payload = envelope.payload
    assert.equal(payload.website, uuid)
    assert.equal(payload.hostname, 'jingshan-shi.com')
    assert.match(payload.url, /^\/(?:[a-z-]+\.html)?$/)
    assert.deepEqual(Object.keys(payload).sort(), (payload.name
      ? ['data', 'hostname', 'language', 'name', 'url', 'website']
      : ['data', 'hostname', 'language', 'url', 'website']).sort())
    assert.doesNotMatch(JSON.stringify(payload), /PRIVATE|should_never_send|utm_source/)
    assert.equal(headers.cookie, undefined)
    if (headers.referer) assert.equal(headers.referer, host + '/')
  }
  console.log('Browser confirmed sanitized Umami transport, home/wall/detail/viewer, model, language, IDC modes and dwell limits')
} finally {
  await browser?.close()
  await rm(sandbox, {recursive: true, force: true})
}
