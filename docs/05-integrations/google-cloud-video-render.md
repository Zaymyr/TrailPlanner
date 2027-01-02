---
title: Google Cloud Background Reel Render
scope: integration
last_verified: 2026-12-06
# Self-hosted fonts (2026-12-13): Bricolage Grotesque and JetBrains Mono now come from `apps/web/fonts/brand-fonts.ts` (`next/font/local`, variable woff2 committed in the repo) instead of `next/font/google`; same CSS variables, no visual change, the build no longer downloads from Google Fonts.
ai_priority: medium
related_files:
  - apps/web/lib/admin-renders.ts
  - apps/web/lib/admin-renders.test.ts
  - apps/web/lib/admin-renders-server.ts
  - apps/web/app/api/admin/renders/route.ts
  - apps/web/app/admin/video-generator/studio-draft.ts
  - apps/web/app/api/admin/video-generator/render-jobs/[id]/route.test.ts
  - apps/web/app/api/admin/video-generator/render-jobs/[id]/route.ts
  - apps/web/app/admin/video-generator/export-frame.test.ts
  - apps/web/app/admin/video-generator/export-frame.ts
  - apps/video-render-worker/package.json
  - apps/video-render-worker/package-lock.json
  - apps/video-render-worker/Dockerfile
  - apps/video-render-worker/render.mjs
  - apps/video-render-worker/render-url.mjs
  - apps/video-render-worker/render-url.test.mjs
  - apps/video-render-worker/gpu.mjs
  - apps/video-render-worker/gpu.test.mjs
  - .github/workflows/video-render-worker.yml
  - apps/web/lib/video-render.ts
  - apps/web/lib/video-render.test.ts
  - apps/web/lib/video-render-api.ts
  - apps/web/app/api/admin/video-generator/render-jobs/route.ts
  - apps/web/app/api/admin/video-generator/render-jobs/[id]/start/route.ts
  - apps/web/app/api/video-render/jobs/[id]/route.ts
  - apps/web/app/api/video-render/jobs/[id]/route.test.ts
  - apps/web/lib/social-post-auto-draft.ts
  - apps/web/lib/social-post-auto-draft.test.ts
  - apps/web/app/admin/video-generator/background-render.ts
  - apps/web/app/render/video/[id]/page.tsx
  - apps/web/app/render/video/[id]/RenderVideoClient.tsx
  - apps/web/app/admin/video-generator/BackgroundRenderPanel.tsx
  - apps/web/app/admin/video-generator/render-snapshot.ts
  - apps/web/app/admin/video-generator/video-export.ts
  - apps/web/lib/reel-generation.ts
  - apps/web/app/admin/video-generator/reel-composition.ts
  - supabase/migrations/20261104140000_add_video_render_jobs.sql
  - supabase/migrations/20261119170000_add_render_job_auto_draft.sql
  - apps/web/app/render/carousel/[id]/RenderCarouselClient.tsx
  - apps/web/app/api/carousel-render/jobs/[id]/route.ts
related_tables:
  - video_render_jobs
---

# Google Cloud Background Reel Render

## Purpose

The admin 3D reel can be exported in the browser, which needs the tab open and visible for the whole render. "Générer en arrière-plan" renders the same composition on Google Cloud instead: the admin can close the tab and downloads the MP4 later from the same panel.

## Flow

