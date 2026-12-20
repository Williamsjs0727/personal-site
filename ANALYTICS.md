# Portfolio analytics

The static build reads `umami-site.json`. Leave `websiteId` empty to omit the analytics script and all analytics tags. To enable an authorized build, set it to the public Website ID from the site's Umami Cloud settings and run `node scripts/build-static.mjs`. The Website ID belongs in the published tracker tag. Account keys, login credentials and API tokens are unnecessary.

The coordinator runs on top-level HTTPS documents at `jingshan-shi.com` and `www.jingshan-shi.com`. A same-origin case opened inside the home gallery is tracked by the top-level document after its camera settles. Reloaded standalone cases use the same stable path as an embedded visit. The old Lyft AR redirect sends no pageview of its own.

Add `?analytics=off` to a production URL to opt out on that origin. The setting persists in local storage under `umami.disabled`. To reverse the opt-out, remove that key from the site's local storage. The coordinator also honors browser Do Not Track and Global Privacy Control and excludes preview hosts, automated browser sessions, and requests with `preview`, `test`, `qa`, `analytics_test` or `analytics-test` query keys.

## Event map

| Umami record | Fields | Interpretation |
| --- | --- | --- |
| Pageview | Canonical site-relative path, host, browser language group | A canonical top-level document counts on first visibility. The home scroll shares `/`. A settled inline detail uses its own canonical path, and a settled return to the home counts again. URLs omit query and hash. |
| `portfolio_arrival` | `channel`, `page_language` | One on the first visible top-level page in an anonymous tab visit. The entry channel stays with subsequent events in the same visit. Use `utm_source=linkedin&utm_medium=profile` for a LinkedIn profile and `utm_source=linkedin&utm_medium=post` for a post. Untagged LinkedIn referrals use the broader LinkedIn channel. Other fixed channels are direct, email, résumé and other. |
| `content_reached` | `content`, `view`, `page_language`, film `detail` where present | Once per content and view in a tab visit after one continuous second in the settled foreground. A booth and its detail remain distinct views. |
| `foreground_dwell` | Same content fields and `seconds` | Incremental complete seconds. Sum for accumulated dwell. Flushes every 30 seconds of new dwell and on inactivity, exit, blur, page hide or tab hide when delivery remains available. |
| `dwell_milestone` | Same content fields and `seconds` | Once at each 10, 30 and 60 seconds of cumulative foreground dwell for that view in a tab visit. |
| `portfolio_action` | `action`, `content`, `first`, `page_language`, fixed film or print code when available | Deliberate clicks and gestures for detail entry, next project, gallery browsing, model fold and rotation, film and demo controls, Lyft AR, photos and contact links. A distinct action type for a given content records `first=true` the first time within the visit. |
| `idc_layer_select` | `layer`, `first`, `page_language` | Explicit controls for layers 1–4 and the overview. |
| `idc_demo_start`, `idc_demo_step`, `idc_demo_complete` | `mode`, optional `step` or `outcome`, `page_language` | Manual includes discrete step selection and timeline drag. Scroll follows the immersive scroll camera. Autoplay follows the player clock. |

Content includes the portrait home, Domie, gallery catalogue, Answer, ideal bag, ENNO, Lyft, Lyft AR, NYC, experience, IDC, photography and contact. Views distinguish home sections, exhibition booths, case details, walkthroughs, photograph viewers and film screens. Umami's browser language stays separate from the page language. The browser language group is `en`, `zh` or `other`. Print codes are limited to the 18 published prints. The fixed film codes are `design`, `cad` and `lyft`.

Dwell starts after a full second in a stable visible, focused view. Activity is available for 60 seconds after the last deliberate input. A playing local film can keep its own dwell active. Embedded Domie design and CAD playback use state signals from the current YouTube player window. If the browser or player blocks those signals, the film opening and source click remain observable. Playback accrues only while the latest playing signal or advancing position is fresh. Paused, buffered, silent and background playback contribute no measured time. Samples cap time gaps caused by a suspended or blocked browser, so dwell is a conservative estimate.

A tab visit keeps a bounded set of allowlisted contents, actions, elapsed times and the entry channel in the site's session storage. It expires after 30 minutes without measured activity. When the tracker is delayed, a queue carries up to 40 canonical pageviews, each for up to five minutes, to a subsequent page in the same tab and origin. The first record also stores the fixed arrival channel and page language. A full queue retains that first record while it is current and keeps the most recent pageviews. Dispatch consumes the queue and opting out clears it. Session storage contains no visit ID, full URL or private query values. Reloads and same-tab opens on the same origin resume that visit. If session storage is unavailable, the document keeps its own counters. Different tabs and origins have separate storage and may yield separate visits.

Manual completion requires all six distinct steps and the final step. Scroll completion also requires reaching the final frame. Autoplay completion means the autoplay clock reached the end, including a playback started from a later manually selected point. Keep the mode and outcome dimensions when comparing completion.

The tracker uses the official Umami Cloud script with its automatic tracking, error collection and performance collection disabled. An explicit send filter accepts only the site's manually constructed payloads. The portfolio sends no full referrers, private query values, screen dimensions, control values, personal identifiers or replay data. Umami still processes transport-level data as described by its service. This integration makes no attempt to connect a visit to a particular LinkedIn profile.

## Local verification

Run the real-browser harness with an installed Playwright module and a locally saved official tracker. It builds in a temporary directory with a synthetic ID and intercepts every origin. The third optional argument is an installed Chromium headless shell path for a restricted host that supports single-process mode.

```sh
node tests/analytics-browser.mjs /path/to/playwright/index.mjs /path/to/official-cloud-script.js
```

For reporting, group `content_reached`, `foreground_dwell` and `dwell_milestone` by `content` and `view`, and preserve separate mode groups for the IDC steps. Use `first=true` for visit-level interaction rates and pageviews for path totals. Treat reach counts as tab-visit estimates and dwell as measured foreground seconds, with variation when browser storage or transport is blocked. Pages left before the tracker loads can be counted if an eligible page subsequently opens in the same tab and the tracker can dispatch the queue. With session storage unavailable, pending pageviews are limited to the current document.
