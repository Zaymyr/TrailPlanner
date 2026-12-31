-- A deleted product leaves the catalogue but stays available to the runners who had it as a favorite.
-- Limited to archived rows: hidden drafts (is_archived = false) keep their own access rules.
-- user_favorite_products is itself limited to the caller's rows by RLS.
drop policy if exists "Users can read archived favorite products" on public.products;
create policy "Users can read archived favorite products" on public.products
  for select
  to authenticated
  using (
    is_archived = true
    and exists (
      select 1
      from public.user_favorite_products as favorite
      where favorite.product_id = products.id
        and favorite.user_id = (select auth.uid())
    )
  );
