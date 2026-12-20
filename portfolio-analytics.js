(() => {
  'use strict'

  const hostnames = ['jingshan-shi.com', 'www.jingshan-shi.com']
  const website = document.currentScript?.dataset.websiteId
  const source = new URL(location.href)
  const params = source.searchParams
  const optOutKey = 'umami.disabled'
  const visitKey = 'portfolio.analytics.visit.v1'
  const entryKey = 'portfolio.analytics.entry.v1'
  if (window.top !== window || location.protocol !== 'https:' || location.port ||
      !hostnames.includes(location.hostname) || !website || navigator.webdriver) return

  function excluded() {
    try {
      return params.get('analytics') === 'off' || !!localStorage.getItem(optOutKey) ||
        navigator.globalPrivacyControl === true ||
        [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack]
          .some(value => ['1', 'yes'].includes(String(value)))
    } catch {
      // When storage is unavailable, there is no reliable opt-out readback.
      return true
    }
  }

  try {
    if (params.get('analytics') === 'off') localStorage.setItem(optOutKey, '1')
  } catch { return }
  function clearStoredAnalytics() {
    try {
      sessionStorage.removeItem(entryKey)
      sessionStorage.removeItem(visitKey)
    } catch { /* Analytics storage is unavailable. */ }
  }

  if (excluded()) {
    clearStoredAnalytics()
    return
  }
  if (['preview', 'test', 'qa', 'analytics_test', 'analytics-test'].some(key => params.has(key))) return

  const pages = new Map([
    ['/', 'home'], ['/domie.html', 'domie'], ['/enno.html', 'answer'],
    ['/ideal-bag.html', 'ideal_bag'], ['/job-search.html', 'enno'],
    ['/lyft-journey.html', 'lyft'], ['/nyc.html', 'nyc'],
    ['/experience.html', 'experience'], ['/experience-cmi.html', 'idc'],
    ['/photography.html', 'photography'],
  ])
  const sections = new Set([...pages.values(), 'gallery', 'contact', 'lyft_ar'])
  const views = new Set(['section', 'exhibit', 'detail', 'walkthrough', 'viewer', 'film'])
  const actionNames = new Set([
    'language_change', 'detail_open', 'next_project', 'exhibit_browse', 'walkthrough_open',
    'model_adjust', 'model_drag', 'model_rotate', 'model_fold', 'film_open', 'film_switch', 'film_play', 'film_complete',
    'film_source', 'demo_choose', 'demo_play', 'ar_view', 'photo_open',
    'photo_browse', 'photo_zoom', 'photo_slideshow', 'resume_open', 'resume_download',
    'email_open', 'linkedin_open', 'wechat_open', 'wechat_download',
  ])
  const extras = new Set(['design', 'cad', 'lyft'])
  const prints = new Set(Array.from({length: 18}, (_, i) => String(i + 1).padStart(2, '0')))
  const demoModes = new Set(['manual', 'scroll', 'autoplay'])
  const channels = new Set(['direct', 'linkedin', 'linkedin_profile', 'linkedin_post', 'email', 'resume', 'other'])
  const outcomes = new Set(['sequence', 'end'])
  const thresholds = [10, 30, 60]
  const approvedPayloads = new WeakSet()
  const browserLanguage = navigator.language?.split('-')[0]

  // Only objects constructed below may reach the SDK endpoint, even if the SDK
  // has other APIs or another page script accidentally calls window.umami.
  window.portfolioAnalyticsBeforeSend = (type, payload) =>
    type === 'event' && !excluded() && approvedPayloads.delete(payload.data) ? payload : null

  const pending = []
  let tracker
  let trackerRequested = false
  let trackerFailed = false
  let volatileEntry
  function deliver(payload) {
    // Umami clones the envelope but preserves the identity of its data field.
    // An absent event name and empty data is its ordinary pageview representation.
    approvedPayloads.add(payload.data)
    try { void tracker.track(payload) } catch { /* Analytics never affects the page. */ }
  }
  function pageLanguage(doc) {
    return doc.documentElement.lang === 'en' ? 'en' : 'zh'
  }

  function makePayload(path, name, data = {}) {
    return {
      website, hostname: location.hostname, url: path,
      language: ['en', 'zh'].includes(browserLanguage) ? browserLanguage : 'other',
      ...(name ? {name, data} : {data}),
    }
  }

  function emit(path, doc, name, data = {}) {
    if (trackerFailed || excluded() || !pages.has(path)) return
    const payload = makePayload(path, name, name ?
      {channel: visit.channel, ...data, page_language: pageLanguage(doc)} : data)
    if (tracker) deliver(payload)
    else if (pending.length < 40) pending.push(payload)
  }

  function discardOptOut() {
    volatileEntry = undefined
    pending.length = 0
    clearStoredAnalytics()
  }

  function validEntry(entry, now) {
    return entry && pages.has(entry.path) && Number.isFinite(entry.at) &&
      entry.at <= now && now - entry.at < entryTtl &&
      (entry.channel === undefined && entry.pageLanguage === undefined ||
       channels.has(entry.channel) && ['en', 'zh'].includes(entry.pageLanguage))
  }

  function readEntries() {
    const now = Date.now()
    const raw = sessionStorage.getItem(entryKey)
    try {
      const stored = JSON.parse(raw)
      return Array.isArray(stored) ? stored.slice(0, entryLimit).filter(entry => validEntry(entry, now)) : []
    } catch { return [] }
  }

  function queueEntry(entry) {
    try {
      const entries = entry.channel ? [] : readEntries()
      if (entries.length === entryLimit) {
        // Keep the first-touch record and the most recent pages when full.
        entries.splice(entries[0].channel ? 1 : 0, 1)
      }
      entries.push(entry)
      sessionStorage.setItem(entryKey, JSON.stringify(entries))
    } catch { volatileEntry = entry }
  }

  function flushPending() {
    if (excluded()) {
      discardOptOut()
      return
    }
    if (!tracker || !visible()) return
    let entries = []
    try {
      const stored = readEntries()
      // A restored document must see the same empty queue as a new document.
      sessionStorage.removeItem(entryKey)
      entries = stored
    } catch { /* Unavailable or corrupt storage does not block local tracking. */ }
    if (validEntry(volatileEntry, Date.now())) entries.push(volatileEntry)
    volatileEntry = undefined
    for (const entry of entries) {
      deliver(makePayload(entry.path))
      if (entry.channel) {
        deliver(makePayload(entry.path, 'portfolio_arrival', {
          channel: entry.channel, page_language: entry.pageLanguage,
        }))
      }
    }
    pending.forEach(deliver)
    pending.length = 0
  }

  function loadTracker() {
    if (trackerRequested) return
    trackerRequested = true
    const script = document.createElement('script')
    script.src = 'https://cloud.umami.is/script.js'
    script.async = true
    script.referrerPolicy = 'no-referrer'
    Object.assign(script.dataset, {
      websiteId: website,
      domains: hostnames.join(','),
      autoTrack: 'false', autoPageview: 'false', doNotTrack: 'true',
      excludeSearch: 'true', excludeHash: 'true', errors: 'false', performance: 'false',
      fetchCredentials: 'omit', beforeSend: 'portfolioAnalyticsBeforeSend',
    })
    script.onload = () => {
      tracker = typeof window.umami?.track === 'function' ? window.umami : null
      trackerFailed = !tracker
      if (trackerFailed) pending.length = 0
      flushPending()
    }
    script.onerror = () => {
      trackerFailed = true
      pending.length = 0
      if (excluded()) discardOptOut()
    }
    document.head.append(script)
  }

  function route(pathname) {
    const path = pathname === '/index.html' ? '/' : pathname
    return pages.has(path) ? path : null
  }

  const home = !!document.querySelector('#root')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const settleMs = 1000
  const idleMs = 60_000
  const sampleMs = 250
  const visitTtl = 30 * 60_000
  const entryTtl = 5 * 60_000
  const entryLimit = 40
  const topPath = route(location.pathname)
  let running = true
  let entered = false
  let activeDoc = document
  let framePath
  let attached = new AbortController()
  let lastActivity = performance.now()
  let lastSample = lastActivity
  let candidateKey
  let candidateSince = lastActivity
  let active
  let lastPage
  let lastContext
  let drag
  let timer
  const records = new Map()
  const actions = new Set()
  const youtubePlayback = new WeakMap()
  let visit = {last: Date.now(), channel: channel(), arrived: false}

  function restoreVisit() {
    try {
      const stored = JSON.parse(sessionStorage.getItem(visitKey))
      if (!stored || !Number.isFinite(stored.last) || Date.now() - stored.last >= visitTtl ||
          stored.last > Date.now() || !channels.has(stored.channel)) return
      visit = {last: stored.last, channel: stored.channel, arrived: stored.arrived === true}
      records.clear()
      actions.clear()
      for (const entry of (Array.isArray(stored.records) ? stored.records : []).slice(0, 160)) {
        if (!Array.isArray(entry)) continue
        const [key, total, reported] = entry
        if (typeof key !== 'string') continue
        const [content, view, detail, trailing] = key.split('|')
        if (!sections.has(content) || !views.has(view) || (detail && !extras.has(detail)) || trailing !== undefined ||
            !Number.isFinite(total) || total < 0 || !Number.isInteger(reported) || reported < 0 || reported > total / 1000) continue
        records.set(key, {total, reported, milestones: new Set(thresholds.filter(seconds => total >= seconds * 1000))})
      }
      for (const key of (Array.isArray(stored.actions) ? stored.actions : []).slice(0, 640)) {
        if (typeof key !== 'string') continue
        const [content, action, trailing] = key.split('|')
        if (sections.has(content) && (actionNames.has(action) || action === 'idc_layer_select') && trailing === undefined) actions.add(key)
      }
    } catch { /* A blocked or unavailable store falls back to this document. */ }
  }

  function saveVisit() {
    if (excluded()) {
      discardOptOut()
      return
    }
    visit.last = Date.now()
    try {
      sessionStorage.setItem(visitKey, JSON.stringify({...visit,
        records: [...records].slice(0, 160).map(([key, {total, reported}]) => [key, total, reported]),
        actions: [...actions].slice(0, 640),
      }))
    } catch { /* The current document still has the measured state. */ }
  }

  function renewVisit() {
    if (Date.now() - visit.last < visitTtl) return
    visit = {last: Date.now(), channel: channel(), arrived: false}
    records.clear()
    actions.clear()
    active = null
    candidateKey = undefined
    if (entered && visible() && !excluded()) {
      recordEntry()
      flushPending()
    }
  }

  function firstAction(content, name) {
    renewVisit()
    const key = [content, name].join('|')
    const first = !actions.has(key)
    actions.add(key)
    saveVisit()
    return first
  }

  function context(path, content, view, doc, detail) {
    return {path, content, view, doc, detail, key: [path, content, view, detail || ''].join('|')}
  }

  function intersects(node, doc, fraction = .37) {
    if (!node || node.closest('[hidden],[inert],[data-away]')) return false
    const {top, bottom, height} = node.getBoundingClientRect()
    const viewport = doc.defaultView.innerHeight
    return height > 0 && Math.min(bottom, viewport) - Math.max(0, top) >= Math.min(height, viewport) * fraction
  }

  function overlay(doc, path) {
    const film = doc.querySelector('dialog.screening[open]')
    if (film) {
      if (!film.classList.contains('at-screen')) return false
      const key = filmReel(film)
      return context(path, film.matches('.street-film') ? 'lyft' : 'domie', 'film', doc,
        extras.has(key) ? key : undefined)
    }
    if (doc.documentElement.hasAttribute('data-screening') || doc.querySelector('dialog.screening')) return false
    if (doc.querySelector('.print-viewer[open]:not([data-fitted])')) return false
    if (doc.querySelector('.gallery-lightbox[open], .print-viewer[open][data-fitted]')) {
      return context(path, 'photography', 'viewer', doc)
    }
    const walkthrough = doc.querySelector('.study-view[open]')
    if (walkthrough) {
      return context(path, walkthrough.querySelector('.sketch') ? 'ideal_bag' : 'answer', 'walkthrough', doc)
    }
    if (doc.querySelector('#contact dialog[open], .wechat-dialog[open]')) return context(path, 'contact', 'section', doc)
    if (doc.querySelector('dialog[open]')) return false
  }

  function filmReel(screening) {
    return screening?.querySelector('[data-reel][aria-pressed="true"],span[data-reel]')?.dataset.reel
  }

  function observeYouTube(doc, event) {
    if (!event.isTrusted || event.origin !== 'https://www.youtube.com') return
    const screening = doc.querySelector('dialog.screening[open]')
    const frame = screening?.querySelector('.film-network iframe')
    if (!frame || event.source !== frame.contentWindow) return
    let message = event.data
    if (typeof message === 'string') {
      if (message.length > 24_000) return
      try { message = JSON.parse(message) } catch { return }
    }
    const {event: kind, info} = message || {}
    const now = performance.now()
    const previous = youtubePlayback.get(frame)
    const state = kind === 'onStateChange' ? info : kind === 'infoDelivery' ? info?.playerState : undefined
    if ([-1, 0, 1, 2, 3, 5].includes(state)) {
      youtubePlayback.set(frame, {state, at: now, position: previous?.position,
        played: state !== 0 && (state === 1 || previous?.played),
      })
      const reel = filmReel(screening)
      if (state === 1 && previous?.state !== 1) action(doc, 'film_play', reel, 'domie')
      if (state === 0 && previous?.played) action(doc, 'film_complete', reel, 'domie')
    }
    if (kind !== 'infoDelivery' || !Number.isFinite(info?.currentTime)) return
    const playback = youtubePlayback.get(frame)
    if (playback?.state !== 1 || playback.position === info.currentTime) return
    playback.position = info.currentTime
    playback.at = now
  }

  function homeSection() {
    const footer = document.querySelector('#contact')
    if (intersects(footer, document, .5)) return 'contact'
    const journey = document.querySelector('.journey')
    const screen = journey?.querySelector('.walk-screen')
    if (!screen) return null
    const stops = [
      ['domie', '#work', '.canopy'], ['gallery', '#projects', '.room'],
      ['experience', '#career', '.city-gallery'], ['photography', '#notes', '.coast'],
    ]
    const hero = screen.querySelector('.harbour')
    if (motion.matches) {
      if (intersects(hero, document, .5)) return 'home'
      return stops.find(([, , selector]) => intersects(screen.querySelector(selector), document, .5))?.[0]
    }
    const y = -journey.getBoundingClientRect().top
    if (y >= -4 && y <= 4) return 'home'
    const rest = screen.clientHeight * (screen.clientWidth / screen.clientHeight <= 1.15 ? .13 : .16)
    for (const [index, [name, id, selector]] of stops.entries()) {
      const marker = journey.querySelector(id)
      const panel = screen.querySelector(selector)
      if (!marker || !panel || panel.closest('[inert],[data-away]')) continue
      const start = marker.offsetTop
      const end = start + Number(marker.dataset.extra || 0) + rest + (index === 3 ? screen.clientHeight : screen.clientHeight * .08)
      // The arrival markers sit inside the stationary part of each camera leg.
      if (y >= start - 4 && y <= end + 2) return name
    }
  }

  function frameAtRest() {
    if (!home || !document.documentElement.hasAttribute('data-visit')) return null
    const host = document.querySelector('.project-visit[data-inside]:not([inert]):not([aria-busy="true"])')
    const frame = host?.querySelector('iframe:not([inert])')
    if (!frame || host.querySelector('[data-next-flight]')) return false
    try {
      const path = route(frame.contentWindow.location.pathname)
      const doc = frame.contentDocument
      if (path && path !== '/' && doc?.body?.classList.contains('in-gallery')) return {path, doc}
    } catch { /* Cross-origin or sandboxed frames are outside this view. */ }
    return false
  }

  function screenContext() {
    const frame = frameAtRest()
    if (frame === false) return null
    if (frame) return detailContext(frame.path, frame.doc)
    if (!home) {
      const path = route(location.pathname)
      return path ? detailContext(path, document) : null
    }
    const modal = overlay(document, '/')
    if (modal !== undefined) return modal
    const content = homeSection()
    if (!content) return null
    if (content === 'gallery') {
      const wall = document.querySelector('.room:not(.catalogue) .wall[data-centre] a')
      if (wall) {
        const slug = pages.get(route(wall.pathname))
        if (slug) return context('/', slug, 'exhibit', document)
      }
      if (!document.querySelector('.room.catalogue')) return null
    }
    return context('/', content, content === 'domie' ? 'exhibit' : 'section', document)
  }

  function detailContext(path, doc) {
    const content = pages.get(path)
    const modal = overlay(doc, path)
    if (modal !== undefined) return modal
    const footer = doc.querySelector('.interior-footer')
    if (intersects(footer, doc, .55)) return context(path, 'contact', 'section', doc)
    if (content === 'lyft') {
      const ride = doc.querySelector('.ride-viewport')
      const step = [...doc.querySelectorAll('.ride-rail button')].findIndex(button => button.getAttribute('aria-pressed') === 'true')
      const board = doc.querySelector('#pickup')
      if ((step >= 5 && intersects(ride, doc)) || intersects(board, doc, .58)) {
        return context(path, 'lyft_ar', 'detail', doc)
      }
    }
    return context(path, content, 'detail', doc)
  }

  function accounting(now, limit = now) {
    if (!active) return
    const {doc, path, content, view, detail} = active
    const video = view === 'film' && doc.querySelector('.screening[open] video')
    const remote = view === 'film' && doc.querySelector('dialog.screening[open] .film-network iframe')
    const playback = remote && youtubePlayback.get(remote)
    const media = (video && !video.paused && !video.ended && video.readyState >= 3) ||
      (playback?.state === 1 && now - playback.at <= 3000)
    const end = Math.min(limit, media ? now : lastActivity + idleMs)
    // A suspended tab or a blocked main thread cannot accrue a long interval.
    if (view !== 'film' || media) {
      active.total += Math.max(0, Math.min(end - lastSample, sampleMs * 2))
    }
    const seconds = Math.floor(active.total / 1000)
    for (const milestone of thresholds) {
      if (seconds < milestone || active.milestones.has(milestone)) continue
      active.milestones.add(milestone)
      emit(path, doc, 'dwell_milestone', {content, view, ...(detail ? {detail} : {}), seconds: milestone})
      saveVisit()
    }
    if (seconds - active.reported >= 30 || (!media && now >= lastActivity + idleMs)) flush()
  }

  function flush() {
    if (!active) return
    const {doc, path, content, view, detail} = active
    const seconds = Math.floor(active.total / 1000) - active.reported
    if (seconds >= 1) {
      active.reported += seconds
      emit(path, doc, 'foreground_dwell', {content, view, ...(detail ? {detail} : {}), seconds})
    }
    if (active.total > active.savedTotal) {
      active.savedTotal = active.total
      saveVisit()
    }
  }

  function clearActive() {
    flush()
    active = null
    candidateKey = undefined
  }

  function channel() {
    const hint = params.get('utm_source')?.toLowerCase()
    if (hint === 'linkedin') {
      const medium = params.get('utm_medium')?.toLowerCase()
      return medium === 'profile' || medium === 'post' ? 'linkedin_' + medium : 'linkedin'
    }
    if (['email', 'resume', 'other'].includes(hint)) return hint
    if (document.referrer) {
      try {
        const domain = new URL(document.referrer).hostname
        if (domain === 'linkedin.com' || domain.endsWith('.linkedin.com')) return 'linkedin'
        if (!hostnames.includes(domain)) return 'other'
      } catch { return 'other' }
    }
    return 'direct'
  }

  function settled(next) {
    if (!next || !sections.has(next.content) || !views.has(next.view)) return
    renewVisit()
    const {doc, path, content, view, detail} = next
    const key = [content, view, detail || ''].join('|')
    lastContext = next
    if (path !== lastPage) {
      lastPage = path
      emit(path, doc)
    }
    let record = records.get(key)
    if (!record) {
      record = {total: 0, reported: 0, milestones: new Set()}
      records.set(key, record)
      emit(path, doc, 'content_reached', {content, view, ...(detail ? {detail} : {})})
    }
    record.savedTotal = record.total
    Object.assign(record, next)
    active = record
    saveVisit()
  }

  function tick() {
    const now = performance.now()
    const foreground = running && document.visibilityState === 'visible' && document.hasFocus() && !excluded()
    const frame = foreground && frameAtRest()
    const nextDoc = frame ? frame.doc : document
    framePath = frame ? frame.path : undefined
    if (nextDoc !== activeDoc) bind(nextDoc)
    const next = foreground && screenContext()
    if (active && next?.key === active.key) accounting(now)
    else if (active) clearActive()
    if (next?.key !== candidateKey) {
      candidateKey = next?.key
      candidateSince = now
    } else if (!active && next && now - candidateSince >= settleMs) {
      settled(next)
    }
    lastSample = now
  }

  function suspend(event) {
    // Use the visibility event timestamp so hidden time cannot fill a sample.
    accounting(performance.now(), event.timeStamp)
    clearActive()
    lastSample = performance.now()
    clearInterval(timer)
    timer = undefined
  }

  function action(doc, name, detail, content, print) {
    if (!running || excluded() || !actionNames.has(name) || doc !== activeDoc ||
        document.visibilityState !== 'visible' || !document.hasFocus()) return
    const path = home ? framePath || '/' : route(location.pathname)
    if (!path || (home && document.documentElement.hasAttribute('data-visit') && !framePath)) return
    const view = screenContext() || lastContext
    const label = content || (view?.path === path ? view.content : pages.get(path))
    const data = {action: name, content: sections.has(label) ? label : pages.get(path)}
    if (extras.has(detail)) data.detail = detail
    if (prints.has(print)) data.print = print
    data.first = firstAction(data.content, name)
    emit(path, doc, 'portfolio_action', data)
  }

  function selectedExhibit(room) {
    const selected = room.querySelector('.wall .mount[tabindex="0"]')
    return selected?.closest('[data-object]')?.dataset.object
  }

  function watchGalleryChange(doc, room) {
    if (!room || room.matches('.catalogue') || room.querySelector('dialog[open]')) return
    const before = selectedExhibit(room)
    // Read the committed selection after the site's own event handler runs.
    setTimeout(() => {
      const after = selectedExhibit(room)
      if (before && after && before !== after) action(doc, 'exhibit_browse')
    }, 0)
  }

  function click(doc, event) {
    if (!event.isTrusted) return
    const element = event.target.closest?.('a, button, [role="button"], [data-print]')
    if (!element) return
    const matches = selector => !!element.closest(selector)
    const kind = name => action(doc, name)
    const href = element.tagName === 'A' ? new URL(element.href, location.href) : null
    const destination = href?.origin === location.origin ? route(href.pathname) : null
    if (matches('.languages,[data-language]')) {
      // React and the static shell update the document language after capture.
      const old = doc.documentElement.lang
      setTimeout(() => { if (doc.documentElement.lang !== old) kind('language_change') }, 0)
    } else if (matches('[data-cv-link]')) kind('resume_download')
    else if (matches('.case-next') && destination) {
      action(doc, 'next_project', undefined, destination === '/' && href.hash === '#career' ? 'experience' : pages.get(destination))
    }
    else if (destination === '/experience.html') kind('resume_open')
    else if (href?.protocol === 'mailto:') kind('email_open')
    else if (href?.hostname === 'www.linkedin.com' && href.pathname === '/in/jingshan-shi/') kind('linkedin_open')
    else if (matches('#contact .contacts button,[data-wechat-open]')) kind('wechat_open')
    else if (matches('[data-wechat-download]')) kind('wechat_download')
    else if (matches('button[data-reel]')) action(doc, 'film_switch', element.dataset.reel, 'domie')
    else if (matches('[data-film],.canopy-film button,.ride-film')) {
      const clip = element.dataset.film || (matches('.ride-film') ? 'lyft' :
        element === doc.querySelector('.canopy-film button:nth-child(2)') ? 'cad' : 'design')
      action(doc, 'film_open', clip, clip === 'lyft' ? 'lyft' : 'domie')
    } else if (matches('.film-source')) action(doc, 'film_source', filmReel(element.closest('.screening')))
    else if (matches('.room .inspect')) kind('walkthrough_open')
    else if (matches('.ride-view')) kind('ar_view')
    else if (matches('a[data-print],[data-gallery-photo],.cover-zoom,.photo-series a')) {
      const print = element.closest('[data-print],[data-gallery-photo]')?.dataset.print ||
        element.closest('[data-gallery-photo]')?.dataset.galleryPhoto ||
        (href?.origin === location.origin && href.pathname === '/photography.html' ? href.searchParams.get('print') : null)
      action(doc, 'photo_open', undefined, 'photography', print)
    }
    else if (matches('a[data-room-stop],a[data-direction],[data-skip],[data-gallery-filter],[data-gallery-previous],[data-gallery-next],.coast .choices button')) kind('photo_browse')
    else if (matches('[data-zoom-print]')) kind('photo_zoom')
    else if (matches('[data-play-prints],button[data-screening]')) kind('photo_slideshow')
    else if (matches('.layer-index button,.deck-keys button,.path-key button,[data-layer],.tour-home')) {
      const index = [...element.parentElement.children].indexOf(element)
      const layer = matches('.tour-home') ? 'overview' : matches('.path-key') ? index + 1 :
        element.dataset.layer ? Number(element.dataset.layer) : 4 - index
      if (!excluded() && (layer === 'overview' || [1, 2, 3, 4].includes(layer))) {
        emit('/experience-cmi.html', doc, 'idc_layer_select', {layer, first: firstAction('idc', 'idc_layer_select')})
      }
    }
    else if (matches('.answer-switches button,.answer-touch button,.dining-room button,.sketch .choices button,.folio-step,.ride-rail button,.ride-dots button')) kind('demo_choose')
    else if (matches('.answer-playback button,.folio-play,.ride-play')) kind('demo_play')
    else if (matches('.canopy .operating button,.case-folding button')) kind('model_fold')
    else if (matches('.canopy .turn button,.bag-reset,.reset-orbit')) kind('model_rotate')
    else if (matches('.canopy .choices button,.bag-marks button,.folio-location button')) kind('model_adjust')
    else if (matches('.room-top button')) kind('exhibit_browse')
    else if (matches('.room-caption > button')) watchGalleryChange(doc, element.closest('.room'))
    else if (destination && destination !== '/') {
      if (matches('.wall:not([data-centre]) .mount')) watchGalleryChange(doc, element.closest('.room'))
      else if (destination !== (framePath || (home ? '/' : route(location.pathname)))) {
        action(doc, 'detail_open', undefined, pages.get(destination))
      }
    }
  }

  const gestureSurfaces = '.orbit,.room-space,.layer-canvas,.ride-viewport canvas,.folio-art canvas'
  function bind(doc) {
    attached.abort()
    attached = new AbortController()
    activeDoc = doc
    drag = null
    const signal = attached.signal
    const on = (name, handler) => doc.addEventListener(name, handler, {capture: true, passive: true, signal})
    function activity(event) {
      if (!event.isTrusted) return
      renewVisit()
      lastActivity = performance.now()
    }
    for (const name of ['wheel', 'keydown', 'pointerdown', 'touchstart', 'click']) on(name, activity)
    on('click', event => click(doc, event))
    on('change', event => {
      if (!event.isTrusted) return
      if (event.target.matches?.('.canopy .operating input,.case-folding input')) action(doc, 'model_fold')
      else if (event.target.matches?.('#map-zip,.light-control input')) action(doc, 'model_adjust')
    })
    on('pointerdown', event => {
      const target = event.target.closest?.(gestureSurfaces)
      if (target && event.isTrusted && event.button === 0 && event.isPrimary) {
        drag = {target, id: event.pointerId, x: event.clientX, y: event.clientY}
      }
    })
    on('pointermove', event => {
      if (!event.isTrusted || drag?.id !== event.pointerId) return
      activity(event)
      if (drag.target.matches('.room-space')) {
        const dx = Math.abs(event.clientX - drag.x)
        const dy = Math.abs(event.clientY - drag.y)
        if (!drag.axis && Math.max(dx, dy) >= 8) drag.axis = dx > dy * 1.25 ? 'x' : 'y'
        return
      }
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 12) return
      action(doc, drag.target.matches('.orbit') ? 'model_rotate' : 'model_drag')
      drag = null
    })
    on('pointerup', event => {
      if (event.isTrusted && drag?.id === event.pointerId && drag.axis === 'x' && Math.abs(event.clientX - drag.x) >= 28) {
        watchGalleryChange(doc, drag.target.closest('.room'))
      }
      drag = null
    })
    on('pointercancel', () => { drag = null })
    on('keydown', event => {
      if (!event.isTrusted || event.repeat) return
      const room = event.target.closest?.('.room')
      if (room && ['ArrowLeft', 'ArrowRight'].includes(event.key)) watchGalleryChange(doc, room)
      else if (event.target.matches?.(gestureSurfaces) && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        action(doc, 'model_rotate')
      }
    })
    for (const [event, name] of [['playing', 'film_play'], ['ended', 'film_complete']]) {
      on(event, e => {
        const screening = e.target.closest?.('.screening[open]')
        if (!screening || e.target.tagName !== 'VIDEO') return
        const reel = filmReel(screening)
        action(doc, name, reel, screening.matches('.street-film') ? 'lyft' : 'domie')
      })
    }
    on('portfolio:idc', event => {
      if (doc.body.dataset.city !== 'cmi' || document.visibilityState !== 'visible' ||
          !document.hasFocus()) return
      const {kind, mode, step, outcome} = event.detail || {}
      if (!demoModes.has(mode) || !['start', 'step', 'complete'].includes(kind)) return
      const data = {mode}
      if (kind === 'step') {
        if (!Number.isInteger(step) || step < 1 || step > 6) return
        data.step = step
      } else if (kind === 'complete') {
        if (!outcomes.has(outcome)) return
        data.outcome = outcome
      }
      emit('/experience-cmi.html', doc, 'idc_demo_' + kind, data)
    })
    doc.defaultView.addEventListener('message', event => observeYouTube(doc, event), {signal})
  }

  function watch() {
    if (timer || !visible() || !document.hasFocus() || excluded()) return
    lastSample = performance.now()
    timer = setInterval(tick, sampleMs)
    tick()
  }

  function visible() {
    return running && !document.prerendering && document.visibilityState === 'visible'
  }

  function recordEntry() {
    lastPage = topPath
    const entry = {path: topPath, at: Date.now()}
    if (!visit.arrived) {
      entry.channel = visit.channel
      entry.pageLanguage = pageLanguage(document)
      visit.arrived = true
    }
    queueEntry(entry)
    saveVisit()
  }

  function observeEntry() {
    if (excluded()) {
      discardOptOut()
      return
    }
    if (!topPath || !visible()) return
    if (!entered) {
      entered = true
      restoreVisit()
      recordEntry()
    } else {
      renewVisit()
      if (!visit.arrived) recordEntry()
    }
    loadTracker()
    flushPending()
  }

  function start() {
    if (document.prerendering || excluded()) return
    bind(document)
    observeEntry()
    watch()
  }

  document.addEventListener('visibilitychange', event => {
    if (document.hidden) suspend(event)
    else { lastActivity = performance.now(); observeEntry(); watch() }
  })
  window.addEventListener('blur', event => {
    if (!document.hasFocus()) suspend(event)
  })
  window.addEventListener('focus', () => {
    if (performance.now() - lastActivity > idleMs) lastActivity = performance.now()
    observeEntry()
    watch()
  })
  window.addEventListener('pagehide', event => { running = false; suspend(event) })
  window.addEventListener('pageshow', event => {
    running = true
    lastActivity = performance.now()
    if (event.persisted && entered && !excluded()) restoreVisit()
    observeEntry()
    watch()
  })
  window.addEventListener('storage', event => {
    if (event.key === optOutKey && excluded()) discardOptOut()
  })
  if (document.prerendering) document.addEventListener('prerenderingchange', start, {once: true})
  else start()
})()
