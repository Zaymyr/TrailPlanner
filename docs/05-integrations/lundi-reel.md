---
title: « La course du lundi » Reel
scope: integration
last_verified: 2026-12-06
# Self-hosted fonts (2026-12-13): Bricolage Grotesque and JetBrains Mono now come from `apps/web/fonts/brand-fonts.ts` (`next/font/local`, variable woff2 committed in the repo) instead of `next/font/google`; same CSS variables, no visual change, the build no longer downloads from Google Fonts.
ai_priority: medium
related_files:
  - apps/web/lib/lundi-reel/lundi-snapshot.ts
  - apps/web/lib/lundi-reel/lundi-timeline.ts
  - apps/web/lib/lundi-reel/lundi-facts.ts
  - apps/web/lib/lundi-reel/lundi-content.ts
  - apps/web/lib/lundi-reel/lundi-data.ts
  - apps/web/lib/lundi-reel/lundi-writer.ts
  - apps/web/lib/lundi-reel/lundi-reel.test.ts
  - apps/web/lib/lundi-reel/lundi-planner.ts
  - apps/web/lib/lundi-reel/lundi-automation.ts
  - apps/web/lib/lundi-reel/lundi-generation.ts
  - apps/web/lib/lundi-reel/lundi-automation.test.ts
  - apps/web/app/api/cron/lundi-reel-automation/route.ts
  - apps/web/app/api/admin/lundi-reel/automation/route.ts
  - apps/web/app/api/admin/lundi-reel/automation/items/[id]/route.ts
  - apps/web/app/admin/publications/LundiAutomationSection.tsx
  - supabase/migrations/20261206210000_add_lundi_reel_automation.sql
  - supabase/migrations/20261206210100_schedule_lundi_reel_automation_cron.sql
  - supabase/tests/lundi_reel_checks.sql
  - apps/web/app/api/admin/lundi-reel/races/route.ts
  - apps/web/app/api/admin/lundi-reel/prepare/route.ts
  - apps/web/app/api/admin/lundi-reel/research/route.ts
  - apps/web/app/api/admin/lundi-reel/text/route.ts
  - apps/web/app/admin/content/course-du-lundi/page.tsx
  - apps/web/app/admin/course-du-lundi/LundiReelStudio.tsx
  - apps/web/app/admin/course-du-lundi/LundiPreview.tsx
  - apps/web/app/admin/course-du-lundi/LundiReelStage.tsx
  - apps/web/app/admin/course-du-lundi/LundiReelFrame.tsx
  - apps/web/app/admin/course-du-lundi/lundi-fonts.ts
  - apps/web/app/admin/course-du-lundi/lundi-studio-api.ts
  - apps/web/app/render/video/[id]/RenderLundiReel.tsx
related_tables:
  - video_render_jobs
  - social_posts
  - races
  - race_events
  - video_voices
  - lundi_reel_items
  - reel_automation_settings
---

# « La course du lundi » Reel

## Purpose

A short Instagram reel (about 30 s, 1080 × 1920) that presents one race in a few chapters: where and when, the forecast, the elevation, the terrain, the estimated time. It is made **without a GPX**, from the race record, so any dated format with a distance can have one. It is made two ways: by hand in the studio (`/admin/content/course-du-lundi`: an admin picks the race, reviews the text and launches the render), and by itself every Monday once the series is turned on (« Planning » below), which leaves a draft to review unless the series' own publication switch is on. Decisions: `docs/context/DECISIONS.md` (the two entries of 2026-12-06).

## Key Concepts