1. The admin clicks "Générer en arrière-plan". The browser posts `{ raceId, raceTitle, width, height, content?, autoDraft? }` (`content`: the highlights reel text, validated and stored in `video_render_jobs.content`; `autoDraft`: boolean, stored as `video_render_jobs.auto_draft` only when `content` is present, set by « Générer le reel »; the three calls of this flow live in `launchBackgroundRender`, `background-render.ts`, shared with the one-click reel) to `POST /api/admin/video-generator/render-jobs`, which inserts a `video_render_jobs` row (`uploading`) and returns a 15-minute signed PUT URL.
2. The browser uploads the composition snapshot (`render-snapshot.ts`: route points, stations, settings, edited narration, summit names, generated voice clips with their per-character end and optional start times, absent from snapshots saved before word-timed subtitles) straight to Cloud Storage as `jobs/<id>/input.json`. It can weigh several megabytes, more than a serverless request body allows.
3. `POST /api/admin/video-generator/render-jobs/<id>/start` checks the snapshot exists, then runs one execution of the Cloud Run job `video-render` with a single env override, `RENDER_URL`: `https://<app>/render/video/<id>?w=<width>&h=<height>#token=<job token>`. The row becomes `queued`.
4. The job (`apps/video-render-worker`) opens that URL in headless Google Chrome with a window of exactly the video size and waits for `window.__videoRender.status` to be `done` or `failed` (55 min at most, `RENDER_TIMEOUT_MS`, set by the deploy). WebGL runs on the job's NVIDIA L4: `gpu.mjs` tries ANGLE on Vulkan, then on EGL, keeps the first whose unmasked WebGL renderer is not a software rasterizer, and falls back to SwiftShader (CPU); the chosen backend, its renderer string and the mounted driver libraries are logged. `RENDER_GPU=off` forces SwiftShader.
5. The render page (`/render/video/[id]`, standalone, noindex) calls `GET /api/video-render/jobs/<id>` with the token. That call marks the job `running` and returns a signed GET URL of the snapshot and a signed PUT URL for `jobs/<id>/reel.mp4` valid `MAX_RENDER_HOURS` (8 h). It then mounts the normal viewer in render mode: the saved settings, narration, landmarks and clips seed its state, no panel is shown, the Tilequery peak lookup is skipped and the export starts as soon as the map is ready. The snapshot carries the editor's `previewSize` (CSS size of the preview frame; 405 × 720, or 720 × 405 in 16:9, for snapshots saved before): the page forces `window.devicePixelRatio` to video width ÷ preview width before creating the map, so the render frames the map exactly like the preview, at the video resolution.
6. Progress is reported every 5 s (`POST … { status: "running", progress }`). At the end the page uploads the MP4 and reports `done`; the route checks the object size before marking the job `done`. Errors are reported as `failed` with their message. If the page never reports (crash, timeout), the worker reports the failure itself. When the job reaches `done`, has `auto_draft = true` and a non-null `content`, the same route then creates the job's Instagram draft (see « Automatic draft » below).
7. `GET /api/admin/video-generator/render-jobs` lists the last 8 jobs with a 1-hour signed download URL for finished ones (attachment named after the race). The panel polls every 10 s while a job is active. An active job is marked `failed` when it has not reported for 15 minutes (`updated_at`, refreshed by every 5-s progress report) or is older than `MAX_RENDER_HOURS` + 1 h (`isRenderJobStale`). Before, a job was failed 2 hours after its creation even while still reporting, which cut long CPU renders.

## Security

- Vercel reaches Google through OIDC federation: the `x-vercel-oidc-token` request header (or `VERCEL_OIDC_TOKEN` locally) is exchanged at Google STS for a federated token, then for an access token of `vercel-trigger@<project>` (`generateAccessToken`). No Google key exists. The workload identity pool `vercel` trusts the issuer `https://oidc.vercel.com/zaymyrs-projects` and only the subjects `owner:zaymyrs-projects:project:trail-planner:environment:production|preview`.
- `vercel-trigger` can only run the job with overrides (`roles/run.jobsExecutorWithOverrides`), act as the runtime account, read and write render objects and sign URLs for itself (`signBlob`).
- GitHub deploys through the pool `github`, restricted to the repository `Zaymyr/TrailPlanner`, as `github-deployer` (`run.developer`, `artifactregistry.writer`).
- The job runs as `video-render-runtime`, which has no project role: the container never holds a Supabase or Google credential. It only knows the render URL.
- The job token is an HMAC (`VIDEO_RENDER_TOKEN_SECRET`) of the job id and an expiry (3 hours), checked in constant time. It is bound to one job, travels in the URL fragment (never sent to a server or logged) and is presented as `Authorization: Render <token>`. It is visible to project viewers in the execution env override, like the optional `VERCEL_AUTOMATION_BYPASS_SECRET` added for protected preview deployments.
- `video_render_jobs` has RLS on and no policy; only the service role reads and writes it.

## Configuration

