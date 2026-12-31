-- An archived product is readable only by the runners who have it as a favorite.
-- Run after 20261231120000_read_archived_favorite_products.sql in a privileged test database.

begin;

do $$
declare
  fan uuid;
  other uuid;
  archived uuid := gen_random_uuid();
  draft uuid := gen_random_uuid();
begin
  select id into fan from auth.users order by id limit 1;
  select id into other from auth.users where id <> fan order by id limit 1;
  if fan is null or other is null then
    raise notice 'Two accounts are needed: checks skipped.';
    return;
  end if;

  insert into public.products (id, slug, name, is_live, is_archived)
  values
    (archived, 'check-' || archived, 'Archived check', false, true),
    (draft, 'check-' || draft, 'Draft check', false, false);
  insert into public.user_favorite_products (user_id, product_id) values (fan, archived), (fan, draft);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', fan, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', fan::text, true);
  if not exists (select 1 from public.products where id = archived) then
    raise exception 'A runner must keep reading an archived favorite.';
  end if;
  if exists (select 1 from public.products where id = draft) then
    raise exception 'A favorite must not open a hidden product that is not archived.';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', other::text, true);
  if exists (select 1 from public.products where id = archived) then
    raise exception 'An archived product must stay hidden from other runners.';
  end if;
  perform set_config('role', 'none', true);
end $$;

rollback;
