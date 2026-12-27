-- Daily job that fills the coordinates and INSEE codes of French events that have none
-- (docs/05-integrations/geocoding.md). Only migrations wrote them before, so every new event, and
-- every event whose label was edited (trigger clear_stale_race_event_geography), stayed without a
-- position. The first run also catches up the existing catalog.
-- No table, policy or data change here. Idempotent: the helper replaces a job of the same name.
select public.configure_daily_web_cron('event-geography', '27 4 * * *', '/api/cron/event-geography');