Vercel (server-only): `GCP_PROJECT_ID`, `GCP_PROJECT_NUMBER`, `GCP_SERVICE_ACCOUNT_EMAIL` (`vercel-trigger@…`), optional `GCP_WORKLOAD_IDENTITY_POOL_ID` / `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID` (default `vercel`), optional `GCP_REGION` (default `europe-west1`), `VIDEO_RENDER_BUCKET`, optional `VIDEO_RENDER_JOB_NAME` (default `video-render`), `VIDEO_RENDER_TOKEN_SECRET` (32+ random characters, Sensitive), optional `VIDEO_RENDER_APP_ORIGIN` to force the origin the renderer opens. "Secure backend access with OIDC federation" must be enabled on the project (team issuer). When a variable is missing, the admin routes answer 503 and the panel says the background render is not configured.

Google Cloud project `flowing-lead-513714-t2`, region `europe-west1`: Artifact Registry repository `video-render`, the Cloud Run job `video-render` (4 vCPU, 16 GiB, 1 NVIDIA L4 without zonal redundancy, 1-hour task timeout, no retry), and a Storage bucket with CORS for browser PUT/GET and a 30-day lifecycle delete.

The workflow `.github/workflows/video-render-worker.yml` tests the worker, builds the image (Playwright Ubuntu base plus Google Chrome, whose WebCodecs H.264 encoder the export needs) and deploys the job on every push to `main` touching the worker, or by hand.

## Gotchas

- Storage is on Google Cloud, not Supabase: the Supabase free plan caps a file at 50 MB, while a 2-minute 1080p reel is about 150 MB.
- Chrome on Linux has no native WebCodecs AAC encoder: `video-export.ts` registers `@mediabunny/aac-encoder` (WASM build of FFmpeg's AAC encoder, loaded only when needed) when `canEncodeAudio("aac")` is false. The same fallback serves Firefox.
- The soundtrack is mastered in JS to -14 LUFS / -1 dBTP before AAC encoding (`audio-master.ts`), and an optional music track is fetched from `/reel-music/<file>` on the render page origin (the same app origin as the preview; no worker or bucket change). The render page logs the loudness report to the console. The `musicTrack` setting travels in the snapshot; `"auto"` resolves against the manifest deployed at render time, so changing the manifest between saving and rendering can change the track.
- Software WebGL is slow: expect a render to take several times the reel length. Try 540p first.
- The render page forces `window.devicePixelRatio` to the export frame's ratio before creating the map (`getExportFrame`: the frame is the video size ÷ 2 at density 2, never smaller than the snapshot's preview size, so Mapbox loads the tile level of the video resolution). The render page must stay a pure replay: anything the viewer fetches or randomizes at runtime would make the render differ from the preview. Summit names are saved in the snapshot for that reason.

The render snapshot also carries the start and finish names shown on the map (`placeNames`), resolved in the editor, so the Cloud Run render does not query Mapbox for them. Snapshots saved before this field default to no labels.

The job list (`GET /api/admin/video-generator/render-jobs`) also returns `startedAt` and `finishedAt`; the panel shows the computing time ("rendu en 6 min 12 s") with the total including the queue, or the elapsed time of a running job. `authorizeRenderAdmin` now builds on `authorizeVideoAdmin` (admin session and Supabase service role, no Google configuration), which the saved-narration routes use alone.

## GPU

The job requests one NVIDIA L4 (`--gpu 1 --gpu-type nvidia-l4 --no-gpu-zonal-redundancy`, which needs at least 4 CPU and 16 GiB). Cloud Run mounts the driver in `/usr/local/nvidia/lib64`; the image adds the Vulkan loader, `libegl1`, a Vulkan ICD file (`libGLX_nvidia.so.0`) and a GLVND EGL vendor file (`libEGL_nvidia.so.0`), and sets `LD_LIBRARY_PATH`. The first GPU deployment in a region gets an automatic quota of 3 L4; a Free Trial billing account cannot use GPUs and must be upgraded to a paid account (the remaining trial credit stays usable). A GPU task over 1 hour is the Preview feature "Long running GPU jobs": the GA `gcloud run jobs deploy` rejects it (`FAILED_PRECONDITION … declared launch stage`), and Google advises 1 hour at most for GPU jobs because GPU tasks are not live migrated. The job therefore keeps a 1-hour task timeout and the worker stops at 55 min. `MAX_RENDER_HOURS` (8 h, `apps/web/lib/video-render.ts`) only bounds the page token, the upload URL lifetime and the stale rule.

