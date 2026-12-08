-- Brand promo code checks.
-- Run manually after migrations; all data mutations are rolled back.

begin;

do $$
begin
  if not (
    select c.relrowsecurity
    from pg_class as c
    join pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'brand_promo_codes'
  ) then
    raise exception 'brand_promo_codes must have RLS enabled.';
  end if;

  if has_table_privilege('anon', 'public.brand_promo_codes', 'SELECT')
    or has_table_privilege('authenticated', 'public.brand_promo_codes', 'SELECT')
    or has_table_privilege('anon', 'public.brand_promo_codes', 'INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated', 'public.brand_promo_codes', 'INSERT,UPDATE,DELETE') then
    raise exception 'Client roles must not access brand_promo_codes.';
  end if;

  if not has_table_privilege('service_role', 'public.brand_promo_codes', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'service_role must manage brand_promo_codes.';
  end if;
end $$;

set local role service_role;

insert into public.brand_promo_codes (brand, promo_code, discount_label, website_url, is_active)
values ('Test Brand', 'PACE15', '-15 %', 'https://example.test/', true);

do $$
begin
  begin
    insert into public.brand_promo_codes (brand, promo_code, website_url)
    values ('test brand', 'OTHER', 'https://example.test/');
    raise exception 'Expected a case-insensitive duplicate brand to fail.';
  exception when unique_violation then
    null;
  end;

  begin
    insert into public.brand_promo_codes (brand, promo_code, website_url)
    values ('Other Brand', 'BAD CODE', 'https://example.test/');
    raise exception 'Expected a promo code with whitespace to fail.';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.brand_promo_codes (brand, promo_code, website_url)
    values ('Other Brand', 'PACE10', 'http://example.test/');
    raise exception 'Expected a non-HTTPS website URL to fail.';
  exception when check_violation then
    null;
  end;
end $$;

rollback;