- **Chapters** (`lundi-snapshot.ts`): `hook` (the bib of the week whose name line rolls and settles), `where`, `weather`, `elevation`, `terrain`, `time`, `finish`. `hook`, `where` and `finish` are always there; the others only when their data exists (below). The composition is a `LundiSnapshot` (`kind: "lundi"`, `version: 1`): chapters with their on-screen labels and voice line, plus the voice clips.
- **Bottom track**: a flat trail with one aid-station post per middle chapter and the finish flag for the end card. The amber dot **never stops**: it leaves a post when its chapter starts and reaches the next one exactly when that chapter ends (`runnerX`, linear over each chapter), so the track is a continuous progress bar of the reel. It is deliberately **not** an elevation profile (house rule of the carousels: never a fake profile). Only the chapter being told shows its name, on the post the runner has just left. Both ends are marked and named too: a start flag (« DÉPART », from the first frame and through the hook) and the finish flag (« ARRIVÉE », on the end card); without the start the bar read as beginning nowhere (founder feedback).
- **A video, not a deck** (founder feedback of 2026-12-06 on the first version, which read as successive slides): a chapter pans in from the right over 560 ms while the previous one, drawn as on its last frame (`getLundiSettledState`), leaves to the left; the background cross-fades during that move. Under the chapters the scenery moves for the whole reel at constant speeds: two rows of hills at different speeds behind the posts, three contour lines above the track, the pulsing halo of the runner, the waving flag. Inside a chapter something always moves too: the column drifts slowly, the bib sways, the sun climbs and a cloud crosses, the gauge markers run to their level, the time marker swings between its two ends.
- **Text budget on screen**: per chapter, one figure or word in large type and at most one support line; everything else is said by the voice. Blocks slide in from the right one after the other with a slight overshoot (`getLundiReveal`, `easeOutBack`; the words of a title are staggered), figures count up (`countUpLundiLabel`).
- **Pure function of time**: `LundiReelFrame` computes every style from `timeMs` (no CSS transition or animation), so the studio preview and the frame-by-frame export draw the same picture.
- **Uneven chapters on purpose**: the chapters do not all weigh the same. The terrain chapter is the longest (difficulty, then up to three details placed along its length with `getLundiRevealAt`, 22 words of voice, 6 s at least); the others stay at one figure and a few seconds (founder feedback: every chapter lasted the same, and the terrain deserved more).
- **First frame = cover**: Instagram takes the first frame as the cover (no `cover_url` is sent), so at 0 ms the bib is already in place with its number and the race name; the name line then rolls through the neighbours and settles on the race again.

## Where each chapter comes from (as implemented)

| Chapter | Source | Left out when |
| --- | --- | --- |
| `hook` | ISO week of the race day (`isoWeekNumber`), short event name (`getReelShortName`), two other real catalogue events raced within 21 days (French first, then the longest format: `loadLundiGhostNames`) | never |
| `where` | `races.distance_km` (whole km from 10 km), format date, city, else department, else country (`race_events`) | never (a format without a distance or a date cannot be prepared: 422) |
| `weather` | `buildCourseWeather` (the public MET Norway service): temperature of the start hour at the start point, verdict from `courseWeatherHourAlerts` only (« Pluie et vent fort. », else « Temps calme. »), MET attribution on screen | no forecast (race more than 9 days away, no GPX nor `start_lat`/`start_lng`, race hidden from runners) or no temperature for that hour |
| `elevation` | `races.elevation_gain_m`, D+ per km, gauge level with thresholds 20 / 35 / 50 m per km (`LUNDI_ELEVATION_THRESHOLDS`: roulant, vallonné, raide, très raide) | D+ unknown |
| `terrain` | **Difficulty** from the catalogue: km-effort = distance + D+ / 100 (`getLundiEffortKm`), a 4-level gauge with thresholds 30 / 65 / 110 km-effort (`LUNDI_DIFFICULTY_THRESHOLDS`: accessible, soutenu, exigeant, très exigeant) and the label « EXIGEANT · 94 KM-EFFORT ». **Words and details** from the web research (below) or typed by the admin: a title of two or three words and up to three short details on small plates (a place, the kind of paths, how technical). Without research words the difficulty level is the title | D+ unknown **and** no words nor details |
| `time` | the three reference levels of the public course page (`REFERENCE_FLAT_PACES` through `estimateCourseTime`, rounded with `roundObjectiveHours` like the carousels; since 2026-12-27 the engine counts a descent equal to the D+, so the three times are longer than before): shown as a vertical gauge from the fastest to the slowest: the marker and its plate swing between the two ends for 2.6 s (the figure runs with them) and come to rest on the middle one, then the invitation line comes in (« TON TEMPS À TOI : DANS L’APPLI », `LUNDI_TIME_INVITE`, editable): the reel gives a range, the runner's own time is in the app | D+ unknown (a flat-course time would be wrong for a hilly race) |
| `finish` | fixed end card: « Ton plan est prêt. », « Dans l’appli Pace Yourself », `pace-yourself.com` | never |

There is no finisher result in the database: the time is an estimate, never called an average.

## Text and research (`lundi-writer.ts`)

Same model, server-side fallback and structured output as `lib/reel-writer.ts` (`ANTHROPIC_API_KEY`).