Whether Chrome can drive the L4 depends on the graphics libraries in the mounted driver: check the "WebGL backend:" line of the first execution's logs. A fallback to `swiftshader` keeps rendering on the CPU, only slower (a 1080p reel took over 3 hours on 4 vCPU).

## Render queue (lot 6, 2026-11-23)

`/admin/content/renders` lists every render in one queue (`GET /api/admin/renders`, `authorizeVideoAdmin`, `lib/admin-renders-server.ts`): `video_render_jobs` and `carousel_render_jobs`, with the type deduced from `flyover_order_id`, the `reel_automation_items.render_job_id` link and the carousel table, the same silent-render rule as `render-activity` (marked failed in the base) and, for the finished reels of the page, a 1-hour signed MP4 URL built like `GET render-jobs`; without the Google configuration the list still answers, without links. Deleting stays `DELETE render-jobs/<id>` (same guards). `GET render-jobs` (studio panel, 8 latest) now also returns `raceId` and `post` (the draft or post of each render) for the studio links.

## Deleting a video

Each finished or failed render in the panel has a "Supprimer" action (with a confirmation): `DELETE /api/admin/video-generator/render-jobs/<id>` deletes `jobs/<id>/reel.mp4` and `jobs/<id>/input.json` with the Google access token (`deleteStorageObject`, a 404 counts as deleted), then the row (`deleteRenderJob`, limited to `done`/`failed`). A render still `uploading`, `queued` or `running` answers 409. When the bucket refuses the object deletion (the `vercel-trigger` account may lack `storage.objects.delete`), the row is still deleted and the response says `filesDeleted: false`: the 30-day lifecycle removes the files. Dropping the row also lowers the race's video count in the race picker.

## Automatic draft (one-click reel)

`POST /api/video-render/jobs/<id>` (render token, no admin session) calls `createAutoDraftForRenderJob` (`apps/web/lib/social-post-auto-draft.ts`) right after marking the job `done`, with the service role only: no auth, RLS or grant change. It inserts one `social_posts` row with status `draft` (never scheduled or published), `created_by` = the job's `created_by`, `auto_generated = true`, `dry_run` from the current publishing mode, and the caption, hashtags and cover text pre-filled from `job.content` exactly like a manual draft (`buildDraftPrefill`, shared row builder `buildSocialPostDraftRow`). It is idempotent: a retried callback (a done job answers through the same path, so a failed first attempt is repaired) finds the existing automatic draft of the job first, and the partial unique index `social_posts_auto_generated_video_job_uidx` makes a concurrent double insert fail, which is then read back as success. A failure never fails the completion: it is logged (`Automatic social draft failed` plus the error message, no payload or secret), the job stays `done` and the admin can still create the draft by hand. `getRenderJob`, `listRenderJobs`, `insertRenderJob` and `updateRenderJob` now also return `created_by` and `auto_draft` (`VIDEO_RENDER_JOB_COLUMNS`).

## Automatic reels

The automatic reel pipeline ([Automatic Reel Pipeline](reel-automation.md)) launches renders without a browser: the cron route builds the snapshot on the server (`buildReelRenderSnapshot` in `reel-composition.ts`, same pure modules as the editor, checked by `parseRenderSnapshot`, `previewSize` 405 × 720), inserts the job with `content` and `auto_draft`, signs the PUT URL and uploads the snapshot itself, then starts the execution like the start route. The render URL is built by `buildRenderUrl` (`apps/web/lib/video-render.ts`, moved from the start route, unchanged: `VIDEO_RENDER_APP_ORIGIN` or the request origin, optional Vercel bypass, token in the fragment). Google access uses the Vercel OIDC token of the incoming cron request, as the social publishing cron already does.

## Organizer flyover videos (2026-11-22)

