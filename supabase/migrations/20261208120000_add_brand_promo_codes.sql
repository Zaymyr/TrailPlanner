-- Partner brand promo codes (one active code per product brand).
-- Managed from the admin catalog, exposed to runners through GET /api/brand-promos.
create table public.brand_promo_codes (
  brand text primary key,
  promo_code text not null,
  discount_label text,
  description text,
  website_url text not null,
  is_active boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid references auth.users(id) on delete set null,
  constraint brand_promo_codes_brand_check
    check (char_length(btrim(brand)) between 1 and 80 and brand = btrim(brand)),
  constraint brand_promo_codes_code_check
    check (promo_code ~ '^[A-Za-z0-9_-]{2,40}$'),
  constraint brand_promo_codes_discount_label_check
    check (discount_label is null or char_length(discount_label) between 1 and 16),
  constraint brand_promo_codes_description_check
    check (description is null or char_length(description) between 1 and 200),
  constraint brand_promo_codes_website_url_check
    check (website_url ~ '^https://[^[:space:]]+$')
);

create unique index brand_promo_codes_brand_lower_idx
  on public.brand_promo_codes (lower(brand));

comment on table public.brand_promo_codes is
  'Service-managed partner brand promo codes. Clients read active codes through GET /api/brand-promos.';

alter table public.brand_promo_codes enable row level security;

revoke all on table public.brand_promo_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.brand_promo_codes to service_role;