1. **Research** (`POST /api/admin/lundi-reel/research`): one Claude call with the Anthropic web search server tool (`web_search_20260209`, 4 searches at most, a paused turn is resumed), asked for qualitative terrain and scenery only, the official site first (`race_events.website_url`, else `races.external_site_url`). A second structured call distils the notes into `hero`, up to 3 `details` (24 characters each, upper case) and up to 4 `facts`. Anything with a digit in it is dropped (`isFigureFree`). The pages the search returned are listed for the admin, official site first.
2. **Text** (`POST /api/admin/lundi-reel/text`): one structured call writes a voice line per chapter (word budgets in `LUNDI_VOICE_MAX_WORDS`), the Instagram caption, hashtags and cover text. `checkLundiText` then looks for a missing or too long line, a hook that does not open with « La course du lundi. », any number absent from the catalogue figures (`findUnprovidedNumbers` against `collectLundiAllowedNumbers`), a caption that rereads the voice, emojis and hashtags; one low-effort revision, the remaining problems shown as warnings.

**Numbers never come from the web.** The first live test (EcoTrail Paris 80 km) returned sites that disagreed on the nature share, the D+ and the start place; every figure on screen and in the text is therefore the catalogue's or the app's estimate.

## Voice, timeline and render

- **Voice**: the studio calls the existing `POST /api/admin/video-generator/voice` (ElevenLabs v3, expressiveness 0.9) with one item per chapter and a random active voice of the shared pool (`pickPoolVoice`, `video_voices`).
- **Timeline** (`buildLundiTimeline`): a chapter lasts `350 ms + clip duration + 450 ms` (the end card holds 2 s after the last word), never less than 3 s (6 s for the terrain, 4.5 s for the time, whose gauge needs its swing); before the voice exists the duration is the reading-speed estimate. A clip whose text no longer matches its line is ignored. Subtitles are the reels' groups of 2 to 5 words (`buildSubtitleGroups`) at 86 % of the height.
- **Render**: the studio uses the 3D reels' background render routes unchanged (`POST /api/admin/video-generator/render-jobs` with `content` and `autoDraft: true`, PUT of the composition to `jobs/<id>/input.json`, `POST …/start`). The Cloud Run job opens the same `/render/video/<id>` page; `RenderVideoClient` reads the composition's `kind` before parsing and mounts `RenderLundiReel` for `"lundi"` (a composition without `kind` is a 3D reel, as before). `exportLundiReel` drives the shared `exportVideo` with a driver that has no map canvas: each frame is the DOM frame rasterised by `html-to-image`, laid out at 540 × 960 and captured at 1080 × 1920. No worker, token, bucket or schema change.
- **Draft**: `assembleLundiReelContent` stores the text in the reel content shape (`script_segments` ids `lundi-<chapter>`), so the automatic Instagram draft is pre-filled by `createAutoDraftForRenderJob` like a one-click reel. It is a draft: an admin publishes or schedules it.

Measured on 2026-12-06 (local Chrome, EcoTrail Paris 80 km, real research, text and voice): research 15 s, text 14 s, voice 6 s, a 31.6 s reel exported in 72 s (about 76 ms per frame), 10 MB. The first version, with still chapters, took 43 s and 3 MB: constant motion costs encoding time and bitrate.

## Admin screen

`/admin/content/course-du-lundi` (`LundiReelStudio`, sidebar entry « La course du lundi » in Contenus), routes gated by `authorizeVideoAdmin`:

- `GET /api/admin/lundi-reel/races?q=`: upcoming live formats whose name or event name contains the query, dated by `races.race_date`, else by the start of their edition (30 at most, soonest first).
- `POST /api/admin/lundi-reel/prepare` `{ raceId }`: the race facts, the chapters the catalogue allows and the reasons a chapter is missing.
- « Tout préparer » chains research (when the reel has no terrain yet), text and voice; each step also has its own button. Every on-screen label and voice line is editable; optional chapters can be removed, the terrain added by hand.
- The preview plays the real frame with the voice at its cues; « Lancer le rendu » is enabled once every chapter has a voice clip matching its line and a caption exists.

## Planning (one reel every Monday)

Since 2026-12-06 the series is planned next to the automatic reels and carousels: one slot per Monday in [`lundi_reel_items`](../02-database/tables/lundi-reel-items.md), published at the automation `publish_time` (18:00 Paris). The code mirrors the automatic carousels (`lundi-planner.ts` pure planner, `lundi-automation.ts` repository, plan diff and executor, `lundi-generation.ts` server steps). Off by default.

**Switches** (columns of [`reel_automation_settings`](../02-database/tables/reel-automation-settings.md), « Automatisations » page):