The organizer flyover orders ([Organizer Flyover Video Orders](../03-business-rules/flyover-video-orders.md)) use this same Cloud Run job through `launchReelRender` (`apps/web/lib/reel-generation.ts`, extracted from the automatic reel render step and shared). Their `video_render_jobs` rows have a null `race_id` and a `flyover_order_id` (`videoRenderJobRowSchema` accepts both), `auto_draft = false` (no automatic draft), and the MP4 is delivered from the same bucket by a 10-minute signed URL (30-day lifecycle). The render itself is unchanged.

## Carousel slides

The same Cloud Run job renders Instagram carousels ([Automatic Instagram Carousels](instagram-carousels.md)): `buildRenderUrl(…, "carousel")` opens `/render/carousel/<id>?w=1080&h=1350` with a token signed with the scope `carousel-render` (`createRenderToken` / `verifyRenderToken` take an optional scope, `video-render` by default, so a reel token never opens a carousel job). `render-url.mjs` accepts `/render/carousel/<id>` and reports a worker failure to `/api/carousel-render/jobs/<id>`; `render.mjs` is unchanged (same `window.__videoRender` protocol). The page waits only for the self-hosted font faces (the next/font metric fallback points at `local("Arial")`, missing in the worker image), captures the strip with `html-to-image` and PUTs one JPEG per slide to `carousels/<id>/slide-<n>.jpg` in the same bucket (same 30-day lifecycle; the bucket CORS already allows `PUT` with any `Content-Type`). Rows live in `carousel_render_jobs`.

## « La course du lundi » reels (2026-12-06)

The chaptered reel made without a GPX ([« La course du lundi » Reel](lundi-reel.md)) is rendered by this same flow, with no change to the job, the token, the bucket, the worker or the table: the studio calls `POST render-jobs`, uploads its composition to `jobs/<id>/input.json` and calls `start`, and the worker opens the same `/render/video/<id>` page. `RenderVideoClient` reads the composition before parsing it: `kind: "lundi"` (`isLundiSnapshot`) mounts `RenderLundiReel` (loaded with `next/dynamic`, so the 3D page keeps its bundle), which waits for its self-hosted fonts and exports with `exportVideo`; a composition without `kind` is a 3D reel and takes the path above untouched. The upload, the progress reports and the automatic draft are the same callbacks. `ExportFrameDriver.mapCanvas` is optional since then: without it the rasterised frame is the whole picture (no map, so no GPU is needed for this kind; the job still runs on the same definition).

Since the same day the series is also generated by itself every Monday ([« Planning »](lundi-reel.md#planning-one-reel-every-monday)): its render step runs on the server and goes through `launchSnapshotRender` (`apps/web/lib/video-render.ts`), the launch `launchReelRender` used to do inline and now shares (job row in `uploading`, composition `PUT` to `jobs/<id>/input.json`, Cloud Run start, `queued`; a failed launch marks the job `failed`). The requests, the token and the worker are unchanged.

## Instagram publishing

Finished renders can be published as Instagram Reels from `/admin/publications` (see [Instagram Reels Publishing](instagram-publishing.md)). That feature only reads this integration: it calls `getRenderJob`, `getGoogleAccessToken` and `signStorageUrl` to sign a 2-hour GET URL of `jobs/<id>/reel.mp4` for Meta (and of `cover.jpg` for an uploaded video with a cover) when the Instagram container is created, and refuses to publish a render within 24 h of the bucket's 30-day lifecycle deletion. Deleting a render sets `social_posts.video_job_id` to null; nothing in the render routes changed.

## Admin audit journal (lot 7)

`app/api/admin/video-generator/render-jobs/[id]/route.ts`, `app/api/admin/video-generator/render-jobs/[id]/start/route.ts`, `app/api/admin/video-generator/render-jobs/route.ts` now export their write handlers through `withAdminAudit` (`apps/web/lib/admin-audit-log.ts`): each successful or server-failed call writes one best-effort line (`render.delete`, `render.start`, `render.create`) to the admin action journal ([`admin_audit_log`](../02-database/tables/admin-audit-log.md), shown in `/admin/system/audit`). The request and response contracts, the business rules and the schema described here are unchanged.