| Switch | Effect |
| --- | --- |
| `lundi_reel_enabled` (« Un reel chaque lundi ») | The Mondays of the next 21 days are planned and the Monday is reserved: the 3D reels avoid it (`plannerOptionsFrom`). Nothing is generated unless `generation_enabled` is on too. |
| `lundi_reel_auto_publish` (« Publier le lundi sans relecture », behind a confirmation dialog) | Off: a finished reel stays a draft to review, **even when `auto_publish_enabled` is on**, because its terrain words come from a web research. On, together with `generation_enabled` and `auto_publish_enabled`: the draft is scheduled on its Monday at `publish_time` through `scheduleSocialPostDraft`. Needs the series on (check constraint and API). |

**Race of a Monday** (`pickLundiRace`, as implemented):

1. Candidates: live formats with a distance **and a D+** (without it the elevation, time and difficulty chapters are missing), not a relay, a team format or a walk (name pattern of the carousels), dated by `races.race_date`, else the start of their edition, else the event date.
2. The week of the slot first (Monday to Sunday: its forecast exists when the reel is generated), then the following weeks one at a time, up to `LUNDI_LOOKAHEAD_WEEKS` (6) weeks, so a quiet week still gets its reel (then without the weather chapter).
3. Inside a week, the events are ordered like « La semaine qui vient »: France first, then the event with the most candidate formats that week, then the longest format, then the event id. The event is told through its longest format.
4. Never the same edition twice (`getEditionKey`, the key of the reels): an edition used by another slot in flight or done, or by a race that already has a non-failed render of the series in the last 180 days (studio renders included), is left out.

There is no « known race » signal in the catalogue (favourites and user plans are too sparse: about one upcoming event in ten has any), so this order is a proxy and the admin has the last word: **« Changer de course »** on a slot (Reels tab) searches the upcoming formats and pins the chosen one (`pinned`). A pinned slot keeps its race at every refresh, is generated even inside the lead time and skips the duplicate guard; « Choix automatique » hands it back to the planner. « Exclure » skips the Monday, « Rétablir » plans it again.

**A slot is skipped** when it is closer than `lead_days` (`too_late`, unless pinned), when another publication takes the day (`occupied`: a 3D reel item already generating, rendering, drafted or scheduled, or a post scheduled by hand) or when no race fits (`no_candidate`). Planned slots and those three skips are recomputed at every tick; everything else is kept, like the carousels.

**Executor** (`POST /api/cron/lundi-reel-automation`, pg_cron job `lundi-reel-automation` hourly at :32, `CRON_SECRET`, also in « Lancer une tâche » of the system page). A tick recomputes the Mondays, follows the renders in flight and, with `generation_enabled` and the series on, runs one step of the due slot (`planned_publish_date` − `lead_days` ≤ today) under a 10-minute lease, 3 attempts per step:

1. `content` (`runLundiContentStep`): the race facts, the two neighbour names, the forecast when there is one, the web research (a failed research only means no terrain words) and the text. A text that still breaks a rule after its revision (a figure that is not on screen, a missing line) is **not** kept: the step is retried, then the slot fails and the reel is made by hand in the studio. A race before its Monday, or without a distance or a date, skips the slot (`ineligible`).
2. `render` (`runLundiRenderStep`): a random active pool voice says every chapter (`LUNDI_VOICE_OPTIONS`, the studio's), the composition passes `getLundiRenderProblems`, then `launchSnapshotRender` creates the job (`auto_draft`, owner = the admin who last changed a switch), uploads the composition and starts Cloud Run. The audio only lives in the uploaded composition, never in `work`.

A finished render becomes `drafted` with its automatic draft, then `scheduled` only when the series publishes by itself.

**Not a 3D reel.** The stored reel text carries `series: "lundi"` (`reelContentSchema`, written by `assembleLundiReelContent`, copied into `video_render_jobs.content` and `social_posts.content`). `loadPlannerCatalog` and `loadRaceReels` read it (`series:content->>series`) and leave such rows out: a « course du lundi » never counts as the 3D reel of its race, and a 3D reel never blocks a Monday. No column was added to the two tables, so a deployment ahead of its migration reads them unchanged.

**Caps of the 3D reels.** The series only takes the Monday away from the 3D reels. Its slots are not passed to the reel planner as occupied days, and the post of a slot, once scheduled, is set aside like the reel items' own posts (`PlannerCatalog.lundiPostIds`, read from `lundi_reel_items.social_post_id`): otherwise it would be read as a post scheduled by hand, take one of the `max_per_week` places and move a 3D reel the day the Monday draft is scheduled. A « course du lundi » scheduled by hand from the studio is a post scheduled by hand like any other and takes its day.

**Seen in the console.** The overview (`admin-overview-server.ts`) lists the Mondays of the next 7 days with the planned reels and counts a failed Monday still to come in the automation health line. In the Reels tab a failed Monday still to come stays on the list (it has no reel yet): « Changer de course » plans it again, even inside the lead time.

**Admin** (routes gated by `authorizeVideoAdmin`, writes in the audit journal): `GET /api/admin/lundi-reel/automation` (switches and slots), `PATCH` (switches; a change recomputes the Mondays at once), `POST { action: "refresh" }`, `PATCH /api/admin/lundi-reel/automation/items/<id>` (`exclude`, `include`, `pin` with `raceId`, `unpin`). The slots are listed in the Reels tab of Publications (`LundiPlanList`), on the calendar with the planned reels, and their render is linked to its slot in the render queue.

**Deployment order.** The settings row is read whole (`select=*`) and the slot list treats a missing table as empty, so a Preview running on the live database before the migration shows the series off instead of failing the Publications pages; turning the switch on there returns an error until the migration is applied.

## Gotchas

- The render job carries the race id, but its stored reel text is marked `series: "lundi"`, so the reel planner does not count it as the 3D reel of the race (see « Planning »). A render launched before 2026-12-06 has no marker and still counts until it is 180 days old. The render queue labels a studio render « Reel manuel » and an automatic one « Reel automatique » with a link to its Monday; the studio race picker of the 3D reels still counts both as a video of the race.
- The weather chapter needs a forecast, so it only appears for a race at most 9 days away that has a GPX or start coordinates; the catalogue city is not geocoded (it can be far from the real start on a point-to-point race).
- The terrain words come from the web, so they are untrusted text: they are capped in length, refused when they hold a digit, shown to the admin with the pages the search returned, and reviewed before rendering. Nothing of this series is published without an admin action, unless the series' own publication switch is turned on (off by default, see « Planning »).
- The difficulty thresholds (30 / 65 / 110 km-effort) and the elevation ones (20 / 35 / 50 m per km) are first values chosen while building, not validated on a set of races: a detail from the web (« PLUTÔT ROULANT ») can sit next to a catalogue level (« EXIGEANT ») because one speaks of the ground and the other of the length and the climb.
- The bib's four pin holes stay clear of the name window (the window ends above the bottom pins and inside them): a pin over its corner read as a part of the window.
- The hook's bib number is the ISO week of the race day in the studio (editable there), and the ISO week of the publication Monday for an automatic slot (`runLundiContentStep`): in a quiet month two Mondays can tell races of the same later week, and they must not share a number.
- Fonts: the frame reads `--font-bricolage` and `--font-jetbrains` (set by `lundi-fonts.ts` from `renderSansFont` / `renderMonoFont` of `apps/web/fonts/brand-fonts.ts`, `next/font/local` with files committed in the repo since 2026-12-13, same origin so the capture can embed them) with a named fallback, because an unresolved `var()` would drop the whole `font-family` to a serif. Images drawn in the frame need an explicit size: `html-to-image` copies computed styles, and an image not loaded yet computes to a zero width.
- Not built: Facebook publication, a list of « known » races (the admin corrects the automatic pick with « Changer de course »), a random draw (the roller is staging).
- Verified on 2026-12-06: the planner against the live catalogue (read only), then the real server steps on three races without writing anything (content step in 35 to 41 s each with no leftover problem; voice and composition checks on one, a 41 s reel). Not verified: a whole automatic Monday through the cron, the table and Cloud Run, and the two migrations on a database.
- Most upcoming formats have neither a GPX nor start coordinates (the weather service does not fall back to the event's own coordinates), so most automatic Mondays have no weather chapter, even for a race of the same week.

## Related Docs

- [Google Cloud Background Reel Render](google-cloud-video-render.md)
- [Instagram Reels Publishing](instagram-publishing.md)
- [Automatic Reel Pipeline](reel-automation.md)
- [Automatic Instagram Carousels](instagram-carousels.md)
- [MET Norway Course Weather](met-norway-weather.md)
- [video_render_jobs](../02-database/tables/video-render-jobs.md)
- [lundi_reel_items](../02-database/tables/lundi-reel-items.md)
- [reel_automation_settings](../02-database/tables/reel-automation-settings.md)
